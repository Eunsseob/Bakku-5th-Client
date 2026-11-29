import { semantic } from '@/design-tokens';
import { Icon, TopNavigation, type IconComponent } from '@/shared/components';
import { router } from 'expo-router';
import { ArrowsLeftRightIcon } from 'phosphor-react-native/src/icons/ArrowsLeftRight';
import { CalendarBlankIcon } from 'phosphor-react-native/src/icons/CalendarBlank';
import { ClockIcon } from 'phosphor-react-native/src/icons/Clock';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Notification = {
  id: string;
  icon: IconComponent;
  title: string;
  message: string;
  time: string;
};

const sampleNotifications: readonly Notification[] = [
  {
    id: 'exchange-request',
    icon: ArrowsLeftRightIcon,
    title: '교환 요청',
    message: '우사기 가챠 키링에 새로운 교환 요청이 왔어요.',
    time: '5분 전',
  },
  {
    id: 'appointment-proposal',
    icon: CalendarBlankIcon,
    title: '약속 제안',
    message: '닉네임님이 교환 약속을 제안했어요.',
    time: '1시간 전',
  },
  {
    id: 'appointment-reminder',
    icon: ClockIcon,
    title: '약속 전 알림',
    message: '30분 뒤 스타벅스 길동점에서 치이카와러버님과 교환 약속이 있어요.',
    time: '30초 전',
  },
];

export default function NotificationsScreen({
  notifications = sampleNotifications,
}: {
  notifications?: readonly Notification[];
}) {
  const { bottom } = useSafeAreaInsets();

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(main)/home');
  };

  if (notifications.length === 0) {
    return (
      <View className="flex-1 bg-surface-standard">
        <TopNavigation type="screen" title="알림" onBack={goBack} />
        <View className="absolute inset-0 items-center justify-center px-4" pointerEvents="none">
          <Text className="text-center font-sans text-label-lg text-object-assistive">
            아직 받은 알림이 없어요.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-surface-standard">
      <TopNavigation type="screen" title="알림" onBack={goBack} />
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-4"
        contentContainerStyle={{ paddingBottom: bottom + 12 }}
      >
        {notifications.map(({ id, icon, title, message, time }) => (
          <View key={id} className="flex-row items-start gap-3 py-3">
            <View className="size-8 items-center justify-center rounded-lg border border-gray-50 bg-gray-25">
              <Icon icon={icon} size="lg" color={semantic.theme.violet.boldest} />
            </View>
            <View className="min-w-0 flex-1 gap-1">
              <Text className="font-sans text-label-md font-semibold text-object-neutral">
                {title}
              </Text>
              <Text className="font-sans text-label-lg text-object-neutral">{message}</Text>
            </View>
            <Text className="font-sans text-label-sm text-object-assistive">{time}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
