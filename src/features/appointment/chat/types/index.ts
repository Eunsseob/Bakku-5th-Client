import type { CompletionState } from '@/features/completion/review/types';

import type { LeaveImpact } from '../api/chatApi';
import type { AppointmentButton } from '../api/exchangeApi';

/** 교환글 진행 상태. deleted: 삭제된 글 */
export type ExchangeStatus = 'available' | 'reserved' | 'completed' | 'deleted';

/** 채팅 목록의 상태 필터 (E-1). 없으면 전체 */
export type RoomStatusFilter = Extract<ExchangeStatus, 'reserved' | 'completed'>;

/** 물건 상태 */
export type ItemCondition = 'sealed' | 'opened';

/** 내가 보낸 요청인지, 받은 요청인지 */
export type RequestDirection = 'received' | 'sent';

export type ExchangeItem = {
  id: string;
  postId?: number;
  hasOfferDetails?: boolean;
  name: string;
  /** 서버의 POST(내 교환글) 아이템은 개봉 여부를 모른다 */
  condition?: ItemCondition;
  imageUrl?: string;
};

export type ChatRoomSummary = {
  id: string;
  nickname: string;
  thumbnailUrl?: string;
  lastMessage: string;
  /** ISO 시각 */
  lastMessageAt: string;
  unreadCount: number;
  /** 알림 끔 */
  muted: boolean;
  status: ExchangeStatus;
  /** 서버 목록(CH-1)에는 없다 */
  direction?: RequestDirection;
};

type MessageBase = {
  id: string;
  sender: 'me' | 'other';
  /** ISO 시각 */
  sentAt: string;
  /** 서버에 아직 저장되지 않은 내 메시지 */
  outbox?: {
    id: string;
    failed: boolean;
    /** [다시 보내기] [삭제] 를 붙일 말풍선. 사진 여러 장이면 마지막 사진에만 붙인다 */
    showActions: boolean;
  };
};

export type Appointment = {
  /** 만나는 시각 (ISO) */
  meetAt: string;
  place: string;
  items: ExchangeItem[];
  /** '지금 바로'로 잡은 약속 */
  isNow: boolean;
};

/** 약속 잡기(E-4-1)에서 고른 값. 서버 A-1 약속 제안 본문이 된다 */
export type AppointmentDraft = {
  /** 지금 바로 */
  isNow: boolean;
  /** 만나는 시각. 지금 바로면 보내는 시각 */
  meetAt: Date;
  place: { name: string; address?: string; lat: number; lng: number };
  /** 교환할 굿즈 (ExchangeItem.id) */
  itemIds: string[];
};

/**
 * 약속 제안 카드 상태 (BDS Chatbubble/reserve).
 * pending: 받는 쪽은 [제안 취소] [수락하기], 보낸 쪽은 [제안 취소]
 * accepted: 카드가 '약속 확정' 카드로 바뀐다
 * rejected: 거절된 제안 · withdrawn: 철회 · 만료 · 자동 취소된 제안 · canceled: 확정 뒤 취소된 약속 (누를 수 없는 버튼)
 */
export type ProposalState = 'pending' | 'accepted' | 'rejected' | 'withdrawn' | 'canceled';

export type ChatMessage =
  | (MessageBase & { type: 'text'; text: string })
  | (MessageBase & { type: 'image'; uri: string })
  | (MessageBase & { type: 'request'; items: ExchangeItem[] })
  /** 서버 시스템 메시지 (가운데 회색 안내). boxed: 상대가 나갔을 때처럼 회색 칸 안에 (E6-3) */
  | (MessageBase & { type: 'system'; text: string; boxed?: boolean })
  /** E-2-7 · E-2-8 게시글 수정 카드. sender: 수정한 사람. postId: 삭제된 글이면 없다 */
  | (MessageBase & { type: 'postUpdated'; text: string; postId?: number })
  /** E-2-9 게시글 삭제 카드. sender: 삭제한 사람 */
  | (MessageBase & { type: 'postDeleted' })
  | (MessageBase & {
      type: 'proposal';
      appointment: Appointment;
      state: ProposalState;
      /** 서버 약속 ID (CARD APPOINTMENT_PROPOSAL 의 targetId). 목업 방은 없다 */
      appointmentId?: number;
    })
  /** F-1 약속 시각이 지나면 오는 교환 완료 확인 카드 */
  | (MessageBase & {
      type: 'completion';
      appointment: Appointment;
      state: CompletionState;
      /** 서버 약속 ID (CARD EXCHANGE_CONFIRMATION 의 targetId). 목업 방은 없다 */
      appointmentId?: number;
      /** F1-2 합의 취소 뒤 취소사유를 남길 수 있는 기간(일). 서버가 아직 주지 않는다 */
      reasonDeadlineDays?: number;
    });

export type ChatRoomDetail = {
  id: string;
  partner: { nickname: string; exchangeCount: number };
  post: {
    postId?: number;
    /** 글 ID. 목업이거나 삭제된 글이면 없다 */
    id?: number;
    title: string;
    thumbnailUrl?: string;
    /** 내놓은 물건 요약 (예: 우사기 키링 외 3개) */
    offerSummary: string;
    status: ExchangeStatus;
    /** 교환글에 적힌 희망 장소 */
    place: string;
  };
  /** 이번 교환에서 오가는 물건 (약속 잡기의 교환할 물건 후보) */
  requestItems: ExchangeItem[];
  messages: ChatMessage[];
  /** 확정된 약속 (채팅방 상단 배너). 있으면 글은 예약중 */
  appointment: Appointment | null;
  /** 목업 전용: 상대가 이미 교환 완료로 답한 상태. 서버 방은 교환 확인 응답으로 안다 */
  partnerCompleted?: boolean;
  /** 서버 방에만 있는 값 */
  remote?: {
    chatRoomId: number;
    exchangeId: number;
    notificationEnabled: boolean;
    leaveImpact: LeaveImpact;
    /** + 메뉴의 약속 항목 */
    appointmentButton: AppointmentButton;
    /** 입력창 대신 보여줄 안내. 입력 가능하면 null */
    inputDisabledMessage: string | null;
  };
};
