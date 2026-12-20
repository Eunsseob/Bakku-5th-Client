import { Client, type IFrame, type IMessage, ReconnectionTimeMode } from '@stomp/stompjs';
import { Platform } from 'react-native';
import { create } from 'zustand';

import { API_URL, refreshAccessToken } from '@/shared/api/client';
import { useAuthStore } from '@/shared/api/useAuthStore';

import type { MessageResponse } from '../api/chatApi';
import { uuidv7 } from '../utils/uuidv7';
import type { ChatCommandError, RoomEvent, SendChatMessageCommand, UserChatEvent } from './types';

/**
 * 채팅 WebSocket(STOMP 1.2) 연결 하나를 앱 전체가 함께 쓴다.
 * - 로그인하면 연결하고(useChatSocketConnection), 끊기면 지수 백오프(1초 → 최대 30초)로 다시 연결한다.
 * - CONNECT 에서 AUTH_002(토큰 만료)를 받으면 REST 로 재발급한 뒤 다시 연결한다.
 * - 다시 연결되면 오류 → 사용자 목록 → 열린 방 순서로 다시 구독하고, onConnected 로 REST 복구를 알린다.
 */

export type ChatSocketStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting';

type ChatSocketState = {
  status: ChatSocketStatus;
  /** 이벤트를 받고 있는 방. 이 방들은 주기적으로 다시 읽지 않는다 */
  liveRooms: Record<number, true>;
};

export const useChatSocketStore = create<ChatSocketState>(() => ({
  status: 'idle',
  liveRooms: {},
}));

/** 메시지를 보낸 뒤 MESSAGE_CREATED 를 기다리는 시간. 넘으면 전송 실패로 보여준다 */
const SEND_TIMEOUT_MS = 15_000;
/** 토큰을 새로 받아도 계속 인증에 실패하면 연결을 멈춘다 (REST 가 로그인 상태를 정리한다) */
const AUTH_RETRY_LIMIT = 3;
const SEEN_EVENT_LIMIT = 500;

const AUTH_ERRORS = new Set(['AUTH_001', 'AUTH_002', 'AUTH_003']);
/** 정지 · 탈퇴 회원. 다시 연결해도 소용없다 */
const FATAL_ERRORS = new Set(['MEMBER_003', 'MEMBER_201']);
/** 방 구독 거절 (없는 방 · 참여자 아님) */
const ROOM_DENIED_ERRORS = new Set(['COMMON_001', 'CHAT_001', 'CHAT_002']);
/** 같은 요청을 처리 중이라는 뜻이라 실패로 보지 않고 MESSAGE_CREATED 를 기다린다 */
const IN_PROGRESS_ERROR = 'COMMON_004';

function socketUrl() {
  return API_URL ? `${API_URL.replace(/^http/i, 'ws')}/ws` : '';
}

export class ChatSendError extends Error {
  constructor(
    message: string,
    readonly code?: string,
    readonly retryable = true,
  ) {
    super(message);
  }
}

type RoomListener = (event: RoomEvent) => void;
type RoomEntry = { listeners: Set<RoomListener>; unsubscribe?: () => void };
type PendingSend = {
  chatRoomId: number;
  command: SendChatMessageCommand;
  resolve: (message: MessageResponse) => void;
  reject: (error: ChatSendError) => void;
  timer: ReturnType<typeof setTimeout>;
};

function parseBody<T>(body: string): T | undefined {
  try {
    return JSON.parse(body) as T;
  } catch {
    return undefined;
  }
}

function setStatus(status: ChatSocketStatus) {
  if (useChatSocketStore.getState().status !== status) useChatSocketStore.setState({ status });
}

function setRoomLive(chatRoomId: number, live: boolean) {
  const { liveRooms } = useChatSocketStore.getState();
  if (Boolean(liveRooms[chatRoomId]) === live) return;
  const next = { ...liveRooms };
  if (live) next[chatRoomId] = true;
  else delete next[chatRoomId];
  useChatSocketStore.setState({ liveRooms: next });
}

class ChatSocket {
  private client: Client | null = null;
  private sessionId: number | null = null;
  /** 다시 연결해도 소용없는 오류를 받아 멈췄다 */
  private halted = false;
  private refreshBeforeConnect = false;
  private authFailures = 0;

  private readonly rooms = new Map<number, RoomEntry>();
  /** 구독을 거절당한 방. 화면이 닫힐 때까지 다시 구독하지 않는다 (거절되면 연결이 끊겨서) */
  private readonly deniedRooms = new Set<number>();
  /** SUBSCRIBE receipt → 방. ERROR 의 receipt-id 로 어느 방이 거절됐는지 안다 */
  private readonly roomReceipts = new Map<string, number>();
  private readonly userListeners = new Set<(event: UserChatEvent) => void>();
  private readonly connectListeners = new Set<() => void>();
  /** clientMessageId → MESSAGE_CREATED 를 기다리는 전송 */
  private readonly pendingSends = new Map<string, PendingSend>();
  /** 끊긴 동안 쌓인 읽음 위치. 방 → 가장 큰 messageId */
  private readonly pendingReads = new Map<number, number>();
  private readonly seenEvents = new Set<string>();

  /** 로그인 세션으로 연결한다. 이미 같은 세션으로 연결(중)이면 아무것도 하지 않는다 */
  start(sessionId: number) {
    const url = socketUrl();
    if (!url || (this.client && this.sessionId === sessionId)) return;
    this.stop();

    this.sessionId = sessionId;
    this.halted = false;
    this.refreshBeforeConnect = false;
    this.authFailures = 0;

    const native = Platform.OS !== 'web';
    const client: Client = new Client({
      brokerURL: url,
      heartbeatIncoming: 10_000,
      heartbeatOutgoing: 10_000,
      connectionTimeout: 10_000,
      reconnectDelay: 1_000,
      maxReconnectDelay: 30_000,
      reconnectTimeMode: ReconnectionTimeMode.EXPONENTIAL,
      // React Native WebSocket 은 텍스트 프레임의 NULL 종료 문자를 잘라서 보낸다 (stompjs 권장 설정)
      forceBinaryWSFrames: native,
      appendMissingNULLonIncoming: native,
      beforeConnect: async () => {
        if (this.refreshBeforeConnect) {
          this.refreshBeforeConnect = false;
          // 재발급이 거절되면 client.ts 가 로그인 화면으로 보내고, 세션이 바뀌어 아래에서 멈춘다
          await refreshAccessToken().catch(() => undefined);
        }
        const auth = useAuthStore.getState();
        if (this.client !== client || !auth.accessToken || auth.sessionId !== sessionId) {
          void client.deactivate();
          return;
        }
        // 회원 ID 계열 header 는 서버가 무시한다. Authorization 은 정확히 하나
        client.connectHeaders = { Authorization: `Bearer ${auth.accessToken}` };
      },
      onConnect: () => {
        if (this.client !== client) return;
        this.authFailures = 0;
        setStatus('connected');
        this.log('connected');
        // 오류 → 사용자 목록 → 열린 방 순서로 구독한다
        client.subscribe('/user/queue/chat-errors', (message) => this.handleCommandError(message));
        client.subscribe('/user/queue/chat-rooms', (message) => this.handleUserEvent(message));
        this.rooms.forEach((_, chatRoomId) => this.subscribeRoomFrame(chatRoomId));
        // 끊긴 사이 보내지 못한 명령을 같은 requestId · clientMessageId 로 다시 보낸다 (서버에서 멱등)
        this.pendingSends.forEach((pending) => this.publishSend(pending));
        this.pendingReads.forEach((messageId, chatRoomId) =>
          this.publishRead(chatRoomId, messageId),
        );
        this.pendingReads.clear();
        this.connectListeners.forEach((listener) => listener());
      },
      onStompError: (frame) => {
        if (this.client === client) this.handleStompError(frame);
      },
      onWebSocketClose: () => {
        if (this.client !== client) return;
        useChatSocketStore.setState({ liveRooms: {} });
        this.rooms.forEach((entry) => (entry.unsubscribe = undefined));
        this.roomReceipts.clear();
        if (this.halted) {
          void client.deactivate();
          setStatus('idle');
          return;
        }
        // stop() 은 this.client 를 먼저 비우므로 여기 오면 다시 연결한다 (reconnectNow 의 재시작 포함)
        setStatus('reconnecting');
      },
    });

    this.client = client;
    setStatus('connecting');
    client.activate();
  }

  /** 로그아웃 · 세션 변경. 연결을 끊고 기다리던 전송은 실패로 끝낸다 */
  stop() {
    const client = this.client;
    this.client = null;
    this.sessionId = null;
    if (client) void client.deactivate();

    this.pendingSends.forEach((pending) => {
      clearTimeout(pending.timer);
      pending.reject(new ChatSendError('로그인 세션이 변경됐어요.', 'STOPPED', false));
    });
    this.pendingSends.clear();
    this.pendingReads.clear();
    this.deniedRooms.clear();
    this.roomReceipts.clear();
    this.seenEvents.clear();
    this.rooms.forEach((entry) => (entry.unsubscribe = undefined));
    useChatSocketStore.setState({ status: 'idle', liveRooms: {} });
  }

  /** 앱이 다시 앞으로 왔을 때: 끊겨 있으면 백오프를 기다리지 않고 바로 다시 연결한다 */
  reconnectNow() {
    const client = this.client;
    if (!client || this.halted || useChatSocketStore.getState().status !== 'reconnecting') return;
    this.log('reconnect now');
    void client.deactivate();
    // 끊는 중에 activate 하면 stompjs 가 끊긴 뒤 다시 연결한다 (백오프도 처음부터)
    client.activate();
  }

  /** 채팅방 이벤트 구독. 같은 방을 여러 화면이 열어도 STOMP 구독은 하나다 */
  subscribeRoom(chatRoomId: number, listener: RoomListener) {
    let entry = this.rooms.get(chatRoomId);
    if (!entry) {
      entry = { listeners: new Set() };
      this.rooms.set(chatRoomId, entry);
    }
    entry.listeners.add(listener);
    if (!entry.unsubscribe) this.subscribeRoomFrame(chatRoomId);

    const current = entry;
    return () => {
      current.listeners.delete(listener);
      if (current.listeners.size > 0 || this.rooms.get(chatRoomId) !== current) return;
      this.rooms.delete(chatRoomId);
      this.deniedRooms.delete(chatRoomId);
      setRoomLive(chatRoomId, false);
      if (this.client?.connected) current.unsubscribe?.();
    };
  }

  onUserEvent(listener: (event: UserChatEvent) => void) {
    this.userListeners.add(listener);
    return () => void this.userListeners.delete(listener);
  }

  /** CONNECTED 를 받을 때마다 (처음 · 다시 연결). 끊긴 동안 놓친 상태를 REST 로 맞출 때 쓴다 */
  onConnected(listener: () => void) {
    this.connectListeners.add(listener);
    return () => void this.connectListeners.delete(listener);
  }

  /**
   * 메시지 보내기. 성공은 방 구독으로 오는 MESSAGE_CREATED(같은 clientMessageId)로 판단한다.
   * 끊겨 있으면 다시 연결될 때 보낸다. 다시 보낼 때도 같은 requestId · clientMessageId 를 쓴다.
   */
  sendMessage(chatRoomId: number, command: SendChatMessageCommand) {
    return new Promise<MessageResponse>((resolve, reject) => {
      if (!this.client || this.halted) {
        reject(new ChatSendError('채팅 서버에 연결되지 않았어요.', 'NOT_CONNECTED'));
        return;
      }
      const key = command.clientMessageId;
      const previous = this.pendingSends.get(key);
      if (previous) clearTimeout(previous.timer);

      const timer = setTimeout(() => {
        if (this.pendingSends.get(key)?.timer !== timer) return;
        this.pendingSends.delete(key);
        reject(new ChatSendError('메시지를 보내지 못했어요.', 'TIMEOUT'));
      }, SEND_TIMEOUT_MS);
      const pending: PendingSend = { chatRoomId, command, resolve, reject, timer };
      this.pendingSends.set(key, pending);
      this.publishSend(pending);
    });
  }

  /** 읽음 위치. 끊겨 있으면 다시 연결될 때 가장 큰 값만 보낸다 */
  sendRead(chatRoomId: number, lastReadMessageId: number) {
    if (this.client?.connected) {
      this.publishRead(chatRoomId, lastReadMessageId);
      return;
    }
    const previous = this.pendingReads.get(chatRoomId) ?? 0;
    this.pendingReads.set(chatRoomId, Math.max(previous, lastReadMessageId));
  }

  private subscribeRoomFrame(chatRoomId: number) {
    const client = this.client;
    const entry = this.rooms.get(chatRoomId);
    if (!client?.connected || !entry || this.deniedRooms.has(chatRoomId)) return;

    const receipt = `room-${chatRoomId}-${uuidv7()}`;
    this.roomReceipts.set(receipt, chatRoomId);
    const subscription = client.subscribe(
      `/user/queue/chat-rooms/${chatRoomId}`,
      (message) => this.handleRoomEvent(chatRoomId, message),
      { receipt },
    );
    entry.unsubscribe = () => subscription.unsubscribe();
    setRoomLive(chatRoomId, true);
  }

  private publishSend({ chatRoomId, command }: PendingSend) {
    if (!this.client?.connected) return;
    this.client.publish({
      destination: `/app/chat-rooms/${chatRoomId}/messages`,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(command),
    });
  }

  private publishRead(chatRoomId: number, lastReadMessageId: number) {
    this.client?.publish({
      destination: `/app/chat-rooms/${chatRoomId}/read`,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ requestId: uuidv7(), lastReadMessageId }),
    });
  }

  /**
   * 같은 이벤트가 두 번 올 수 있다 (중복 구독 · 여러 session). 받은 곳(channel) + eventId 로 거른다.
   * 받은 곳을 함께 보는 이유: 목록(/user/queue/chat-rooms)과 방(/user/queue/chat-rooms/{id})에
   * 같은 eventId 가 오면, 먼저 온 목록 이벤트 때문에 방 메시지가 중복으로 버려져
   * 목록 미리보기는 바뀌는데 방 안에는 메시지가 안 뜨는 일이 생긴다.
   */
  private isDuplicate(channel: string, eventId: string | undefined) {
    if (!eventId) return false;
    const key = `${channel}:${eventId}`;
    if (this.seenEvents.has(key)) return true;
    this.seenEvents.add(key);
    if (this.seenEvents.size > SEEN_EVENT_LIMIT) {
      const oldest = this.seenEvents.values().next().value;
      if (oldest !== undefined) this.seenEvents.delete(oldest);
    }
    return false;
  }

  private handleRoomEvent(chatRoomId: number, message: IMessage) {
    const event = parseBody<RoomEvent>(message.body);
    if (!event?.type || this.isDuplicate(`room-${chatRoomId}`, event.eventId)) return;

    if (event.type === 'MESSAGE_CREATED' && event.data.clientMessageId) {
      const pending = this.pendingSends.get(event.data.clientMessageId);
      if (pending) {
        clearTimeout(pending.timer);
        this.pendingSends.delete(event.data.clientMessageId);
        pending.resolve(event.data);
      }
    }
    this.rooms.get(chatRoomId)?.listeners.forEach((listener) => listener(event));
  }

  private handleUserEvent(message: IMessage) {
    const event = parseBody<UserChatEvent>(message.body);
    if (!event?.type || this.isDuplicate('user', event.eventId)) return;
    this.userListeners.forEach((listener) => listener(event));
  }

  private handleCommandError(message: IMessage) {
    const error = parseBody<ChatCommandError>(message.body);
    if (!error?.requestId) return;
    this.log('command error', { code: error.code, destination: error.destination });
    if (error.code === IN_PROGRESS_ERROR) return;
    for (const [key, pending] of this.pendingSends) {
      if (pending.command.requestId !== error.requestId) continue;
      clearTimeout(pending.timer);
      this.pendingSends.delete(key);
      pending.reject(new ChatSendError(error.message, error.code, error.retryable));
      return;
    }
  }

  /** CONNECT · SUBSCRIBE 실패. 서버는 ERROR 를 보낸 뒤 연결을 끊는다 */
  private handleStompError(frame: IFrame) {
    const body = parseBody<{ code?: string }>(frame.body);
    const code = frame.headers.code ?? body?.code ?? '';
    this.log('stomp error', { code, status: frame.headers.status });

    if (AUTH_ERRORS.has(code)) {
      this.authFailures += 1;
      this.refreshBeforeConnect = true;
      if (this.authFailures > AUTH_RETRY_LIMIT) this.halted = true;
    } else if (FATAL_ERRORS.has(code)) {
      this.halted = true;
    } else if (ROOM_DENIED_ERRORS.has(code)) {
      const receiptId = frame.headers['receipt-id'];
      const deniedRoom = receiptId ? this.roomReceipts.get(receiptId) : undefined;
      // 어느 방인지 모르면 지금 구독 중인 방을 모두 멈춘다 (보통 열린 방 하나). 그 방은 REST 로 다시 읽는다
      const denied = deniedRoom !== undefined ? [deniedRoom] : [...this.rooms.keys()];
      denied.forEach((chatRoomId) => {
        this.deniedRooms.add(chatRoomId);
        setRoomLive(chatRoomId, false);
      });
    }
  }

  private log(message: string, detail?: object) {
    if (__DEV__) console.info(`[chat-socket] ${message}`, detail ?? '');
  }
}

export const chatSocket = new ChatSocket();
