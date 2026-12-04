import type {
  ChatRoomResponse,
  ChatRoomSummaryResponse,
  InputDisabledReason,
  LeaveImpact,
  MessageResponse,
  PlaceMessageContent,
} from '../api/chatApi';

// 채팅 WebSocket/STOMP 계약 (개발 서버 /asyncapi/index.html, 서버 docs/asyncapi/README.md)

type EventBase<Type extends string, Data> = {
  /** UUID v7. 같은 이벤트가 두 번 올 수 있어서 이 값으로 중복을 거른다 */
  eventId: string;
  type: Type;
  occurredAt: string;
  chatRoomId: number;
  data: Data;
};

/** /user/queue/chat-rooms/{chatRoomId} */
export type RoomEvent =
  | EventBase<'MESSAGE_CREATED', MessageResponse>
  /** CARD · SYSTEM 메시지 상태가 바뀌었다. 카드 상세는 REST 로 다시 읽는다 */
  | EventBase<'MESSAGE_UPDATED', MessageResponse>
  | EventBase<'READ_POSITION_UPDATED', { readerUserId: number; lastReadMessageId: number }>
  | EventBase<
      'ROOM_STATE_UPDATED',
      {
        status: ChatRoomResponse['status'];
        inputDisabledReason: InputDisabledReason | null;
        leaveImpact: LeaveImpact;
        notificationEnabled: boolean;
        reason: string;
      }
    >
  | EventBase<
      'COUNTERPART_STATUS_CHANGED',
      {
        counterpartUserId: number;
        status: 'ACTIVE' | 'LEFT' | 'WITHDRAWN' | 'RESTRICTED' | 'BLOCKED';
      }
    >;

/** /user/queue/chat-rooms (채팅 목록 · 탭 배지) */
export type UserChatEvent =
  /** 목록 행 전체 스냅샷. 부분 patch 를 조합하지 않고 그대로 바꾼다 */
  | EventBase<'ROOM_SUMMARY_UPDATED', ChatRoomSummaryResponse>
  | EventBase<'ROOM_REMOVED', { reason: 'MEMBER_LEFT' | 'BLOCKED_COUNTERPART' }>
  | EventBase<'TOTAL_UNREAD_COUNT_UPDATED', { totalUnreadCount: number }>;

/** /user/queue/chat-errors. SEND 명령 오류 (연결은 끊기지 않는다) */
export type ChatCommandError = {
  requestId: string;
  destination: string;
  code: string;
  status: number;
  message: string;
  /** true 여도 다시 보낼 때는 같은 requestId · clientMessageId 를 쓴다 */
  retryable: boolean;
  occurredAt: string;
  errors: { field: string; message: string }[];
};

/** /app/chat-rooms/{chatRoomId}/messages 본문 (requestId · clientMessageId 는 UUID v7) */
export type SendChatMessageCommand = { requestId: string; clientMessageId: string } & (
  | { type: 'TEXT'; text: string }
  | { type: 'IMAGE'; imageKeys: string[] }
  | { type: 'PLACE'; place: PlaceMessageContent }
);
