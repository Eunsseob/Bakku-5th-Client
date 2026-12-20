import '../global.css';

import { QueryClientProvider } from '@tanstack/react-query';
import { type FontFamilyDefinition, useFonts } from 'expo-font';
import { Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';

import { useChatSocketConnection } from '@/features/appointment/chat';
import { usePushNotifications } from '@/features/push';
import { queryClient } from '@/shared/api/queryClient';
import { useAuthHydrated } from '@/shared/api/useAuthStore';

SplashScreen.preventAutoHideAsync();

// 'Pretendard' 한 패밀리에 굵기별 파일을 묶어 font-sans + font-bold 처럼 쓸 수 있게 한다.
const PRETENDARD: FontFamilyDefinition[] = [
  {
    fontFamily: 'Pretendard',
    fontDefinitions: [
      { path: require('@/assets/fonts/Pretendard-Regular.otf'), weight: 400, style: 'normal' },
      { path: require('@/assets/fonts/Pretendard-Medium.otf'), weight: 500, style: 'normal' },
      { path: require('@/assets/fonts/Pretendard-SemiBold.otf'), weight: 600, style: 'normal' },
      { path: require('@/assets/fonts/Pretendard-Bold.otf'), weight: 700, style: 'normal' },
    ],
  },
];

export default function RootLayout() {
  const [loaded, error] = useFonts(PRETENDARD);
  // 자동 로그인: 기기에 저장된 로그인 정보를 다 불러온 뒤에 화면을 그린다 (그 전까지 네이티브 스플래시)
  const authHydrated = useAuthHydrated();
  const ready = (loaded || !!error) && authHydrated;
  const pathname = usePathname();
  // 로그인 중이면 채팅 소켓 연결 (끊기면 다시 연결)
  useChatSocketConnection();
  // 로그인하면 FCM 토큰 등록, 알림을 누르면 채팅방으로 이동.
  // 스플래시('/')가 끝나면 홈으로 바꿔 끼우므로, 알림으로 켠 채팅방은 스플래시 뒤에 연다.
  usePushNotifications(ready && pathname !== '/');

  // 첫 화면(A-1 스플래시, '/')은 공 이미지가 뜬 뒤 SplashIntro 가 직접 내린다. 다른 화면으로 바로 열리면 여기서 내린다.
  useEffect(() => {
    if (ready && pathname !== '/') {
      SplashScreen.hideAsync();
    }
  }, [ready, pathname]);

  if (!ready) {
    return null;
  }

  return (
    <QueryClientProvider client={queryClient}>
      <Stack>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)/login" options={{ headerShown: false, animation: 'fade' }} />
        <Stack.Screen name="(main)" options={{ headerShown: false, animation: 'none' }} />
        <Stack.Screen name="search" options={{ headerShown: false, animation: 'none' }} />
        <Stack.Screen name="(auth)/welcome" options={{ headerShown: false }} />
      </Stack>
    </QueryClientProvider>
  );
}
