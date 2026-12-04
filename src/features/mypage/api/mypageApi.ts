import type { ChatRoomSummaryResponse, CursorPage } from '@/features/appointment/chat/api/chatApi';
import type { OfferedItemResponse } from '@/features/appointment/chat/api/exchangeApi';
import { apiData } from '@/shared/api/client';

// Swagger user: MB-2 내 정보 · MB-3 닉네임 수정 · MB-5 탈퇴 전 안내 · MB-6 회원 탈퇴 · MB-7 마케팅 수신
//               MB-8 노쇼 기록 · BL-2 차단 목록 · BL-3 차단 해제
// Swagger post: PO-13 내 게시글 목록 · 탭별 개수
// Swagger chat: 게시글별 받은 요청 채팅 목록
// Swagger exchange: G-02-3 교환 완료로 바꾸기 · 후보 조회
// Swagger notification: NT-5 알림 설정 조회 · NT-6 알림 설정 변경

/** 매너 지표 구간. 서버가 점수로 정해서 준다 */
export type MannerTier = 'PRO_COLLECTOR' | 'GOODS_HUNTER' | 'TRAINEE';

/** MB-2 내 정보. 노쇼 · 경고 · 이용 제한은 서버 구현 전이라 지금은 null 이 온다 */
export type MyInfoResponse = {
  userId: number;
  nickname: string;
  birthDate: string;
  gender: 'MALE' | 'FEMALE' | null;
  /** 교환 완료 횟수. 0이면 '첫 교환을 기다리고 있어요' */
  completedCount: number;
  /** 다음 닉네임 변경 가능 시각. null 이면 지금 변경 가능 */
  nicknameChangeableAt: string | null;
  marketingAgreed: boolean;
  createdAt: string;
  /** 매너 지표 점수 · 구간. 교환 0회면 둘 다 null */
  mannerScore: number | null;
  mannerTier: MannerTier | null;
  noShow: { confirmedCount: number; pendingCount: number } | null;
  /** 위반 경고 횟수 */
  warningCount: number | null;
  /** 이용 제한 해제 일시. 제한 중이 아니면 null */
  restrictedUntil: string | null;
};

/** MB-3 닉네임 수정 결과 */
export type NicknameUpdateResponse = {
  nickname: string;
  /** 다음 변경 가능 시각 (지금 + 30일) */
  nicknameChangeableAt: string;
};

/** NT-5 · NT-6 알림 종류. 마이페이지 알림 설정은 교환 요청 · 채팅 · 약속 · 마케팅만 보여준다 */
export type NotificationType =
  | 'EXCHANGE_REQUEST'
  | 'CHAT'
  | 'APPOINTMENT'
  | 'WISHLIST_KEYWORD'
  | 'NOW_EXCHANGE_REPEAT'
  | 'MARKETING';

export type NotificationSetting = {
  type: NotificationType;
  enabled: boolean;
  changedAt: string | null;
};

/** MB-5 탈퇴 전 안내 */
export type WithdrawalNoticeResponse = {
  /** 진행 중인 교환(확정 약속) 수. 0이면 안내 문구 없음 */
  inProgressExchangeCount: number;
};

/** MB-6 떠나는 이유 */
export type WithdrawalReason =
  'NO_WANTED_GOODS' | 'HARD_TO_FIND_PARTNER' | 'INCONVENIENT' | 'OTHER';

export type BlockedMemberResponse = {
  userId: number;
  nickname: string;
  blockedAt: string;
};

/** MB-8 노쇼 기록. PENDING 확인 중 · CONFIRMED 인정 · DISMISSED 인정되지 않음 */
export type NoShowResponse = {
  noShowId: number;
  /** 약속 일시 */
  scheduledAt: string;
  placeName: string;
  /** 탈퇴한 회원이면 '탈퇴한 사용자' */
  counterpartNickname: string;
  status: 'PENDING' | 'CONFIRMED' | 'DISMISSED';
};

/** PO-13 내 게시글 탭 */
export type MyPostStatus = 'AVAILABLE' | 'RESERVED' | 'COMPLETED';

/** PO-13 내 게시글 */
export type MyPostResponse = {
  id: number;
  thumbnailUrl: string | null;
  title: string;
  regionName: string;
  status: MyPostStatus | 'DELETED';
  /** 교환 가능이고 종료 시각 전이면 true */
  nowExchange: boolean;
  nowExchangeEndsAt: string | null;
  wantedItem: string | null;
  createdAt: string;
};

export type MyPostCounts = { available: number; reserved: number; completed: number };

/** MB-2 내 정보 */
export function getMyInfo() {
  return apiData<MyInfoResponse>({ method: 'GET', url: '/v1/members/me' });
}

/** MB-3 닉네임 수정. 30일에 한 번 (가입 직후 1회는 바로 가능) */
export function updateNickname(nickname: string) {
  return apiData<NicknameUpdateResponse>({
    method: 'PATCH',
    url: '/v1/members/me/nickname',
    data: { nickname: nickname.trim() },
  });
}

/** NT-5 알림 설정 조회. 꺼도 앱 안 알림 목록에는 쌓이고 푸시만 안 보낸다 */
export function getNotificationSettings() {
  return apiData<{ settings: NotificationSetting[] }>({
    method: 'GET',
    url: '/v1/members/me/notification-settings',
  });
}

/** NT-6 알림 설정 변경. 누르면 바로 저장. MARKETING 은 MB-7 과 같은 값 */
export function updateNotificationSetting(type: NotificationType, enabled: boolean) {
  return apiData<NotificationSetting>({
    method: 'PATCH',
    url: '/v1/members/me/notification-settings',
    data: { type, enabled },
  });
}

/** MB-7 마케팅 정보 수신 동의 변경 */
export function updateMarketingConsent(agreed: boolean) {
  return apiData<{ agreed: boolean; changedAt: string }>({
    method: 'PUT',
    url: '/v1/members/me/marketing-consent',
    data: { agreed },
  });
}

/** MB-5 탈퇴 화면에 들어올 때. 진행 중인 교환이 있어도 탈퇴는 막지 않는다 */
export function getWithdrawalNotice() {
  return apiData<WithdrawalNoticeResponse>({
    method: 'GET',
    url: '/v1/members/me/withdrawal-notice',
  });
}

/** MB-6 회원 탈퇴 */
export function withdraw(reason: WithdrawalReason | null) {
  return apiData<unknown>({ method: 'DELETE', url: '/v1/members/me', data: { reason } });
}

/** MB-8 내 노쇼 기록 */
export function getNoShows(size = 50) {
  return apiData<CursorPage<NoShowResponse>>({
    method: 'GET',
    url: '/v1/members/me/no-shows',
    params: { size },
  });
}

/** PO-13 내 게시글 목록 (탭별 · 최신순) */
export function getMyPosts(status: MyPostStatus, cursor?: string) {
  return apiData<CursorPage<MyPostResponse>>({
    method: 'GET',
    url: '/v1/members/me/posts',
    params: { status, cursor, size: 20 },
  });
}

/** PO-13 내 게시글 탭별 개수 */
export function getMyPostCounts() {
  return apiData<MyPostCounts>({ method: 'GET', url: '/v1/members/me/posts/counts' });
}

/** 내 게시글로 받은 요청 채팅방. 요청한 사람이 나간 방은 빠진다 */
export function getPostChatRooms(postId: number, cursor?: string, size = 20) {
  return apiData<CursorPage<ChatRoomSummaryResponse>>({
    method: 'GET',
    url: `/v1/posts/${postId}/chat-rooms`,
    params: { cursor, size },
  });
}

/** G-02-3 교환 완료로 바꾸기 후보. 이 글에 요청한 교환 중 요청자가 채팅방에 남아 있는 것 */
export type ManualCompletionCandidateResponse = {
  exchangeId: number;
  requesterId: number;
  requesterNickname: string;
  /** 요청 당시 첨부한 제품 */
  offeredItems: OfferedItemResponse[];
};

/** G-02-3 교환 완료로 바꾸기 후보 조회. 없으면 빈 배열 */
export function getManualCompletionCandidates(postId: number) {
  return apiData<ManualCompletionCandidateResponse[]>({
    method: 'GET',
    url: `/v1/exchanges/posts/${postId}/manual-completion-candidates`,
  });
}

/** G-02-3 약속 없이 교환한 글을 고른 교환과 완료 처리. 같은 글의 진행 중인 약속 제안은 서버가 취소한다 */
export function completeExchangeManually(postId: number, exchangeId: number) {
  return apiData<{ exchangeId: number }>({
    method: 'POST',
    url: `/v1/exchanges/posts/${postId}/manual-completion`,
    data: { exchangeId },
  });
}

/** BL-2 차단 목록 (최근 차단 순) */
export function getBlockedMembers(size = 50) {
  return apiData<CursorPage<BlockedMemberResponse>>({
    method: 'GET',
    url: '/v1/members/me/blocks',
    params: { size },
  });
}

/** BL-3 차단 해제 */
export function unblockMember(userId: number) {
  return apiData<unknown>({ method: 'DELETE', url: `/v1/members/me/blocks/${userId}` });
}
