import { apiData } from '@/shared/api/client';

export type Agreement = { termsType: string; version: string; agreed: boolean };

type Term = {
  termsType: string;
  version: string;
  title: string;
  signupConsent: 'REQUIRED' | 'OPTIONAL' | 'NONE';
  url: string | null;
};

/**
 * 공개 약관 문서 (노션). 서버 url 을 쓸 수 없을 때만 연다.
 * 지금 서버는 'https://{도메인}/terms/...' 처럼 도메인이 비어 있는 주소를 준다.
 */
const FALLBACK_URLS: Record<string, string> = {
  SERVICE: 'https://checker-talon-55e.notion.site/426f389681bb80099d26d44ec8b1f98f',
  PRIVACY_POLICY: 'https://checker-talon-55e.notion.site/426f389681bb80fd9dbaf2885d323ef4',
  MARKETING: 'https://checker-talon-55e.notion.site/426f389681bb80b090fce80ecd696bd6',
};

/** 약관 본문 주소. 서버 url 이 먼저고, 열 수 없는 값이면 공개 문서. 둘 다 없으면 null */
export function termsUrl(termsType: string, serverUrl?: string | null) {
  if (serverUrl && /^https?:\/\//i.test(serverUrl) && !/[{}]/.test(serverUrl)) return serverUrl;
  return FALLBACK_URLS[termsType] ?? null;
}

export async function getTerms(signal?: AbortSignal) {
  const data = await apiData<{ content: Term[] }>(
    { method: 'GET', url: '/v1/terms', signal },
    { auth: false },
  );
  if (!Array.isArray(data?.content)) throw new Error('약관 목록을 불러오지 못했어요.');
  return data.content;
}
