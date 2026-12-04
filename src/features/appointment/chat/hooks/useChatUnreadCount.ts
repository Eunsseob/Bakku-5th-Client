import { useQuery } from '@tanstack/react-query';

import { USE_MOCK_CHAT } from '@/constants/chat';
import { useAuthStore } from '@/shared/api/useAuthStore';

import { getChatRooms } from '../api/chatApi';
import { MOCK_CHAT_ROOMS } from '../api/mockChats';
import { chatKeys } from '../api/queryKeys';
import { useChatSocketStore } from '../socket/chatSocket';

/** 소켓이 끊겨 있을 때만 이 간격으로 다시 읽는다. 연결돼 있으면 TOTAL_UNREAD_COUNT_UPDATED 로 바꾼다 */
const POLL_MS = 10_000;

/** 채팅 탭 배지: 안 읽은 메시지 수 합계 (CH-1 totalUnreadCount). 로그인 전에는 0 */
export function useChatUnreadCount() {
  const loggedIn = useAuthStore((state) => state.accessToken !== null);
  const socketConnected = useChatSocketStore((state) => state.status === 'connected');
  const query = useQuery({
    queryKey: chatKeys.unreadCount,
    // 합계는 페이지 크기와 상관없어서 한 개만 읽는다
    queryFn: async () => (await getChatRooms({ size: 1 })).totalUnreadCount ?? 0,
    enabled: !USE_MOCK_CHAT && loggedIn,
    refetchInterval: socketConnected ? false : POLL_MS,
  });

  if (USE_MOCK_CHAT) return MOCK_CHAT_ROOMS.reduce((sum, room) => sum + room.unreadCount, 0);
  return loggedIn ? (query.data ?? 0) : 0;
}
