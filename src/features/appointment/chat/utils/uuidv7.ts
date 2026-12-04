import { uuid } from 'expo';

/**
 * UUID v7 (앞 48비트가 ms 시각). 채팅 STOMP 명령의 requestId · clientMessageId 형식.
 * expo 의 uuid 는 v4 만 있어서 v4 의 난수 부분에 시각과 버전을 덮어쓴다.
 */
export function uuidv7() {
  const random = uuid.v4().replace(/-/g, '');
  const time = Date.now().toString(16).padStart(12, '0').slice(-12);
  // v4 의 17번째 자리는 이미 variant(8~b)다
  const hex = `${time}7${random.slice(13, 16)}${random.slice(16)}`;
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
