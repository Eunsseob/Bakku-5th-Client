import { router } from 'expo-router';
import { useEffect } from 'react';

import SplashIntro, { SPLASH_INTRO_DURATION } from '@/features/auth/components/SplashIntro';
import { enterMainAfterAuth } from '@/features/auth/utils/enterMainAfterAuth';
import { useAuthStore } from '@/shared/api/useAuthStore';

// A-1 실행: 스플래시 애니메이션 뒤 로그인 상태면 홈, 아니면 로그인으로 간다.
// TODO: 최소 지원 버전보다 낮으면 강제 업데이트 팝업 (버전 확인 API 생기면)
export default function Index() {
  useEffect(() => {
    const timer = setTimeout(() => {
      if (useAuthStore.getState().accessToken) {
        enterMainAfterAuth();
        return;
      }
      router.replace('/(auth)/login');
    }, SPLASH_INTRO_DURATION);
    return () => clearTimeout(timer);
  }, []);

  return <SplashIntro />;
}
