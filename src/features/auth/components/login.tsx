import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { useAuthStore } from '@/shared/api/useAuthStore';
import { Modal } from '@/shared/components/display/Modal';
import { socialLogin, SocialLoginRestrictedError } from '../api/socialLogin';
import { useSignupStore } from '../store/useSignupStore';
import { enterMainAfterAuth } from '../utils/enterMainAfterAuth';
import LoginLayout from './LoginLayout';

const restrictionMessages = {
  MEMBER_002: {
    title: '아직 다시 가입할 수 없어요',
    description: '탈퇴 후 7일이 지나야 같은 계정으로 다시 가입할 수 있어요.',
  },
  MEMBER_003: {
    title: '이용이 정지된 계정이에요',
    description:
      '운영 정책 위반이 반복되어 이용이 정지되었어요. 이의가 있으면 고객 지원 이메일로 문의해 주세요',
  },
};

export default function Login() {
  const router = useRouter();
  const [restrictionCode, setRestrictionCode] = useState<SocialLoginRestrictedError['code'] | null>(
    null,
  );
  const restriction = restrictionCode ? restrictionMessages[restrictionCode] : undefined;
  const closeRestrictionModal = () => setRestrictionCode(null);
  const authenticate = async (provider: 'kakao' | 'naver', token: string) => {
    const result = await socialLogin(provider, token).catch((error: unknown) => {
      if (!(error instanceof SocialLoginRestrictedError)) throw error;
      setRestrictionCode(error.code);
      return null;
    });
    if (!result) return;

    const { signupToken, accessToken, refreshToken, deviceId } = result;
    const signup = useSignupStore.getState();
    if (signupToken) {
      signup.reset();
      signup.setSignupSession({ signupToken, deviceId });
      useAuthStore.getState().clear();
      router.push('/(auth)/terms');
      return;
    }
    if (accessToken && refreshToken) {
      signup.reset();
      useAuthStore.getState().setTokens({ accessToken, refreshToken }, deviceId);
      enterMainAfterAuth();
      return;
    }
    throw new Error('서버에서 로그인 정보를 받지 못했습니다.');
  };
  const handleKakaoLogin = async () => {
    try {
      const { login } = await import('@react-native-seoul/kakao-login');
      const { accessToken } = await login();
      await authenticate('kakao', accessToken);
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
        serviceUrlSchemeIOS: 'bakku',
        disableNaverAppAuthIOS: true,
      });
      const { successResponse, failureResponse } = await NaverLogin.login();
      if (successResponse?.accessToken) {
        await authenticate('naver', successResponse.accessToken);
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
  return (
    <>
      <LoginLayout onKakao={handleKakaoLogin} onNaver={handleNaverLogin} />
      <Modal
        visible={restriction !== undefined}
        title={restriction?.title}
        description={restriction?.description}
        maxWidth={311}
        primary={{ label: '확인', onPress: closeRestrictionModal }}
        onRequestClose={closeRestrictionModal}
      />
    </>
  );
}
