import { useMutation } from '@tanstack/react-query';
import { isAxiosError } from 'axios';

import {
  type AppointmentResponse,
  type ConfirmationRequest,
  type ConfirmationResponse,
  confirmExchange,
  getAppointment,
} from '../api/confirmation';
import type { CompletionState, ConfirmResult } from '../types';

/**
 * 서버 교환 확인 정보 → 카드 상태.
 * 응답은 1인 1회라 상대가 먼저 완료(COMPLETED)했어도 나는 NOT_MET 으로 답할 수 있다 (F-2 엇갈림).
 * '서로 합의하고 취소했어요'(F1-2) · 작성 기간 지남(F1-3)은 서버가 상대의 이유 · 기한을 주지 않아 아직 고를 수 없다.
 */
export function completionStateOf(confirmation: ConfirmationResponse | null): CompletionState {
  if (confirmation?.result === 'COMPLETED') {
    if (confirmation.myAnswer === 'NOT_MET') return 'disputed';
    if (confirmation.myAnswer === null && !confirmation.autoCompleted) return 'partnerCompleted';
    return 'completed';
  }
  if (confirmation?.result === 'NOT_MET') return 'cancelled';
  return 'asking';
}

/** 답한 뒤의 카드 상태. 결과가 아직 없으면 null */
function resultOf(appointment: AppointmentResponse): ConfirmResult['state'] | null {
  const state = completionStateOf(appointment.confirmation);
  if (state === 'completed' || state === 'disputed' || state === 'cancelled') return state;
  // 내 답이 반영되지 않은 결과(상대만 완료)는 다시 읽은 경우에만 나온다
  if (state === 'partnerCompleted') return 'completed';
  return null;
}

async function answer(appointmentId: number, body: ConfirmationRequest): Promise<ConfirmResult> {
  try {
    const state = resultOf(await confirmExchange(appointmentId, body));
    if (!state) throw new Error('교환 확인 결과가 없어요.');
    // 교환했어요로 답했는데 취소로 끝났으면 상대가 먼저 교환하지 못했어요로 답한 것
    return { state, byPartner: body.answer === 'DONE' && state === 'cancelled' };
  } catch (error) {
    // 상대가 먼저 답해 결과가 나 있으면 내 응답은 거절될 수 있다. 약속을 다시 읽어 그 결과를 따른다.
    const status = isAxiosError(error) ? error.response?.status : undefined;
    if (!status || status >= 500 || status === 401) throw error;
    const state = resultOf(await getAppointment(appointmentId));
    if (!state) throw error;
    return { state, byPartner: true };
  }
}

/** F-1 [교환했어요] · [교환하지 못했어요], F2-1 [교환하지 못했어요] 응답 */
export function useConfirmExchange() {
  return useMutation({
    mutationFn: ({ appointmentId, body }: { appointmentId: number; body: ConfirmationRequest }) =>
      answer(appointmentId, body),
  });
}
