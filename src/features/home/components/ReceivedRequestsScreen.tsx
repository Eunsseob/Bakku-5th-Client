import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getPostChatRooms } from '@/features/appointment/chat/api/chatApi';
import { toChatRoomSummary } from '@/features/appointment/chat/api/mapChat';
import { ChatListItem } from '@/features/appointment/chat/components/ChatListItem';
import { useAuthStore } from '@/shared/api/useAuthStore';
import { EmptyState, TopNavigation, Loading } from '@/shared/components';

import { getPostDetail } from '../api/postDetail';

export function ReceivedRequestsScreen({ postId }: { postId: string }) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const sessionId = useAuthStore((state) => state.sessionId);
  const { bottom } = useSafeAreaInsets();
  const post = useQuery({
    queryKey: ['received-requests-post', sessionId, postId],
    queryFn: ({ signal }) => getPostDetail(postId, signal),
    enabled: Boolean(accessToken),
  });
  const chats = useInfiniteQuery({
    queryKey: ['post-chat-rooms', sessionId, postId],
    queryFn: ({ pageParam, signal }) => getPostChatRooms(postId, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page, _pages, _cursor, cursors) =>
      page.hasNext && page.nextCursor && !cursors.includes(page.nextCursor)
        ? page.nextCursor
        : undefined,
    enabled: Boolean(accessToken),
    retry: (failureCount, error) => {
      const status = isAxiosError(error) ? error.response?.status : undefined;
      return status !== 403 && status !== 404 && failureCount < 2;
    },
  });
  const rooms = Array.from(
    new Map(
      chats.data?.pages.flatMap(({ content }) =>
        content.map((room) => [room.chatRoomId, toChatRoomSummary(room)]),
      ),
    ).values(),
  );
  const errorStatus = isAxiosError(chats.error) ? chats.error.response?.status : undefined;
  const unavailableMessage =
    errorStatus === 403
      ? '내가 작성한 게시글의 받은 교환 요청만 볼 수 있어요.'
      : errorStatus === 404
        ? '게시글을 찾을 수 없어요.'
        : undefined;
  const { fetchNextPage, hasNextPage, isFetching, isError, refetch } = chats;
  useFocusEffect(
    useCallback(() => {
      if (accessToken) void refetch({ cancelRefetch: false });
    }, [accessToken, refetch]),
  );

  const requestError = (nextPage = false) => (
    <EmptyState
      title="받은 교환 요청을 불러오지 못했어요."
      action={{
        label: '다시 시도',
        onPress: () => void (nextPage ? fetchNextPage({ cancelRefetch: false }) : refetch()),
      }}
    />
  );

  return (
    <View className="flex-1 bg-white">
      <TopNavigation
        type="screen"
        title="받은 교환 요청"
        description={!unavailableMessage && post.data?.isMine ? post.data.title : undefined}
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.replace({ pathname: '/post/[id]', params: { id: postId } });
        }}
      />
      {!accessToken || unavailableMessage ? (
        <EmptyState title={unavailableMessage ?? '로그인 후 교환 요청을 볼 수 있어요.'} />
      ) : chats.isLoading ? (
        <Loading accessibilityLabel="교환 요청 불러오는 중" />
      ) : (
        <FlatList
          data={rooms}
          keyExtractor={(room) => room.id}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingTop: 24,
            paddingBottom: bottom + 16,
          }}
          ItemSeparatorComponent={() => <View className="h-4" />}
          onEndReachedThreshold={0.5}
          onEndReached={() => {
            if (hasNextPage && !isFetching && !isError) {
              void fetchNextPage({ cancelRefetch: false });
            }
          }}
          ListEmptyComponent={
            isError ? (
              requestError(chats.isFetchNextPageError)
            ) : isFetching ? (
              <Loading accessibilityLabel="교환 요청 불러오는 중" />
            ) : (
              <EmptyState title="받은 교환 요청이 없어요." />
            )
          }
          ListFooterComponent={
            !rooms.length ? undefined : chats.isFetchNextPageError ? (
              requestError(true)
            ) : chats.isFetchingNextPage ? (
              <Loading inline className="py-4" />
            ) : undefined
          }
          renderItem={({ item }) => (
            <ChatListItem
              room={item}
              onPress={() => router.push({ pathname: '/chat/[id]', params: { id: item.id } })}
            />
          )}
        />
      )}
    </View>
  );
}
