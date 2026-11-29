import type { AppointmentButton } from '../api/exchangeApi';
import type { ChatRoomDetail } from '../types';

/** + 메뉴의 약속 항목. 서버 방은 E-2 값을 그대로 쓰고, 목업 방은 같은 규칙으로 정한다 */
export function appointmentButtonOf(room: ChatRoomDetail): AppointmentButton {
  if (room.remote) return room.remote.appointmentButton;
  const confirming = room.messages.some(
    (message) => message.type === 'completion' && message.state === 'asking',
  );
  if (confirming || room.post.status === 'completed') return 'NONE';
  if (room.appointment) return 'CANCEL';
  return room.post.status === 'available' ? 'PROPOSE' : 'PROPOSE_DISABLED';
}
