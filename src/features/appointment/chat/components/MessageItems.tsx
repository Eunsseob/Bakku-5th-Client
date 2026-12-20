import { Image } from 'expo-image';
import { ArrowCounterClockwiseIcon } from 'phosphor-react-native/src/icons/ArrowCounterClockwise';
import { CaretRightIcon } from 'phosphor-react-native/src/icons/CaretRight';
import { XIcon } from 'phosphor-react-native/src/icons/X';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { semantic } from '@/design-tokens';
import { CompletionCard } from '@/features/completion/review';
import { Button, Icon } from '@/shared/components';

import { useImageSource } from '../hooks/useImageSource';
import type { ChatMessage, ExchangeItem } from '../types';
import { formatClock, formatDateDivider } from '../utils/formatTime';
import { ProposalCard } from './AppointmentCards';
import { ItemConditionBadge } from './StatusBadges';

/** 말풍선 글자: body/md 크기에 행간 18 (BDS Chatbubble/message, 15/18 스타일이 따로 없다) */
const BUBBLE_TEXT = 'text-body-md leading-[18px]';

/** BDS Timedivider: [선 118] 날짜 label/sm subtle [선 118], 선은 stroke/subtle */
export function DateDivider({ date }: { date: string }) {
  return (
    <View className="flex-row items-center pb-1 pt-2">
      <View className="h-px w-[118px] bg-stroke-subtle" />
      <Text className="flex-1 text-center font-sans text-label-sm font-normal text-object-assistive">
        {formatDateDivider(date)}
      </Text>
      <View className="h-px w-[118px] bg-stroke-subtle" />
    </View>
  );
}

/** E5-6 전송 실패: 시각 자리의 빨간 칸 (r8 · 안쪽 6·4) 에 다시 보내기 · 삭제 아이콘 16 (사이 6) */
function FailedActions({ onResend, onDiscard }: { onResend: () => void; onDiscard: () => void }) {
  return (
    <View className="flex-row gap-1.5 rounded-8 bg-theme-red-bold px-1.5 py-1">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="다시 보내기"
        hitSlop={{ top: 12, bottom: 12, left: 16, right: 3 }}
        onPress={onResend}
      >
        <Icon icon={ArrowCounterClockwiseIcon} size="md" color={semantic.object.inverse.boldest} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="메시지 삭제"
        hitSlop={{ top: 12, bottom: 12, left: 3, right: 8 }}
        onPress={onDiscard}
      >
        <Icon icon={XIcon} size="md" color={semantic.object.inverse.boldest} />
      </Pressable>
    </View>
  );
}

/**
 * 말풍선 줄: 반대쪽을 64 비우고, 시각(BDS Chatbubble/time: label/xs subtle)은 말풍선 옆 아래에 붙는다.
 * fullWidth: 폭이 정해진 카드(약속 카드 250)는 반대쪽을 비우지 않는다
 * side: 시각 대신 보여줄 것 (전송 실패). null 이면 비운다
 */
function Row({
  mine,
  sentAt,
  fullWidth = false,
  side,
  children,
}: {
  mine: boolean;
  sentAt: string;
  fullWidth?: boolean;
  side?: ReactNode;
  children: ReactNode;
}) {
  const time =
    side === undefined ? (
      <Text className="font-sans text-label-xs font-normal text-object-subtle">
        {formatClock(sentAt)}
      </Text>
    ) : (
      side
    );
  const reserve = fullWidth ? '' : mine ? 'pl-16' : 'pr-16';
  return (
    <View
      className={`flex-row items-end gap-2 ${mine ? 'justify-end' : 'justify-start'} ${reserve}`}
    >
      {mine ? time : null}
      <View className="shrink">{children}</View>
      {mine ? null : time}
    </View>
  );
}

/**
 * BDS Chatbubble/itemcard: 교환 요청 물건마다 카드 하나 (247 · r16 · 테두리 stroke/alpha/subtler)
 * 사진 136 → [이름 body/md bold] [개봉 여부 배지 · 화살표 14]
 */
function ItemCard({ item, onPress }: { item: ExchangeItem; onPress?: () => void }) {
  const imageSource = useImageSource();
  return (
    <Pressable
      accessibilityRole={onPress ? 'link' : undefined}
      accessibilityLabel={item.name}
      disabled={!onPress}
      onPress={onPress}
      className="w-[247px] overflow-hidden rounded-16 border border-stroke-alpha-subtler"
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
    >
      {item.imageUrl ? (
        <Image
          source={imageSource(item.imageUrl)}
          cachePolicy="memory-disk"
          transition={150}
          contentFit="cover"
          style={{ height: 136, backgroundColor: semantic.object.inverse.bolder }}
        />
      ) : (
        <View className="h-[136px] bg-object-inverse-bolder" />
      )}
      <View className="flex-row items-center gap-2.5 rounded-16 bg-surface-standard px-2.5 py-3">
        <Text
          numberOfLines={1}
          className="flex-1 font-sans text-body-md font-medium text-object-boldest"
        >
          {item.name}
        </Text>
        <View className="flex-row items-center gap-1">
          <ItemConditionBadge condition={item.condition} />
          {onPress && <Icon icon={CaretRightIcon} size="sm" color={semantic.object.alternative} />}
        </View>
      </View>
    </Pressable>
  );
}

/**
 * BDS Chatbubble/itemsModify (E-2-7 · E-2-8): 흰 바탕 · 테두리 stroke/alpha/subtle · r12 · 폭 269
 * 안쪽 위 6 · 좌우 10 · 아래 12, 문구(안쪽 10·8, body/md bold alternative) 4 [게시글 보러가기]
 */
function PostUpdatedCard({ text, onPress }: { text: string; onPress?: () => void }) {
  return (
    <View className="w-[269px] gap-1 rounded-12 border border-stroke-alpha-subtle bg-surface-standard px-2.5 pb-3 pt-1.5">
      <Text className="px-2.5 py-2 font-sans text-body-md font-medium text-object-alternative">
        {text}
      </Text>
      <Button
        hierarchy="secondary"
        size="sm"
        disabled={!onPress}
        onPress={onPress}
        className="self-stretch"
      >
        게시글 보러가기
      </Button>
    </View>
  );
}

/** BDS Chatbubble/items state=*-delete (E-2-9): 247×48 · 테두리 stroke/alpha/subtler · r12 · 안쪽 10·12 (테두리 1 포함) */
function PostDeletedCard() {
  return (
    <View className="w-[247px] rounded-12 border border-stroke-alpha-subtler bg-surface-standard px-[9px] py-[11px]">
      <Text className="font-sans text-body-md font-medium text-object-assistive">
        게시글이 삭제됐어요
      </Text>
    </View>
  );
}

function PhotoBubble({ uri }: { uri: string }) {
  const imageSource = useImageSource();
  return (
    <Image
      source={imageSource(uri)}
      cachePolicy="memory-disk"
      transition={150}
      contentFit="cover"
      accessibilityLabel="보낸 사진"
      style={{ width: 200, height: 200, borderRadius: 12 }}
    />
  );
}

type MessageItemProps = {
  message: ChatMessage;
  onRequestItemPress?: (item: ExchangeItem) => void;
  onAcceptProposal?: (messageId: string) => void;
  onRejectProposal?: (messageId: string) => void;
  /** 내가 보낸 제안 [제안 취소] (A-6 철회) */
  onWithdrawProposal?: (messageId: string) => void;
  /** '약속 확정' 카드 → 약속 상세(E-1) */
  onOpenAppointment?: (messageId: string) => void;
  /** 게시글 수정 카드 [게시글 보러가기] */
  onOpenPost?: (postId: number) => void;
  /** E5-6 전송에 실패한 메시지 다시 보내기 · 삭제 */
  onResend?: (outboxId: string) => void;
  onDiscard?: (outboxId: string) => void;
  /** F-1 [무사히 교환했어요] */
  onCompleteExchange?: (messageId: string) => void;
  /** F-1 [교환하지 못했어요] */
  onCancelExchange?: (messageId: string) => void;
};

export function MessageItem({
  message,
  onRequestItemPress,
  onAcceptProposal,
  onRejectProposal,
  onWithdrawProposal,
  onOpenAppointment,
  onOpenPost,
  onResend,
  onDiscard,
  onCompleteExchange,
  onCancelExchange,
}: MessageItemProps) {
  const mine = message.sender === 'me';

  if (message.type === 'system' && message.boxed) {
    // BDS Chat divider state=out (E6-3): surface/deeper 칸 r8 · 안쪽 16·4, label/sm
    return (
      <View className="self-center rounded-8 bg-surface-deeper px-4 py-1">
        <Text className="text-center font-sans text-label-sm font-normal text-object-assistive">
          {message.text}
        </Text>
      </View>
    );
  }

  if (message.type === 'system') {
    // 서버 시스템 메시지 · 따로 그릴 카드가 없는 카드: 가운데 회색 안내
    return (
      <Text className="self-center px-4 py-1 text-center font-sans text-label-sm font-normal text-object-alternative">
        {message.text}
      </Text>
    );
  }

  if (message.type === 'postUpdated') {
    const { postId } = message;
    return (
      <Row mine={mine} sentAt={message.sentAt} fullWidth>
        <PostUpdatedCard
          text={message.text}
          onPress={postId === undefined ? undefined : () => onOpenPost?.(postId)}
        />
      </Row>
    );
  }

  if (message.type === 'postDeleted') {
    return (
      <Row mine={mine} sentAt={message.sentAt} fullWidth>
        <PostDeletedCard />
      </Row>
    );
  }

  if (message.type === 'completion') {
    // 바꾸가 보내는 안내 카드라 보낸 사람과 상관없이 왼쪽, 시각은 카드 오른쪽 아래
    return (
      <Row mine={false} sentAt={message.sentAt}>
        <CompletionCard
          appointment={message.appointment}
          state={message.state}
          reasonDeadlineDays={message.reasonDeadlineDays}
          onComplete={() => onCompleteExchange?.(message.id)}
          onFail={() => onCancelExchange?.(message.id)}
        />
      </Row>
    );
  }

  if (message.type === 'proposal') {
    // BDS Chatbubble/reserve: 받은 카드는 [카드 8 시각], 보낸 카드는 [시각 8 카드]
    return (
      <Row mine={mine} sentAt={message.sentAt} fullWidth>
        <ProposalCard
          mine={mine}
          appointment={message.appointment}
          state={message.state}
          onAccept={() => onAcceptProposal?.(message.id)}
          onReject={() => onRejectProposal?.(message.id)}
          onWithdraw={() => onWithdrawProposal?.(message.id)}
          onOpenDetail={() => onOpenAppointment?.(message.id)}
        />
      </Row>
    );
  }

  if (message.type === 'request') {
    // BDS Chatbubble/items (E-2-1 · E-2-2): 받은 쪽 · 보낸 쪽 모두 물건마다 카드 + 시각
    return (
      <View className="gap-5">
        {message.items.map((item) => {
          const canOpen = item.postId || item.hasOfferDetails;
          return (
            <Row key={item.id} mine={mine} sentAt={message.sentAt} fullWidth>
              <ItemCard
                item={item}
                onPress={canOpen && onRequestItemPress ? () => onRequestItemPress(item) : undefined}
              />
            </Row>
          );
        })}
      </View>
    );
  }

  const { outbox } = message;
  let side: ReactNode;
  if (outbox?.failed) {
    side = outbox.showActions ? (
      <FailedActions
        onResend={() => onResend?.(outbox.id)}
        onDiscard={() => onDiscard?.(outbox.id)}
      />
    ) : null;
  }

  if (message.type === 'image') {
    return (
      <Row mine={mine} sentAt={message.sentAt} side={side}>
        <PhotoBubble uri={message.uri} />
      </Row>
    );
  }

  // BDS Chatbubble/message: 최대 247 · 안쪽 10·8 · r12
  // received: accent/bold 바탕 흰 글자, sent: surface/deeper 바탕 gray/800 글자
  return (
    <Row mine={mine} sentAt={message.sentAt} side={side}>
      <View
        className={`max-w-[247px] rounded-12 px-2.5 py-2 ${mine ? 'bg-surface-deeper' : 'bg-accent-bold'}`}
      >
        <Text
          className={`font-sans font-normal ${BUBBLE_TEXT} ${mine ? 'text-gray-800' : 'text-object-inverse-boldest'}`}
        >
          {message.text}
        </Text>
      </View>
    </Row>
  );
}
