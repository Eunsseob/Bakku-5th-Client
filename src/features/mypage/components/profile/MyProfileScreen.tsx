import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { MapPinIcon } from 'phosphor-react-native/src/icons/MapPin';
import { NotePencilIcon } from 'phosphor-react-native/src/icons/NotePencil';
import { UserIcon } from 'phosphor-react-native/src/icons/User';
import { ScrollView, Text, View } from 'react-native';

import { semantic } from '@/design-tokens';
import {
  Badge,
  Button,
  Chip,
  Divider,
  EmptyState,
  Icon,
  type IconComponent,
  MenuRow,
  TopNavigation,
} from '@/shared/components';

import {
  getMyInfo,
  getNoShows,
  type MyInfoResponse,
  type NoShowResponse,
} from '../../api/mypageApi';
import { mypageKeys } from '../../api/queryKeys';
import { DEFAULT_MANNER_TIER } from '../../utils/mannerTier';
import { MannerCard } from './MannerCard';

// G1-1 내 프로필 (3376:49236) · 초기 상태 (3863:53340)
// MB-2 닉네임 · 교환 완료 횟수 · 등급과 점수 · 이용 상태, MB-8 노쇼 기록

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

function formatDate(iso: string) {
  const date = new Date(iso);
  return `${date.getMonth() + 1}월 ${date.getDate()}일`;
}

/** 10월 30일 (목) 오후 3:00 */
function formatAppointment(iso: string) {
  const date = new Date(iso);
  const hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${formatDate(iso)} (${WEEKDAYS[date.getDay()]}) ${hours < 12 ? '오전' : '오후'} ${hours % 12 || 12}:${minutes}`;
}

/** 정상 · 정상 · 경고 n회 · 경고 n회 · 7일 이용 제한 중 (M월 D일까지). 서버 구현 전에는 경고 · 제한이 null */
function usageStatus(info?: MyInfoResponse) {
  if (!info) return ' ';
  const { warningCount, restrictedUntil } = info;
  if (restrictedUntil) {
    return `경고 ${warningCount ?? 0}회 · 7일 이용 제한 중 (${formatDate(restrictedUntil)}까지)`;
  }
  return warningCount === null ? '정상' : `정상 · 경고 ${warningCount}회`;
}

/** 채운 아이콘 16 + 간격 4 + label/sm */
function NoShowDetail({ icon, children }: { icon: IconComponent; children: string }) {
  return (
    <View className="flex-row items-center gap-1">
      <Icon icon={icon} size="md" weight="fill" color={semantic.object.subtler} />
      <Text
        numberOfLines={1}
        className="shrink font-sans text-label-sm font-medium text-object-assistive"
      >
        {children}
      </Text>
    </View>
  );
}

/** 노쇼 한 건: 테두리 stroke/subtler · r10 · 안쪽 16×14 */
function NoShowCard({ item }: { item: NoShowResponse }) {
  return (
    <View className="flex-row items-start justify-between gap-2 rounded-10 border border-stroke-subtler px-4 py-3.5">
      <View className="shrink gap-1">
        <Text className="font-sans text-label-lg font-semibold text-black">
          {formatAppointment(item.scheduledAt)}
        </Text>
        <View className="gap-0.5">
          <NoShowDetail icon={UserIcon}>{item.counterpartNickname}</NoShowDetail>
          <NoShowDetail icon={MapPinIcon}>{item.placeName}</NoShowDetail>
        </View>
      </View>
      {item.status === 'CONFIRMED' ? (
        <Badge theme="red" variant="alpha">
          인정
        </Badge>
      ) : (
        <Badge hierarchy="secondary" variant="alpha">
          확인 중
        </Badge>
      )}
    </View>
  );
}

export function MyProfileScreen() {
  const me = useQuery({ queryKey: mypageKeys.me, queryFn: getMyInfo });
  const noShowQuery = useQuery({ queryKey: mypageKeys.noShows, queryFn: () => getNoShows() });
  const info = me.data;

  if (me.isError && !info) {
    return (
      <View className="flex-1 bg-surface-standard">
        <TopNavigation type="screen" title="내 프로필" onBack={() => router.back()} />
        <View className="flex-1 justify-center">
          <EmptyState
            title="프로필을 불러오지 못했어요."
            action={{ label: '다시 시도', onPress: () => void me.refetch() }}
          />
        </View>
      </View>
    );
  }

  // 인정되지 않은 건(DISMISSED)은 보여주지 않는다. 개수는 MB-2 값이 먼저고, 없으면 목록에서 센다
  const noShows = noShowQuery.data?.content.filter((item) => item.status !== 'DISMISSED');
  const countOf = (status: NoShowResponse['status']) =>
    noShows?.filter((item) => item.status === status).length;
  const confirmedCount = info?.noShow?.confirmedCount ?? countOf('CONFIRMED');
  const pendingCount = info?.noShow?.pendingCount ?? countOf('PENDING');

  // 교환 0회(초기 상태 3863:53340)도 '교환완료 0회'
  const summary = info ? `교환완료 ${info.completedCount}회` : ' ';

  return (
    <View className="flex-1 bg-surface-standard">
      <TopNavigation type="screen" title="내 프로필" onBack={() => router.back()} />
      <ScrollView contentContainerClassName="pb-6 pt-6">
        <View className="gap-6 px-4">
          <View className="flex-row items-center justify-between gap-3">
            <View className="flex-1">
              <Text
                numberOfLines={1}
                className="font-sans text-title-2 font-semibold text-object-boldest"
              >
                {info?.nickname ?? ' '}
              </Text>
              <Text className="font-sans text-body-lg font-normal text-object-alternative">
                {summary}
              </Text>
            </View>
            <Button
              hierarchy="secondary"
              size="xs"
              leadingIcon={NotePencilIcon}
              onPress={() => router.push('/me/nickname')}
              className="self-center"
            >
              수정하기
            </Button>
          </View>
          {/* 교환 0회면 서버가 등급 · 점수를 주지 않는다. 그래도 교환연습생 · 0점으로 보여준다 */}
          <MannerCard
            tier={info ? (info.mannerTier ?? DEFAULT_MANNER_TIER) : undefined}
            score={info ? (info.mannerScore ?? 0) : undefined}
            completedCount={info?.completedCount}
            noShowCount={confirmedCount}
          />
          <Divider />
        </View>

        {/* 노쇼 기록: 제목 줄 44 · 개수 칩 · 카드(간격 14) */}
        <View className="mt-[23px] gap-1">
          <MenuRow label="노쇼 기록" />
          <View className="gap-2 px-4">
            <View className="flex-row gap-2">
              <Chip disabled accessibilityRole="text" size="md">
                {`인정 ${confirmedCount ?? '-'}건`}
              </Chip>
              <Chip disabled accessibilityRole="text" size="md">
                {`확인 중 ${pendingCount ?? '-'}건`}
              </Chip>
            </View>
            {noShowQuery.isError && !noShows ? (
              <EmptyState
                title="노쇼 기록을 불러오지 못했어요."
                action={{ label: '다시 시도', onPress: () => void noShowQuery.refetch() }}
              />
            ) : null}
            {noShows?.length ? (
              <View className="gap-3.5">
                {noShows.map((item) => (
                  <NoShowCard key={item.noShowId} item={item} />
                ))}
              </View>
            ) : null}
          </View>
        </View>

        <Divider className="mx-4 mt-6" />
        <View className="mt-2 min-h-11 flex-row items-center justify-between gap-6 px-4 py-2.5">
          <Text className="font-sans text-label-lg font-normal text-object-bolder">이용 상태</Text>
          <Text className="shrink text-right font-sans text-label-lg font-semibold text-object-bolder">
            {usageStatus(info)}
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}
