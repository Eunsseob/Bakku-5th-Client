/**
 * F. 교환 완료 확인 카드 상태.
 * asking: 약속 시각이 지나 '교환을 완료했나요?' 를 묻는 중 (F-1)
 * completed: '교환에 성공했어요!' (F-2). 내가 교환했어요로 답했거나 3일 무응답 자동 완료
 * partnerCompleted: 상대가 먼저 교환했어요로 답해 완료됨. 나는 아직 [교환하지 못했어요]를 누를 수 있다 (F2-1)
 * disputed: 상대는 완료, 나는 교환하지 못했다고 이유를 남김 → 운영 확인 중 (F2-1-2)
 * cancelled: 교환하지 못해서 '약속이 취소됐어요' (F-3)
 * mutualCancelled: 상대가 '서로 합의하고 취소했어요'로 답함. 나도 취소사유를 남겨야 한다 (F1-2)
 * reasonExpired: 합의 취소 뒤 취소사유를 남길 수 있는 기간이 지남 (F1-3)
 */
export type CompletionState =
  | 'asking'
  | 'completed'
  | 'partnerCompleted'
  | 'disputed'
  | 'cancelled'
  | 'mutualCancelled'
  | 'reasonExpired';

/** 교환 확인 결과. 상대가 먼저 답해 내 답과 다른 결과가 났으면 byPartner */
export type ConfirmResult = {
  state: 'completed' | 'disputed' | 'cancelled';
  byPartner: boolean;
};
