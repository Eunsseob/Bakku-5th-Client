import type { CursorPage } from '@/features/appointment/chat/api/chatApi';
import { apiData } from '@/shared/api/client';

// Swagger notification: NT-1 ~ NT-4 (NT-5 · NT-6 알림 설정은 mypageApi)
// 최신순 · 30일 지난 알림은 오지 않는다. 채팅 메시지는 푸시로만 오고 목록에는 없다.

export type NotificationType =
  | 'EXCHANGE_REQUESTED'
  | 'CHAT_MESSAGE'
  | 'APPOINTMENT_PROPOSED'
  | 'APPOINTMENT_CONFIRMED'
  | 'APPOINTMENT_REJECTED'
  | 'APPOINTMENT_CANCELED'
  | 'APPOINTMENT_REOPENED'
  | 'APPOINTMENT_PROPOSAL_AUTO_CANCELED'
  | 'EXCHANGE_CONFIRMATION'
  | 'POST_UPDATED'
  | 'POST_DELETED'
  | 'ATTACHED_ITEM_DELETED'
  | 'APPOINTMENT_REMINDER'
  | 'EXCHANGE_CONFIRMATION_REMINDER'
  | 'AUTO_COMPLETE_SOON'
  | 'AUTO_COMPLETED'
  | 'OPERATION_NOTICE'
  | 'APPOINTMENT_CHANGE_PROPOSED'
  | 'APPOINTMENT_PROPOSAL_EXPIRED'
  | 'NOW_EXCHANGE_REPEAT'
  | 'REVIEW_REQUESTED'
  | 'WISHLIST_KEYWORD';

/** 알림을 누르면 갈 곳 */
export type NotificationTarget = {
  type: 'CHAT_ROOM' | 'POST' | 'SEARCH' | 'REVIEW' | 'MY_POSTS' | 'MY_PROFILE';
  /** 대상 ID. SEARCH 면 null */
  id: number | null;
  /** SEARCH 일 때 검색어 (출시 후 키워드 알림) */
  keyword: string | null;
};

export type NotificationResponse = {
  notificationId: number;
  type: NotificationType;
  /** 서버가 만든 제목 */
  title: string;
  /** 서버가 만든 내용 */
  body: string;
  /** 누르면 갈 곳. null 이면 이동하지 않는다 */
  target: NotificationTarget | null;
  /** 안 읽은 알림은 강조한다 */
  read: boolean;
  createdAt: string;
};

/** NT-1 알림 목록. size 1~50 (기본 20) */
export function getNotifications(params: { cursor?: string; size?: number } = {}) {
  return apiData<CursorPage<NotificationResponse>>({
    method: 'GET',
    url: '/v1/notifications',
    params,
  });
}

/** NT-2 안 읽은 알림 수 (30일 안). 상단 알림 아이콘 점 배지에 쓴다 */
export async function getUnreadNotificationCount() {
  const data = await apiData<{ count: number }>({
    method: 'GET',
    url: '/v1/notifications/unread-count',
  });
  return data?.count ?? 0;
}

/** NT-3 알림 읽음. 이미 읽은 알림도 성공. NOTIFICATION_001: 없는 알림 (30일 지나 삭제됨 포함) */
export function readNotification(notificationId: number) {
  return apiData<{ notificationId: number; read: boolean }>({
    method: 'POST',
    url: `/v1/notifications/${notificationId}/read`,
  });
}

/** NT-4 모두 읽음. 이번에 읽음 처리한 수를 돌려준다 */
export function readAllNotifications() {
  return apiData<{ readCount: number }>({ method: 'POST', url: '/v1/notifications/read-all' });
}
