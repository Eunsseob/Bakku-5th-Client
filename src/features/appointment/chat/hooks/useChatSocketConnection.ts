import type { InfiniteData } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { USE_MOCK_CHAT } from '@/constants/chat';
import { queryClient } from '@/shared/api/queryClient';
import { useAuthStore } from '@/shared/api/useAuthStore';

import type { ChatRoomPage, ChatRoomSummaryResponse } from '../api/chatApi';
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
      void queryClient.invalidateQueries({
        predicate: ({ queryKey }) => isFilteredRoomList(queryKey),
      });
      return;
    case 'ROOM_REMOVED':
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
    // 백그라운드에서 돌아오면 백오프를 기다리지 않고 바로 다시 연결한다
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') chatSocket.reconnectNow();
    });
    return () => {
      offUserEvent();
      offConnected();
      appState.remove();
    };
  }, []);
}
