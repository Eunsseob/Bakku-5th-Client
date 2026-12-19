import { useQuery } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { AppState } from 'react-native';

import { useAuthStore } from '@/shared/api/useAuthStore';

import { getUnreadNotificationCount } from '../api/notificationsApi';
import { notificationKeys } from '../api/queryKeys';

/**
 * 안 읽은 알림이 있는지 (NT-2). 상단 알림 아이콘에 점을 붙일 때 쓴다 (숫자는 표시하지 않는다).
 * 화면에 돌아올 때 · 앱이 앞으로 돌아올 때 다시 읽는다. 푸시를 받으면 usePushNotifications 가 다시 읽게 한다.
 */
export function useHasUnreadNotifications() {
  const loggedIn = useAuthStore((state) => state.accessToken !== null);
  const { data, refetch } = useQuery({
    queryKey: notificationKeys.unreadCount,
    queryFn: getUnreadNotificationCount,
    enabled: loggedIn,
    staleTime: 0,
  });

  useFocusEffect(
    useCallback(() => {
      if (loggedIn) void refetch();
    }, [loggedIn, refetch]),
  );

  useEffect(() => {
    if (!loggedIn) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refetch();
    });
    return () => subscription.remove();
  }, [loggedIn, refetch]);

  return (data ?? 0) > 0;
}
