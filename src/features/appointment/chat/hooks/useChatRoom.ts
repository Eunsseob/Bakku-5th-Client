import { type Query, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { uuid } from 'expo';
import { useEffect, useEffectEvent, useMemo, useRef } from 'react';

import { USE_MOCK_CHAT } from '@/constants/chat';
import { type AppointmentResponse, getAppointment } from '@/features/completion/review';
import type { ConfirmResult } from '@/features/completion/review/types';
import { uploadPostImages } from '@/features/post-create/api/createPost';
import { useAuthStore } from '@/shared/api/useAuthStore';

import {
  blockMember,
  type CursorPage,
  getChatRoom,
  getMessages,
  leaveChatRoom,
  type MessageResponse,
  readMessages,
  sendMessage,
  updateRoomNotification,
} from '../api/chatApi';
import {
  acceptAppointment,
  cancelAppointment,
  getCurrentAppointment,
  getExchange,
  proposeAppointment,
  rejectAppointment,
  withdrawAppointment,
} from '../api/exchangeApi';
import { appointmentIdsOf, toChatRoomDetail, toOutboxMessages } from '../api/mapChat';
import { chatKeys, exchangeKeys } from '../api/queryKeys';
import { useChatStore } from '../store/useChatStore';
import { type OutboxContent, type OutboxItem, useOutboxStore } from '../store/useOutboxStore';
import type { AppointmentDraft } from '../types';
import { appendOlder, mergeLatest } from '../utils/messagePages';

/** 메시지 새로고침 간격. 소켓(MESSAGE_CREATED)이 붙기 전까지 주기적으로 다시 읽는다 */
const POLL_MS = 5_000;
/** CH-3 한 번에 읽는 메시지 수 (최대 100) */
const MESSAGE_PAGE = 100;

type ChatRoomOptions = {
  /** 방을 보는 동안 상대가 확정된 약속을 취소했을 때 (서버 방만) */
  onPartnerCancel?: () => void;
};

/**
 * E 채팅·약속 채팅방. 서버(CH-2 · CH-3 + 교환 E-2 · A-3 · 카드별 A-2) 또는 목업(useChatStore).
 * 화면은 어느 쪽이든 같은 ChatRoomDetail 과 같은 동작을 쓴다.
 */
export function useChatRoom(roomId: string, { onPartnerCancel }: ChatRoomOptions = {}) {
  const queryClient = useQueryClient();
  const mockRoom = useChatStore((state) => state.rooms[roomId]);

  const pendingProposalActions = useRef(new Set<number>());
  const chatRoomId = Number(roomId);
  const enabled = !USE_MOCK_CHAT && Number.isInteger(chatRoomId);

  const roomQuery = useQuery({
    queryKey: chatKeys.room(chatRoomId),
    queryFn: () => getChatRoom(chatRoomId),
    enabled,
    refetchInterval: POLL_MS,
  });
  const messagesQuery = useQuery({
    queryKey: chatKeys.messages(chatRoomId),
    // 최근 메시지만 다시 읽고, 이미 불러온 이전 메시지는 남긴다
    queryFn: async () => {
      const latest = await getMessages(chatRoomId, { size: MESSAGE_PAGE });
      return mergeLatest(queryClient.getQueryData(chatKeys.messages(chatRoomId)), latest);
    },
    enabled,
    refetchInterval: POLL_MS,
  });

  const exchangeId = roomQuery.data?.exchangeId;
  const exchangeQuery = useQuery({
    queryKey: exchangeKeys.exchange(exchangeId ?? 0),
    queryFn: () => getExchange(exchangeId as number),
    enabled: enabled && exchangeId !== undefined,
  });
  const currentQuery = useQuery({
    queryKey: exchangeKeys.current(exchangeId ?? 0),
    queryFn: () => getCurrentAppointment(exchangeId as number),
    enabled: enabled && exchangeId !== undefined,
    // 확정된 약속은 상대가 새 메시지 없이 취소할 수도 있어서, 소켓이 붙기 전까지 함께 다시 읽는다
    refetchInterval: ({ state }) => (state.data?.status === 'CONFIRMED' ? POLL_MS : false),
  });

  const messages = messagesQuery.data?.content;
  const appointmentIds = useMemo(() => (messages ? appointmentIdsOf(messages) : []), [messages]);
  const appointmentQueries = useQueries({
    queries: appointmentIds.map((appointmentId) => ({
      queryKey: exchangeKeys.appointment(appointmentId),
      queryFn: () => getAppointment(appointmentId),
      enabled,
      refetchInterval: (query: Query<AppointmentResponse>) =>
        query.state.data?.status === 'PROPOSED' || query.state.data?.status === 'CONFIRMED'
          ? POLL_MS
          : false,
    })),
  });

  const appointments = new Map<number, AppointmentResponse>();
  appointmentQueries.forEach((query, index) => {
    if (query.data) appointments.set(appointmentIds[index], query.data);
  });

  const serverRoom =
    roomQuery.data && messages
      ? toChatRoomDetail({
          room: roomQuery.data,
          messages,
          exchange: exchangeQuery.data,
          current: currentQuery.data,
          appointments,
        })
      : undefined;

  // 보내는 중이거나 전송에 실패한 내 메시지는 맨 아래에 둔다
  const sessionId = useAuthStore((state) => state.sessionId);
  const outboxItems = useOutboxStore((state) => state.items);
  const outbox = outboxItems.filter(
    (item) => item.chatRoomId === chatRoomId && item.sessionId === sessionId,
  );
  const remoteRoom =
    serverRoom && messages
      ? { ...serverRoom, messages: [...serverRoom.messages, ...toOutboxMessages(outbox, messages)] }
      : undefined;

  // 응답을 못 받아 실패로 남았어도 서버에 저장돼 있으면 지운다
  useEffect(() => {
    const { items, remove } = useOutboxStore.getState();
    const savedIds = new Set(messages?.map((message) => message.clientMessageId));
    items.filter(({ id }) => savedIds.has(id)).forEach(({ id }) => remove(id));
  }, [messages]);

  /** 약속 · 교환 상태가 바뀌었을 수 있으니 카드와 상단 정보를 다시 읽는다 */
  const refreshCards = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: chatKeys.room(chatRoomId) }),
      queryClient.invalidateQueries({ queryKey: chatKeys.messages(chatRoomId) }),
      queryClient.invalidateQueries({ queryKey: exchangeKeys.all }),
      queryClient.invalidateQueries({ queryKey: exchangeKeys.appointments }),
      queryClient.invalidateQueries({ queryKey: chatKeys.rooms }),
    ]);

  // 새 메시지가 오면: 카드 상태(상대가 수락 · 응답했을 수 있다)와 방 정보(나가기 팝업 종류 · 입력 가능 여부)를
  // 다시 읽고, 읽음 처리(CH-5)
  const lastMessageId = messages?.reduce((max, message) => Math.max(max, message.messageId), 0);
  const seenLastRef = useRef<number | undefined>(undefined);
  const readRef = useRef<number>(0);
  const myLastRead = roomQuery.data?.myLastReadMessageId ?? 0;
  useEffect(() => {
    if (!enabled || !lastMessageId) return;
    if (seenLastRef.current !== undefined && lastMessageId > seenLastRef.current) {
      queryClient.invalidateQueries({ queryKey: chatKeys.room(chatRoomId) });
      queryClient.invalidateQueries({ queryKey: exchangeKeys.all });
      queryClient.invalidateQueries({ queryKey: exchangeKeys.appointments });
    }
    seenLastRef.current = lastMessageId;

    if (lastMessageId <= Math.max(readRef.current, myLastRead)) return;
    readRef.current = lastMessageId;
    readMessages(chatRoomId, lastMessageId)
      .then(() => queryClient.invalidateQueries({ queryKey: chatKeys.rooms }))
      .catch(() => {
        // 읽음 처리는 실패해도 다음 메시지 때 다시 보낸다
        readRef.current = 0;
      });
  }, [enabled, lastMessageId, myLastRead, chatRoomId, queryClient]);

  // 확정된 약속이 없어지면: 카드와 방 정보를 다시 읽고, 상대가 취소했으면 알린다
  const current = currentQuery.data;
  const partnerId = roomQuery.data?.counterpart.userId;
  const confirmedId = current?.status === 'CONFIRMED' ? current.id : undefined;
  const confirmedRef = useRef<number | undefined>(undefined);
  const notifyPartnerCancel = useEffectEvent(() => onPartnerCancel?.());
  useEffect(() => {
    if (!enabled || current === undefined || partnerId === undefined) return;
    const endedId = confirmedRef.current;
    confirmedRef.current = confirmedId;
    if (endedId === undefined || endedId === confirmedId) return;

    queryClient.invalidateQueries({ queryKey: chatKeys.room(chatRoomId) });
    queryClient.invalidateQueries({ queryKey: exchangeKeys.all });
    queryClient.invalidateQueries({ queryKey: exchangeKeys.appointments });
    getAppointment(endedId)
      .then((ended) => {
        if (ended.status === 'CANCELED' && ended.canceledByUserId === partnerId) {
          notifyPartnerCancel();
        }
      })
      .catch(() => {
        // 누가 취소했는지 확인하지 못하면 토스트만 띄우지 않는다 (카드는 위에서 다시 읽는다)
      });
  }, [enabled, current, confirmedId, partnerId, chatRoomId, queryClient]);

  /** CH-4 보내기. 사진은 먼저 올리고(IMG-1) 한 메시지로 보낸다. 실패하면 [다시 보내기] [삭제] 가 붙는다 */
  const deliver = async ({ id, content, sessionId: senderSession }: OutboxItem) => {
    const { remove, setFailed } = useOutboxStore.getState();
    try {
      const body =
        content.type === 'text'
          ? { type: 'TEXT' as const, text: content.text }
          : { type: 'IMAGE' as const, imageKeys: await uploadPostImages(content.uris, 'CHAT') };
      // 사진을 올리는 사이 로그아웃했으면 다른 계정으로 보내지 않는다
      if (useAuthStore.getState().sessionId !== senderSession) return;
      const sent = await sendMessage(chatRoomId, { clientMessageId: id, ...body });
      // 다시 읽기를 기다리는 동안 말풍선이 사라지지 않게 먼저 넣는다
      queryClient.setQueryData<CursorPage<MessageResponse>>(
        chatKeys.messages(chatRoomId),
        (page) =>
          page && {
            ...page,
            content: [sent, ...page.content.filter((item) => item.messageId !== sent.messageId)],
          },
      );
      remove(id);
      await queryClient.invalidateQueries({ queryKey: chatKeys.messages(chatRoomId) });
    } catch {
      setFailed(id, true);
      // 대화할 수 없는 상태로 바뀌어서 실패했을 수 있다
      queryClient.invalidateQueries({ queryKey: chatKeys.room(chatRoomId) });
    }
  };

  /** CH-3 이전 메시지 더 보기 (cursor) */
  const loadingOlderRef = useRef(false);
  const loadOlder = async () => {
    const key = chatKeys.messages(chatRoomId);
    const loaded = queryClient.getQueryData<CursorPage<MessageResponse>>(key);
    const cursor = loaded?.hasNext ? loaded.nextCursor : null;
    if (!enabled || !cursor || loadingOlderRef.current) return;
    loadingOlderRef.current = true;
    await getMessages(chatRoomId, { size: MESSAGE_PAGE, cursor })
      .then((older) => {
        queryClient.setQueryData<CursorPage<MessageResponse>>(key, (page) =>
          appendOlder(page, older, cursor),
        );
      })
      .finally(() => {
        loadingOlderRef.current = false;
      });
  };

  const send = (content: OutboxContent) => {
    const item: OutboxItem = {
      id: uuid.v4(),
      chatRoomId,
      sessionId: useAuthStore.getState().sessionId,
      sentAt: new Date().toISOString(),
      failed: false,
      content,
    };
    useOutboxStore.getState().add(item);
    void deliver(item);
  };

  const store = useChatStore.getState;
  const respondToProposal = async (
    messageId: string,
    action: 'accept' | 'reject' | 'withdraw',
    respond: (id: number) => Promise<AppointmentResponse | undefined>,
  ) => {
    if (USE_MOCK_CHAT) return store()[action](roomId, messageId);
    const message = remoteRoom?.messages.find((item) => item.id === messageId);
    if (message?.type !== 'proposal' || message.state !== 'pending') return;
    if (message.sender !== (action === 'withdraw' ? 'me' : 'other')) return;

    const { appointmentId } = message;
    const pending = pendingProposalActions.current;
    if (appointmentId === undefined || pending.has(appointmentId)) return;
    pending.add(appointmentId);
    const key = exchangeKeys.appointment(appointmentId);
    try {
      const result = await respond(appointmentId);
      await queryClient.cancelQueries({ queryKey: key, exact: true });
      if (result?.id === appointmentId) queryClient.setQueryData(key, result);
    } finally {
      await refreshCards();
      pending.delete(appointmentId);
    }
  };

  return {
    room: USE_MOCK_CHAT ? mockRoom : remoteRoom,
    /** 서버 방인지 (목업이면 false) */
    remote: !USE_MOCK_CHAT,
    isLoading: enabled && (roomQuery.isLoading || messagesQuery.isLoading),
    isError: enabled && (roomQuery.isError || messagesQuery.isError),
    refetch: () => Promise.all([roomQuery.refetch(), messagesQuery.refetch()]),

    /** 이전 메시지 더 보기. 더 없거나 불러오는 중이면 아무것도 하지 않는다 */
    loadOlder,

    /** CH-4 텍스트 보내기 */
    sendText: (text: string) => {
      if (USE_MOCK_CHAT) store().send(roomId, { type: 'text', text });
      else send({ type: 'text', text });
    },

    /** CH-4 사진 보내기 (한 번에 1~5장) */
    sendImages: (uris: string[]) => {
      if (USE_MOCK_CHAT) uris.forEach((uri) => store().send(roomId, { type: 'image', uri }));
      else send({ type: 'image', uris });
    },

    /** E5-6 전송에 실패한 메시지 다시 보내기 */
    resend: (outboxId: string) => {
      const { items, setFailed } = useOutboxStore.getState();
      const item = items.find(({ id }) => id === outboxId);
      if (!item?.failed) return;
      setFailed(outboxId, false);
      void deliver(item);
    },

    /** E5-6 전송에 실패한 메시지 삭제 */
    discard: (outboxId: string) => useOutboxStore.getState().remove(outboxId),

    /** A-1 약속 제안 (E-4-1 약속 잡기) */
    propose: async (draft: AppointmentDraft) => {
      if (USE_MOCK_CHAT) {
        const items = mockRoom?.requestItems.filter((item) => draft.itemIds.includes(item.id));
        return store().propose(roomId, {
          meetAt: draft.meetAt.toISOString(),
          place: draft.place.name,
          items: items ?? [],
          isNow: draft.isNow,
        });
      }
      const exchangeIdValue = roomQuery.data?.exchangeId;
      if (exchangeIdValue === undefined) throw new Error('교환 정보를 확인할 수 없어요.');
      await proposeAppointment(exchangeIdValue, {
        timeType: draft.isNow ? 'NOW' : 'SCHEDULED',
        scheduledAt: draft.isNow ? undefined : draft.meetAt.toISOString(),
        place: draft.place,
        offeredItemIds: draft.itemIds.map(Number),
      });
      await refreshCards();
    },

    /** A-4 약속 수락 */
    accept: (messageId: string) => respondToProposal(messageId, 'accept', acceptAppointment),

    /** A-5 약속 제안 거절 */
    reject: (messageId: string) => respondToProposal(messageId, 'reject', rejectAppointment),

    withdraw: (messageId: string) => respondToProposal(messageId, 'withdraw', withdrawAppointment),

    /** A-8 확정된 약속 취소 */
    cancel: async () => {
      if (USE_MOCK_CHAT) return store().cancel(roomId);
      if (confirmedId === undefined) throw new Error('확정된 약속을 확인할 수 없어요.');
      try {
        await cancelAppointment(confirmedId);
      } catch (error) {
        // 상대가 먼저 취소했거나 교환 확인이 시작됐을 수 있어서 지금 상태를 다시 읽는다
        refreshCards();
        throw error;
      }
      await refreshCards();
    },

    /** F-1 교환 확인 결과 반영. 서버 방은 카드를 다시 읽는다 */
    resolveCompletion: (messageId: string, state: ConfirmResult['state']) => {
      if (USE_MOCK_CHAT) return store().resolveCompletion(roomId, messageId, state);
      return refreshCards();
    },

    /** CH-6 이 방 알림 끄기 · 켜기 */
    setNotification: async (enabledValue: boolean) => {
      const room = await updateRoomNotification(chatRoomId, enabledValue);
      queryClient.setQueryData(chatKeys.room(chatRoomId), room);
      await queryClient.invalidateQueries({ queryKey: chatKeys.rooms });
    },

    /** BL-1 상대 차단. 채팅 목록과 이 방을 다시 읽는다 */
    block: async () => {
      const userId = roomQuery.data?.counterpart.userId;
      if (userId === undefined) throw new Error('상대 정보를 확인할 수 없어요.');
      await blockMember(userId);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: chatKeys.rooms }),
        queryClient.invalidateQueries({ queryKey: chatKeys.room(chatRoomId) }),
      ]);
    },

    /** CH-7 채팅방 나가기 */
    leave: async () => {
      const result = await leaveChatRoom(chatRoomId);
      const roomKey = chatKeys.room(chatRoomId);
      await queryClient.cancelQueries({ queryKey: roomKey, exact: true });
      queryClient.removeQueries({ queryKey: roomKey, exact: true });
      queryClient.removeQueries({ queryKey: chatKeys.messages(chatRoomId), exact: true });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: chatKeys.rooms }),
        ...(result?.appointmentCanceled
          ? [
              queryClient.invalidateQueries({ queryKey: exchangeKeys.all }),
              queryClient.invalidateQueries({ queryKey: exchangeKeys.appointments }),
            ]
          : []),
      ]);
      return result;
    },
  };
}
