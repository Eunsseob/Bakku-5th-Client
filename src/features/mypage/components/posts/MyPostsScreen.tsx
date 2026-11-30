import { useInfiniteQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { ArrowsClockwiseIcon } from 'phosphor-react-native/src/icons/ArrowsClockwise';
import { NotePencilIcon } from 'phosphor-react-native/src/icons/NotePencil';
import { XIcon } from 'phosphor-react-native/src/icons/X';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, Text, View } from 'react-native';

import { homePostsKey } from '@/features/home/api/homePosts';
import {
  deletePost,
  getPostDetail,
  postDeleteError,
  postDeleteLockedMessage,
  postEditLockedMessage,
} from '@/features/home/api/postDetail';
import { useExchangeStore } from '@/features/home/store/useExchangeStore';
import { useAuthStore } from '@/shared/api/useAuthStore';
import { BottomSheet, Button, EmptyState, TopNavigation } from '@/shared/components';

import { getMyPosts, myPostsKey, type MyPost, type MyPostStatus } from '../../api/myPosts';
import { SheetAction } from '../common/SheetAction';
import { MyPostItem } from './MyPostItem';

// G-2 내 교환글 (2729:31360 교환가능 · G-2-1 예약중 2729:36282 · G-2-2 교환완료 2840:29965)
// G-2-3 ⋮ 바텀시트 (2729:31372)
// G-2-4 작성 글 없음 (2729:31352)

const TABS: { status: MyPostStatus; label: string }[] = [
  { status: 'AVAILABLE', label: '교환가능' },
  { status: 'RESERVED', label: '예약중' },
  { status: 'COMPLETED', label: '교환완료' },
];

/** Tab Menu: 3칸(114), 선택된 칸은 아래 2px accent/boldest */
function TabMenu({
  selected,
  onSelect,
}: {
  selected: MyPostStatus;
  onSelect: (status: MyPostStatus) => void;
}) {
  return (
    <View accessibilityRole="tablist" className="flex-row px-4">
      {TABS.map((tab) => {
        const active = tab.status === selected;
        return (
          <Pressable
            key={tab.status}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(tab.status)}
            className={`flex-1 items-center justify-center px-3 py-2 ${active ? 'border-b-2 border-accent-boldest' : ''}`}
          >
            <Text className="font-sans text-label-md font-medium text-object-boldest">
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function MyPostsScreen() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const sessionId = useAuthStore((state) => state.sessionId);
  const queryClient = useQueryClient();
  const deleteInProgress = useRef(false);
  const [tab, setTab] = useState<MyPostStatus>('AVAILABLE');
  const [now, setNow] = useState(Date.now);
  const [menuPost, setMenuPost] = useState<MyPost | null>(null);

  const posts = useInfiniteQuery({
    queryKey: [...myPostsKey, sessionId, tab],
    queryFn: ({ pageParam, signal }) => getMyPosts(tab, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page, _pages, _cursor, cursors) =>
      page.hasNext && page.nextCursor && !cursors.includes(page.nextCursor)
        ? page.nextCursor
        : undefined,
    enabled: Boolean(accessToken),
  });
  useFocusEffect(
    useCallback(() => {
      setNow(Date.now());
      const timer = setInterval(() => setNow(Date.now()), 1000);
      return () => clearInterval(timer);
    }, []),
  );
  useFocusEffect(
    useCallback(() => {
      if (accessToken) void queryClient.invalidateQueries({ queryKey: [...myPostsKey, sessionId] });
    }, [accessToken, queryClient, sessionId]),
  );

  const visible = accessToken
    ? Array.from(
        new Map(
          posts.data?.pages.flatMap((page) => page.content.map((post) => [post.id, post])),
        ).values(),
      )
    : [];
  const closeMenu = () => setMenuPost(null);
  const confirmDelete = async (post: MyPost) => {
    if (deleteInProgress.current) return;
    deleteInProgress.current = true;
    const sameSession = () => useAuthStore.getState().sessionId === sessionId;
    const reset = () => {
      deleteInProgress.current = false;
    };
    const id = String(post.id);
    try {
      const latest = await getPostDetail(id);
      if (!sameSession()) return reset();
      if (!latest.isMine || latest.status !== 'AVAILABLE') {
        reset();
        Alert.alert('교환글 삭제', postDeleteLockedMessage);
        return;
      }
      Alert.alert(
        '교환글을 삭제할까요?',
        latest.requestCount > 0
          ? `받은 요청이 ${latest.requestCount}개 있어요. 그래도 교환글을 삭제할까요?`
          : '삭제한 교환글은 복구할 수 없어요.',
        [
          { text: '취소', style: 'cancel', onPress: reset },
          {
            text: '삭제하기',
            style: 'destructive',
            onPress: async () => {
              try {
                if (!sameSession()) return;
                await deletePost(id);
                if (!sameSession()) return;
                const listKey = [...myPostsKey, sessionId];
                await queryClient.cancelQueries({ queryKey: listKey });
                if (!sameSession()) return;
                queryClient.setQueriesData<InfiniteData<Awaited<ReturnType<typeof getMyPosts>>>>(
                  { queryKey: listKey },
                  (cached) =>
                    cached && {
                      ...cached,
                      pages: cached.pages.map((page) => ({
                        ...page,
                        content: page.content.filter((item) => item.id !== post.id),
                      })),
                    },
                );
                useExchangeStore.getState().removeOwnPost(post.id);
                void queryClient.invalidateQueries({ queryKey: listKey });
                void queryClient.invalidateQueries({ queryKey: [...homePostsKey, sessionId] });
              } catch (error) {
                if (sameSession()) Alert.alert('교환글 삭제 실패', postDeleteError(error));
              } finally {
                reset();
              }
            },
          },
        ],
        { cancelable: false },
      );
    } catch (error) {
      reset();
      if (sameSession()) Alert.alert('삭제 가능 여부 확인 실패', postDeleteError(error));
    }
  };

  return (
    <View className="flex-1 bg-surface-standard">
      <TopNavigation type="screen" title="내 교환글" onBack={() => router.back()} />
      <TabMenu selected={tab} onSelect={setTab} />

      {visible.length === 0 ? (
        <View className="flex-1 justify-center">
          {posts.isLoading ? (
            <ActivityIndicator />
          ) : posts.isError ? (
            <EmptyState
              title="내 교환글을 불러오지 못했어요."
              action={{ label: '다시 시도', onPress: () => void posts.refetch() }}
            />
          ) : (
            <EmptyState
              title="작성한 교환글이 없어요"
              description="바꾸에서 굿즈를 교환해보세요!"
              action={{
                label: '글쓰기',
                hierarchy: 'primary',
                onPress: () => router.push('/(main)/(post-create)/write'),
              }}
            />
          )}
        </View>
      ) : (
        // 탭 아래 26 · 카드 사이 20
        <FlatList
          key={tab}
          data={visible}
          keyExtractor={(post) => String(post.id)}
          contentContainerStyle={{
            gap: 20,
            paddingHorizontal: 16,
            paddingTop: 26,
            paddingBottom: 24,
          }}
          renderItem={({ item }) => (
            <MyPostItem
              post={item}
              accessToken={accessToken}
              now={now}
              onPress={() =>
                router.push({ pathname: '/post/[id]', params: { id: String(item.id) } })
              }
              onMore={() => setMenuPost(item)}
            />
          )}
          onEndReachedThreshold={0.5}
          onEndReached={() => {
            if (posts.hasNextPage && !posts.isFetching && !posts.isError) {
              void posts.fetchNextPage({ cancelRefetch: false });
            }
          }}
          ListFooterComponent={
            posts.isFetchingNextPage ? (
              <ActivityIndicator />
            ) : posts.isFetchNextPageError ? (
              <EmptyState
                title="다음 교환글을 불러오지 못했어요."
                action={{
                  label: '다시 시도',
                  onPress: () => void posts.fetchNextPage({ cancelRefetch: false }),
                }}
              />
            ) : undefined
          }
        />
      )}

      <BottomSheet visible={!!menuPost} onRequestClose={closeMenu}>
        <View>
          <SheetAction
            icon={NotePencilIcon}
            label="수정하기"
            onPress={() => {
              const target = menuPost;
              closeMenu();
              if (target?.status === 'AVAILABLE') {
                router.push({ pathname: '/post/edit/[id]', params: { id: String(target.id) } });
              } else if (target) {
                Alert.alert('교환글 수정', postEditLockedMessage);
              }
            }}
          />
          {menuPost && menuPost.status !== 'COMPLETED' && (
            <SheetAction
              icon={ArrowsClockwiseIcon}
              iconColor="#00051E8D"
              label="교환 완료로 바꾸기"
              onPress={() => {
                closeMenu();
                Alert.alert(
                  '교환 완료로 바꾸기',
                  '게시글에서 바로 교환을 완료하는 기능은 준비 중이에요.',
                );
              }}
            />
          )}
          <SheetAction
            icon={XIcon}
            label="삭제하기"
            destructive
            onPress={() => {
              const target = menuPost;
              closeMenu();
              if (target?.status === 'AVAILABLE') void confirmDelete(target);
              else if (target) Alert.alert('교환글 삭제', postDeleteLockedMessage);
            }}
          />
        </View>
        <View className="pb-2 pt-3">
          <Button hierarchy="secondary" size="lg" onPress={closeMenu} className="self-stretch">
            닫기
          </Button>
        </View>
      </BottomSheet>
    </View>
  );
}
