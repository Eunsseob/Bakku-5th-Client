import type { Appointment } from '@/features/appointment/chat/types';
import { formatClock, formatDateDivider } from '@/features/appointment/chat/utils/formatTime';
import { ArrowsLeftRightIcon } from 'phosphor-react-native/src/icons/ArrowsLeftRight';
import { CalendarCheckIcon } from 'phosphor-react-native/src/icons/CalendarCheck';
import { ClockIcon } from 'phosphor-react-native/src/icons/Clock';
import { MapPinIcon } from 'phosphor-react-native/src/icons/MapPin';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { primitive } from '@/design-tokens';
import { Button, Divider, Icon, type IconComponent } from '@/shared/components';

import type { CompletionState } from '../types';

// F. 교환 완료 카드 (채팅방 메시지). Figma BDS '💻 F. 교환 완료' · '💻F-1. 교환실패사유' · '💻 F-2. 교환완료상태 엇갈림'
// BDS Chatbubble/reserveationcard: 흰 바탕 · stroke-subtler 테두리 r12, 안쪽 14·12, 사이 10
// 제목 body/md Medium object-boldest → 8 → [Divider → 12 → 내용 label/md object-bold (줄 사이 8)] → 안내 · 버튼(sm, 사이 8)

// primitive.gray 는 JS 에서 단계를 펼쳐 만들어 숫자 키 타입이 빠져 있다
const GRAY = primitive.gray as unknown as Record<number, string>;

const TITLE: Record<CompletionState, string> = {
  // F-1 교환 확정 메시지
  asking: '교환을 완료했나요?',
  // F-2 교환 확정 메시지-성공 · F2-1 · F2-1-2
  completed: '교환에 성공했어요!',
  partnerCompleted: '교환에 성공했어요!',
  disputed: '교환에 성공했어요!',
  // F-3 교환 확정 메시지-실패
  cancelled: '약속이 취소됐어요',
  // F1-2 합의 취소-취소사유 남기기
  mutualCancelled: '합의하에 교환을 취소했어요',
  // F1-3 합의 취소-작성 기간 지남
  reasonExpired: '취소 사유 작성 기간이 지났어요',
};

/** 아이콘 16 + label/md Regular */
function DetailRow({ icon, children }: { icon: IconComponent; children: ReactNode }) {
  return (
    <View className="flex-row items-start gap-2">
      <View className="py-0.5">
        <Icon icon={icon} size="md" color={GRAY[300]} />
      </View>
      <View className="flex-1 gap-0.5">{children}</View>
    </View>
  );
}

function DetailText({ children }: { children: string }) {
  return <Text className="font-sans text-label-md font-normal text-object-bold">{children}</Text>;
}

type CompletionCardProps = {
  appointment: Appointment;
  state: CompletionState;
  /** 합의 취소 뒤 취소사유를 남길 수 있는 기간(일). 서버가 아직 주지 않아 모르면 'N' 으로 둔다 */
  reasonDeadlineDays?: number;
  /** [교환했어요] → F-1-2 바텀시트 */
  onComplete: () => void;
  /** [교환하지 못했어요] · [취소사유 남기기] → F-1-3 취소사유 바텀시트 */
  onFail: () => void;
};

export function CompletionCard({
  appointment,
  state,
  reasonDeadlineDays,
  onComplete,
  onFail,
}: CompletionCardProps) {
  const succeeded = state === 'completed' || state === 'partnerCompleted';

  return (
    <View className="w-[250px] gap-2.5 rounded-12 border border-stroke-subtler bg-surface-standard px-3 py-3.5">
      <View className="gap-2">
        <Text
          accessibilityRole="header"
          className="font-sans text-body-md font-medium text-object-boldest"
        >
          {TITLE[state]}
        </Text>
        <View className="gap-3">
          <Divider />
          <View className="gap-2">
            <DetailRow icon={ArrowsLeftRightIcon}>
              {appointment.items.map((item) => (
                <DetailText key={item.id}>{item.name}</DetailText>
              ))}
            </DetailRow>
            <DetailRow icon={CalendarCheckIcon}>
              <DetailText>{formatDateDivider(appointment.meetAt)}</DetailText>
            </DetailRow>
            <DetailRow icon={ClockIcon}>
              <DetailText>{formatClock(appointment.meetAt)}</DetailText>
            </DetailRow>
            <DetailRow icon={MapPinIcon}>
              <DetailText>{appointment.place}</DetailText>
            </DetailRow>
          </View>
        </View>
      </View>

      {succeeded ? (
        <Text className="font-sans text-label-md font-semibold text-accent-bold">
          소중한 굿즈와 행복한 시간 보내세요!
        </Text>
      ) : null}

      {state === 'disputed' ? (
        <Text className="font-sans text-label-md font-semibold text-object-normal">
          {'취소사유를 남겼어요.\n빠른 시일 내 처리를 도와드릴게요.'}
        </Text>
      ) : null}

      {state === 'mutualCancelled' ? (
        <Text className="font-sans text-label-md font-normal text-object-assistive">
          {`취소 사유는 ${reasonDeadlineDays ?? 'N'}일 이내에 작성해야해요`}
        </Text>
      ) : null}

      {state === 'asking' ? (
        <View className="gap-2">
          <Button hierarchy="secondary" size="sm" onPress={onFail} className="self-stretch">
            교환하지 못했어요
          </Button>
          <Button hierarchy="primary" size="sm" onPress={onComplete} className="self-stretch">
            교환했어요
          </Button>
        </View>
      ) : null}

      {/* F2-1: 상대가 먼저 완료했어도 나는 교환하지 못했다고 답할 수 있다 */}
      {state === 'partnerCompleted' ? (
        <Button hierarchy="secondary" size="sm" onPress={onFail} className="self-stretch">
          교환하지 못했어요
        </Button>
      ) : null}

      {state === 'mutualCancelled' ? (
        <Button hierarchy="secondary" size="sm" onPress={onFail} className="self-stretch">
          취소사유 남기기
        </Button>
      ) : null}
    </View>
  );
}
