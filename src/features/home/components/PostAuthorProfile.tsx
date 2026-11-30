import { useAuthStore } from '@/shared/api/useAuthStore';
import { EmptyState, Icon, Thumbnail, TopNavigation } from '@/shared/components';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { UserIcon } from 'phosphor-react-native/src/icons/User';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getMemberProfile, MemberProfileUnavailableError } from '../api/memberProfile';
import { getMemberPosts } from '../api/memberPosts';
import { postImageSource } from '../api/postDetail';

export default function PostAuthorProfile() {
  const { userId, postId } = useLocalSearchParams<{ userId?: string; postId?: string }>();
  const { width } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  const tileSize = Math.max(1, (width - 40 - 24) / 3);
  const accessToken = useAuthStore((state) => state.accessToken);
  const sessionId = useAuthStore((state) => state.sessionId);
  const validUserId = typeof userId === 'string' && /^[1-9]\d*$/.test(userId) ? userId : '';
  const canLoad = Boolean(accessToken && validUserId);
  const author = useQuery({
    queryKey: ['member-profile', validUserId, sessionId],
    queryFn: ({ signal }) => getMemberProfile(validUserId, signal),
    enabled: canLoad,
    retry: false,
    refetchOnMount: 'always',
  });
  const unavailableError =
    author.error instanceof MemberProfileUnavailableError ? author.error : null;
  const memberPosts = useInfiniteQuery({
    queryKey: ['member-posts', validUserId, sessionId],
    queryFn: ({ pageParam, signal }) => getMemberPosts(validUserId, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page, _pages, _cursor, cursors) =>
      page.hasNext && page.nextCursor && !cursors.includes(page.nextCursor)
        ? page.nextCursor
        : undefined,
    enabled: canLoad && author.isSuccess && !author.isFetching,
    retry: false,
  });
  const postsBlocked =
    isAxiosError<{ code?: string }>(memberPosts.error) &&
    (memberPosts.error.response?.status === 403 ||
      memberPosts.error.response?.data?.code === 'MEMBER_203');
  const posts =
    !postsBlocked && !memberPosts.isRefetching
      ? Array.from(
          new Map(
            memberPosts.data?.pages.flatMap((page) => page.content.map((post) => [post.id, post])),
          ).values(),
        )
      : [];

  return (
    <View className="flex-1 bg-white">
      <Stack.Screen options={{ headerShown: false }} />
      <TopNavigation
        type="screen"
        title="프로필"
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.replace('/(main)/home');
        }}
      />
      {canLoad && author.isFetching ? (
        <ActivityIndicator className="mt-8" />
      ) : canLoad && author.isSuccess ? (
        <FlatList
          data={posts}
          numColumns={3}
          keyExtractor={(item) => String(item.id)}
          columnWrapperStyle={{ paddingHorizontal: 20, columnGap: 12, paddingBottom: 12 }}
          contentContainerStyle={{ paddingBottom: bottom + 20 }}
          onEndReachedThreshold={0.5}
          onEndReached={() => {
            if (memberPosts.hasNextPage && !memberPosts.isFetching && !memberPosts.isError) {
              void memberPosts.fetchNextPage({ cancelRefetch: false });
            }
          }}
          ListHeaderComponent={
            <>
              <View className="min-h-24 flex-row items-start gap-3 px-5 py-6">
                <View className="size-12 items-center justify-center rounded-full border border-[#00264E0D] bg-[#000D4B25]">
                  <Icon icon={UserIcon} size="xl" weight="fill" color="#FFFFFF" />
                </View>
                <View className="min-w-0 flex-1 gap-0.5">
                  <Text className="font-sans text-[20px] leading-[26px] tracking-[-0.2px] text-[#2E303D]">
                    {author.data.nickname}
                  </Text>
                  <Text className="font-sans text-[13px] leading-5 text-[#00051E8D]">
                    교환완료 {author.data.completedCount}회
                  </Text>
                </View>
                {author.data.mannerTier ? (
                  <View className="min-h-[22px] max-w-[35%] items-center justify-center rounded bg-[#EEF4FF] px-1.5 py-0.5">
                    <Text className="text-center font-sans text-[12px] leading-[18px] tracking-[-0.12px] text-[#0042A4]">
                      {author.data.mannerTier}
                    </Text>
                  </View>
                ) : null}
              </View>
              <View className="h-2.5 bg-[#F2F4F6]" />
              <View className="flex-row items-center gap-1.5 px-5 pb-4 pt-6">
                <Text
                  accessibilityRole="header"
                  className="font-sans text-[14px] leading-5 tracking-[-0.14px] text-[#2E303D]"
                >
                  교환중인 제품
                </Text>
                {posts.length > 0 ? (
                  <Text className="font-sans text-[14px] leading-5 text-[#000A3161]">
                    {posts.length}
                    {memberPosts.hasNextPage ? '+' : ''}
                  </Text>
                ) : null}
              </View>
            </>
          }
          ListEmptyComponent={
            memberPosts.isFetching ? (
              <ActivityIndicator className="mt-3" />
            ) : memberPosts.isError ? (
              <EmptyState
                title={
                  postsBlocked ? '이 회원의 교환글을 볼 수 없어요.' : '교환글을 불러오지 못했어요.'
                }
                action={
                  postsBlocked
                    ? undefined
                    : { label: '다시 시도', onPress: () => void memberPosts.refetch() }
                }
              />
            ) : (
              <Text className="px-5 font-sans text-label-md text-object-alternative">
                교환 중인 제품이 없어요.
              </Text>
            )
          }
          ListFooterComponent={
            posts.length > 0 && memberPosts.isFetchingNextPage ? (
              <ActivityIndicator className="mt-3" />
            ) : posts.length > 0 && memberPosts.isFetchNextPageError ? (
              <EmptyState
                title="다음 교환글을 불러오지 못했어요."
                action={{
                  label: '다시 시도',
                  onPress: () => void memberPosts.fetchNextPage({ cancelRefetch: false }),
                }}
              />
            ) : undefined
          }
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${item.title} 상세 보기`}
              className="gap-1"
              style={{ width: tileSize }}
              onPress={() => {
                const id = String(item.id);
                if (id === postId) {
                  router.dismissTo({ pathname: '/post/[id]', params: { id } });
                } else {
                  router.push({ pathname: '/post/[id]', params: { id } });
                }
              }}
            >
              <Thumbnail
                size={tileSize}
                className="rounded-xl"
                cachePolicy="none"
                source={
                  item.thumbnailUrl && accessToken
                    ? postImageSource(item.thumbnailUrl, accessToken)
                    : null
                }
              />
              <View className="gap-0.5">
                <Text
                  numberOfLines={2}
                  className="font-sans text-[14px] leading-5 tracking-[-0.14px] text-[#2E303D]"
                >
                  {item.title}
                </Text>
                <Text
                  numberOfLines={1}
                  className="font-sans text-[11px] leading-4 tracking-[-0.11px] text-[#00051E8D]"
                >
                  {item.regionName}
                </Text>
              </View>
            </Pressable>
          )}
        />
      ) : (
        <EmptyState
          title={unavailableError?.message ?? '게시자 프로필을 불러오지 못했어요.'}
          action={
            canLoad && !unavailableError
              ? { label: '다시 시도', onPress: () => void author.refetch() }
              : undefined
          }
        />
      )}
    </View>
  );
}
