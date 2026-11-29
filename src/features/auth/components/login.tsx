import * as AppleAuthentication from 'expo-apple-authentication';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { useAuthStore } from '@/shared/api/useAuthStore';
import { type SocialCredential, type SocialProvider, socialLogin } from '../api/socialLogin';
import { useSignupStore } from '../store/useSignupStore';
import { enterMainAfterAuth } from '../utils/enterMainAfterAuth';
import LoginLayout from './LoginLayout';

export default function Login() {
  const router = useRouter();
  // Apple 로그인은 iOS 에서만 지원된다 (Android · 웹은 false)
  const [appleAvailable, setAppleAvailable] = useState(false);
  useEffect(() => {
    AppleAuthentication.isAvailableAsync()
      .then(setAppleAvailable)
      .catch(() => setAppleAvailable(false));
  }, []);
  const authenticate = async (provider: SocialProvider, credential: SocialCredential) => {
    const { signupToken, accessToken, refreshToken, deviceId } = await socialLogin(
      provider,
      credential,
    );
    const signup = useSignupStore.getState();
    if (signupToken) {
      signup.reset();
      signup.setSignupSession({ signupToken, deviceId, provider });
      useAuthStore.getState().clear();
      router.push('/(auth)/terms');
      return;
    }
    if (accessToken && refreshToken) {
      signup.reset();
      useAuthStore.getState().setTokens({ accessToken, refreshToken }, deviceId, provider);
      enterMainAfterAuth();
      return;
    }
    throw new Error('서버에서 로그인 정보를 받지 못했습니다.');
  };
  const handleKakaoLogin = async () => {
    try {
      const { login } = await import('@react-native-seoul/kakao-login');
      const { accessToken } = await login();
      await authenticate('kakao', { socialAccessToken: accessToken });
    } catch (error: unknown) {
      Alert.alert(
        '카카오 로그인 실패',
        error instanceof Error ? error.message : '잠시 후 다시 시도해 주세요.',
      );
    }
  };
  const handleNaverLogin = async () => {
    try {
      const consumerKey = process.env.EXPO_PUBLIC_NAVER_CLIENT_ID;
      const consumerSecret = process.env.EXPO_PUBLIC_NAVER_CLIENT_SECRET;
      if (!consumerKey || !consumerSecret) {
        Alert.alert(
          '네이버 로그인',
          '네이버 로그인 Client ID와 Client Secret 설정을 확인해 주세요.',
        );
        return;
      }
      const { default: NaverLogin } = await import('@react-native-seoul/naver-login');
      NaverLogin.initialize({
        appName: 'Bakku',
        consumerKey,
        consumerSecret,
        // app.config.ts 의 NAVER_LOGIN_URL_SCHEME · 네이버 개발자센터 iOS URL Scheme 과 같은 값
        serviceUrlSchemeIOS: 'bakkunaverlogin',
        // 네이버 앱이 있으면 앱으로 먼저 로그인한다
        disableNaverAppAuthIOS: false,
      });
      const { successResponse, failureResponse } = await NaverLogin.login();
      if (successResponse?.accessToken) {
        await authenticate('naver', { socialAccessToken: successResponse.accessToken });
        return;
      }
      if (failureResponse?.isCancel) return;
      Alert.alert('네이버 로그인 실패', failureResponse?.message ?? '잠시 후 다시 시도해 주세요.');
    } catch (error: unknown) {
      Alert.alert(
        '네이버 로그인 실패',
        error instanceof Error ? error.message : '잠시 후 다시 시도해 주세요.',
      );
    }
  };
  const handleAppleLogin = async () => {
    try {
      const { identityToken, authorizationCode } = await AppleAuthentication.signInAsync({
        requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL],
      });
      if (!identityToken || !authorizationCode) {
        throw new Error('Apple 로그인 정보를 받지 못했습니다.');
      }
      await authenticate('apple', { identityToken, authorizationCode });
    } catch (error: unknown) {
      if ((error as { code?: string } | null)?.code === 'ERR_REQUEST_CANCELED') return;
      Alert.alert(
        'Apple 로그인 실패',
        error instanceof Error ? error.message : '잠시 후 다시 시도해 주세요.',
      );
    }
  };
  return (
    <LoginLayout
      onKakao={handleKakaoLogin}
      onNaver={handleNaverLogin}
      onApple={appleAvailable ? handleAppleLogin : undefined}
    />
  );
}
