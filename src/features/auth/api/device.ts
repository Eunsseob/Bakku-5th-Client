import { apiData } from '@/shared/api/client';

// Swagger user: DV-1 푸시 토큰 등록 · 갱신
// 로그인 · 가입 직후, 앱 실행 때, 푸시 토큰이 바뀌었을 때 부른다.
// 실패해도 사용자에게 알리지 않고 다음 실행 때 다시 부른다.
// TODO: FCM 토큰을 받는 라이브러리(Firebase 설정 파일 필요)가 붙으면 로그인 직후 · 앱 실행 때 호출한다

export type DeviceRequest = {
  /** 앱 설치 단위 ID (최대 100자). 처음 실행 때 만든 UUID 를 기기에 저장해서 쓴다 */
  deviceId: string;
  /** FCM 토큰 (최대 512자) */
  pushToken: string;
  platform: 'IOS' | 'ANDROID';
  /** 앱 버전 (최대 20자). 선택 */
  appVersion?: string | null;
};

/** DV-1 푸시 토큰 등록 · 갱신. 같은 푸시 토큰이 다른 회원에게 있으면 서버가 그쪽을 지운다 */
export function registerDevice(body: DeviceRequest) {
  return apiData<unknown>({ method: 'PUT', url: '/v1/members/me/devices', data: body });
}
