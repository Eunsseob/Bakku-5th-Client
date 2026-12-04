// 서버 푸시 data: { type, targetType?, targetId? } (값은 모두 문자열)
// 1차 출시는 targetType 이 CHAT_ROOM 만 온다. 나머지(POST · SEARCH · REVIEW · MY_POSTS · MY_PROFILE)는 화면이 붙으면 더한다.

export type PushTarget = { kind: 'chatRoom'; chatRoomId: string };

export function parsePushTarget(data: unknown): PushTarget | null {
  if (typeof data !== 'object' || data === null) return null;
  const { targetType, targetId } = data as Record<string, unknown>;
  const id = typeof targetId === 'number' ? String(targetId) : targetId;
  if (typeof id !== 'string' || !/^\d+$/.test(id)) return null;
  if (targetType === 'CHAT_ROOM') return { kind: 'chatRoom', chatRoomId: id };
  return null;
}

/** 지금 보고 있는 화면이 이 알림의 대상인지 (보고 있는 채팅방 알림은 띄우지 않는다) */
export function isViewingTarget(pathname: string, target: PushTarget | null) {
  return target?.kind === 'chatRoom' && pathname === `/chat/${target.chatRoomId}`;
}

export const targetKey = (target: PushTarget) => `${target.kind}:${target.chatRoomId}`;
