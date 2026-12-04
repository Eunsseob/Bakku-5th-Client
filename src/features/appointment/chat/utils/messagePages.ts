import type { CursorPage, MessageResponse } from '../api/chatApi';

type MessagePage = CursorPage<MessageResponse>;

/** 같은 메시지가 겹치면 앞의 것(새로 읽은 것)만 남긴다 */
function uniqueMessages(messages: MessageResponse[]) {
  const seen = new Set<number>();
  return messages.filter(({ messageId }) => !seen.has(messageId) && seen.add(messageId));
}

/**
 * 새로 읽은 최근 메시지(latest)를 이미 불러온 메시지(loaded)와 합친다.
 * 사이에 빠진 메시지가 있을 수 있으면 (latest 의 가장 오래된 메시지를 아직 못 읽었으면) latest 부터 다시 시작한다
 */
export function mergeLatest(loaded: MessagePage | undefined, latest: MessagePage): MessagePage {
  if (!loaded || !latest.hasNext) return latest;
  const oldestId = Math.min(...latest.content.map(({ messageId }) => messageId));
  if (!loaded.content.some(({ messageId }) => messageId === oldestId)) return latest;
  return { ...loaded, content: uniqueMessages([...latest.content, ...loaded.content]) };
}

/**
 * 소켓으로 받은 메시지를 넣는다 (MESSAGE_CREATED). 같은 messageId 가 있으면 바꾼다 (MESSAGE_UPDATED · 중복).
 * 목록은 최신순(messageId 내림차순)이다
 */
export function upsertMessage(loaded: MessagePage, message: MessageResponse): MessagePage {
  const content = [
    message,
    ...loaded.content.filter(({ messageId }) => messageId !== message.messageId),
  ].sort((a, b) => b.messageId - a.messageId);
  return { ...loaded, content };
}

/** 이전 메시지(older)를 뒤에 붙인다. cursor: older 를 읽을 때 쓴 커서. 그 사이 커서가 바뀌었으면 버린다 */
export function appendOlder(
  loaded: MessagePage | undefined,
  older: MessagePage,
  cursor: string,
): MessagePage | undefined {
  if (!loaded || loaded.nextCursor !== cursor) return loaded;
  return {
    content: uniqueMessages([...loaded.content, ...older.content]),
    nextCursor: older.nextCursor,
    // 같은 커서가 다시 오면 끝없이 읽지 않게 멈춘다
    hasNext: older.hasNext && older.nextCursor !== cursor,
  };
}
