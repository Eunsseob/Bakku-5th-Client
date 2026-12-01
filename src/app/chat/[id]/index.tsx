import { Stack, useLocalSearchParams } from 'expo-router';

import { ChatRoomScreen } from '@/features/appointment/chat';

export default function ChatRoomRoute() {
  const { id, reportCompleted } = useLocalSearchParams<{ id: string; reportCompleted?: string }>();
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <ChatRoomScreen roomId={id} reportCompleted={reportCompleted} />
    </>
  );
}
