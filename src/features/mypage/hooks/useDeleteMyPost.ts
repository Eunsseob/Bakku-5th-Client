import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';

import { homePostsKey } from '@/features/home/api/homePosts';
import {
  deletePost,
  getPostDetail,
  postDeleteError,
  postDeleteLockedMessage,
} from '@/features/home/api/postDetail';
import { useExchangeStore } from '@/features/home/store/useExchangeStore';
import { useAuthStore } from '@/shared/api/useAuthStore';

import { mypageKeys } from '../api/queryKeys';
import { runAsync } from '@/shared/utils/runAsync';

type Target = { id: number; requestCount: number };

/**
 * 내 글 삭제 (PO-5). 게시글 상세 · 홈 ⋮ 와 같은 순서:
 * 지금도 삭제할 수 있는 글인지 확인 → 받은 요청 수를 알려주고 확인 → 삭제
 */
export function useDeleteMyPost(notify: (message: string) => void) {
  const queryClient = useQueryClient();
  const busy = useRef(false);
  const [target, setTarget] = useState<Target | null>(null);

  const ask = async (postId: number) => {
    if (busy.current) return;
    busy.current = true;
    const { sessionId } = useAuthStore.getState();
    await runAsync(
      async () => {
        const latest = await getPostDetail(String(postId));
        if (useAuthStore.getState().sessionId !== sessionId) return;
        if (!latest.isMine || latest.status !== 'AVAILABLE') {
          notify(postDeleteLockedMessage);
          void queryClient.invalidateQueries({ queryKey: mypageKeys.posts });
          return;
        }
        setTarget({ id: postId, requestCount: latest.requestCount });
      },
      {
        onError: (error: unknown) => {
          if (useAuthStore.getState().sessionId === sessionId) notify(postDeleteError(error));
        },
        onFinally: () => {
          busy.current = false;
        },
      },
    );
  };

  const confirm = async () => {
    if (!target || busy.current) return;
    busy.current = true;
    const { id } = target;
    const { sessionId } = useAuthStore.getState();
    setTarget(null);
    await runAsync(
      async () => {
        await deletePost(String(id));
        if (useAuthStore.getState().sessionId !== sessionId) return;
        useExchangeStore.getState().removeOwnPost(id);
        void queryClient.invalidateQueries({ queryKey: mypageKeys.posts });
        void queryClient.invalidateQueries({ queryKey: homePostsKey });
      },
      {
        onError: (error: unknown) => {
          if (useAuthStore.getState().sessionId === sessionId) notify(postDeleteError(error));
        },
        onFinally: () => {
          busy.current = false;
        },
      },
    );
  };

  return { target, ask, confirm, cancel: () => setTarget(null) };
}
