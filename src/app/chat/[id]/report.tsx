import { Stack, useLocalSearchParams } from 'expo-router';

import { ChatReportScreen } from '@/features/appointment/chat';

export default function ChatReportRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <ChatReportScreen roomId={id} />
    </>
  );
}
