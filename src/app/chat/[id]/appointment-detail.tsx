import { Stack, useLocalSearchParams } from 'expo-router';

import { AppointmentDetailScreen } from '@/features/appointment/chat';

export default function AppointmentDetailRoute() {
  const { id, messageId } = useLocalSearchParams<{ id: string; messageId: string }>();
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <AppointmentDetailScreen roomId={id} messageId={messageId} />
    </>
  );
}
