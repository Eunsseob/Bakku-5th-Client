import { create } from 'zustand';

export type AuthTokens = { accessToken: string; refreshToken: string };
/** 로그인한 소셜 계정. 탈퇴할 때 카카오 · 네이버 연결 끊기(SDK)에 쓴다 */
export type AuthProvider = 'kakao' | 'naver' | 'apple';

type AuthState = {
  accessToken: string | null;
  refreshToken: string | null;
  deviceId: string | null;
  provider: AuthProvider | null;
  sessionId: number;
  setTokens: (tokens: AuthTokens, deviceId: string, provider: AuthProvider) => void;
  rotateTokens: (tokens: AuthTokens, sessionId: number) => void;
  clear: () => void;
};

export const useAuthStore = create<AuthState>()((set) => ({
  accessToken: null,
  refreshToken: null,
  deviceId: null,
  provider: null,
  sessionId: 0,
  setTokens: (tokens, deviceId, provider) =>
    set((state) => ({ ...tokens, deviceId, provider, sessionId: state.sessionId + 1 })),
  rotateTokens: (tokens, sessionId) =>
    set((state) => (state.sessionId === sessionId ? tokens : state)),
  clear: () =>
    set((state) => ({
      accessToken: null,
      refreshToken: null,
      deviceId: null,
      provider: null,
      sessionId: state.sessionId + 1,
    })),
}));
