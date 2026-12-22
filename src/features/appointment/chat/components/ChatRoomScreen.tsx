import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { ArrowsLeftRightIcon } from 'phosphor-react-native/src/icons/ArrowsLeftRight';
import { ArrowRightIcon } from 'phosphor-react-native/src/icons/ArrowRight';
import { BellSimpleIcon } from 'phosphor-react-native/src/icons/BellSimple';
import { BellSimpleSlashIcon } from 'phosphor-react-native/src/icons/BellSimpleSlash';
import { CalendarCheckIcon } from 'phosphor-react-native/src/icons/CalendarCheck';
import { DotsThreeVerticalIcon } from 'phosphor-react-native/src/icons/DotsThreeVertical';
import { ImageIcon } from 'phosphor-react-native/src/icons/Image';
import { SirenIcon } from 'phosphor-react-native/src/icons/Siren';
import { UserIcon } from 'phosphor-react-native/src/icons/User';
import { XIcon } from 'phosphor-react-native/src/icons/X';
import { Fragment, useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  Text,
  View,
} from 'react-native';

import { semantic } from '@/design-tokens';
import {
  CompleteConfirmSheet,
  type ConfirmationRequest,
  type ConfirmResult,
  MutualCancelModal,
  type NotMetReason,
  NotMetReasonSheet,
  useConfirmExchange,
} from '@/features/completion/review';
import { EmptyState, Icon, Modal, Toast, TopNavigation } from '@/shared/components';
import { runAsync } from '@/shared/utils/runAsync';

import type { LeaveImpact } from '../api/chatApi';
import type { AppointmentButton } from '../api/exchangeApi';
import { useChatRoom } from '../hooks/useChatRoom';
import { useImageSource } from '../hooks/useImageSource';
import type { ChatRoomDetail } from '../types';
import { appointmentButtonOf } from '../utils/appointmentButton';
import { isDifferentDay } from '../utils/formatTime';
import { AppointmentBanner } from './AppointmentCards';
import { ChatInput, ChatInputNotice } from './ChatInput';
import { DateDivider, MessageItem } from './MessageItems';
import { SheetMenu, type SheetMenuOption } from './SheetMenu';
import { ExchangeStatusBadge } from './StatusBadges';

// E-2 ~ E-5: 1:1 채팅방, E-2-4 채팅방 옵션, E-3 + 메뉴, E-5 약속 제안 카드 · 수락 모달 · 약속 확정(예약중)
// F-1 (1차): 교환 완료 확인 카드, 교환 확정 시트, 성공 · 취소 카드, 토스트
// F-1 교환실패사유: 합의 취소 확인 모달 · F-2 교환완료상태 엇갈림: 상대만 완료한 카드에서 [교환하지 못했어요]

/** + 메뉴 시트가 사라지는 시간 */
const SHEET_CLOSE_MS = 350;
/** 토스트가 떠 있는 시간 */
const TOAST_MS = 3000;

/** E-3 사진 선택: 한 번에 보낼 수 있는 사진 수 */
const MAX_PHOTOS = 5;

/** 맨 아래에서 이 거리 안이면 새 메시지를 따라 내려간다 */
const NEAR_BOTTOM = 80;
/** 맨 위에서 이 거리 안이면 이전 메시지를 불러온다 */
const NEAR_TOP = 200;

/** 서버 요청이 실패했을 때 */
const RETRY_MESSAGE = '잠시 후 다시 시도해 주세요';

type ToastMessage = { title: string; description?: string };

/** E4-1-2 · E4-1-3 채팅방 알림 끄기 · 켜기 */
const NOTIFICATION_TOAST = {
  off: {
    title: '이 채팅방의 알림을 받지 않아요',
    description: '약속, 교환 요청 알림도 오지 않으니 주의하세요',
  },
  on: {
    title: '채팅 알림을 받아요',
    description: '약속, 교환 요청 알림을 함께 받을 수 있어요',
  },
} satisfies Record<string, ToastMessage>;

/** CH-7 나가기 확인 팝업: CH-2 leaveImpact 로 고른다 */
const LEAVE_MODAL: Record<
  LeaveImpact,
  { title: string; description: string; destructive?: boolean }
> = {
  // E4-1-4 나가기 모달
  NONE: {
    title: '대화방을 나갈까요?',
    description: '대화방을 나가면 다시 들어올 수 없어요',
    destructive: true,
  },
  // TODO: 확정된 약속이 있을 때는 E3-1-3 과 E4-1-5 가 서로 달라서 디자인이 정해지면 맞춘다
  UNILATERAL_CANCEL: {
    title: '채팅방을 나갈까요?',
    description: '나가면 확정된 약속이 취소돼요. 나간 채팅방은 다시 들어올 수 없어요.',
  },
  UNILATERAL_CANCEL_IMMINENT: {
    title: '채팅방을 나갈까요?',
    description:
      '약속이 얼마 남지 않아 지금 나가면 매너 지표에 반영돼요. 나간 채팅방은 다시 들어올 수 없어요.',
  },
  // E6-2 교환 확인 메시지-나가기 모달
  COMPLETE_EXCHANGE: {
    title: '대화방을 나갈까요?',
    description: '완료되지 않은 교환이 있어요.\n대화방을 나가면 교환 완료 처리돼요.',
  },
};

/** E-3 + 메뉴. 약속이 확정되면 [약속 취소](E2-1), 교환 확인이 시작되면 사진 선택만(E6-1) */
function plusMenu(button: AppointmentButton): SheetMenuOption[] {
  const options: SheetMenuOption[] = [{ key: 'photo', label: '사진 선택', icon: ImageIcon }];
  if (button === 'CANCEL') {
    options.push({
      key: 'cancelAppointment',
      label: '약속 취소',
      icon: XIcon,
      destructive: true,
    });
  } else if (button !== 'NONE') {
    options.push({
      key: 'appointment',
      label: '약속 잡기',
      icon: CalendarCheckIcon,
      disabled: button === 'PROPOSE_DISABLED',
    });
  }
  return options;
}

/** E-2-4 채팅방 옵션 (CH-6 알림 · RP-1 신고 · BL-1 차단 · CH-7 나가기) */
function roomMenu(notificationEnabled: boolean, blocked: boolean): SheetMenuOption[] {
  const options: SheetMenuOption[] = [
    notificationEnabled
      ? { key: 'notificationOff', label: '알림 끄기', icon: BellSimpleSlashIcon }
      : { key: 'notificationOn', label: '알림 켜기', icon: BellSimpleIcon },
    { key: 'report', label: '신고하기', icon: SirenIcon },
  ];
  // 이미 차단한 상대면 [차단하기] 는 뺀다 (해제는 마이페이지 > 차단 목록)
  if (!blocked) options.push({ key: 'block', label: '차단하기', icon: UserIcon });
  options.push({ key: 'leave', label: '채팅방 나가기', icon: ArrowRightIcon, destructive: true });
  return options;
}

const openPost = (postId: number) =>
  router.push({ pathname: '/post/[id]', params: { id: String(postId) } });

/** D-7 요청 제품 상세: 채팅의 물건 카드에서 여는 간단한 상세 (사진 · 이름 · 설명) */
function openChatPost(postId: number) {
  router.push({ pathname: '/post/[id]', params: { id: String(postId), fromChat: '1' } });
}

/**
 * BDS 채팅 상태 Chat State: 사진 48 r8 · 굿즈명 label/lg bold · ⇆ 14 + 제품명 label/sm · 상태 배지
 * 좌우 16 · 위아래 12, 아래 테두리 stroke/subtle. 누르면 원본 게시글 상세 (삭제된 글은 누를 수 없다)
 */
function PostSummary({ post }: { post: ChatRoomDetail['post'] }) {
  const imageSource = useImageSource();
  // 서버 방은 글 ID 를 id 로 준다 (예전엔 없는 postId 를 읽어서 눌러도 상세로 가지 않았다)
  const postId = post.id;
  return (
    <Pressable
      accessibilityRole={postId ? 'link' : undefined}
      accessibilityLabel={postId ? `${post.title} 게시글 보기` : undefined}
      disabled={!postId}
      // 상단 카드는 이 교환의 원본 게시글로 간다 (물건 카드의 D-7 요청 제품 상세와 다르다)
      onPress={postId ? () => openPost(postId) : undefined}
      className="flex-row items-center gap-4 border-b border-stroke-subtle bg-surface-standard px-4 py-3"
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
    >
      {post.thumbnailUrl ? (
        <Image
          source={imageSource(post.thumbnailUrl)}
          cachePolicy="memory-disk"
          transition={150}
          contentFit="cover"
          style={{ width: 48, height: 48, borderRadius: 8 }}
        />
      ) : (
        <View className="size-12 rounded-8 bg-object-inverse-bolder" />
      )}
      <View className="flex-1 flex-row items-center justify-between">
        <View className="flex-1 gap-0.5">
          <Text
            numberOfLines={1}
            className="font-sans text-label-lg font-semibold text-object-boldest"
          >
            {post.title}
          </Text>
          <View className="flex-row items-center gap-1">
            <Icon icon={ArrowsLeftRightIcon} size="sm" color={semantic.object.normal} />
            <Text
              numberOfLines={1}
              className="shrink font-sans text-label-sm font-normal text-object-alternative"
            >
              {post.offerSummary}
            </Text>
          </View>
        </View>
        {/* BDS Tag 는 self-start 라서 감싸서 세로 가운데에 둔다 */}
        <View>
          <ExchangeStatusBadge status={post.status} />
        </View>
      </View>
    </Pressable>
  );
}

type ChatRoomScreenProps = {
  roomId: string;
  /** 신고를 마치고 돌아왔을 때. 신고할 때마다 값이 바뀐다 */
  reportCompleted?: string;
};

export function ChatRoomScreen({ roomId, reportCompleted }: ChatRoomScreenProps) {
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [shownReport, setShownReport] = useState<string>();
  if (reportCompleted && reportCompleted !== shownReport) {
    setShownReport(reportCompleted);
    setToast({ title: '신고를 완료했어요.' });
  }
  const chat = useChatRoom(roomId, {
    // E2-2-2
    onPartnerCancel: () => setToast({ title: '상대방이 약속을 취소했어요' }),
  });
  const { room } = chat;
  const confirmExchange = useConfirmExchange();

  const [menuOpen, setMenuOpen] = useState(false);
  /** 상단 ⋮ 메뉴 (알림 · 나가기) */
  const [roomMenuOpen, setRoomMenuOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);
  /** 확정된 약속 취소 확인 (E2-1-1) */
  const [cancelOpen, setCancelOpen] = useState(false);
  /** 수락 확인 모달을 띄운 제안 카드 */
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  /** 교환 확정 시트를 띄운 교환 완료 확인 카드 */
  const [completingId, setCompletingId] = useState<string | null>(null);
  /** 교환하지 못한 이유 시트(F-1-3)를 띄운 교환 완료 확인 카드 */
  const [failingId, setFailingId] = useState<string | null>(null);
  /** 합의 취소 확인 모달(F1-1)을 띄운 교환 완료 확인 카드 */
  const [mutualCancelId, setMutualCancelId] = useState<string | null>(null);
  /** 나가기를 두 번 눌러도 한 번만 요청한다 */
  const leaving = useRef(false);
  const scrollRef = useRef<ScrollViewInstance>(null);
  /** 새 메시지를 따라 맨 아래로 내려갈지. 지난 대화를 보는 중이면 false */
  const followRef = useRef(true);
  /** 사용자가 끌어서 움직였는지. 내용이 늘어나 생긴 거리와 구분한다 */
  const userScrolledRef = useRef(false);
  /** 맨 위에 닿았을 때 한 번만 불러온다. 실패해도 다시 끌거나 벗어났다 와야 다시 부른다 */
  const topReachedRef = useRef(false);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  if (!room) {
    return (
      <View className="flex-1 bg-surface-standard">
        <TopNavigation type="screen" onBack={() => router.back()} />
        <View className="flex-1 justify-center">
          {chat.isLoading ? null : chat.isError ? (
            <EmptyState
              title="채팅방을 불러오지 못했어요."
              action={{ label: '다시 시도', onPress: () => chat.refetch() }}
            />
          ) : (
            <EmptyState title="채팅방을 찾을 수 없어요." />
          )}
        </View>
      </View>
    );
  }

  const showError = () => setToast({ title: RETRY_MESSAGE });

  const loadOlderAtTop = ({ contentOffset }: NativeScrollEvent) => {
    if (contentOffset.y >= NEAR_TOP) {
      topReachedRef.current = false;
      return;
    }
    if (topReachedRef.current) return;
    topReachedRef.current = true;
    chat.loadOlder().catch(showError);
  };

  /** 이미 맨 위면 끌어도 onScroll 이 오지 않아서, 실패한 뒤 다시 부를 수 있게 여기서도 확인한다 */
  const handleScrollBeginDrag = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    userScrolledRef.current = true;
    topReachedRef.current = false;
    loadOlderAtTop(nativeEvent);
  };

  const handleScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = nativeEvent;
    const fromBottom = contentSize.height - layoutMeasurement.height - contentOffset.y;
    if (fromBottom < NEAR_BOTTOM) {
      followRef.current = true;
      return;
    }
    // 웹은 끌기 이벤트가 없어서 맨 위에 닿은 것으로도 확인한다
    if (userScrolledRef.current || contentOffset.y < NEAR_TOP) followRef.current = false;
    loadOlderAtTop(nativeEvent);
  };

  /** 내가 보낸 메시지는 지난 대화를 보던 중이어도 맨 아래로 내려가 보여준다 */
  const followBottom = () => {
    followRef.current = true;
    userScrolledRef.current = false;
  };

  const sendText = (text: string) => {
    followBottom();
    chat.sendText(text);
  };

  const pickPhoto = () =>
    runAsync(
      async () => {
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsMultipleSelection: true,
          orderedSelection: true,
          selectionLimit: MAX_PHOTOS,
          // 올리기 전에 줄이므로(uploadPostImages) 여기서는 그대로 가져온다
          quality: 1,
        });
        if (result.canceled || result.assets.length === 0) return;
        followBottom();
        // 웹은 selectionLimit 을 지원하지 않는다
        chat.sendImages(result.assets.slice(0, MAX_PHOTOS).map(({ uri }) => uri));
      },
      { onError: showError },
    );

  /** 교환 확인 결과를 카드에 반영한다. 상대가 먼저 답했으면 토스트로 알린다 */
  const applyResult = (messageId: string, { state, byPartner }: ConfirmResult) => {
    chat.resolveCompletion(messageId, state);
    if (!byPartner) return;
    setToast({
      title:
        state === 'cancelled'
          ? "상대가 먼저 '교환하지 못했어요'로 답해 취소됐어요"
          : "상대가 먼저 '교환했어요'로 답해 완료됐어요",
    });
  };

  /** F-1 교환 확인 응답. 서버 약속 ID 가 없는 목업 방은 화면에서만 바꾼다 */
  const answerCompletion = (messageId: string, body: ConfirmationRequest) => {
    const card = room.messages.find((item) => item.id === messageId);
    if (card?.type !== 'completion') return;
    if (card.appointmentId === undefined) {
      // 상대가 이미 완료했으면: 교환했어요 → 토스트, 교환하지 못했어요 → F-2 엇갈림(운영 확인)
      const partnerDone = card.state === 'partnerCompleted' || !!room.partnerCompleted;
      if (body.answer === 'DONE') {
        applyResult(messageId, { state: 'completed', byPartner: partnerDone });
      } else {
        applyResult(messageId, { state: partnerDone ? 'disputed' : 'cancelled', byPartner: false });
      }
      return;
    }
    confirmExchange.mutate(
      { appointmentId: card.appointmentId, body },
      {
        onSuccess: (result) => applyResult(messageId, result),
        onError: showError,
      },
    );
  };

  const confirmComplete = () => {
    const messageId = completingId;
    setCompletingId(null);
    if (messageId) answerCompletion(messageId, { answer: 'DONE' });
  };

  /**
   * F-1-3 [취소사유 보내기]: 이유와 함께 NOT_MET 으로 답한다 (F-3 약속이 취소됐어요 · F2-1-2 취소사유를 남겼어요).
   * '서로 합의하고 취소했어요'는 F1-1 확인 모달을 거친다
   */
  const sendNotMetReason = (reason: NotMetReason, detail?: string) => {
    const messageId = failingId;
    setFailingId(null);
    if (!messageId) return;
    const card = room.messages.find((item) => item.id === messageId);
    // 상대가 먼저 합의 취소한 카드(F1-2)에서 남기는 이유는 다시 묻지 않는다
    if (
      reason === 'MUTUAL_CANCEL' &&
      card?.type === 'completion' &&
      card.state !== 'mutualCancelled'
    ) {
      setMutualCancelId(messageId);
      return;
    }
    answerCompletion(messageId, {
      answer: 'NOT_MET',
      notMetReason: reason,
      notMetDetail: detail,
    });
  };

  /** F1-1 [확인]: 합의 취소로 답한다. 상대 채팅방에는 취소사유를 남겨 달라는 카드가 간다 */
  const confirmMutualCancel = () => {
    const messageId = mutualCancelId;
    setMutualCancelId(null);
    if (messageId)
      answerCompletion(messageId, { answer: 'NOT_MET', notMetReason: 'MUTUAL_CANCEL' });
  };

  const selectRoomMenu = async (key: string) => {
    setRoomMenuOpen(false);
    if (key === 'leave') {
      setLeaveOpen(true);
      return;
    }
    if (key === 'block') {
      setBlockOpen(true);
      return;
    }
    if (key === 'report') {
      router.push({ pathname: '/chat/[id]/report', params: { id: room.id } });
      return;
    }
    const turnOn = key === 'notificationOn';
    await runAsync(
      async () => {
        await chat.setNotification(turnOn);
        setToast(turnOn ? NOTIFICATION_TOAST.on : NOTIFICATION_TOAST.off);
      },
      { onError: showError },
    );
  };

  /** BL-1 차단: 방은 남기고 입력창만 막는다 (채팅방이 사라지지 않게) */
  const blockPartner = async () => {
    setBlockOpen(false);
    await runAsync(
      async () => {
        await chat.block();
        setToast({ title: '상대방을 차단했어요' });
      },
      { onError: showError },
    );
  };

  /** A-8 확정된 약속 취소. 카드가 '약속 취소됨' 으로 바뀌고 글은 다시 교환 가능 */
  const cancelAppointment = async () => {
    setCancelOpen(false);
    await runAsync(
      async () => {
        await chat.cancel();
        setToast({ title: '약속을 취소했어요' });
      },
      { onError: showError },
    );
  };

  const leaveRoom = async () => {
    if (leaving.current) return;
    leaving.current = true;
    setLeaveOpen(false);
    await runAsync(
      async () => {
        await chat.leave();
        router.dismissTo('/(main)/chat');
      },
      {
        onError: showError,
        onFinally: () => {
          leaving.current = false;
        },
      },
    );
  };

  const notificationEnabled = room.remote?.notificationEnabled ?? true;
  const inputDisabledMessage = room.remote?.inputDisabledMessage;
  const leaveModal = LEAVE_MODAL[room.remote?.leaveImpact ?? 'NONE'];

  const selectMenu = (key: string) => {
    setMenuOpen(false);
    const run = () => {
      if (key === 'photo') {
        pickPhoto();
      } else if (key === 'appointment') {
        router.push({ pathname: '/chat/[id]/appointment', params: { id: room.id } });
      } else if (key === 'cancelAppointment') {
        setCancelOpen(true);
      }
    };
    // iOS 는 닫히는 중인 모달 위에 사진 선택창을 띄우지 못해서 시트가 닫힌 뒤 연다.
    // 다른 플랫폼은 바로 실행해야 화면 이동 뒤에 시트가 남지 않는다.
    if (Platform.OS === 'ios') {
      setTimeout(run, SHEET_CLOSE_MS);
    } else {
      run();
    }
  };

  return (
    <View className="flex-1 bg-surface-standard">
      <TopNavigation
        type="screen"
        titleSize="sm"
        title={room.partner.nickname}
        description={`교환 ${room.partner.exchangeCount}회`}
        onBack={() => router.back()}
        actions={[
          {
            icon: DotsThreeVerticalIcon,
            accessibilityLabel: '채팅방 메뉴',
            // 알림 끄기 · 나가기는 서버 방만 (목업은 그대로)
            onPress: () => {
              if (room.remote) setRoomMenuOpen(true);
            },
          },
        ]}
      />
      <PostSummary post={room.post} />
      {room.appointment ? <AppointmentBanner appointment={room.appointment} /> : null}
      {/* Android 도 화면이 키보드 아래까지 이어져서(edge-to-edge) 입력창을 직접 올려야 한다 */}
      <KeyboardAvoidingView className="flex-1" behavior="padding">
        <View className="flex-1">
          <ScrollView
            ref={scrollRef}
            className="flex-1"
            contentContainerClassName="gap-5 px-4 pb-4"
            keyboardDismissMode="interactive"
            // 이전 메시지가 위에 붙어도 보던 자리를 지킨다. 0번은 바뀔 수 있는 날짜 줄이라 건너뛴다
            maintainVisibleContentPosition={{ minIndexForVisible: 1 }}
            onScrollBeginDrag={handleScrollBeginDrag}
            onScroll={handleScroll}
            scrollEventThrottle={16}
            // Android 는 늘어난 높이가 화면에 반영되기 전에 스크롤 명령을 실행하기도 해서 한 프레임 뒤에 내린다
            onContentSizeChange={() => {
              if (!followRef.current) return;
              userScrolledRef.current = false;
              requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: false }));
            }}
          >
            {room.messages.map((message, index) => {
              const previous = room.messages[index - 1];
              // 전송에 실패한 메시지는 맨 아래에 남아서, 지난 날짜가 다시 나오지 않게 한다
              const showDate =
                !previous ||
                (!message.outbox?.failed && isDifferentDay(previous.sentAt, message.sentAt));
              return (
                <Fragment key={message.id}>
                  {showDate ? <DateDivider date={message.sentAt} /> : null}
                  <MessageItem
                    message={message}
                    onRequestItemPress={(item) => {
                      if (item.postId) {
                        openChatPost(item.postId);
                      } else if (item.hasOfferDetails && room.remote) {
                        router.push({
                          pathname: '/chat/offer',
                          params: {
                            exchangeId: String(room.remote.exchangeId),
                            itemId: item.id,
                          },
                        });
                      }
                    }}
                    onAcceptProposal={setAcceptingId}
                    onRejectProposal={(messageId) => {
                      Promise.resolve(chat.reject(messageId)).catch(showError);
                    }}
                    onWithdrawProposal={(messageId) => {
                      Promise.resolve(chat.withdraw(messageId)).catch(showError);
                    }}
                    onOpenAppointment={(messageId) =>
                      router.push({
                        pathname: '/chat/[id]/appointment-detail',
                        params: { id: room.id, messageId },
                      })
                    }
                    onOpenPost={openPost}
                    onResend={chat.resend}
                    onDiscard={chat.discard}
                    onCompleteExchange={setCompletingId}
                    onCancelExchange={setFailingId}
                  />
                </Fragment>
              );
            })}
          </ScrollView>
          {toast ? (
            <View pointerEvents="none" className="absolute inset-x-2 bottom-2">
              <Toast title={toast.title} description={toast.description} />
            </View>
          ) : null}
        </View>
        {inputDisabledMessage ? (
          // CH-2 inputDisabledReason: 입력창 대신 안내
          <ChatInputNotice message={inputDisabledMessage} />
        ) : (
          <ChatInput onSend={sendText} onPlusPress={() => setMenuOpen(true)} />
        )}
      </KeyboardAvoidingView>

      <SheetMenu
        visible={menuOpen}
        options={plusMenu(appointmentButtonOf(room))}
        onSelect={selectMenu}
        onClose={() => setMenuOpen(false)}
      />
      {/* E-5-2: 약속 수락 모달 */}
      <Modal
        visible={acceptingId !== null}
        title="약속을 수락할까요?"
        description="약속을 수락하면 다른 사람의 약속 제안은 모두 취소됩니다"
        onRequestClose={() => setAcceptingId(null)}
        secondary={{ label: '취소', onPress: () => setAcceptingId(null) }}
        primary={{
          label: '수락하기',
          onPress: () => {
            if (acceptingId) Promise.resolve(chat.accept(acceptingId)).catch(showError);
            setAcceptingId(null);
          },
        }}
      />
      {/* E2-1-1: 확정된 약속 취소 모달 */}
      <Modal
        visible={cancelOpen}
        title="약속을 취소할까요?"
        description={'약속이 취소되면 상대에게도 알림이 가요.\n취소한 약속은 되돌릴 수 없어요.'}
        onRequestClose={() => setCancelOpen(false)}
        secondary={{ label: '닫기', onPress: () => setCancelOpen(false) }}
        primary={{ label: '약속 취소', onPress: cancelAppointment }}
      />
      {/* E-2-4 채팅방 옵션 */}
      <SheetMenu
        visible={roomMenuOpen}
        options={roomMenu(notificationEnabled, chat.blocked)}
        onSelect={selectRoomMenu}
        onClose={() => setRoomMenuOpen(false)}
      />
      {/* E4-1-1 차단하기 모달 (BL-1) */}
      <Modal
        visible={blockOpen}
        title="상대방을 차단할까요?"
        description="차단하면 서로의 게시글을 볼 수 없고, 채팅을 주고 받을 수 없어요."
        onRequestClose={() => setBlockOpen(false)}
        secondary={{ label: '취소', onPress: () => setBlockOpen(false) }}
        primary={{ label: '차단하기', onPress: blockPartner }}
      />
      <Modal
        visible={leaveOpen}
        title={leaveModal.title}
        description={leaveModal.description}
        onRequestClose={() => setLeaveOpen(false)}
        secondary={{ label: '취소', onPress: () => setLeaveOpen(false) }}
        primary={{
          label: '나가기',
          onPress: leaveRoom,
          destructive: leaveModal.destructive,
        }}
      />
      {/* F-1: 교환 확정 시트 */}
      <CompleteConfirmSheet
        visible={completingId !== null}
        onCancel={() => setCompletingId(null)}
        onConfirm={confirmComplete}
      />
      {/* F-1-3: 교환하지 못한 이유 시트 */}
      <NotMetReasonSheet
        visible={failingId !== null}
        onCancel={() => setFailingId(null)}
        onSubmit={sendNotMetReason}
      />
      {/* F1-1: 합의 취소 확인 모달 */}
      <MutualCancelModal
        visible={mutualCancelId !== null}
        onCancel={() => setMutualCancelId(null)}
        onConfirm={confirmMutualCancel}
      />
    </View>
  );
}
