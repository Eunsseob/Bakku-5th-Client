import { Modal } from '@/shared/components';

type Props = {
  visible: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export default function PostDeleteConfirmModal({ visible, onConfirm, onCancel }: Props) {
  return (
    <Modal
      visible={visible}
      title="게시글을 삭제할까요?"
      description="대화중인 상대방에게 삭제 알림이 전송되며, 교환 요청 물품에서도 삭제돼요."
      primary={{ label: '삭제', feedback: 'destructive', onPress: onConfirm }}
      secondary={{ label: '취소', onPress: onCancel }}
      maxWidth={311}
      onRequestClose={onCancel}
    />
  );
}
