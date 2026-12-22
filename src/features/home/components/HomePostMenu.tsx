import { useAuthStore } from '@/shared/api/useAuthStore';
import { BottomSheet, Button, ListItem } from '@/shared/components';
import { type InfiniteData, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ArrowsClockwiseIcon } from 'phosphor-react-native/src/icons/ArrowsClockwise';
import { PencilSimpleIcon } from 'phosphor-react-native/src/icons/PencilSimple';
import { SirenIcon } from 'phosphor-react-native/src/icons/Siren';
import { TrashIcon } from 'phosphor-react-native/src/icons/Trash';
import { useRef, useState } from 'react';
import { Alert, Platform, Text, View } from 'react-native';

import { homePostsKey, type HomePostsPage } from '../api/homePosts';
import {
  deletePost,
  getPostDetail,
  postDeleteError,
  postDeleteLockedMessage,
  postEditLockedMessage,
  postDetailError,
} from '../api/postDetail';
import { useExchangeStore } from '../store/useExchangeStore';
import PostDeleteConfirmModal from './PostDeleteConfirmModal';
import { runAsync } from '@/shared/utils/runAsync';

export default function HomePostMenu({
  postId,
  sessionId,
  onClose,
}: {
  postId: number;
  sessionId: number;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [visiblePanel, setVisiblePanel] = useState<'menu' | 'closing' | 'confirm' | 'complete'>(
    'menu',
  );
  const deleteInProgress = useRef<'confirming' | 'deleting' | null>(null);
  const pendingCompleteTitle = useRef<string | null>(null);
  const id = String(postId);
  const detail = useQuery({
    queryKey: ['home-post-menu', sessionId, postId],
    queryFn: ({ signal }) => getPostDetail(id, signal),
    staleTime: 0,
    retry: false,
  });
  const post = detail.isSuccess ? detail.data : undefined;
  const locked = post?.status !== 'AVAILABLE';
  const sameSession = () => useAuthStore.getState().sessionId === sessionId;
  const finishDelete = () => {
    deleteInProgress.current = null;
    setBusy(false);
  };
  const close = () => {
    if (!deleteInProgress.current) onClose();
  };
  const openCompleteExchange = (title: string) => {
    onClose();
    if (sameSession()) {
      router.push({ pathname: '/me/complete-exchange', params: { postId: id, title } });
    }
  };

  const cancelDelete = () => {
    if (deleteInProgress.current !== 'confirming') return;
    onClose();
    finishDelete();
  };

  const requestDelete = () => {
    if (!post?.isMine || locked || deleteInProgress.current || !sameSession()) return;
    deleteInProgress.current = 'confirming';
    setBusy(true);
    setVisiblePanel(Platform.OS === 'ios' ? 'closing' : 'confirm');
  };

  const confirmDelete = async () => {
    if (deleteInProgress.current !== 'confirming') return;
    deleteInProgress.current = 'deleting';
    await runAsync(
      async () => {
        if (!sameSession()) return;
        const latest = await getPostDetail(id);
        if (!sameSession()) return;
        if (!latest.isMine || latest.status !== 'AVAILABLE') {
          Alert.alert('교환글 삭제', postDeleteLockedMessage);
          return;
        }
        await deletePost(id);
        if (!sameSession()) return;
        const queryKey = [...homePostsKey, sessionId];
        await queryClient.cancelQueries({ queryKey });
        if (!sameSession()) return;
        queryClient.setQueriesData<InfiniteData<HomePostsPage>>(
          { queryKey },
          (cached) =>
            cached && {
              ...cached,
              pages: cached.pages.map((page) => ({
                ...page,
                content: page.content.filter(({ id }) => id !== postId),
              })),
            },
        );
        useExchangeStore.getState().removeOwnPost(postId);
        void queryClient.invalidateQueries({ queryKey });
      },
      {
        onError: (error: unknown) => {
          if (sameSession()) Alert.alert('교환글 삭제 실패', postDeleteError(error));
        },
        onFinally: () => {
          onClose();
          finishDelete();
        },
      },
    );
  };

  if (detail.isPending) return null;

  return (
    <>
      <BottomSheet
        visible={visiblePanel === 'menu'}
        backdropColor="#00000070"
        minimumBottomInset={34}
        onRequestClose={close}
        onDismiss={() => {
          if (visiblePanel === 'closing') setVisiblePanel('confirm');
          const title = pendingCompleteTitle.current;
          if (title !== null) {
            pendingCompleteTitle.current = null;
            openCompleteExchange(title);
          }
        }}
      >
        {detail.isError ? (
          <View className="gap-2 pt-2">
            <Text className="font-sans text-label-md text-object-bold">
              {postDetailError(detail.error)}
            </Text>
            <Button hierarchy="secondary" size="md" onPress={() => void detail.refetch()}>
              다시 시도
            </Button>
          </View>
        ) : post?.isMine ? (
          <View className="pt-2">
            <ListItem
              label="수정하기"
              leading={{ type: 'icon', icon: PencilSimpleIcon }}
              trailing="chevronRight"
              disabled={locked || busy}
              accessibilityHint={locked ? postEditLockedMessage : undefined}
              onPress={() => {
                close();
                router.push({ pathname: '/post/edit/[id]', params: { id } });
              }}
            />
            <ListItem
              label="교환 완료로 바꾸기"
              leading={{ type: 'icon', icon: ArrowsClockwiseIcon }}
              trailing="chevronRight"
              disabled={busy || post.status === 'COMPLETED'}
              onPress={() => {
                if (Platform.OS === 'ios') {
                  pendingCompleteTitle.current = post.title;
                  setVisiblePanel('complete');
                } else openCompleteExchange(post.title);
              }}
            />
            <ListItem
              label="삭제하기"
              leading={{ type: 'icon', icon: TrashIcon }}
              trailing="chevronRight"
              feedback="destructive"
              disabled={locked || busy}
              accessibilityHint={locked ? postDeleteLockedMessage : undefined}
              onPress={requestDelete}
            />
          </View>
        ) : post ? (
          <View className="pt-2">
            <ListItem
              label="신고하기"
              leading={{ type: 'icon', icon: SirenIcon }}
              trailing="chevronRight"
              feedback="destructive"
              onPress={() => {
                close();
                router.push({ pathname: '/post/report', params: { id } });
              }}
            />
          </View>
        ) : null}
        <View className="pb-2 pt-3">
          <Button hierarchy="secondary" className="self-stretch" disabled={busy} onPress={close}>
            닫기
          </Button>
        </View>
      </BottomSheet>
      <PostDeleteConfirmModal
        visible={visiblePanel === 'confirm'}
        onConfirm={() => void confirmDelete()}
        onCancel={cancelDelete}
      />
    </>
  );
}
