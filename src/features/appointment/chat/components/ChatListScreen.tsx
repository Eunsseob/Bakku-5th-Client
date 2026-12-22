import { BellIcon } from 'phosphor-react-native/src/icons/Bell';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { FlatList, Text, View } from 'react-native';

import { useHasUnreadNotifications } from '@/features/notifications';
import { EmptyState, TopNavigation, type TopNavigationTab } from '@/shared/components';
import { useTabReselect } from '@/shared/hooks/useTabReselect';

import { useChatRooms } from '../hooks/useChatRooms';
import type { RequestDirection, RoomStatusFilter } from '../types';
import { ChatListItem } from './ChatListItem';
import { SheetMenu } from './SheetMenu';

// E-1 채팅 목록 · E-1-1 비어있음

/** 상태 시트의 '전체' */
const ALL = 'all';

const STATUS_OPTIONS: { key: RoomStatusFilter | typeof ALL; label: string }[] = [
  { key: ALL, label: '전체' },
  { key: 'reserved', label: '예약중' },
  { key: 'completed', label: '교환완료' },
];

export function ChatListScreen() {
  const hasUnreadNotifications = useHasUnreadNotifications();
  // 상태와 받은 · 보낸 요청은 함께 적용되고, 서버(CH-1 status · direction)가 걸러 준다
  const [status, setStatus] = useState<RoomStatusFilter>();
  const [direction, setDirection] = useState<RequestDirection>();
  const { rooms, isLoading, isError, refetch, loadMore } = useChatRooms({ direction, status });
  const [statusSheetOpen, setStatusSheetOpen] = useState(false);
  // 채팅 탭을 다시 누르면 목록 맨 위로 올리고 새로 읽는다
  const listRef = useRef<FlatList<(typeof rooms)[number]>>(null);
  useTabReselect(listRef, () => void refetch());

  const statusLabel = STATUS_OPTIONS.find((option) => option.key === status)?.label;
  const tabs: TopNavigationTab[] = [
    { key: 'status', label: statusLabel ?? '상태', trailingIconVisible: true },
    { key: 'received', label: '받은 요청' },
    { key: 'sent', label: '보낸 요청' },
  ];

  const selectTab = (key: string) => {
    if (key === 'status') {
      setStatusSheetOpen(true);
      return;
    }
    // 켜진 받은 · 보낸 요청을 다시 누르면 꺼진다
    const next = key as RequestDirection;
    setDirection(direction === next ? undefined : next);
  };

  return (
    <View className="flex-1 bg-surface-standard">
      <TopNavigation
        type="home"
        title="채팅"
        actions={[
          {
            icon: BellIcon,
            accessibilityLabel: '알림',
            onPress: () => router.push('/notifications'),
            badge: hasUnreadNotifications,
          },
        ]}
        // 목록이 비어도 탭은 보인다 (E-1-1). 결과가 없는 필터에서 다른 탭으로 돌아갈 수 있어야 한다
        // [상태] 는 늘 선택된 모양이다 (처음에는 전체)
        tabs={{
          items: tabs,
          selectedKey: direction ? ['status', direction] : 'status',
          onSelect: selectTab,
        }}
      />
      {isError ? (
        <View className="flex-1 justify-center">
          <EmptyState
            title="채팅 목록을 불러오지 못했어요."
            action={{ label: '다시 시도', onPress: () => refetch() }}
          />
        </View>
      ) : isLoading ? null : rooms.length === 0 && !direction && !status ? (
        // E-1-1 채팅 목록-비어있음: BDS Empty state
        <View className="flex-1 justify-center">
          <EmptyState
            title="채팅중인 상대가 없습니다"
            description="새로운 교환을 신청해보세요!"
            action={{ label: '교환글 보러가기', onPress: () => router.navigate('/home') }}
          />
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={rooms}
          keyExtractor={(room) => room.id}
          onEndReached={loadMore}
          onEndReachedThreshold={0.5}
          // E-1: 좌우 16 · 위 22 · 줄 사이 16
          contentContainerClassName="px-4 pb-4 pt-[22px]"
          ItemSeparatorComponent={() => <View className="h-4" />}
          renderItem={({ item }) => (
            <ChatListItem
              room={item}
              onPress={() => router.push({ pathname: '/chat/[id]', params: { id: item.id } })}
            />
          )}
          ListEmptyComponent={
            <Text className="py-10 text-center font-sans text-body-lg font-medium text-object-assistive">
              조건에 맞는 채팅방이 없어요.
            </Text>
          }
        />
      )}
      <SheetMenu
        visible={statusSheetOpen}
        title="상태"
        options={STATUS_OPTIONS}
        selectedKey={status ?? ALL}
        onSelect={(key) => {
          setStatus(key === ALL ? undefined : (key as RoomStatusFilter));
          setStatusSheetOpen(false);
        }}
        onClose={() => setStatusSheetOpen(false)}
      />
    </View>
  );
}
