import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { View } from 'react-native';

import { PostRequestScreen } from '@/features/home/components/PostRequestScreen';
import { useAuthStore } from '@/shared/api/useAuthStore';
import { EmptyState, TopNavigation, Loading } from '@/shared/components';

import { getExchange, imageKeyFromUrl } from '../api/exchangeApi';
import { exchangeKeys } from '../api/queryKeys';

/** E-3 교환 요청에서 새로 작성한 물건 수정. 교환 요청 때 쓴 '제품 정보 입력' 화면을 수정 모드로 쓴다 */
export function ChatOfferEditScreen({
  exchangeId,
  itemId,
}: {
  exchangeId: number;
  itemId: number;
}) {
  const sessionId = useAuthStore((state) => state.sessionId);
  const enabled =
    Number.isSafeInteger(exchangeId) &&
    exchangeId > 0 &&
    Number.isSafeInteger(itemId) &&
    itemId > 0;
  const exchange = useQuery({
    queryKey: [...exchangeKeys.exchange(exchangeId), 'offer-edit', sessionId],
    queryFn: () => getExchange(exchangeId),
    enabled,
    retry: false,
    // 수정 중에 다시 읽어 입력이 초기화되지 않게 한다
    staleTime: Infinity,
  });
  const item = exchange.data?.offeredItems.find(({ id }) => id === itemId);
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(main)/chat');
  };

  if (exchange.data && item?.type === 'NEW' && item.editable) {
    const images = (item.imageUrls ?? []).flatMap((url) => {
      const key = imageKeyFromUrl(url);
      return key ? [{ key, url }] : [];
    });
    return (
      <PostRequestScreen
        postId={exchange.data.post.id}
        onBack={goBack}
        onQuit={goBack}
        edit={{
          exchangeId,
          images,
          name: item.name ?? '',
          opened: item.opened,
          description: item.description,
          onSaved: goBack,
        }}
      />
    );
  }

  return (
    <View className="flex-1 bg-white">
      <TopNavigation type="screen" title="제품 정보 수정" onBack={goBack} />
      <View className="flex-1 justify-center">
        {enabled && exchange.isPending ? (
          <Loading accessibilityLabel="교환 물건 불러오는 중" />
        ) : exchange.isError ? (
          <EmptyState
            title="교환 물건을 불러오지 못했어요."
            action={{ label: '다시 시도', onPress: () => void exchange.refetch() }}
          />
        ) : (
          <EmptyState title="지금은 이 물건을 수정할 수 없어요." />
        )}
      </View>
    </View>
  );
}
