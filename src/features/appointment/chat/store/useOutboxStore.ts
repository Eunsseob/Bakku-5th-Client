import { create } from 'zustand';

// 서버에 아직 저장되지 않은 내 메시지 (보내는 중 · 전송 실패). 앱을 끄면 사라진다.

export type OutboxContent = { type: 'text'; text: string } | { type: 'image'; uris: string[] };

export type OutboxItem = {
  /** clientMessageId (UUID v7). 다시 보낼 때도 같은 값을 써서 메시지가 두 번 저장되지 않는다 */
  id: string;
  /** STOMP SEND requestId (UUID v7). 명령 오류(/user/queue/chat-errors)와 연결한다. 다시 보낼 때도 같은 값 */
  requestId: string;
  /** 올려 둔 사진 key. 다시 보낼 때 새로 올리면 내용이 달라져 CHAT_012 가 나서 처음 key 를 쓴다 */
  imageKeys?: string[];
  chatRoomId: number;
  /** 보낸 로그인 세션. 다른 계정으로 로그인하면 보여주지 않는다 */
  sessionId: number;
  /** ISO 시각 */
  sentAt: string;
  failed: boolean;
  content: OutboxContent;
};

type OutboxState = {
  items: OutboxItem[];
  add: (item: OutboxItem) => void;
  setFailed: (id: string, failed: boolean) => void;
  setImageKeys: (id: string, imageKeys: string[]) => void;
  remove: (id: string) => void;
};

export const useOutboxStore = create<OutboxState>((set) => ({
  items: [],
  add: (item) =>
    set(({ items }) => ({
      // 로그아웃하기 전에 남은 메시지는 여기서 지운다
      items: [...items.filter(({ sessionId }) => sessionId === item.sessionId), item],
    })),
  setFailed: (id, failed) =>
    set(({ items }) => ({
      items: items.map((item) => (item.id === id ? { ...item, failed } : item)),
    })),
  setImageKeys: (id, imageKeys) =>
    set(({ items }) => ({
      items: items.map((item) => (item.id === id ? { ...item, imageKeys } : item)),
    })),
  remove: (id) => set(({ items }) => ({ items: items.filter((item) => item.id !== id) })),
}));
