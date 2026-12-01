import { Text, View } from 'react-native';

export default function PostPreviewText({
  title,
  opened,
  description,
}: {
  title: string;
  opened: boolean | null;
  description: string | null;
}) {
  return (
    <>
      <View className="gap-1.5 px-4 py-5">
        {opened !== null && (
          <View className="min-h-[22px] justify-center self-start rounded bg-[#00264E0D] px-1.5">
            <Text className="font-sans text-[12px] leading-[18px] tracking-[-0.12px] text-[#00051E8D]">
              {opened ? '개봉' : '미개봉'}
            </Text>
          </View>
        )}
        <Text
          accessibilityRole="header"
          className="font-sans text-[20px] leading-[26px] tracking-[-0.2px] text-[#1A1B27]"
        >
          {title}
        </Text>
      </View>
      <View className="mx-4 h-px bg-[#00264E0D]" />
      {!!description && (
        <Text className="px-4 py-5 font-sans text-[15px] leading-6 text-[#2E303D]">
          {description}
        </Text>
      )}
    </>
  );
}
