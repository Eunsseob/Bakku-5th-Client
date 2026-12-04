import type { ConfirmResult } from '@/features/completion/review/types';
import { create } from 'zustand';

import { getMockChatRoom, MOCK_CHAT_ROOMS } from '../api/mockChats';
import type { Appointment, ChatMessage, ChatRoomDetail } from '../types';

// 채팅방 상태 (메시지 · 글 상태 · 확정 약속). 서버 API 가 붙으면 TanStack Query + 소켓으로 바꾼다.

/** 내가 새로 보내는 메시지 (id·보낸 사람·시각은 보낼 때 채운다) */
export type NewMessage = ChatMessage extends infer Message
  ? Message extends ChatMessage
    ? Omit<Message, 'id' | 'sender' | 'sentAt'>
    : never
  : never;

type ChatState = {
  rooms: Record<string, ChatRoomDetail>;
  send: (roomId: string, message: NewMessage) => void;
  /** 약속 잡기 → 제안 카드 보내기 */
  propose: (roomId: string, appointment: Appointment) => void;
  /** 받은 제안 수락 → 카드가 '약속 확정'으로, 글은 예약중 */
  accept: (roomId: string, messageId: string) => void;
  reject: (roomId: string, messageId: string) => void;
  /** 내가 보낸 제안 철회 */
  withdraw: (roomId: string, messageId: string) => void;
  /** 확정된 약속 취소 → 카드가 '약속 취소됨'으로, 글은 다시 교환 가능 */
  cancel: (roomId: string) => void;
  /**
   * F-1 교환 확인 결과 반영.
   * completed: 카드가 '교환에 성공했어요!' 로, 글은 교환 완료
   * cancelled: 카드가 '약속이 취소됐어요' 로, 글은 다시 교환 가능
   */
  resolveCompletion: (roomId: string, messageId: string, state: ConfirmResult['state']) => void;
};

let sequence = 0;
const nextId = () => `local-${Date.now()}-${(sequence += 1)}`;

function initialRooms() {
  const rooms: Record<string, ChatRoomDetail> = {};
  for (const summary of MOCK_CHAT_ROOMS) {
    const room = getMockChatRoom(summary.id);
    if (room) rooms[room.id] = room;
  }
  return rooms;
}

export const useChatStore = create<ChatState>((set) => {
  /** 한 채팅방만 바꾼다 */
  const update = (roomId: string, change: (room: ChatRoomDetail) => ChatRoomDetail) =>
    set((state) => {
      const room = state.rooms[roomId];
      return room ? { rooms: { ...state.rooms, [roomId]: change(room) } } : state;
    });

  const myMessage = (body: NewMessage): ChatMessage =>
    ({ ...body, id: nextId(), sender: 'me', sentAt: new Date().toISOString() }) as ChatMessage;

  /** 아직 답하지 않은 제안(pending)만 처리한다 */
  const settle = (
    room: ChatRoomDetail,
    messageId: string,
    state: 'accepted' | 'rejected' | 'withdrawn',
  ) => {
    const proposal = room.messages.find((item) => item.id === messageId);
    if (proposal?.type !== 'proposal' || proposal.state !== 'pending') return null;
    return {
      proposal,
      messages: room.messages.map((item) =>
        item.id === messageId ? { ...proposal, state } : item,
      ),
    };
  };

  /** 내가 아직 답하지 않은 교환 완료 확인 카드만 바꾼다 (묻는 중 · 상대만 완료 · 상대가 합의 취소) */
  const answer = (room: ChatRoomDetail, messageId: string, state: ConfirmResult['state']) => {
    const card = room.messages.find((item) => item.id === messageId);
    if (card?.type !== 'completion') return null;
    if (!['asking', 'partnerCompleted', 'mutualCancelled'].includes(card.state)) return null;
    return room.messages.map((item) => (item.id === messageId ? { ...card, state } : item));
  };

  return {
    rooms: initialRooms(),

    send: (roomId, body) =>
      update(roomId, (room) => ({ ...room, messages: [...room.messages, myMessage(body)] })),

    propose: (roomId, appointment) =>
      update(roomId, (room) => ({
        ...room,
        messages: [
          ...room.messages,
          myMessage({ type: 'proposal', appointment, state: 'pending' }),
        ],
      })),

    accept: (roomId, messageId) =>
      update(roomId, (room) => {
        const result = settle(room, messageId, 'accepted');
        if (!result) return room;
        return {
          ...room,
          post: { ...room.post, status: 'reserved' },
          appointment: result.proposal.appointment,
          messages: result.messages,
        };
      }),

    reject: (roomId, messageId) =>
      update(roomId, (room) => {
        const result = settle(room, messageId, 'rejected');
        return result ? { ...room, messages: result.messages } : room;
      }),

    withdraw: (roomId, messageId) =>
      update(roomId, (room) => {
        const result = settle(room, messageId, 'withdrawn');
        return result ? { ...room, messages: result.messages } : room;
      }),

    cancel: (roomId) =>
      update(roomId, (room) => {
        if (!room.appointment) return room;
        return {
          ...room,
          post: { ...room.post, status: 'available' },
          appointment: null,
          messages: room.messages.map((item) =>
            item.type === 'proposal' && item.state === 'accepted'
              ? { ...item, state: 'canceled' }
              : item,
          ),
        };
      }),

    resolveCompletion: (roomId, messageId, state) =>
      update(roomId, (room) => {
        const messages = answer(room, messageId, state);
        if (!messages) return room;
        return {
          ...room,
          // 엇갈림(disputed)은 운영 확인 전까지 교환 완료로 둔다 (F2-1-2 배지 '교환 완료')
          post: { ...room.post, status: state === 'cancelled' ? 'available' : 'completed' },
          appointment: null,
          messages,
        };
      }),
  };
});
