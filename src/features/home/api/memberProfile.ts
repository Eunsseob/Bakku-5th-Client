import { isAxiosError } from 'axios';

import { apiRequest, type ApiResponse } from '@/shared/api/client';

type MemberProfile = {
  userId: number;
  nickname: string;
  completedCount: number;
  isMe: boolean;
  mannerTier: string | null;
};

export class MemberProfileUnavailableError extends Error {}

function getUnavailableMessage(code?: string) {
  switch (code) {
    case 'MEMBER_201':
      return '회원을 찾을 수 없어요.';
    case 'MEMBER_202':
      return '이 회원의 프로필은 더 이상 볼 수 없어요.';
    case 'MEMBER_203':
      return '차단 관계로 이 회원의 프로필을 볼 수 없어요.';
  }
}

export async function getMemberProfile(userId: string, signal?: AbortSignal) {
  const { data } = await apiRequest<ApiResponse<MemberProfile>>({
    method: 'GET',
    url: `/v1/members/${encodeURIComponent(userId)}`,
    signal,
  }).catch((error: unknown) => {
    const message = isAxiosError<ApiResponse<unknown>>(error)
      ? getUnavailableMessage(error.response?.data?.code)
      : undefined;
    if (message) throw new MemberProfileUnavailableError(message);
    throw error;
  });
  if (!data?.success || !data.data) {
    const message = getUnavailableMessage(data?.code);
    if (message) throw new MemberProfileUnavailableError(message);
    throw new Error('게시자 프로필을 불러오지 못했어요.');
  }
  return data.data;
}
