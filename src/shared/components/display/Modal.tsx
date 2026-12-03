import { Pressable, Modal as RNModal, Text, View } from 'react-native';

import { Button, type ButtonFeedback } from '../action/Button';

// BDS Modal: 화면 위에 띄우는 확인용 대화상자
export type ModalButtonLayout = 'horizontal' | 'vertical';

type ModalAction = {
  label: string;
  onPress: () => void;
};

type ModalPrimaryAction = ModalAction & {
  /** 나가기처럼 되돌릴 수 없는 동작이면 빨간 버튼 */
  destructive?: boolean;
  /** 버튼 상태 색을 직접 고를 때. destructive 보다 먼저 쓴다 */
  feedback?: ButtonFeedback;
};

type ModalProps = {
  visible: boolean;
  title?: string;
  description?: string;
  /** 진한 버튼 */
  primary: ModalPrimaryAction;
  /** 회색 버튼 */
  secondary?: ModalAction;
  buttonLayout?: ModalButtonLayout;
  maxWidth?: number;
  /** 뒤로가기·배경 터치로 닫을 때 호출. 없으면 배경을 눌러도 닫히지 않는다 */
  onRequestClose?: () => void;
};

export function Modal({
  visible,
  title,
  description,
  primary,
  secondary,
  buttonLayout = 'horizontal',
  maxWidth = 400,
  onRequestClose,
}: ModalProps) {
  const vertical = buttonLayout === 'vertical';
  const feedback = primary.feedback ?? (primary.destructive ? 'destructive' : undefined);

  const primaryButton = (
    <Button
      hierarchy={feedback ? 'accent' : 'primary'}
      feedback={feedback}
      size="md"
      onPress={primary.onPress}
      className={vertical ? 'self-stretch' : 'flex-1'}
    >
      {primary.label}
    </Button>
  );
  const secondaryButton = secondary ? (
    <Button
      hierarchy="secondary"
      size="md"
      onPress={secondary.onPress}
      className={vertical ? 'self-stretch' : 'flex-1'}
    >
      {secondary.label}
    </Button>
  ) : null;

  return (
    <RNModal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onRequestClose}
    >
      <View className="flex-1 items-center justify-center px-8">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="닫기"
          disabled={!onRequestClose}
          onPress={onRequestClose}
          className="absolute inset-0 bg-curtain-dim"
        />
        <View
          accessibilityViewIsModal
          className="w-full min-w-[240px] gap-4 rounded-2xl bg-surface-standard p-5"
          style={{ maxWidth }}
        >
          {title || description ? (
            <View className="gap-2 self-stretch">
              {title ? (
                <Text
                  accessibilityRole="header"
                  className="font-sans text-title-2 font-semibold text-object-boldest"
                >
                  {title}
                </Text>
              ) : null}
              {description ? (
                <Text className="font-sans text-label-lg font-normal text-object-normal">
                  {description}
                </Text>
              ) : null}
            </View>
          ) : null}
          <View className={`gap-2 self-stretch ${vertical ? '' : 'flex-row items-center'}`}>
            {vertical ? (
              <>
                {primaryButton}
                {secondaryButton}
              </>
            ) : (
              <>
                {secondaryButton}
                {primaryButton}
              </>
            )}
          </View>
        </View>
      </View>
    </RNModal>
  );
}
