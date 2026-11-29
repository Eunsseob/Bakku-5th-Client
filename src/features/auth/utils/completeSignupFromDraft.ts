import { useAuthStore } from '@/shared/api/useAuthStore';

import { completeSignup } from '../api/signup';
import { useSignupStore } from '../store/useSignupStore';

export async function completeSignupFromDraft() {
  const { signupSession, agreements, profile, setSignupSession } = useSignupStore.getState();
  if (!signupSession)
    throw new Error('가입 정보를 찾을 수 없어요. 소셜 로그인을 다시 진행해 주세요.');
  if (agreements.length === 0) throw new Error('이전 단계로 돌아가 약관에 동의해 주세요.');

  const tokens = await completeSignup({
    signupToken: signupSession.signupToken,
    deviceId: signupSession.deviceId,
    agreements,
    nickname: profile.nickname.trim(),
    birthDate: profile.birthDate.split(/\s*\.\s*/).join('-'),
    gender: profile.gender === 'female' ? 'FEMALE' : profile.gender === 'male' ? 'MALE' : null,
  });
  useAuthStore.getState().setTokens(tokens, signupSession.deviceId, signupSession.provider);
  setSignupSession(null);
}
