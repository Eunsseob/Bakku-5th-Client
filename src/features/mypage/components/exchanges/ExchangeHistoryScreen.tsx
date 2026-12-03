import { router } from 'expo-router';
import { ArrowsLeftRightIcon } from 'phosphor-react-native/src/icons/ArrowsLeftRight';
import { DotsThreeVerticalIcon } from 'phosphor-react-native/src/icons/DotsThreeVertical';
import { SirenIcon } from 'phosphor-react-native/src/icons/Siren';
import { UserIcon } from 'phosphor-react-native/src/icons/User';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { semantic } from '@/design-tokens';
import {
  Badge,
  BottomSheet,
  Button,
  Chip,
  EmptyState,
  Icon,
  IconButton,
  TopNavigation,
} from '@/shared/components';

import {
  type ExchangeHistory,
  type ExchangeHistoryResult,
  MOCK_EXCHANGE_HISTORY,
} from '../../api/mockExchangeHistory';
import { useToastMessage } from '../../hooks/useToastMessage';
import { SheetAction } from '../common/SheetAction';
import { ToastOverlay } from '../common/ToastOverlay';

// G2-1 교환 내역 (3417:82844) · ⋮ 바텀시트 (3461:83097) · 0건 (3461:83394)
// TODO: 교환 내역 API 가 생기면 서버 데이터로 바꾸고, 줄을 누르면 그 채팅방으로 이동한다 (최신순 20개씩).
//       지금은 Swagger 에 없어서 개발 빌드에서만 목업을 보여준다. 출시 빌드에 가짜 내역이 나오면 안 된다.
const HISTORY = __DEV__ ? MOCK_EXCHANGE_HISTORY : [];

type Filter = 'ALL' | ExchangeHistoryResult;

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'ALL', label: '전체' },
  { value: 'COMPLETED', label: '교환 완료' },
  { value: 'FAILED', label: '교환 안 됨' },
];

/** 내역 한 줄: 안쪽 16×14 · 아래 선 stroke/subtler. 내 제품 / 교환한 게시글 / 교환 상대 */
function HistoryRow({ item, onMore }: { item: ExchangeHistory; onMore: () => void }) {
  const completed = item.result === 'COMPLETED';
  return (
    <View className="flex-row items-start justify-between gap-2 border-b border-stroke-subtler px-4 py-3.5">
      <View className="shrink gap-1">
        <Text numberOfLines={1} className="font-sans text-label-lg font-semibold text-black">
          {item.myItem}
        </Text>
        <View className="flex-row items-center gap-1">
          <Icon icon={ArrowsLeftRightIcon} size="md" color={semantic.object.assistive} />
          <Text
            numberOfLines={1}
            className="shrink font-sans text-label-sm font-medium text-object-assistive"
          >
            {item.postTitle}
          </Text>
        </View>
        <View className="flex-row items-center gap-1">
          <Icon icon={UserIcon} size="md" weight="fill" color={semantic.object.assistive} />
          <Text
            numberOfLines={1}
            className="shrink font-sans text-label-sm font-medium text-object-assistive"
          >
            {item.partnerNickname ?? '탈퇴한 사용자'}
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
    </View>
  );
}

export function ExchangeHistoryScreen() {
  const [toast, setToast] = useToastMessage();
  const [filter, setFilter] = useState<Filter>('ALL');
  const [menuItem, setMenuItem] = useState<ExchangeHistory | null>(null);

  const visible = HISTORY.filter((item) => filter === 'ALL' || item.result === filter);
  const closeMenu = () => setMenuItem(null);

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

      {visible.length === 0 ? (
        <View className="flex-1 justify-center">
          <EmptyState
            title="아직 교환 내역이 없어요"
            description="교환글 목록을 보고 마음에 드는 굿즈를 찾아보세요"
          />
        </View>
      ) : (
        <ScrollView contentContainerClassName="gap-1 px-4 pb-6 pt-4">
          {visible.map((item) => (
            <HistoryRow key={item.id} item={item} onMore={() => setMenuItem(item)} />
          ))}
        </ScrollView>
      )}

      <BottomSheet visible={!!menuItem} onRequestClose={closeMenu}>
        <SheetAction
          icon={SirenIcon}
          label="신고하기"
          destructive
          onPress={() => {
            closeMenu();
            // TODO: 교환 내역 API 로 상대 · 채팅방 ID 를 받으면 RP-1 신고(사유에 ITEM_PROBLEM 포함)로 연결
            setToast('신고 기능은 준비 중이에요');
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
