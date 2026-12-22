import { useQuery } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { BellIcon } from 'phosphor-react-native/src/icons/Bell';
import { CaretRightIcon } from 'phosphor-react-native/src/icons/CaretRight';
import { type ComponentRef, Fragment, useCallback, useRef } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { useHasUnreadNotifications } from '@/features/notifications';
import { Badge, Button, Divider, MenuRow, TextDivider, TopNavigation } from '@/shared/components';
import { useTabReselect } from '@/shared/hooks/useTabReselect';

import { getMyInfo, getMyPostCounts } from '../../api/mypageApi';
import { mypageKeys } from '../../api/queryKeys';
import { DEFAULT_MANNER_TIER, MANNER_TIERS } from '../../utils/mannerTier';
import { GradeIcon } from '../common/GradeIcon';

// G. 마이페이지 (2729:30645 · 등급별 카드 3627:52068)
// 프로필 카드(MB-2 등급 · 닉네임 · 교환 횟수) [내 프로필] · 글 개수(PO-13) · 내가 올린 교환글 · 교환 내역 · 설정

export function MyPageScreen() {
  const hasUnreadNotifications = useHasUnreadNotifications();
  // 마이 탭을 다시 누르면 맨 위로 (안쪽 화면에 있었으면 Stack 이 마이페이지 첫 화면으로 돌린다)
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  useTabReselect(scrollRef);
  const me = useQuery({ queryKey: mypageKeys.me, queryFn: getMyInfo });
  const counts = useQuery({ queryKey: mypageKeys.postCounts, queryFn: getMyPostCounts });

  // 탭은 화면을 계속 띄워 두므로, 글을 올리거나 교환하고 돌아오면 다시 읽는다
  const { refetch: refetchMe } = me;
  const { refetch: refetchCounts } = counts;
  useFocusEffect(
    useCallback(() => {
      void refetchMe({ cancelRefetch: false });
      void refetchCounts({ cancelRefetch: false });
    }, [refetchMe, refetchCounts]),
  );

  // 교환 0회면 서버가 등급을 주지 않는다. 내 프로필(초기 상태 3863:53340)처럼 교환연습생으로 보여준다
  const tier = me.data ? (me.data.mannerTier ?? DEFAULT_MANNER_TIER) : undefined;
  const tierStyle = tier ? MANNER_TIERS[tier] : undefined;
  const countItems = [
    { label: '교환 가능', value: counts.data?.available },
    { label: '예약중', value: counts.data?.reserved },
    { label: '교환 완료', value: counts.data?.completed },
  ];

  return (
    <View className="flex-1 bg-surface-standard">
      <TopNavigation
        type="home"
        title="마이페이지"
        actions={[
          {
            icon: BellIcon,
            accessibilityLabel: '알림',
            onPress: () => router.push('/notifications'),
            badge: hasUnreadNotifications,
          },
        ]}
      />
      <ScrollView ref={scrollRef} contentContainerClassName="pb-6">
        {/* 프로필 카드: 테두리 stroke/alpha/subtle · r16 · 안쪽 왼20 오14 위아래20 · 간격 8 */}
        <View className="mx-4 mt-4 flex-row items-center gap-2 rounded-16 border border-stroke-alpha-subtle py-5 pl-5 pr-3.5">
          {tier ? <GradeIcon tier={tier} /> : null}
          <View className="flex-1 gap-1">
            <Text
              numberOfLines={1}
              className="font-sans text-title-1 font-semibold text-object-bolder"
            >
              {me.data?.nickname ?? (me.isError ? '정보를 불러오지 못했어요' : ' ')}
            </Text>
            {/* [등급 배지] · 교환 N 회 (label/sm · alternative) */}
            <View className="flex-row items-center gap-1">
              {tierStyle ? (
                <>
                  <Badge {...tierStyle.badge} variant="alpha" size="md">
                    {tierStyle.label}
                  </Badge>
                  <TextDivider />
                </>
              ) : null}
              <Text className="font-sans text-label-sm font-normal text-object-alternative">
                {me.data ? `교환 ${me.data.completedCount} 회` : ' '}
              </Text>
            </View>
          </View>
          <Button
            hierarchy="secondary"
            size="xs"
            className="self-center"
            onPress={() => router.push('/me/profile')}
          >
            내 프로필
          </Button>
        </View>

        {/* 글 개수: surface/deep · r16 · 높이 70 · 세 칸 사이 세로선 46 */}
        <View className="mx-4 mt-3 h-[70px] flex-row items-center gap-2 rounded-16 bg-surface-deep px-2">
          {countItems.map(({ label, value }, index) => (
            <Fragment key={label}>
              {index > 0 ? <View className="h-[46px] w-px bg-stroke-subtler" /> : null}
              <View accessible className="flex-1 items-center">
                <Text className="font-sans text-label-sm font-normal text-object-assistive">
                  {label}
                </Text>
                <Text className="font-sans text-title-2 font-semibold text-object-boldest">
                  {value ?? '-'}
                </Text>
              </View>
            </Fragment>
          ))}
        </View>

        {/* 디바이더 360 가운데 */}
        <Divider className="mx-[7.5px] mt-6" />

        <View className="mt-[11px] gap-2">
          <MenuRow
            label="내가 올린 교환글"
            trailingIcon={CaretRightIcon}
            onPress={() => router.push('/mypage/posts')}
          />
          <MenuRow
            label="교환 내역"
            trailingIcon={CaretRightIcon}
            onPress={() => router.push('/me/exchanges')}
          />
          <MenuRow
            label="설정"
            trailingIcon={CaretRightIcon}
            onPress={() => router.push('/mypage/settings')}
          />
        </View>
      </ScrollView>
    </View>
  );
}
