import { router } from 'expo-router';

import type { NotificationTarget } from '../api/notificationsApi';

/**
 * 알림을 누르면 갈 화면. 갈 수 있는 화면이 없으면 false (이동하지 않는다).
 * REVIEW: 후기 화면이 아직 없다. SEARCH: 검색 화면이 검색어를 받지 못해 검색 화면만 연다.
 */
export function openNotificationTarget(target: NotificationTarget | null) {
  if (!target) return false;
  switch (target.type) {
    case 'CHAT_ROOM':
      if (target.id === null) return false;
      router.push({ pathname: '/chat/[id]', params: { id: String(target.id) } });
      return true;
    case 'POST':
      if (target.id === null) return false;
      router.push({ pathname: '/post/[id]', params: { id: String(target.id) } });
      return true;
    case 'SEARCH':
      router.push('/search');
      return true;
    case 'MY_POSTS':
      router.push('/mypage/posts');
      return true;
    case 'MY_PROFILE':
      router.push('/me/profile');
      return true;
    case 'REVIEW':
      return false;
  }
}
