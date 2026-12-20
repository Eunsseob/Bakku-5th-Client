import { useInfiniteQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ArrowsLeftRightIcon } from 'phosphor-react-native/src/icons/ArrowsLeftRight';
import { DotsThreeVerticalIcon } from 'phosphor-react-native/src/icons/DotsThreeVertical';
import { SirenIcon } from 'phosphor-react-native/src/icons/Siren';
import { UserIcon } from 'phosphor-react-native/src/icons/User';
import { useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';

import { semantic } from '@/design-tokens';
import { useAuthStore } from '@/shared/api/useAuthStore';
import {
  Badge,
  BottomSheet,
  Button,
  Chip,
  EmptyState,
  Icon,
  IconButton,
  TopNavigation,
  Loading,
} from '@/shared/components';

import {
  type ExchangeHistoryFilter,
  type ExchangeHistoryItemResponse,
  getExchangeHistory,
} from '../../api/mypageApi';
import { mypageKeys } from '../../api/queryKeys';
import { useToastMessage } from '../../hooks/useToastMessage';
import { SheetAction } from '../common/SheetAction';
import { ToastOverlay } from '../common/ToastOverlay';

// G2-1 교환 내역 (3417:82844) · ⋮ 바텀시트 (3461:83097) · 0건 (3461:83394)
// G-04-1 교환 내역 API: 최신순 20개씩, 필터는 서버에서 건다. 줄을 누르면 그 채팅방으로 간다.

const FILTERS: { value: ExchangeHistoryFilter; label: string }[] = [
  { value: 'ALL', label: '전체' },
  { value: 'COMPLETED', label: '교환 완료' },
  { value: 'NOT_MET_OR_CANCELED', label: '교환 안 됨' },
];

/** 내 제품: 하치와레 키링 (외 2건) */
function myItemLabel(names: string[]) {
  if (names.length === 0) return '';
  return names.length === 1 ? names[0] : `${names[0]} (외 ${names.length - 1}건)`;
}

/** 내역 한 줄: 안쪽 16×14 · 아래 선 stroke/subtler. 내 제품 / 상대 제품 / 교환 상대 */
function HistoryRow({
  item,
  onPress,
  onMore,
}: {
  item: ExchangeHistoryItemResponse;
  onPress: () => void;
  onMore: () => void;
}) {
  const completed = item.result === 'COMPLETED';
  const myItem = myItemLabel(item.myItemNames);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${myItem}, ${item.counterpartItemName}, ${item.counterpartNickname}, ${completed ? '교환 완료' : '교환 못함'}`}
      onPress={onPress}
      className="flex-row items-start justify-between gap-2 border-b border-stroke-subtler px-4 py-3.5"
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
    >
      <View className="shrink gap-1">
        <Text numberOfLines={1} className="font-sans text-label-lg font-semibold text-black">
          {myItem}
        </Text>
        <View className="flex-row items-center gap-1">
          <Icon icon={ArrowsLeftRightIcon} size="md" color={semantic.object.assistive} />
          <Text
            numberOfLines={1}
            className="shrink font-sans text-label-sm font-medium text-object-assistive"
          >
            {item.counterpartItemName}
          </Text>
        </View>
        <View className="flex-row items-center gap-1">
          <Icon icon={UserIcon} size="md" weight="fill" color={semantic.object.assistive} />
          <Text
            numberOfLines={1}
            className="shrink font-sans text-label-sm font-medium text-object-assistive"
          >
            {item.counterpartNickname}
          </Text>
        </View>
      </View>
      <View className="flex-row items-center gap-1">
        {/* 화면에는 없지만 주석(G-04-1)에 자동 완료 건은 '자동' 표시 */}
        {item.autoCompleted ? (
          <Badge hierarchy="secondary" variant="alpha">
            자동
          </Badge>
        ) : null}
        {completed ? (
          <Badge hierarchy="primary">교환 완료</Badge>
        ) : (
          <Badge hierarchy="tertiary">교환 못함</Badge>
        )}
        {/* 신고하기는 교환 완료 건에만 있다 (주석 G-04-1). 못 한 건은 자리만 비운다 */}
        {completed ? (
          <IconButton
            icon={DotsThreeVerticalIcon}
            accessibilityLabel="더보기"
            hierarchy="secondary"
            size="md"
            className="self-center"
            onPress={onMore}
          />
        ) : (
          <View className="size-4" />
        )}
      </View>
    </Pressable>
  );
}

export function ExchangeHistoryScreen({ reportCompleted }: { reportCompleted?: string }) {
  const [toast, setToast] = useToastMessage();
  const [shownReport, setShownReport] = useState<string>();
  if (reportCompleted && reportCompleted !== shownReport) {
    setShownReport(reportCompleted);
    setToast('신고를 완료했어요.');
  }
  const [filter, setFilter] = useState<ExchangeHistoryFilter>('ALL');
  const [menuItem, setMenuItem] = useState<ExchangeHistoryItemResponse | null>(null);
  const sessionId = useAuthStore((state) => state.sessionId);
  const signedIn = useAuthStore((state) => !!state.accessToken);

  const history = useInfiniteQuery({
    queryKey: [...mypageKeys.exchangeHistoryList(filter), sessionId],
    queryFn: ({ pageParam }) => getExchangeHistory(filter, pageParam),
    initialPageParam: undefined as string | undefined,
    // 같은 커서가 다시 오면 끝없이 읽지 않게 멈춘다
    getNextPageParam: (page, _pages, _cursor, cursors) =>
      page?.hasNext && page.nextCursor && !cursors.includes(page.nextCursor)
        ? page.nextCursor
        : undefined,
    enabled: signedIn,
  });
  const items = history.data?.pages.flatMap((page) => page?.items ?? []) ?? [];
  const closeMenu = () => setMenuItem(null);

  const openChat = (item: ExchangeHistoryItemResponse) => {
    if (item.chatRoomAvailable && item.chatRoomId) {
      router.push({ pathname: '/chat/[id]', params: { id: String(item.chatRoomId) } });
    } else {
      setToast('나간 채팅방이라 들어갈 수 없어요');
    }
  };

  let body;
  if (history.isPending && signedIn) {
    body = <Loading accessibilityLabel="교환 내역 불러오는 중" />;
  } else if (history.isError && items.length === 0) {
    body = (
      <EmptyState
        title="교환 내역을 불러오지 못했어요."
        action={{ label: '다시 시도', onPress: () => void history.refetch() }}
      />
    );
  } else if (items.length === 0) {
    body = (
      <EmptyState
        title="아직 교환 내역이 없어요"
        description="교환글 목록을 보고 마음에 드는 굿즈를 찾아보세요"
      />
    );
  }

  return (
    <View className="flex-1 bg-surface-standard">
      <TopNavigation type="screen" title="교환 내역" onBack={() => router.back()} />

      <View accessibilityRole="tablist" className="flex-row gap-3 px-4">
        {FILTERS.map(({ value, label }) => {
          const selected = filter === value;
          return (
            <Chip
              key={value}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              hierarchy={selected ? 'primary' : 'secondary'}
              size="md"
              onPress={() => setFilter(value)}
            >
              {label}
            </Chip>
          );
        })}
      </View>

      {body ? (
        <View className="flex-1 justify-center">{body}</View>
      ) : (
        <FlatList
          key={filter}
          data={items}
          keyExtractor={(item) => String(item.exchangeId)}
          renderItem={({ item }) => (
            <HistoryRow
              item={item}
              onPress={() => openChat(item)}
              onMore={() => setMenuItem(item)}
            />
          )}
          contentContainerClassName="gap-1 px-4 pb-6 pt-4"
          onEndReachedThreshold={0.5}
          onEndReached={() => {
            if (history.hasNextPage && !history.isFetching) void history.fetchNextPage();
          }}
          ListFooterComponent={
            history.isFetchingNextPage ? <Loading inline className="py-2" /> : undefined
          }
        />
      )}

      <BottomSheet visible={!!menuItem} onRequestClose={closeMenu}>
        <SheetAction
          icon={SirenIcon}
          label="신고하기"
          destructive
          onPress={() => {
            const memberId = menuItem?.counterpartMemberId;
            closeMenu();
            if (!memberId) return;
            router.push({
              pathname: '/me/exchange-report',
              params: { memberId: String(memberId) },
            });
          }}
        />
        <View className="pb-2 pt-3">
          <Button hierarchy="secondary" size="lg" onPress={closeMenu} className="self-stretch">
            닫기
          </Button>
        </View>
      </BottomSheet>
      <ToastOverlay message={toast} />
    </View>
  );
}
