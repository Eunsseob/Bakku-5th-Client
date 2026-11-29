import { router } from 'expo-router';
import { CalendarBlankIcon } from 'phosphor-react-native/src/icons/CalendarBlank';
import { ClockIcon } from 'phosphor-react-native/src/icons/Clock';
import { MapPinIcon } from 'phosphor-react-native/src/icons/MapPin';
import type { ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { semantic } from '@/design-tokens';
import { Badge, EmptyState, Icon, type IconComponent, TopNavigation } from '@/shared/components';

import { useChatRoom } from '../hooks/useChatRoom';
import type { ExchangeItem } from '../types';
import { formatClock, formatDateDivider } from '../utils/formatTime';
import { CONDITION_LABEL } from './StatusBadges';

// E-1-1 약속 상세 (3233:49066): '약속 확정' 카드를 누르면 열린다.
// 보기 전용이라 누를 수 있는 것이 없고, 약속 취소는 채팅방 + 메뉴에서 한다.

/** 칸 이름 (label/md bold) + 내용. 사이는 칸마다 다르다 (날짜 · 시간 8, 장소 12, 굿즈 16) */
function Section({ label, gap, children }: { label: string; gap: string; children: ReactNode }) {
  return (
    <View className={gap}>
      <Text className="font-sans text-label-md font-semibold text-object-boldest">{label}</Text>
      {children}
    </View>
  );
}

/** BDS Field/Control 값 보기: 높이 50 · r8 · 아이콘 20 + 8 + body/lg */
function ReadOnlyField({
  icon,
  weight,
  children,
}: {
  icon: IconComponent;
  weight?: 'fill';
  children: string;
}) {
  return (
    <View className="flex-row items-center gap-2 rounded-8 border border-stroke-alpha-assistive px-[13px] py-[11px]">
      <Icon icon={icon} size="lg" weight={weight} color={semantic.object.normal} />
      <Text
        numberOfLines={1}
        className="flex-1 font-sans text-body-lg font-normal text-object-bolder"
      >
        {children}
      </Text>
    </View>
  );
}

/** 교환할 굿즈: [개봉 여부 배지 · 이름 label/lg bold]. 개봉 여부를 모르면 이름만 */
function ItemCard({ item }: { item: ExchangeItem }) {
  return (
    <View className="flex-row items-center gap-2 rounded-8 border border-stroke-alpha-assistive px-4 py-3.5">
      {item.condition ? (
        // BDS Badge 는 self-start 라서 감싸서 세로 가운데에 둔다
        <View>
          <Badge hierarchy="tertiary" variant="alpha" size="md">
            {CONDITION_LABEL[item.condition]}
          </Badge>
        </View>
      ) : null}
      <Text
        numberOfLines={1}
        className="shrink font-sans text-label-lg font-semibold text-object-boldest"
      >
        {item.name}
      </Text>
    </View>
  );
}

export function AppointmentDetailScreen({
  roomId,
  messageId,
}: {
  roomId: string;
  /** 누른 '약속 확정' 카드 */
  messageId: string;
}) {
  const insets = useSafeAreaInsets();
  const { room, isLoading } = useChatRoom(roomId);
  const card = room?.messages.find((message) => message.id === messageId);
  const appointment = card?.type === 'proposal' ? card.appointment : undefined;

  return (
    <View className="flex-1 bg-surface-standard">
      <TopNavigation type="screen" title="교환 약속 잡기" onBack={() => router.back()} />
      {appointment ? (
        <ScrollView
          contentContainerClassName="gap-9 px-4 pt-3"
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        >
          <Section label="날짜" gap="gap-2">
            <ReadOnlyField icon={CalendarBlankIcon}>
              {formatDateDivider(appointment.meetAt)}
            </ReadOnlyField>
          </Section>
          <Section label="시간" gap="gap-2">
            <ReadOnlyField icon={ClockIcon}>
              {appointment.isNow
                ? `지금 바로 (${formatClock(appointment.meetAt)})`
                : formatClock(appointment.meetAt)}
            </ReadOnlyField>
          </Section>
          <Section label="장소" gap="gap-3">
            <ReadOnlyField icon={MapPinIcon} weight="fill">
              {appointment.place}
            </ReadOnlyField>
          </Section>
          <Section label="교환할 굿즈" gap="gap-4">
            <View className="gap-2">
              {appointment.items.map((item) => (
                <ItemCard key={item.id} item={item} />
              ))}
            </View>
          </Section>
        </ScrollView>
      ) : (
        <View className="flex-1 justify-center">
          {isLoading ? null : <EmptyState title="약속을 찾을 수 없어요." />}
        </View>
      )}
    </View>
  );
}
