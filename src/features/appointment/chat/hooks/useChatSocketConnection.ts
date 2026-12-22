import type { InfiniteData } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { USE_MOCK_CHAT } from '@/constants/chat';
import { queryClient } from '@/shared/api/queryClient';
import { useAuthStore } from '@/shared/api/useAuthStore';

import type {
  ChatRoomPage,
  ChatRoomSummaryResponse,
  CursorPage,
  MessageResponse,
} from '../api/chatApi';
import { chatKeys, exchangeKeys } from '../api/queryKeys';
import { chatSocket } from '../socket/chatSocket';
import type { UserChatEvent } from '../socket/types';

type RoomListData = InfiniteData<ChatRoomPage, string | undefined>;

const isRoomList = (data: unknown): data is RoomListData =>
  typeof data === 'object' && data !== null && 'pages' in data;

/** 필터 없는 전체 목록 키 (chatKeys.roomList()) */
const ALL_ROOMS_KEY = chatKeys.roomList();

/** 목록 행 스냅샷으로 바꾼다. 마지막 메시지가 바뀌었으면(새 메시지) 맨 위로 올린다 */
function upsertSummary(data: RoomListData | undefined, summary: ChatRoomSummaryResponse) {
  if (!data?.pages.length) return data;
  const existing = data.pages
    .flatMap((page) => page.content)
    .find((room) => room.chatRoomId === summary.chatRoomId);

  if (existing && existing.lastMessage?.messageId === summary.lastMessage?.messageId) {
    return {
      ...data,
      pages: data.pages.map((page) => ({
        ...page,
        content: page.content.map((room) =>
          room.chatRoomId === summary.chatRoomId ? summary : room,
        ),
      })),
    };
  }
  const pages = data.pages.map((page, index) => {
    const content = page.content.filter((room) => room.chatRoomId !== summary.chatRoomId);
    return { ...page, content: index === 0 ? [summary, ...content] : content };
  });
  return { ...data, pages };
}

function removeRoom(data: unknown, chatRoomId: number) {
  if (!isRoomList(data)) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      content: page.content.filter((room) => room.chatRoomId !== chatRoomId),
    })),
  };
}

/**
 * 목록 미리보기의 마지막 메시지가 방에 불러온 메시지보다 새로우면 그 방 메시지를 다시 읽는다.
 * 방 구독 이벤트를 놓쳐도(구독이 조용히 끊김 · 서버가 방으로 안 보냄) 열려 있는 방이 스스로 따라잡는다.
 * 소켓으로 방 이벤트를 받는 동안은 방 메시지를 주기적으로 다시 읽지 않아서, 이게 없으면 다시 들어와야 보였다.
 */
function catchUpRoomMessages(summary: ChatRoomSummaryResponse) {
  const latest = summary.lastMessage?.messageId;
  if (latest === undefined) return;
  const key = chatKeys.messages(summary.chatRoomId);
  const loaded = queryClient.getQueryData<CursorPage<MessageResponse>>(key);
  if (!loaded) return;
  const newest = loaded.content.reduce((max, message) => Math.max(max, message.messageId), 0);
  // 보고 있는 방만 바로 다시 읽고, 아니면 다음에 열 때 다시 읽게 표시만 한다
  if (latest > newest) void queryClient.invalidateQueries({ queryKey: key, exact: true });
}

/** 필터를 건 목록. 스냅샷만으로는 받은 · 보낸 요청을 알 수 없어서 다시 읽는다 */
const isFilteredRoomList = (queryKey: readonly unknown[]) =>
  queryKey.length === 4 &&
  queryKey[0] === 'chat' &&
  queryKey[1] === 'rooms' &&
  (queryKey[2] !== 'all' || queryKey[3] !== 'all');

function applyUserEvent(event: UserChatEvent) {
  switch (event.type) {
    case 'ROOM_SUMMARY_UPDATED':
      queryClient.setQueryData<RoomListData>(ALL_ROOMS_KEY, (data) =>
        upsertSummary(data, event.data),
      );
      catchUpRoomMessages(event.data);
      void queryClient.invalidateQueries({
        predicate: ({ queryKey }) => isFilteredRoomList(queryKey),
      });
      return;
    case 'ROOM_REMOVED':
      // 차단은 방을 지우지 않고 비활성으로만 바꾼다 (BUG-007). 목록 · 방 상태를 서버에서 다시 읽는다
      if (event.data.reason === 'BLOCKED_COUNTERPART') {
        void queryClient.invalidateQueries({ queryKey: chatKeys.rooms });
        void queryClient.invalidateQueries({ queryKey: chatKeys.room(event.chatRoomId) });
        return;
      }
      queryClient.setQueriesData({ queryKey: chatKeys.rooms }, (data: unknown) =>
        removeRoom(data, event.chatRoomId),
      );
      return;
    case 'TOTAL_UNREAD_COUNT_UPDATED':
      queryClient.setQueryData(chatKeys.unreadCount, event.data.totalUnreadCount);
      return;
  }
}

/**
 * 로그인하면 채팅 소켓을 연결하고, 로그아웃 · 다른 계정으로 로그인하면 끊는다.
 * 끊기면 소켓이 알아서 다시 연결하고, 다시 연결될 때마다 놓친 상태를 REST(CH-1 · CH-2 · CH-3)로 맞춘다.
 * 루트 레이아웃에서 한 번만 쓴다.
 */
export function useChatSocketConnection() {
  const loggedIn = useAuthStore((state) => state.accessToken !== null);
  const sessionId = useAuthStore((state) => state.sessionId);

  useEffect(() => {
    if (USE_MOCK_CHAT || !loggedIn) return;
    chatSocket.start(sessionId);
    return () => chatSocket.stop();
  }, [loggedIn, sessionId]);

  useEffect(() => {
    const offUserEvent = chatSocket.onUserEvent(applyUserEvent);
    // 서버는 끊긴 동안의 이벤트를 다시 보내지 않는다. 보고 있는 목록 · 방 · 카드를 다시 읽는다
    const offConnected = chatSocket.onConnected(() => {
      void queryClient.invalidateQueries({ queryKey: chatKeys.all });
      void queryClient.invalidateQueries({ queryKey: exchangeKeys.all });
      void queryClient.invalidateQueries({ queryKey: exchangeKeys.appointments });
    });
    // 백그라운드에서 돌아오면 백오프를 기다리지 않고 바로 다시 연결한다.
    // 소켓이 '연결됨' 으로 남아 있어도 자는 동안 이벤트를 놓쳤을 수 있어서, 열려 있는 방 메시지는 다시 읽는다
    const appState = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      chatSocket.reconnectNow();
      void queryClient.invalidateQueries({ queryKey: ['chat', 'messages'] });
    });
    return () => {
      offUserEvent();
      offConnected();
      appState.remove();
    };
  }, []);
}
