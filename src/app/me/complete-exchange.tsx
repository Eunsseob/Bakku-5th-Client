import { Stack, useLocalSearchParams } from 'expo-router';

import { CompleteExchangeScreen } from '@/features/mypage';

// G-4 교환 완료로 바꾸기. 탭바가 없는 마이페이지 화면
export default function CompleteExchangeRoute() {
  const { postId, title } = useLocalSearchParams<{ postId: string; title?: string }>();
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <CompleteExchangeScreen key={postId} postId={Number(postId)} title={title ?? ''} />
    </>
  );
}
