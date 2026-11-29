// TanStack Query 키. 채팅(chat) · 교환(exchange) · 약속(appointment)
export const chatKeys = {
  all: ['chat'] as const,
  /** 채팅 목록 전체. 다시 읽을 때는 이 키로 모든 필터를 함께 무효화한다 */
  rooms: ['chat', 'rooms'] as const,
  roomList: (direction?: 'received' | 'sent') => ['chat', 'rooms', direction ?? 'all'] as const,
  room: (chatRoomId: number) => ['chat', 'room', chatRoomId] as const,
  messages: (chatRoomId: number) => ['chat', 'messages', chatRoomId] as const,
};

export const exchangeKeys = {
  all: ['exchange'] as const,
  exchange: (exchangeId: number) => ['exchange', exchangeId] as const,
  current: (exchangeId: number) => ['exchange', exchangeId, 'current-appointment'] as const,
  appointments: ['appointment'] as const,
  appointment: (appointmentId: number) => ['appointment', appointmentId] as const,
};
