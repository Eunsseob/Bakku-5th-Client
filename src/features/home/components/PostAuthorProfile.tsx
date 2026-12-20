import { semantic } from '@/design-tokens';
import { MANNER_TIERS } from '@/features/mypage/utils/mannerTier';
import { useAuthStore } from '@/shared/api/useAuthStore';
import {
  Badge,
  BottomSheet,
  Button,
  EmptyState,
  Icon,
  ListItem,
  Thumbnail,
  TopNavigation,
} from '@/shared/components';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { DotsThreeVerticalIcon } from 'phosphor-react-native/src/icons/DotsThreeVertical';
import { ProhibitIcon } from 'phosphor-react-native/src/icons/Prohibit';
import { SirenIcon } from 'phosphor-react-native/src/icons/Siren';
import { UserIcon } from 'phosphor-react-native/src/icons/User';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getMemberProfile, MemberProfileUnavailableError } from '../api/memberProfile';
import { getMemberPosts } from '../api/memberPosts';
import { postImageSource } from '../api/postDetail';
import { useBlockPostAuthor } from '../hooks/useBlockPostAuthor';

export default function PostAuthorProfile() {
  const { userId, postId } = useLocalSearchParams<{ userId?: string; postId?: string }>();
  const [menuOpen, setMenuOpen] = useState(false);
  const { blocking, confirmBlock } = useBlockPostAuthor();
  const pendingMenuAction = useRef<(() => void) | null>(null);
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
  const tier = author.data?.mannerTier;
  const tierStyle = tier ? MANNER_TIERS[tier] : undefined;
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
  const canManageMember = author.isSuccess && !author.isFetching && !author.data.isMe;

  const closeMenuAndRun = (action: () => void) => {
    if (Platform.OS === 'ios') pendingMenuAction.current = action;
    setMenuOpen(false);
    if (Platform.OS !== 'ios') action();
  };

  return (
    <View className="flex-1 bg-white">
      <Stack.Screen options={{ headerShown: false }} />
      <TopNavigation
        type="screen"
        title="프로필"
        actions={
          canManageMember && !blocking
            ? [
                {
                  icon: DotsThreeVerticalIcon,
                  accessibilityLabel: '프로필 더보기',
                  onPress: () => setMenuOpen(true),
                },
              ]
            : undefined
        }
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.replace('/(main)/home');
        }}
      />
      {canLoad && author.isFetching ? (
        <ActivityIndicator className="mt-8" />
      ) : unavailableError?.code === 'MEMBER_202' ? (
        <View className="flex-1 items-center justify-center px-4" style={{ paddingBottom: bottom }}>
          <Text
            className="text-center font-sans text-body-lg font-normal text-[#99A1AF]"
            style={{ includeFontPadding: false, letterSpacing: 0 }}
          >
            {unavailableError.message}
          </Text>
        </View>
      ) : canLoad && author.isSuccess ? (
        <FlatList
          data={posts}
          numColumns={3}
          // 썸네일 레이지 로딩: 화면 근처 줄만 그린다
          windowSize={7}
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
                  <Text
                    className="font-sans text-title-2 font-bold text-object-bold"
                    style={{ includeFontPadding: false }}
                  >
                    {author.data.nickname}
                  </Text>
                  <Text
                    className="font-sans text-body-xs text-object-alternative"
                    style={{ includeFontPadding: false }}
                  >
                    {author.data.completedCount === 0
                      ? '첫 교환을 기다리고 있어요'
                      : `교환완료 ${author.data.completedCount}회`}
                  </Text>
                </View>
                {tierStyle ? (
                  <Badge
                    {...tierStyle.badge}
                    variant="alpha"
                    size="lg"
                    className="max-w-[35%] self-center"
                  >
                    {tierStyle.label}
                  </Badge>
                ) : null}
              </View>
              <View className="h-2.5 bg-[#F2F4F6]" />
              <View className="flex-row items-center gap-1.5 px-5 pb-4 pt-6">
                <Text
                  accessibilityRole="header"
                  className="font-sans text-label-md font-bold text-object-bold"
                >
                  교환 가능한 제품
                </Text>
                {memberPosts.isSuccess ? (
                  <Text className="font-sans text-label-md font-normal text-object-assistive">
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
                source={
                  item.thumbnailUrl && accessToken
                    ? postImageSource(item.thumbnailUrl, accessToken)
                    : null
                }
              />
              <View className="gap-0.5">
                <Text
                  numberOfLines={2}
                  className="font-sans text-label-md font-medium text-object-bold"
                  style={{ includeFontPadding: false }}
                >
                  {item.title}
                </Text>
                <Text
                  numberOfLines={1}
                  className="font-sans text-label-xs font-normal text-object-alternative"
                  style={{ includeFontPadding: false }}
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
      <BottomSheet
        visible={menuOpen}
        minimumBottomInset={34}
        onRequestClose={() => setMenuOpen(false)}
        onDismiss={() => {
          const action = pendingMenuAction.current;
          pendingMenuAction.current = null;
          action?.();
        }}
      >
        <View className="pt-2">
          <ListItem
            label="신고하기"
            leading={{ type: 'icon', icon: SirenIcon, color: semantic.object.bolder }}
            trailing="chevronRight"
            onPress={() =>
              closeMenuAndRun(() =>
                router.push({
                  pathname: '/me/exchange-report',
                  params: { memberId: validUserId, source: 'profile', postId },
                }),
              )
            }
          />
          {author.data && (
            <ListItem
              label={`${author.data.nickname}님 차단하기`}
              leading={{ type: 'icon', icon: ProhibitIcon }}
              feedback="destructive"
              disabled={blocking}
              onPress={() => closeMenuAndRun(() => confirmBlock(validUserId))}
            />
          )}
        </View>
        <View className="pb-2 pt-3">
          <Button hierarchy="secondary" className="self-stretch" onPress={() => setMenuOpen(false)}>
            닫기
          </Button>
        </View>
      </BottomSheet>
    </View>
  );
}
