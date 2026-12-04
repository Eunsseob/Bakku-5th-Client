import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Text, View } from 'react-native';

import { chatKeys, exchangeKeys } from '@/features/appointment/chat/api/queryKeys';
import { useImageSource } from '@/features/appointment/chat/hooks/useImageSource';
import { homePostsKey } from '@/features/home/api/homePosts';
import { useAuthStore } from '@/shared/api/useAuthStore';
import {
  ActionArea,
  EmptyState,
  Modal,
  RadioMark,
  Thumbnail,
  TopNavigation,
} from '@/shared/components';

import {
  completeExchangeManually,
  getManualCompletionCandidates,
  type ManualCompletionCandidateResponse,
} from '../../api/mypageApi';
import { mypageKeys } from '../../api/queryKeys';
import { useToastMessage } from '../../hooks/useToastMessage';
import { ToastOverlay } from '../common/ToastOverlay';

// G-4 교환 완료로 바꾸기: 진입 (3511:50879) · 선택됨 (3511:50961) · 확정 확인 (3511:51083)
// Swagger exchange G-02-3: 후보 조회(요청자가 나간 방 제외) → 하나 골라 교환 완료

type Candidate = {
  exchangeId: number;
  /** 첫 제품 이름. 여러 개면 뒤에 '외 N개' */
  itemName: string;
  imageUrl?: string;
  nickname: string;
};

/** 후보 → 한 줄. 첨부 제품 중 POST 는 상대 교환글, NEW 는 새로 작성한 제품 */
function toCandidate({
  exchangeId,
  requesterNickname,
  offeredItems,
}: ManualCompletionCandidateResponse): Candidate {
  const first = offeredItems.at(0);
  const name = first?.name ?? first?.post?.title ?? '삭제된 게시글';
  const rest = offeredItems.length - 1;
  return {
    exchangeId,
    nickname: requesterNickname,
    itemName: rest > 0 ? `${name} 외 ${rest}개` : name,
    imageUrl: first?.imageUrls?.at(0) ?? first?.post?.thumbnailUrl ?? undefined,
  };
}

/** 제품 한 줄: 사진 56 · 제품명 label/lg bold · 닉네임 label/md · 라디오 20 */
function CandidateRow({
  candidate,
  checked,
  onPress,
}: {
  candidate: Candidate;
  checked: boolean;
  onPress: () => void;
}) {
  const imageSource = useImageSource();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked }}
      accessibilityLabel={`${candidate.itemName}, ${candidate.nickname}`}
      onPress={onPress}
      className="min-h-14 flex-row items-center gap-4"
    >
      <View className="flex-1 flex-row items-center gap-3">
        <Thumbnail
          source={imageSource(candidate.imageUrl)}
          size={56}
          cornerStyle="curved"
          variant="outlined"
        />
        <View className="flex-1 gap-1">
          <Text
            numberOfLines={1}
            className="font-sans text-[16px] leading-[22px] tracking-[-0.16px] text-[#2E303D]"
            style={{ includeFontPadding: false }}
          >
            {candidate.itemName}
          </Text>
          <Text
            numberOfLines={1}
            className="font-sans text-[14px] leading-5 tracking-[-0.14px] text-[#00051E8D]"
            style={{ includeFontPadding: false }}
          >
            {candidate.nickname}
          </Text>
        </View>
      </View>
      <RadioMark checked={checked} />
    </Pressable>
  );
}

type CompleteExchangeScreenProps = { postId: number; title: string };

export function CompleteExchangeScreen({ postId, title }: CompleteExchangeScreenProps) {
  const [toast, setToast] = useToastMessage();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [confirming, setConfirming] = useState(false);
  const sessionId = useAuthStore((state) => state.sessionId);
  const accessToken = useAuthStore((state) => state.accessToken);
  const validPost = Number.isSafeInteger(postId) && postId > 0;

  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: [...mypageKeys.completionCandidates(postId), sessionId],
    queryFn: async () => (await getManualCompletionCandidates(postId)).map(toCandidate),
    enabled: validPost && !!accessToken,
    staleTime: 0,
  });

  const candidates = query.data ?? [];
  // 고른 사이에 상대가 나가서 목록에서 빠지면 선택도 풀린다
  const selected = candidates.find((item) => item.exchangeId === selectedId);

  const complete = useMutation({
    mutationFn: (exchangeId: number) => completeExchangeManually(postId, exchangeId),
    onSuccess: () => {
      // 글 상태(교환 완료) · 진행 중이던 약속 제안 취소가 여러 화면에 보인다
      void queryClient.invalidateQueries({ queryKey: mypageKeys.posts });
      void queryClient.invalidateQueries({ queryKey: homePostsKey });
      void queryClient.invalidateQueries({ queryKey: ['post-detail', String(postId)] });
      void queryClient.invalidateQueries({ queryKey: chatKeys.rooms });
      void queryClient.invalidateQueries({ queryKey: exchangeKeys.all });
      void queryClient.invalidateQueries({ queryKey: exchangeKeys.appointments });
      router.back();
    },
    onError: () => {
      // 그사이 상대가 나갔거나 글 상태가 바뀌었을 수 있어 후보를 다시 읽는다
      setToast('교환 완료로 바꾸지 못했어요. 다시 시도해주세요');
      void query.refetch();
    },
  });

  const closeConfirm = () => setConfirming(false);

  let empty;
  if (!validPost || !accessToken || query.isError) {
    empty = (
      <EmptyState
        title="교환 요청을 불러오지 못했어요."
        action={
          validPost && accessToken
            ? { label: '다시 시도', onPress: () => void query.refetch() }
            : undefined
        }
      />
    );
  } else if (query.isPending) {
    empty = <ActivityIndicator accessibilityLabel="교환 요청 불러오는 중" />;
  } else {
    empty = <EmptyState title="교환 요청한 제품이 없어요" />;
  }

  return (
    <View className="flex-1 bg-white">
      <TopNavigation type="screen" onBack={() => router.back()} />
      <FlatList
        data={candidates}
        extraData={selectedId}
        keyExtractor={(item) => String(item.exchangeId)}
        renderItem={({ item }) => (
          <CandidateRow
            candidate={item}
            checked={item.exchangeId === selectedId}
            onPress={() => setSelectedId(item.exchangeId)}
          />
        )}
        // 제목 묶음 아래 32 (줄 간격 24 + 8)
        contentContainerClassName="gap-6 px-4 pb-6 pt-6"
        ListHeaderComponent={
          <View className="gap-3 pb-2">
            <Text
              accessibilityRole="header"
              className="font-sans text-[24px] leading-8 tracking-[-0.48px] text-[#2E303D]"
              style={{ includeFontPadding: false }}
            >
              어떤 제품과 교환했나요?
            </Text>
            <Text
              className="font-sans text-[16px] leading-[26px] text-[#00051E8D]"
              style={{ includeFontPadding: false }}
            >
              {title
                ? `[${title}]에 교환 요청한 제품이에요.`
                : '이 게시글에 교환 요청한 제품이에요.'}
            </Text>
          </View>
        }
        ListEmptyComponent={empty}
      />
      <View>
        <View className="absolute inset-x-0 top-0">
          <ToastOverlay message={toast} />
        </View>
        <ActionArea
          main={{
            label: '교환 완료로 바꾸기',
            hierarchy: 'primary',
            disabled: !selected || complete.isPending,
            onPress: () => setConfirming(true),
          }}
        />
      </View>

      <Modal
        visible={confirming && !!selected}
        title="교환을 확정할까요?"
        description={'한쪽만 확정해도 교환 완료 처리돼요. 확정은\n취소할 수 없어요.'}
        primary={{
          label: '교환 확정',
          onPress: () => {
            closeConfirm();
            if (selected && !complete.isPending) complete.mutate(selected.exchangeId);
          },
        }}
        secondary={{ label: '취소', onPress: closeConfirm }}
        onRequestClose={closeConfirm}
      />
    </View>
  );
}
