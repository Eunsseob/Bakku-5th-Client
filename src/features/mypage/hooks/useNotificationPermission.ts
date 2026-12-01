import { requireOptionalNativeModule } from 'expo';
import { useEffect, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';

import { requestNotificationPermission } from '@/features/auth/utils/requestNotificationPermission';

type Permission = { granted: boolean; undetermined: boolean };

/** 휴대폰의 바꾸 알림 권한. 확인할 수 없으면(웹, 알림 모듈이 없는 앱) null */
async function readPermission(): Promise<Permission | null> {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return null;
  // expo-notifications 를 넣기 전에 빌드한 앱에는 네이티브 모듈이 없다.
  // 그때 불러오면 try/catch 로도 막을 수 없는 오류 화면이 떠서 먼저 확인한다
  if (!requireOptionalNativeModule('ExpoPushTokenManager')) return null;
  try {
    const { getPermissionsAsync } = await import('expo-notifications');
    const { granted, status } = await getPermissionsAsync();
    return { granted, undetermined: status === 'undetermined' };
  } catch {
    return null;
  }
}

/** 휴대폰 알림이 꺼져 있는지. 설정을 바꾸고 앱으로 돌아오면 다시 확인한다 */
export function useNotificationPermission() {
  const [permission, setPermission] = useState<Permission | null>(null);

  useEffect(() => {
    let active = true;
    const read = async () => {
      const value = await readPermission();
      if (active) setPermission(value);
    };
    void read();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void read();
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  /** 아직 물어본 적이 없으면 권한을 묻고(설정 앱에 알림 항목이 없다), 꺼 둔 상태면 휴대폰 설정을 연다 */
  const turnOn = async () => {
    if (permission?.undetermined) {
      await requestNotificationPermission();
      setPermission(await readPermission());
      return;
    }
    await Linking.openSettings();
  };

  return { isOff: permission !== null && !permission.granted, turnOn };
}
