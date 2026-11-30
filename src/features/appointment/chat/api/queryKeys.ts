// TanStack Query 키. 채팅(chat) · 교환(exchange) · 약속(appointment)
export const chatKeys = {
  all: ['chat'] as const,
  /** 채팅 목록 전체. 다시 읽을 때는 이 키로 모든 필터를 함께 무효화한다 */
  rooms: ['chat', 'rooms'] as const,
  roomList: (direction?: 'received' | 'sent', status?: 'reserved' | 'completed') =>
    ['chat', 'rooms', direction ?? 'all', status ?? 'all'] as const,
  /** 채팅 탭의 안 읽은 메시지 수. rooms 를 무효화하면 함께 다시 읽는다 */
  unreadCount: ['chat', 'rooms', 'unread-count'] as const,
  room: (chatRoomId: number) => ['chat', 'room', chatRoomId] as const,
  messages: (chatRoomId: number) => ['chat', 'messages', chatRoomId] as const,
  /** 약속 잡기의 장소 기본값 (교환글의 희망 장소) */
  preferredPlace: (postId: number) => ['chat', 'preferred-place', postId] as const,
};

export const exchangeKeys = {
  all: ['exchange'] as const,
  exchange: (exchangeId: number) => ['exchange', exchangeId] as const,
  current: (exchangeId: number) => ['exchange', exchangeId, 'current-appointment'] as const,
  appointments: ['appointment'] as const,
  appointment: (appointmentId: number) => ['appointment', appointmentId] as const,
};
