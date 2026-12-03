import { Redirect, Stack, useLocalSearchParams } from 'expo-router';

import { ReceivedRequestsScreen } from '@/features/home/components/ReceivedRequestsScreen';

export default function ReceivedRequestsRoute() {
  const { postId } = useLocalSearchParams<{ postId: string }>();
  if (typeof postId !== 'string' || !/^[1-9]\d*$/.test(postId)) {
    return <Redirect href="/(main)/home" />;
  }
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <ReceivedRequestsScreen key={postId} postId={postId} />
    </>
  );
}
