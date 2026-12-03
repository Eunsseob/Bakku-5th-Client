import { PencilSimpleIcon } from 'phosphor-react-native/src/icons/PencilSimple';
import { View } from 'react-native';

import { BottomSheet, Button, ListItem } from '@/shared/components';

type Props = {
  visible: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDismiss?: () => void;
};

export default function ChatPostEditSheet({ visible, onClose, onEdit, onDismiss }: Props) {
  return (
    <BottomSheet
      visible={visible}
      onRequestClose={onClose}
      onDismiss={onDismiss}
      minimumBottomInset={34}
      backdropColor="#00000070"
    >
      <View className="pt-2">
        <ListItem
          label="수정하기"
          leading={{ type: 'icon', icon: PencilSimpleIcon }}
          trailing="chevronRight"
          onPress={onEdit}
        />
      </View>
      <View className="pb-2 pt-3">
        <Button hierarchy="secondary" size="lg" className="self-stretch" onPress={onClose}>
          닫기
        </Button>
      </View>
    </BottomSheet>
  );
}
