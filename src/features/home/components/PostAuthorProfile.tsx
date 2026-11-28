import { useAuthStore } from '@/shared/api/useAuthStore';
import { EmptyState, Icon, TopNavigation } from '@/shared/components';
import { useQuery } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { UserIcon } from 'phosphor-react-native/src/icons/User';
import { ActivityIndicator, Text, View } from 'react-native';

import { getPostDetail, postAuthorKey } from '../api/postDetail';

export default function PostAuthorProfile() {
  const { postId } = useLocalSearchParams<{ postId?: string }>();
  const accessToken = useAuthStore((state) => state.accessToken);
  const sessionId = useAuthStore((state) => state.sessionId);
  const canLoad = Boolean(accessToken && postId && /^\d+$/.test(postId));
  const author = useQuery({
    queryKey: postAuthorKey(postId, sessionId),
    queryFn: async ({ signal }) => (await getPostDetail(postId ?? '', signal)).author,
    enabled: canLoad,
    staleTime: 60_000,
  });

  return (
    <View className="flex-1 bg-white">
      <Stack.Screen options={{ headerShown: false }} />
      <TopNavigation
        type="screen"
        title="게시자 프로필"
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.replace('/(main)/home');
        }}
      />
      {canLoad && author.data ? (
        <View className="items-center gap-2 px-4 py-8">
          <View className="size-16 items-center justify-center rounded-full bg-[#000D4B25]">
            <Icon icon={UserIcon} size="3xl" weight="fill" color="#FFFFFF" />
          </View>
          <Text className="text-center font-sans text-[20px] leading-[26px] text-[#2E303D]">
            {author.data.nickname}
          </Text>
          <Text className="font-sans text-label-md text-object-alternative">
            교환완료 {author.data.completedCount}회
          </Text>
        </View>
      ) : canLoad && author.isPending ? (
        <ActivityIndicator className="mt-8" />
      ) : (
        <EmptyState
          title="게시자 프로필을 불러오지 못했어요."
          action={
            canLoad ? { label: '다시 시도', onPress: () => void author.refetch() } : undefined
          }
        />
      )}
    </View>
  );
}
