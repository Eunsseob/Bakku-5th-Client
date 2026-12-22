import { requireOptionalNativeModule } from 'expo';
import * as Application from 'expo-application';
import { router, usePathname } from 'expo-router';
import { useEffect, useEffectEvent, useRef } from 'react';
import { Platform, TurboModuleRegistry } from 'react-native';

import { registerDevice } from '@/features/auth/api/device';
import { getDeviceId } from '@/features/auth/utils/deviceId';
import { notificationKeys } from '@/features/notifications/api/queryKeys';
import { queryClient } from '@/shared/api/queryClient';
import { useAuthStore } from '@/shared/api/useAuthStore';

import { isViewingTarget, parsePushTarget, targetKey, type PushTarget } from '../utils/pushTarget';
import { runAsync } from '@/shared/utils/runAsync';

const isNative = Platform.OS === 'ios' || Platform.OS === 'android';

/**
 * React Native Firebase 를 쓸 수 있는지. Firebase 를 넣기 전에 빌드한 앱이나
 * 설정 파일(GoogleService-Info.plist · google-services.json) 없이 빌드한 앱에서는 아무것도 하지 않는다
 */
async function loadMessaging() {
  if (!isNative) return null;
  if (!TurboModuleRegistry.get('NativeRNFBTurboApp')) return null;
  if (!TurboModuleRegistry.get('NativeRNFBTurboMessaging')) return null;
  try {
    const { getApps } = await import('@react-native-firebase/app');
    if (getApps().length === 0) return null;
    return await import('@react-native-firebase/messaging');
  } catch (error) {
    if (__DEV__) console.warn('[push] Firebase 를 불러오지 못했어요.', error);
    return null;
  }
}

/** expo-notifications 를 넣기 전에 빌드한 앱에는 네이티브 모듈이 없다. 그때 불러오면 오류 화면이 떠서 먼저 확인한다 */
async function loadNotifications() {
  if (!isNative || !requireOptionalNativeModule('ExpoPushTokenManager')) return null;
  try {
    return await import('expo-notifications');
  } catch {
    return null;
  }
}

const APP_VERSION = Application.nativeApplicationVersion?.slice(0, 20) ?? null;

/**
 * FCM 푸시: 로그인하면 FCM 토큰을 서버에 등록(DV-1)하고, 토큰이 바뀌면 다시 등록한다.
 * 알림을 누르면 대상 화면(채팅방)으로 간다. 로그인 전에 누른 알림은 로그인한 뒤에 연다.
 * 앱을 보고 있을 때 온 알림은 띄우되, 보고 있는 채팅방 알림은 띄우지 않는다.
 * 루트 레이아웃에서 한 번만 쓴다. navigationReady: 화면(Stack)을 그리기 시작했는지
 */
export function usePushNotifications(navigationReady: boolean) {
  const loggedIn = useAuthStore((state) => state.accessToken !== null);
  const sessionId = useAuthStore((state) => state.sessionId);
  const pathname = usePathname();

  /** 로그인 전 · 화면 준비 전에 누른 알림 */
  const pendingRef = useRef<PushTarget | null>(null);
  /** 같은 알림이 두 경로(Firebase · expo-notifications)로 함께 올 수 있어 잠깐 같은 대상은 한 번만 연다 */
  const lastOpenedRef = useRef<{ key: string; at: number } | null>(null);

  /** 지금 보고 있는 채팅방 알림인지 */
  const isViewing = useEffectEvent((data: unknown) =>
    isViewingTarget(pathname, parsePushTarget(data)),
  );

  const openTarget = useEffectEvent((target: PushTarget | null) => {
    if (!target) return;
    const key = targetKey(target);
    const now = Date.now();
    if (lastOpenedRef.current?.key === key && now - lastOpenedRef.current.at < 3_000) return;
    lastOpenedRef.current = { key, at: now };

    if (!navigationReady || !loggedIn) {
      pendingRef.current = target;
      return;
    }
    if (isViewingTarget(pathname, target)) return;
    router.push({ pathname: '/chat/[id]', params: { id: target.chatRoomId } });
  });

  // 로그인 · 화면 준비가 끝나면 미뤄 둔 알림을 연다 (로그인 직후 홈으로 가는 이동보다 뒤에 연다)
  useEffect(() => {
    if (!navigationReady || !loggedIn || !pendingRef.current) return;
    const target = pendingRef.current;
    pendingRef.current = null;
    lastOpenedRef.current = null;
    const timer = setTimeout(() => openTarget(target), 0);
    return () => clearTimeout(timer);
  }, [navigationReady, loggedIn, sessionId]);

  // 로그인하면 FCM 토큰 등록 (로그인 · 가입 직후, 앱을 켜서 로그인 상태가 되었을 때). 토큰이 바뀌면 다시 등록
  useEffect(() => {
    if (!loggedIn) return;
    let active = true;
    let offTokenRefresh: (() => void) | undefined;

    const register = async (pushToken: string) => {
      if (!active || useAuthStore.getState().sessionId !== sessionId) return;
      await runAsync(
        async () => {
          await registerDevice({
            deviceId: getDeviceId(),
            pushToken,
            platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
            appVersion: APP_VERSION,
          });
        },
        {
          onError: (error: unknown) => {
            // 사용자에게 알리지 않는다. 다음 로그인 · 토큰 갱신 때 다시 등록한다
            if (__DEV__) console.warn('[push] 푸시 토큰을 등록하지 못했어요.', error);
          },
        },
      );
    };

    void (async () => {
      const messaging = await loadMessaging();
      if (!messaging || !active) return;
      const instance = messaging.getMessaging();
      offTokenRefresh = messaging.onTokenRefresh(instance, (token) => void register(token));
      await runAsync(
        async () => {
          await register(await messaging.getToken(instance));
        },
        {
          onError: (error: unknown) => {
            // iOS 시뮬레이터 · APNs 미설정이면 토큰을 받지 못한다
            if (__DEV__) console.warn('[push] FCM 토큰을 받지 못했어요.', error);
          },
        },
      );
    })();

    return () => {
      active = false;
      offTokenRefresh?.();
    };
  }, [loggedIn, sessionId]);

  // 알림 수신 · 탭 처리
  useEffect(() => {
    let active = true;
    const cleanups: (() => void)[] = [];

    void (async () => {
      const [messaging, notifications] = await Promise.all([loadMessaging(), loadNotifications()]);
      if (!active) return;

      if (notifications) {
        // 앱을 보고 있을 때 온 알림을 보여줄지. 보고 있는 채팅방 알림은 띄우지 않는다
        notifications.setNotificationHandler({
          handleNotification: async (notification) => {
            const show = !isViewing(notification.request.content.data);
            return {
              shouldShowBanner: show,
              shouldShowList: show,
              shouldPlaySound: show,
              shouldSetBadge: false,
            };
          },
        });
        // 앱이 띄운 알림(Android 앱 사용 중 알림), iOS 알림 탭
        const response = notifications.addNotificationResponseReceivedListener(({ notification }) =>
          openTarget(parsePushTarget(notification.request.content.data)),
        );
        cleanups.push(() => response.remove());
        const last = notifications.getLastNotificationResponse();
        if (last) {
          notifications.clearLastNotificationResponse();
          openTarget(parsePushTarget(last.notification.request.content.data));
        }
      }

      if (messaging) {
        const instance = messaging.getMessaging();
        // 앱을 보고 있을 때 푸시가 오면 안 읽은 알림 수 · 알림 목록을 다시 읽는다 (NT-2)
        cleanups.push(
          messaging.onMessage(instance, async () => {
            void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
          }),
        );
        // Android 는 앱을 보고 있을 때 온 FCM 알림을 시스템이 띄우지 않아서 직접 띄운다.
        // iOS 는 위 setNotificationHandler · firebase.json 의 표시 옵션으로 시스템이 띄운다
        if (Platform.OS === 'android' && notifications) {
          cleanups.push(
            messaging.onMessage(instance, async ({ notification, data }) => {
              if (!notification?.title && !notification?.body) return;
              if (isViewing(data)) return;
              await notifications.scheduleNotificationAsync({
                content: {
                  title: notification.title ?? undefined,
                  body: notification.body ?? undefined,
                  data: data ?? {},
                },
                trigger: { channelId: 'default' },
              });
            }),
          );
        }
        // 백그라운드에서 알림을 눌러 앱으로 돌아왔을 때
        cleanups.push(
          messaging.onNotificationOpenedApp(instance, ({ data }) =>
            openTarget(parsePushTarget(data)),
          ),
        );
        // 앱이 꺼져 있을 때 알림을 눌러 켰을 때
        await runAsync(
          async () => {
            const initial = await messaging.getInitialNotification(instance);
            if (active && initial) openTarget(parsePushTarget(initial.data));
          },
          {
            onError: () => {
              // 무시한다
            },
          },
        );
      }
    })();

    return () => {
      active = false;
      cleanups.forEach((cleanup) => cleanup());
    };
  }, []);
}
