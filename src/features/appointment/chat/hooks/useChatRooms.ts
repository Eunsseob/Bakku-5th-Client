import { useInfiniteQuery } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo } from 'react';

import { USE_MOCK_CHAT } from '@/constants/chat';

import { getChatRooms } from '../api/chatApi';
import { toChatRoomSummary } from '../api/mapChat';
import { MOCK_CHAT_ROOMS } from '../api/mockChats';
import { chatKeys } from '../api/queryKeys';
import { useChatSocketStore } from '../socket/chatSocket';
import { useChatStore } from '../store/useChatStore';
import type { RequestDirection, RoomStatusFilter } from '../types';

/** 소켓이 끊겨 있을 때만 이 간격으로 다시 읽는다. 연결돼 있으면 목록 이벤트로 갱신한다 */
const POLL_MS = 10_000;
/** CH-1 한 번에 읽는 채팅방 수 (최대 50) */
const PAGE_SIZE = 50;

const DIRECTION_PARAM = { received: 'RECEIVED', sent: 'SENT' } as const;
const STATUS_PARAM = { reserved: 'RESERVED', completed: 'COMPLETED' } as const;

type ChatRoomFilters = {
  /** 받은 · 보낸 요청만 (없으면 전체) */
  direction?: RequestDirection;
  /** 예약중 · 교환완료만 (없으면 전체) */
  status?: RoomStatusFilter;
};

/** E 채팅·약속-1 채팅 목록. 서버(CH-1) 또는 목업. 필터는 함께 적용된다 */
export function useChatRooms({ direction, status }: ChatRoomFilters = {}) {
  const roomDetails = useChatStore((state) => state.rooms);
  const socketConnected = useChatSocketStore((state) => state.status === 'connected');
  const query = useInfiniteQuery({
    queryKey: chatKeys.roomList(direction, status),
    queryFn: ({ pageParam }) =>
      getChatRooms({
        cursor: pageParam,
        status: status && STATUS_PARAM[status],
        direction: direction && DIRECTION_PARAM[direction],
        size: PAGE_SIZE,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: ({ hasNext, nextCursor }, _pages, _cursor, cursors) =>
      hasNext && nextCursor && !cursors.includes(nextCursor) ? nextCursor : undefined,
    enabled: !USE_MOCK_CHAT,
    refetchInterval: socketConnected ? false : POLL_MS,
  });

  // 채팅방에서 돌아오면 안 읽은 수 · 마지막 메시지를 다시 읽는다
  const { refetch } = query;
  useFocusEffect(
    useCallback(() => {
      if (!USE_MOCK_CHAT) refetch();
    }, [refetch]),
  );

  const rooms = useMemo(() => {
    if (!USE_MOCK_CHAT) {
      // 페이지를 읽는 사이 순서가 바뀌면 같은 방이 두 번 올 수 있다. 앞에 온 것을 쓴다
      const seen = new Set<number>();
      return (query.data?.pages ?? [])
        .flatMap((page) => page.content)
        .filter(({ chatRoomId }) => !seen.has(chatRoomId) && seen.add(chatRoomId))
        .map(toChatRoomSummary);
    }
    // 목업: 약속 확정 · 취소로 바뀐 글 상태(예약중 등)를 목록에도 반영한다
    return MOCK_CHAT_ROOMS.map((summary) => ({
      ...summary,
      status: roomDetails[summary.id]?.post.status ?? summary.status,
    })).filter(
      (room) => (!direction || room.direction === direction) && (!status || room.status === status),
    );
  }, [query.data, roomDetails, direction, status]);

  return {
    rooms,
    isLoading: !USE_MOCK_CHAT && query.isLoading,
    // 다음 목록만 못 불러왔으면 이미 보이는 목록은 그대로 둔다
    isError: !USE_MOCK_CHAT && query.isError && !query.isFetchNextPageError,
    refetch,
    /** 목록 끝에서 다음 채팅방 불러오기. 주기적으로 다시 읽는 중이면 멈추고 먼저 불러온다 */
    loadMore: () => {
      if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
    },
  };
}
