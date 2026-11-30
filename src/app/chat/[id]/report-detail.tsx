import { Stack, useLocalSearchParams } from 'expo-router';

import { ChatReportDetailScreen } from '@/features/appointment/chat';

export default function ChatReportDetailRoute() {
  const { id, reason } = useLocalSearchParams<{ id: string; reason?: string }>();
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <ChatReportDetailScreen roomId={id} reason={reason} />
    </>
  );
}
