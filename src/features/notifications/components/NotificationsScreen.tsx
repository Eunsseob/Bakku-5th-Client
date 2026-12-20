import { semantic } from '@/design-tokens';
import { useInfiniteQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { router } from 'expo-router';
import { ArrowsClockwiseIcon } from 'phosphor-react-native/src/icons/ArrowsClockwise';
import { BellIcon } from 'phosphor-react-native/src/icons/Bell';
import { ChatCircleIcon } from 'phosphor-react-native/src/icons/ChatCircle';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { CursorPage } from '@/features/appointment/chat/api/chatApi';
import { timeAgo } from '@/features/home/utils/timeAgo';
import { EmptyState, Icon, type IconComponent, TopNavigation } from '@/shared/components';
import { NotificationBadge } from '@/shared/components/navigation/NotificationBadge';

import {
  getNotifications,
  type NotificationResponse,
  type NotificationType,
  readAllNotifications,
  readNotification,
} from '../api/notificationsApi';
import { notificationKeys } from '../api/queryKeys';
import { openNotificationTarget } from '../utils/openNotificationTarget';

// 알림 (2815:60023) · 알림 아이템 (3034:45763) · 알림 목록 화면 규칙 (3202:39132)
// 최신순 20개씩. 화면에 들어오면 첫 목록을 받은 뒤 전부 읽음 처리(NT-4)한다.
// 보고 있는 동안은 새 알림 강조를 남겨 두고, 화면을 나가면 목록 캐시도 읽음으로 바꾼다.
// 누르면 target 화면으로 간다. 0건이면 "아직 받은 알림이 없어요". 알림은 30일 동안 보관된다 (서버).

const PAGE_SIZE = 20;

type NotificationPages = InfiniteData<CursorPage<NotificationResponse>, string | undefined>;

/** 알림 아이템 앞 아이콘 (Leading Contents: bell · change · chat). change 는 교환 */
const EXCHANGE_TYPES = new Set<NotificationType>([
  'EXCHANGE_REQUESTED',
  'EXCHANGE_CONFIRMATION',
  'EXCHANGE_CONFIRMATION_REMINDER',
  'AUTO_COMPLETE_SOON',
  'AUTO_COMPLETED',
  'NOW_EXCHANGE_REPEAT',
  'REVIEW_REQUESTED',
]);

function iconOf(type: NotificationType): IconComponent {
  if (type === 'CHAT_MESSAGE') return ChatCircleIcon;
  if (EXCHANGE_TYPES.has(type)) return ArrowsClockwiseIcon;
  return BellIcon;
}

/** 목록 캐시의 알림을 읽음으로 바꾼다. id 가 없으면 전부 */
function markRead(pages: NotificationPages | undefined, notificationId?: number) {
  if (!pages) return pages;
  return {
    ...pages,
    pages: pages.pages.map((page) => ({
      ...page,
      content: page.content.map((item) =>
        notificationId === undefined || item.notificationId === notificationId
          ? { ...item, read: true }
          : item,
      ),
    })),
  };
}

function NotificationItem({
  item,
  now,
  onPress,
}: {
  item: NotificationResponse;
  now: number;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={item.read ? undefined : '읽지 않은 알림'}
      onPress={onPress}
      className="flex-row items-start gap-3 py-3 active:opacity-70"
    >
      <View className="size-8 items-center justify-center rounded-lg border border-stroke-subtlest bg-surface-deep">
        <Icon
          icon={iconOf(item.type)}
          size="lg"
          weight="fill"
          color={semantic.theme.violet.boldest}
        />
      </View>
      <View className="min-w-0 flex-1 gap-1">
        <Text className="font-sans text-label-md font-semibold text-object-neutral">
          {item.title}
        </Text>
        <Text className="font-sans text-label-lg text-object-neutral">{item.body}</Text>
      </View>
      <View className="flex-row items-center gap-1">
        {item.read ? null : <NotificationBadge size="md" />}
        <Text className="font-sans text-label-sm text-object-assistive">
          {timeAgo(item.createdAt, now)}
        </Text>
      </View>
    </Pressable>
  );
}

export function NotificationsScreen() {
  const { bottom } = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const opening = useRef(false);
  const [now, setNow] = useState(() => Date.now());

  const query = useInfiniteQuery({
    queryKey: notificationKeys.list,
    queryFn: ({ pageParam }) => getNotifications({ cursor: pageParam, size: PAGE_SIZE }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page, _pages, _cursor, cursors) =>
      page?.hasNext && page.nextCursor && !cursors.includes(page.nextCursor)
        ? page.nextCursor
        : undefined,
    staleTime: 0,
  });
  const { data, isLoading, isError, refetch, isRefetching, hasNextPage, isFetchingNextPage } =
    query;

  const notifications = useMemo(() => {
    const seen = new Set<number>();
    return (data?.pages ?? [])
      .flatMap((page) => page?.content ?? [])
      .filter((item) => !seen.has(item.notificationId) && !!seen.add(item.notificationId));
  }, [data]);
  const hasUnread = notifications.some((item) => !item.read);

  // 들어오면 한 번 전부 읽음. 첫 목록을 받은 뒤에 보내야 이번 목록에 새 알림 강조가 남는다
  const readAllRequested = useRef(false);
  const allRead = useRef(false);
  const loaded = query.isSuccess;
  useEffect(() => {
    if (!loaded || readAllRequested.current) return;
    const unreadCount = queryClient.getQueryData<number>(notificationKeys.unreadCount) ?? 0;
    if (!hasUnread && unreadCount === 0) return;
    readAllRequested.current = true;
    readAllNotifications()
      .then(() => {
        allRead.current = true;
        queryClient.setQueryData(notificationKeys.unreadCount, 0);
      })
      .catch(() => {
        // 실패하면 알림을 누를 때 NT-3 으로 하나씩 읽고, 다음에 들어올 때 다시 시도한다
        readAllRequested.current = false;
      });
  }, [loaded, hasUnread, queryClient]);

  // 나갈 때 목록 캐시도 읽음으로 바꿔 다시 들어왔을 때 지난 강조가 잠깐 보이지 않게 한다
  useEffect(
    () => () => {
      if (!allRead.current) return;
      queryClient.setQueryData<NotificationPages>(notificationKeys.list, (old) => markRead(old));
    },
    [queryClient],
  );

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(main)/home');
  };

  const open = async (item: NotificationResponse) => {
    if (opening.current) return;
    opening.current = true;
    try {
      if (!item.read && !allRead.current) {
        try {
          await readNotification(item.notificationId);
        } catch (error) {
          // 30일 지나 지워졌거나 남의 알림이면 목록을 새로 읽고 이동하지 않는다
          const code = isAxiosError<{ code?: string }>(error)
            ? error.response?.data?.code
            : undefined;
          if (code === 'NOTIFICATION_001') {
            void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
            return;
          }
          // 그 밖의 실패는 읽음 처리만 못 한 것이라 그대로 이동한다
        }
        void queryClient.invalidateQueries({ queryKey: notificationKeys.unreadCount });
      }
      if (!item.read) {
        queryClient.setQueryData<NotificationPages>(notificationKeys.list, (old) =>
          markRead(old, item.notificationId),
        );
      }
      openNotificationTarget(item.target);
    } finally {
      opening.current = false;
    }
  };

  const refresh = () => {
    setNow(Date.now());
    void refetch();
  };

  const header = <TopNavigation type="screen" title="알림" onBack={goBack} />;

  if (isError && notifications.length === 0) {
    return (
      <View className="flex-1 bg-surface-standard">
        {header}
        <View className="flex-1 justify-center">
          <EmptyState
            title="알림을 불러오지 못했어요."
            action={{ label: '다시 시도', onPress: refresh }}
          />
        </View>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-surface-standard">
      {header}
      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={semantic.object.assistive} />
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => String(item.notificationId)}
          renderItem={({ item }) => (
            <NotificationItem item={item} now={now} onPress={() => void open(item)} />
          )}
          onEndReached={() => {
            if (hasNextPage && !isFetchingNextPage) void query.fetchNextPage();
          }}
          onEndReachedThreshold={0.5}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refresh} />}
          contentContainerClassName={notifications.length === 0 ? 'flex-1 px-4' : 'px-4'}
          contentContainerStyle={{ paddingBottom: bottom + 12 }}
          ListEmptyComponent={
            <View className="flex-1 items-center justify-center">
              <Text className="text-center font-sans text-label-lg text-object-assistive">
                아직 받은 알림이 없어요
              </Text>
            </View>
          }
          ListFooterComponent={
            isFetchingNextPage ? (
              <ActivityIndicator className="py-4" color={semantic.object.assistive} />
            ) : undefined
          }
        />
      )}
    </View>
  );
}
