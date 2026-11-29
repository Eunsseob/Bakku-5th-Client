import type { AuthProvider } from '@/shared/api/useAuthStore';

/**
 * 탈퇴 전 소셜 계정 연결 끊기. 명세(MB-6): 카카오 · 네이버는 FE 가 SDK 로 먼저 끊은 뒤 탈퇴 API 를 부른다.
 * Apple 은 SDK 에 연결 끊기가 없어서 서버가 처리한다.
 * 연결 끊기가 실패해도 탈퇴는 막지 않는다 (소셜 쪽 연결만 남고 서버 회원은 지워진다).
 */
export async function unlinkSocialAccount(provider: AuthProvider | null) {
  try {
    if (provider === 'kakao') {
      const { unlink } = await import('@react-native-seoul/kakao-login');
      await unlink();
    } else if (provider === 'naver') {
      // 로그인할 때 initialize 한 SDK 를 그대로 쓴다 (토큰이 메모리에만 있어서 같은 실행 안에서만 탈퇴할 수 있다)
      const { default: NaverLogin } = await import('@react-native-seoul/naver-login');
      await NaverLogin.deleteToken();
    }
  } catch (error) {
    if (__DEV__) {
      console.info('[withdraw] social unlink failed', {
        provider,
        message: error instanceof Error ? error.message : undefined,
      });
    }
  }
}
