import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert } from 'react-native';

import { blockMember } from '@/features/appointment/chat/api/chatApi';
import { mypageKeys } from '@/features/mypage/api/queryKeys';
import { useAuthStore } from '@/shared/api/useAuthStore';

import { homePostsKey } from '../api/homePosts';
import { runAsync } from '@/shared/utils/runAsync';

export function useBlockPostAuthor() {
  const queryClient = useQueryClient();
  const sessionId = useAuthStore((state) => state.sessionId);
  const pending = useRef(false);
  const [blocking, setBlocking] = useState(false);

  function confirmBlock(userId: string) {
    const targetId = Number(userId);
    if (pending.current || !Number.isSafeInteger(targetId) || targetId <= 0) return;

    Alert.alert(
      '이 회원을 차단할까요?',
      '차단하면 서로의 게시글을 볼 수 없고 채팅을 주고받을 수 없어요.',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '차단하기',
          style: 'destructive',
          onPress: async () => {
            if (pending.current || useAuthStore.getState().sessionId !== sessionId) return;
            pending.current = true;
            setBlocking(true);
            await runAsync(
              async () => {
                await blockMember(targetId);
                if (useAuthStore.getState().sessionId !== sessionId) return;
                void queryClient.invalidateQueries({ queryKey: mypageKeys.blocks });
                void queryClient.invalidateQueries({ queryKey: [...homePostsKey, sessionId] });
                void queryClient.invalidateQueries({
                  queryKey: ['member-profile', userId, sessionId],
                });
                void queryClient.invalidateQueries({
                  queryKey: ['member-posts', userId, sessionId],
                });
                router.dismissTo('/(main)/home');
              },
              {
                onError: () => {
                  if (useAuthStore.getState().sessionId === sessionId) {
                    Alert.alert('차단 실패', '회원 차단을 완료하지 못했어요. 다시 시도해 주세요.');
                  }
                },
                onFinally: () => {
                  pending.current = false;
                  setBlocking(false);
                },
              },
            );
          },
        },
      ],
    );
  }

  return { blocking, confirmBlock };
}
