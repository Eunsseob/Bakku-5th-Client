import { Stack } from 'expo-router';

import { NotificationsScreen } from '@/features/notifications';

export default function NotificationsRoute() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <NotificationsScreen />
    </>
  );
}
