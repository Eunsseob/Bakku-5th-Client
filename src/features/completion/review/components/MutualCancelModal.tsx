import { Modal } from '@/shared/components';

// F1-1. 교환 확인 메시지-합의 취소 모달 (Figma BDS '💻F-1. 교환실패사유')
// 취소사유 시트에서 '서로 합의하고 취소했어요'를 골라 보내면 한 번 더 확인한다. [취소] secondary · [확인] primary

type MutualCancelModalProps = {
  visible: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export function MutualCancelModal({ visible, onCancel, onConfirm }: MutualCancelModalProps) {
  return (
    <Modal
      visible={visible}
      title="합의하에 교환을 취소했나요?"
      description={'상대방에게도 취소사유 작성을 요청해요\n확인 후 취소사유를 꼭 남겨주세요'}
      onRequestClose={onCancel}
      secondary={{ label: '취소', onPress: onCancel }}
      primary={{ label: '확인', onPress: onConfirm }}
    />
  );
}
