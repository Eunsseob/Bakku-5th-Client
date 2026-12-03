import { Stack, useLocalSearchParams } from 'expo-router';

import { ChatOfferScreen } from '@/features/appointment/chat/components/ChatOfferScreen';

export default function ChatOfferRoute() {
  const { exchangeId, itemId } = useLocalSearchParams<{ exchangeId?: string; itemId?: string }>();

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <ChatOfferScreen exchangeId={Number(exchangeId)} itemId={Number(itemId)} />
    </>
  );
}
