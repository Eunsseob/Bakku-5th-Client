import { create } from 'zustand';

// 서버에 아직 저장되지 않은 내 메시지 (보내는 중 · 전송 실패). 앱을 끄면 사라진다.

export type OutboxContent = { type: 'text'; text: string } | { type: 'image'; uris: string[] };

export type OutboxItem = {
  /** CH-4 clientMessageId. 다시 보낼 때도 같은 값을 써서 메시지가 두 번 저장되지 않는다 */
  id: string;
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
  remove: (id) => set(({ items }) => ({ items: items.filter((item) => item.id !== id) })),
}));
