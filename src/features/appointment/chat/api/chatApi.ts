import { apiData } from '@/shared/api/client';

// Swagger chat: CH-1 ~ CH-7

/** 커서 기반 목록 */
export type CursorPage<T> = {
  content: T[];
  /** 다음 페이지 커서. 마지막이면 null */
  nextCursor: string | null;
  hasNext: boolean;
};

/** CH-1 채팅 목록 */
export type ChatRoomPage = CursorPage<ChatRoomSummaryResponse> & {
  /** 안 읽은 메시지 수 합계 (채팅 탭 배지). 필터 · 페이지와 상관없이 전체 기준 */
  totalUnreadCount: number;
};

export type ChatPostStatus = 'AVAILABLE' | 'RESERVED' | 'COMPLETED' | 'DELETED';

/** CH-1 채팅 목록 항목 */
export type ChatRoomSummaryResponse = {
  chatRoomId: number;
  exchangeId: number;
  counterpart: {
    userId: number;
    nickname: string;
    /** 상대가 나간 방이면 true → "상대가 나갔어요" */
    left: boolean;
  };
  post: { id: number; thumbnailUrl: string | null; status: ChatPostStatus };
  /** 방 배지. 없으면 null */
  badge: 'RESERVED' | 'COMPLETED' | null;
  /** 마지막 메시지. 메시지가 없으면 null */
  lastMessage: { messageId: number; preview: string; sentAt: string } | null;
  unreadCount: number;
  notificationEnabled: boolean;
};

export type InputDisabledReason =
  | 'OTHER_EXCHANGE_COMPLETED'
  | 'COUNTERPART_LEFT'
  | 'BLOCKED'
  | 'COUNTERPART_WITHDRAWN'
  | 'COUNTERPART_RESTRICTED'
  | 'MEMBER_RESTRICTED';

/** 나가기 확인 팝업 종류. COMPLETE_EXCHANGE: 교환 확인 중이라 나가면 교환 완료로 처리된다 */
export type LeaveImpact =
  'NONE' | 'UNILATERAL_CANCEL' | 'UNILATERAL_CANCEL_IMMINENT' | 'COMPLETE_EXCHANGE';

/** CH-2 채팅방 상세 */
export type ChatRoomResponse = {
  chatRoomId: number;
  /** 상단 교환 카드는 Exchange API E-2, A-3 으로 조회 */
  exchangeId: number;
  status: 'OPEN' | 'READ_ONLY';
  /** 입력창 대신 보여줄 안내. 입력 가능하면 null */
  inputDisabledReason: InputDisabledReason | null;
  counterpart: { userId: number; nickname: string; completedCount: number; left: boolean };
  notificationEnabled: boolean;
  leaveImpact: LeaveImpact;
  myLastReadMessageId: number | null;
};

export type MessageType = 'TEXT' | 'IMAGE' | 'PLACE' | 'SYSTEM' | 'CARD';

export type CardType =
  | 'EXCHANGE_ITEMS'
  | 'APPOINTMENT_PROPOSAL'
  | 'APPOINTMENT_CONFIRMED'
  | 'APPOINTMENT_CHANGE'
  | 'CANCELLATION_REQUEST'
  | 'EXCHANGE_CONFIRMATION'
  | 'EXCHANGE_COMPLETED';

export type TextMessageContent = { text: string; externalTradeDetected: boolean };
export type ImageMessageContent = { imageUrls: string[] };
export type PlaceMessageContent = {
  name: string;
  address: string | null;
  lat: number;
  lng: number;
};
export type SystemMessageContent = {
  code: string;
  /** 서버가 만든 문구 */
  text: string;
  link: { type: 'POST' | 'EXCHANGE_ITEM'; id: number } | null;
};
/** 카드 상태는 targetId 로 Exchange API 를 다시 조회한다 */
export type CardMessageContent = {
  cardType: CardType;
  /** cardType 에 따라 exchangeId · appointmentId · changeId · cancellationId */
  targetId: number;
};

type MessageBase = {
  /** 방 안에서 시간순 증가 */
  messageId: number;
  chatRoomId: number;
  clientMessageId: string | null;
  sentAt: string;
};

/** 메시지. 시스템 · 카드 메시지는 senderUserId 가 null */
export type MessageResponse =
  | (MessageBase & { type: 'TEXT'; senderUserId: number; content: TextMessageContent })
  | (MessageBase & { type: 'IMAGE'; senderUserId: number; content: ImageMessageContent })
  | (MessageBase & { type: 'PLACE'; senderUserId: number; content: PlaceMessageContent })
  | (MessageBase & { type: 'SYSTEM'; senderUserId: null; content: SystemMessageContent })
  | (MessageBase & { type: 'CARD'; senderUserId: null; content: CardMessageContent });

export type LeaveChatRoomResponse = {
  chatRoomId: number;
  /** 확정 약속이 일방 취소되었는지 */
  appointmentCanceled: boolean;
  /** 임박 취소로 매너 지표에 반영되었는지 */
  penaltyApplied: boolean;
};

const roomUrl = (chatRoomId: number) => `/v1/chat-rooms/${chatRoomId}`;

/** CH-1 채팅 목록 (최근 메시지 시각 내림차순). status · direction 은 함께 적용되고, 생략하면 전체 */
export function getChatRooms(
  params: {
    status?: 'RESERVED' | 'COMPLETED';
    direction?: 'RECEIVED' | 'SENT';
    cursor?: string;
    size?: number;
  } = {},
) {
  return apiData<ChatRoomPage>({
    method: 'GET',
    url: '/v1/members/me/chat-rooms',
    params,
  });
}

/** CH-2 채팅방 상세 */
export function getChatRoom(chatRoomId: number) {
  return apiData<ChatRoomResponse>({ method: 'GET', url: roomUrl(chatRoomId) });
}

/** CH-3 메시지 목록. cursor 는 더 오래된 메시지(최신순), after 는 이 ID 이후만 */
export function getMessages(
  chatRoomId: number,
  params: { cursor?: string; size?: number; after?: number } = {},
) {
  return apiData<CursorPage<MessageResponse>>({
    method: 'GET',
    url: `${roomUrl(chatRoomId)}/messages`,
    params,
  });
}

// CH-4 보내기 · CH-5 읽음은 지금 소켓(socket/chatSocket)으로 한다. 서버 가이드: STOMP 와 함께 쓰지 않는다.
// 아래 REST 함수는 Swagger 명세를 맞춰 둔 것으로, 소켓을 쓸 수 없는 경우에만 쓴다.

/** CH-4 본문. clientMessageId 는 UUID v7, 같은 값으로 다시 보내면 기존 메시지를 돌려준다(멱등) */
export type SendMessageRequest =
  | { clientMessageId: string; type: 'TEXT'; text: string }
  | { clientMessageId: string; type: 'IMAGE'; imageKeys: string[] }
  | {
      clientMessageId: string;
      type: 'PLACE';
      place: { name: string; address?: string; lat: number; lng: number };
    };

/** CH-5 결과 */
export type ReadMessagesResponse = {
  chatRoomId: number;
  /** 저장된 읽음 위치 (요청값보다 클 수 있다) */
  lastReadMessageId: number;
  /** 갱신 후 안 읽은 수 */
  unreadCount: number;
};

/** CH-4 메시지 보내기 (REST). 텍스트 1~1,000자 · 사진 1~5장. SYSTEM · CARD 는 보낼 수 없다 */
export function sendMessage(chatRoomId: number, body: SendMessageRequest) {
  return apiData<MessageResponse>({
    method: 'POST',
    url: `${roomUrl(chatRoomId)}/messages`,
    data: body,
  });
}

/** CH-5 읽음 처리 (REST). 저장된 값보다 작은 ID 는 무시된다 */
export function markMessagesRead(chatRoomId: number, lastReadMessageId: number) {
  return apiData<ReadMessagesResponse>({
    method: 'POST',
    url: `${roomUrl(chatRoomId)}/read`,
    data: { lastReadMessageId },
  });
}

/** CH-6 이 방 알림 끄기 · 켜기 */
export function updateRoomNotification(chatRoomId: number, enabled: boolean) {
  return apiData<ChatRoomResponse>({
    method: 'PUT',
    url: `${roomUrl(chatRoomId)}/notification`,
    data: { enabled },
  });
}

/** CH-7 채팅방 나가기. 나간 방에는 다시 들어올 수 없다 */
export function leaveChatRoom(chatRoomId: number) {
  return apiData<LeaveChatRoomResponse>({ method: 'POST', url: `${roomUrl(chatRoomId)}/leave` });
}

export type ReportReasonCode =
  'SALES_INDUCEMENT' | 'EXTERNAL_TRADE' | 'INAPPROPRIATE_CONTENT' | 'FRAUD' | 'OTHER';

/** Swagger user RP-1 채팅방 신고. 같은 방은 한 번만 신고할 수 있다. detail 은 OTHER 일 때만 (1~300자) */
export function reportChatRoom(
  chatRoomId: number,
  reason: ReportReasonCode,
  detail: string | null,
) {
  return apiData<{ reportId: number }>({
    method: 'POST',
    url: '/v1/reports',
    data: { targetType: 'CHAT_ROOM', targetId: chatRoomId, reason, detail },
  });
}

/**
 * Swagger user BL-1 차단. 서로의 글 · 채팅이 보이지 않고 예약중인 약속은 자동 취소된다.
 * 이미 차단한 회원이면 200 으로 기존 차단을 돌려준다.
 */
export function blockMember(userId: number) {
  return apiData<unknown>({ method: 'POST', url: '/v1/members/me/blocks', data: { userId } });
}

/** 게시글별 받은 요청 채팅 목록 (최근 메시지 시각 내림차순) */
export async function getPostChatRooms(postId: string, cursor?: string, signal?: AbortSignal) {
  const data = await apiData<CursorPage<ChatRoomSummaryResponse>>({
    method: 'GET',
    url: `/v1/posts/${encodeURIComponent(postId)}/chat-rooms`,
    params: { cursor, size: 20 },
    signal,
  });
  if (!Array.isArray(data?.content)) throw new Error('받은 교환 요청 목록을 확인할 수 없어요.');
  return data;
}
