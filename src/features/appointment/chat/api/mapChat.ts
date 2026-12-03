import type {
  AppointmentResponse,
  AppointmentStatus,
  ConfirmationResponse,
} from '@/features/completion/review';
import type { CompletionState } from '@/features/completion/review/types';

import type { OutboxItem } from '../store/useOutboxStore';
import type {
  Appointment,
  ChatMessage,
  ChatRoomDetail,
  ChatRoomSummary,
  ExchangeItem,
  ExchangeStatus,
  ProposalState,
} from '../types';
import type {
  CardType,
  ChatPostStatus,
  ChatRoomResponse,
  ChatRoomSummaryResponse,
  InputDisabledReason,
  MessageResponse,
  SystemMessageContent,
} from './chatApi';
import type { ExchangeResponse, OfferedItemResponse, PostSummaryResponse } from './exchangeApi';

// 서버 응답 → 화면 타입. 화면은 목업과 같은 모양(ChatRoomSummary · ChatRoomDetail)을 그대로 쓴다.

const INPUT_DISABLED_MESSAGE: Record<InputDisabledReason, string> = {
  OTHER_EXCHANGE_COMPLETED: '다른 사람과 교환이 완료되어 대화할 수 없어요',
  COUNTERPART_LEFT: '상대방이 대화방을 나갔어요',
  BLOCKED: '대화할 수 없는 상대에요',
  COUNTERPART_WITHDRAWN: '탈퇴한 사용자와는 대화할 수 없어요',
  COUNTERPART_RESTRICTED: '지금은 대화할 수 없는 상태에요',
  // TODO: Figma E5-5 는 'N월 N일까지' 를 함께 보여준다. CH-2 에는 해제 날짜가 없어 MB-2 restrictedUntil 이 오면 붙인다
  MEMBER_RESTRICTED: '이용이 제한되었어요',
};

const READ_ONLY_MESSAGE = '대화할 수 없는 채팅방이에요';

/** 입력창 대신 보여줄 안내. 앱이 모르는 이유가 와도 입력은 막는다 */
function toInputDisabledMessage({ inputDisabledReason, status }: ChatRoomResponse) {
  if (inputDisabledReason) {
    return INPUT_DISABLED_MESSAGE[inputDisabledReason] ?? READ_ONLY_MESSAGE;
  }
  return status === 'READ_ONLY' ? READ_ONLY_MESSAGE : null;
}

/** 화면에 따로 그릴 카드가 없는 카드 메시지는 안내 문구로 보여준다 */
const CARD_NOTICE: Partial<Record<CardType, string>> = {
  EXCHANGE_COMPLETED: '교환이 완료됐어요',
  APPOINTMENT_CHANGE: '약속 변경을 요청했어요',
  CANCELLATION_REQUEST: '약속 취소를 요청했어요',
};

/** A-2 로 내용을 다시 읽어야 하는 카드 (targetId = appointmentId) */
const APPOINTMENT_CARDS: CardType[] = [
  'APPOINTMENT_PROPOSAL',
  'APPOINTMENT_CONFIRMED',
  'EXCHANGE_CONFIRMATION',
];

export function toExchangeStatus(
  status: ChatPostStatus,
  badge?: 'RESERVED' | 'COMPLETED' | null,
): ExchangeStatus {
  if (badge === 'COMPLETED' || status === 'COMPLETED') return 'completed';
  if (badge === 'RESERVED' || status === 'RESERVED') return 'reserved';
  if (status === 'DELETED') return 'deleted';
  return 'available';
}

export function toChatRoomSummary(room: ChatRoomSummaryResponse): ChatRoomSummary {
  return {
    id: String(room.chatRoomId),
    nickname: room.counterpart.nickname,
    thumbnailUrl: room.post.thumbnailUrl ?? undefined,
    lastMessage: room.counterpart.left ? '상대가 나갔어요' : (room.lastMessage?.preview ?? ''),
    lastMessageAt: room.lastMessage?.sentAt ?? '',
    unreadCount: room.unreadCount,
    muted: !room.notificationEnabled,
    status: toExchangeStatus(room.post.status, room.badge),
  };
}

function toOfferedItem(item: OfferedItemResponse): ExchangeItem {
  if (item.type === 'NEW') {
    return {
      id: String(item.id),
      hasOfferDetails: item.availability !== 'DELETED',
      name: item.name ?? '',
      condition: item.opened ? 'opened' : 'sealed',
      imageUrl: item.imageUrls?.[0],
    };
  }
  return {
    id: String(item.id),
    postId: item.post?.status === 'DELETED' ? undefined : item.post?.id,
    name: item.post?.title ?? '삭제된 교환글',
    imageUrl: item.post?.thumbnailUrl ?? undefined,
  };
}

/** 우사기 키링 외 3개 */
function offerSummary(items: ExchangeItem[]) {
  if (items.length === 0) return '';
  return items.length === 1 ? items[0].name : `${items[0].name} 외 ${items.length - 1}개`;
}

/** requestItems: 약속의 물건에는 개봉 여부가 없어서 같은 첨부 아이템에서 가져온다 */
export function toAppointment(
  appointment: AppointmentResponse,
  requestItems: ExchangeItem[],
): Appointment {
  return {
    meetAt: appointment.scheduledAt ?? appointment.confirmedAt ?? appointment.createdAt,
    place: appointment.place?.name ?? '',
    items: appointment.items.map((item) => ({
      id: String(item.offeredItemId),
      name: item.name,
      condition: requestItems.find(({ id }) => id === String(item.offeredItemId))?.condition,
      imageUrl: item.thumbnailUrl ?? undefined,
    })),
    isNow: appointment.timeType === 'NOW',
  };
}

function toProposalState(status: AppointmentStatus): ProposalState {
  if (status === 'PROPOSED') return 'pending';
  if (status === 'CONFIRMED' || status === 'COMPLETED' || status === 'NOT_MET') return 'accepted';
  if (status === 'REJECTED') return 'rejected';
  if (status === 'CANCELED') return 'canceled';
  // WITHDRAWN · EXPIRED · AUTO_REJECTED (다른 제안이 수락돼 자동으로 취소된 제안)
  return 'withdrawn';
}

function toCompletionState(confirmation: ConfirmationResponse | null): CompletionState {
  if (confirmation?.result === 'COMPLETED') return 'completed';
  if (confirmation?.result === 'NOT_MET') return 'cancelled';
  return 'asking';
}

/** 메시지 중 A-2 로 다시 읽어야 하는 약속 ID */
export function appointmentIdsOf(messages: MessageResponse[]) {
  const ids = new Set<number>();
  for (const message of messages) {
    if (message.type === 'CARD' && APPOINTMENT_CARDS.includes(message.content.cardType)) {
      ids.add(message.content.targetId);
    }
  }
  return [...ids];
}

/** 아직 저장되지 않은 내 메시지 → 말풍선. 서버에 이미 있는 메시지는 뺀다 */
export function toOutboxMessages(items: OutboxItem[], messages: MessageResponse[]): ChatMessage[] {
  const savedIds = new Set(messages.map((message) => message.clientMessageId));
  return items
    .filter(({ id }) => !savedIds.has(id))
    .flatMap(({ id, sentAt, failed, content }): ChatMessage[] => {
      const base = { sentAt, sender: 'me' as const };
      if (content.type === 'text') {
        const outbox = { id, failed, showActions: true };
        return [{ ...base, id, outbox, type: 'text', text: content.text }];
      }
      return content.uris.map((uri, index) => ({
        ...base,
        id: `${id}-${index}`,
        outbox: { id, failed, showActions: index === content.uris.length - 1 },
        type: 'image',
        uri,
      }));
    });
}

type Sender = ChatMessage['sender'];
type PostCard =
  | { type: 'postUpdated'; sender: Sender; text: string; postId?: number }
  | { type: 'postDeleted'; sender: Sender };

/**
 * 게시글 수정 · 삭제 시스템 메시지 → 카드 (E-2-7 ~ E-2-9). 다른 시스템 메시지면 null.
 * 시스템 메시지에는 보낸 사람이 없어서 글 주인으로 본다: TARGET 은 요청받은 글, ATTACHED 는 요청자가 첨부한 글
 */
function toPostCard(
  { code, text, link }: SystemMessageContent,
  { post: target, owner, requester, offeredItems }: ExchangeResponse,
  senderOf: (userId: number) => Sender,
): PostCard | null {
  if (code === 'TARGET_POST_DELETED') {
    return { type: 'postDeleted', sender: senderOf(owner.userId) };
  }

  let post: PostSummaryResponse | null | undefined;
  if (code === 'TARGET_POST_UPDATED') {
    post = target;
  } else if (code === 'ATTACHED_POST_UPDATED' && link?.type === 'POST') {
    post = offeredItems.find((item) => item.post?.id === link.id)?.post;
  }
  if (!post) return null;

  const sender = senderOf(code === 'TARGET_POST_UPDATED' ? owner.userId : requester.userId);
  const message = `‘${post.title}’ 게시글을 수정했어요`;
  return {
    type: 'postUpdated',
    sender,
    // 나중에 삭제돼 제목을 모르면 서버 문구를 쓴다
    text: !post.title ? text : sender === 'me' ? message : `상대방이 ${message}`,
    postId: post.status === 'DELETED' ? undefined : post.id,
  };
}

type RoomSources = {
  room: ChatRoomResponse;
  messages: MessageResponse[];
  exchange?: ExchangeResponse;
  /** A-3 현재 유효한 약속 */
  current?: AppointmentResponse | null;
  /** 카드의 약속 (A-2). 아직 못 읽은 카드는 그리지 않는다 */
  appointments: Map<number, AppointmentResponse>;
};

export function toChatRoomDetail({
  room,
  messages,
  exchange,
  current,
  appointments,
}: RoomSources): ChatRoomDetail {
  const partnerId = room.counterpart.userId;
  const senderOf = (userId: number): Sender => (userId === partnerId ? 'other' : 'me');
  const requestItems = exchange?.offeredItems.map(toOfferedItem) ?? [];

  // 오래된 것부터. 같은 약속의 제안 카드가 있으면 확정 카드는 따로 그리지 않는다 (제안 카드가 '약속 확정' 으로 바뀐다)
  const ordered = [...messages].sort((a, b) => a.messageId - b.messageId);
  const proposalIds = new Set(
    ordered.flatMap((message) =>
      message.type === 'CARD' && message.content.cardType === 'APPOINTMENT_PROPOSAL'
        ? [message.content.targetId]
        : [],
    ),
  );

  const chat: ChatMessage[] = ordered.flatMap((message): ChatMessage[] => {
    const id = String(message.messageId);
    const sentAt = message.sentAt;
    switch (message.type) {
      case 'TEXT':
        return [
          {
            id,
            sentAt,
            sender: senderOf(message.senderUserId),
            type: 'text',
            text: message.content.text,
          },
        ];
      case 'IMAGE':
        return message.content.imageUrls.map((uri, index) => ({
          id: `${id}-${index}`,
          sentAt,
          sender: senderOf(message.senderUserId),
          type: 'image' as const,
          uri,
        }));
      case 'PLACE':
        return [
          {
            id,
            sentAt,
            sender: senderOf(message.senderUserId),
            type: 'text',
            text: `장소: ${message.content.name}`,
          },
        ];
      case 'SYSTEM': {
        const postCard = exchange ? toPostCard(message.content, exchange, senderOf) : null;
        if (postCard) return [{ id, sentAt, ...postCard }];
        return [
          {
            id,
            sentAt,
            sender: 'other',
            type: 'system',
            text: message.content.text,
            boxed: message.content.code === 'COUNTERPART_LEFT',
          },
        ];
      }
      case 'CARD': {
        const { cardType, targetId } = message.content;
        if (cardType === 'EXCHANGE_ITEMS') {
          if (!exchange) return [];
          return [
            {
              id,
              sentAt,
              sender: senderOf(exchange.requester.userId),
              type: 'request',
              items: requestItems,
            },
          ];
        }
        const notice = CARD_NOTICE[cardType];
        if (notice) return [{ id, sentAt, sender: 'other', type: 'system', text: notice }];
        const appointment = appointments.get(targetId);
        if (!appointment) return [];
        if (cardType === 'EXCHANGE_CONFIRMATION') {
          return [
            {
              id,
              sentAt,
              sender: 'other',
              type: 'completion',
              appointment: toAppointment(appointment, requestItems),
              state: toCompletionState(appointment.confirmation),
              appointmentId: targetId,
            },
          ];
        }
        if (cardType === 'APPOINTMENT_CONFIRMED' && proposalIds.has(targetId)) return [];
        return [
          {
            id,
            sentAt,
            sender: senderOf(appointment.proposerUserId),
            type: 'proposal',
            appointment: toAppointment(appointment, requestItems),
            state:
              cardType === 'APPOINTMENT_CONFIRMED' && appointment.status !== 'CANCELED'
                ? 'accepted'
                : toProposalState(appointment.status),
            appointmentId: targetId,
          },
        ];
      }
      default:
        return [];
    }
  });

  return {
    id: String(room.chatRoomId),
    partner: {
      nickname: room.counterpart.nickname,
      exchangeCount: room.counterpart.completedCount,
    },
    post: {
      id: exchange && exchange.post.status !== 'DELETED' ? exchange.post.id : undefined,
      // E-2-9 설명: 글이 삭제되면 상단 카드에 "삭제된 게시글이에요"
      title:
        exchange?.post.status === 'DELETED' ? '삭제된 게시글이에요' : (exchange?.post.title ?? ''),
      thumbnailUrl: exchange?.post.thumbnailUrl ?? undefined,
      offerSummary: offerSummary(requestItems),
      status: exchange ? toExchangeStatus(exchange.post.status) : 'available',
      place: '',
    },
    requestItems,
    messages: chat,
    appointment: current?.status === 'CONFIRMED' ? toAppointment(current, requestItems) : null,
    remote: {
      chatRoomId: room.chatRoomId,
      exchangeId: room.exchangeId,
      notificationEnabled: room.notificationEnabled,
      leaveImpact: room.leaveImpact,
      appointmentButton: exchange?.appointmentButton ?? 'PROPOSE_DISABLED',
      inputDisabledMessage: toInputDisabledMessage(room),
    },
  };
}
