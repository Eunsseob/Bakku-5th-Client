import type { ChatRoomSummaryResponse, CursorPage } from '@/features/appointment/chat/api/chatApi';
import type { OfferedItemResponse } from '@/features/appointment/chat/api/exchangeApi';
import { apiData } from '@/shared/api/client';

// Swagger user: MB-2 내 정보 · MB-3 닉네임 수정 · MB-5 탈퇴 전 안내 · MB-6 회원 탈퇴 · MB-7 마케팅 수신
//               MB-8 노쇼 기록 · BL-2 차단 목록 · BL-3 차단 해제
// Swagger post: PO-13 내 게시글 목록 · 탭별 개수
// Swagger chat: 게시글별 받은 요청 채팅 목록
// Swagger exchange: G-02-3 교환 완료로 바꾸기 · 후보 조회 · G-04-1 교환 내역
// Swagger user: RP-1 신고하기 (교환 내역에서 상대 회원 신고)
// Swagger notification: NT-5 알림 설정 조회 · NT-6 알림 설정 변경

/** 매너 지표 구간. 서버가 점수로 정해서 준다 */
export type MannerTier = 'PRO_COLLECTOR' | 'GOODS_HUNTER' | 'TRAINEE';

/** MB-2 내 정보. 노쇼 · 경고 · 이용 제한은 서버 구현 전이라 지금은 null 이 온다 */
export type MyInfoResponse = {
  userId: number;
  nickname: string;
  birthDate: string;
  gender: 'MALE' | 'FEMALE' | null;
  /** 교환 완료 횟수. 0이면 내 프로필 초기 상태 (교환연습생 · 0점) */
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

/** G-04-1 결과. NOT_MET_OR_CANCELED: 못 함 · 취소 */
export type ExchangeHistoryResult = 'COMPLETED' | 'NOT_MET_OR_CANCELED';
export type ExchangeHistoryFilter = 'ALL' | ExchangeHistoryResult;

/** G-04-1 교환 내역 한 줄 */
export type ExchangeHistoryItemResponse = {
  exchangeId: number;
  /** 들어갈 수 있는 채팅방. 나갔거나 없으면 null */
  chatRoomId: number | null;
  chatRoomAvailable: boolean;
  /** 내 제품명 목록 */
  myItemNames: string[];
  /** 상대 제품명 */
  counterpartItemName: string;
  /** 상대가 탈퇴해도 null 이 아니다 */
  counterpartMemberId: number;
  /** 탈퇴했으면 '탈퇴한 사용자' */
  counterpartNickname: string;
  result: ExchangeHistoryResult;
  /** 완료는 교환 완료 시각, 못 함 · 취소는 대표 약속이 끝난 시각 */
  completedAt: string;
  /** 상대가 확인하지 않아 자동 완료된 건. COMPLETED 일 때만 true */
  autoCompleted: boolean;
};

export type ExchangeHistoryPageResponse = {
  items: ExchangeHistoryItemResponse[];
  nextCursor: string | null;
  hasNext: boolean;
};

/** G-04-1 교환 내역. 내가 게시했거나 요청한 끝난 교환을 최신순으로 20개씩 */
export function getExchangeHistory(result: ExchangeHistoryFilter, cursor?: string) {
  return apiData<ExchangeHistoryPageResponse>({
    method: 'GET',
    url: '/v1/exchanges/history',
    params: { result, cursor, size: 20 },
  });
}

/** RP-1 신고 사유. ITEM_PROBLEM 은 교환을 완료한 상대에게만 보여준다 */
export type MemberReportReason =
  | 'SALES_INDUCEMENT'
  | 'EXTERNAL_TRADE'
  | 'INAPPROPRIATE_CONTENT'
  | 'FRAUD'
  | 'ITEM_PROBLEM'
  | 'OTHER';

/** RP-1 회원 신고. 같은 대상은 한 번만 (REPORT_002). detail 은 OTHER 일 때만 (1~300자) */
export function reportMember(memberId: number, reason: MemberReportReason, detail: string | null) {
  return apiData<{ reportId: number }>({
    method: 'POST',
    url: '/v1/reports',
    data: { targetType: 'MEMBER', targetId: memberId, reason, detail },
  });
}
