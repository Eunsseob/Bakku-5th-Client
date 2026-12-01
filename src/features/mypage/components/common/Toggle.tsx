import { Pressable, View } from 'react-native';

type ToggleProps = {
  value: boolean;
  onChange: (value: boolean) => void;
  accessibilityLabel: string;
  disabled?: boolean;
};

/** Toggle (Figma 3461:84542): 48×28 · 안쪽 3 · 흰 동그라미 22. 켜짐 accent/bold, 꺼짐 object/subtlest */
export function Toggle({ value, onChange, accessibilityLabel, disabled = false }: ToggleProps) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      hitSlop={8}
      onPress={() => onChange(!value)}
      className={`h-7 w-12 justify-center rounded-max p-[3px] ${value ? 'items-end bg-accent-bold' : 'items-start bg-object-subtlest'}`}
    >
      <View className="size-[22px] rounded-max bg-white" />
    </Pressable>
  );
}
