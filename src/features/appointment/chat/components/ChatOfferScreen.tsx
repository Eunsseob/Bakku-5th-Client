import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { DotsThreeVerticalIcon } from 'phosphor-react-native/src/icons/DotsThreeVertical';
import { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { postImageSource } from '@/features/home/api/postDetail';
import ChatPostEditSheet from '@/features/home/components/ChatPostEditSheet';
import PostGallery from '@/features/home/components/PostGallery';
import PostPreviewText from '@/features/home/components/PostPreviewText';
import { getMyInfo } from '@/features/mypage/api/mypageApi';
import { useAuthStore } from '@/shared/api/useAuthStore';
import { EmptyState, TopNavigation } from '@/shared/components';

import { getExchange } from '../api/exchangeApi';
import { exchangeKeys } from '../api/queryKeys';

export function ChatOfferScreen({ exchangeId, itemId }: { exchangeId: number; itemId: number }) {
  const insets = useSafeAreaInsets();
  const [menuOpen, setMenuOpen] = useState(false);
  const accessToken = useAuthStore((state) => state.accessToken);
  const sessionId = useAuthStore((state) => state.sessionId);
  const enabled =
    !!accessToken &&
    Number.isSafeInteger(exchangeId) &&
    exchangeId > 0 &&
    Number.isSafeInteger(itemId) &&
    itemId > 0;
  const exchange = useQuery({
    queryKey: [...exchangeKeys.exchange(exchangeId), 'offer-detail', sessionId],
    queryFn: () => getExchange(exchangeId),
    enabled,
    retry: false,
  });
  const item = enabled ? exchange.data?.offeredItems.find(({ id }) => id === itemId) : undefined;
  const profile = useQuery({
    queryKey: ['my-info', sessionId],
    queryFn: getMyInfo,
    enabled: enabled && item?.type === 'NEW' && item.availability !== 'DELETED',
  });
  const isMine =
    item?.type === 'NEW' &&
    item.availability !== 'DELETED' &&
    profile.data !== undefined &&
    profile.data.userId === exchange.data?.requester.userId;
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(main)/chat');
  };

  return (
    <View
      className="flex-1 bg-white"
      style={{ paddingLeft: insets.left, paddingRight: insets.right }}
    >
      <TopNavigation
        type="screen"
        onBack={goBack}
        actions={
          isMine
            ? [
                {
                  icon: DotsThreeVerticalIcon,
                  accessibilityLabel: '교환 물건 더보기',
                  onPress: () => setMenuOpen(true),
                },
              ]
            : undefined
        }
      />
      {item?.type === 'NEW' && item.availability !== 'DELETED' && accessToken ? (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingBottom: insets.bottom }}
          contentInsetAdjustmentBehavior="never"
          showsVerticalScrollIndicator={false}
        >
          <PostGallery
            photos={(item.imageUrls ?? [])
              .map((url) => postImageSource(url, accessToken))
              .filter((source) => source !== null)}
            compact
          />
          <PostPreviewText
            title={item.name ?? ''}
            opened={item.opened}
            description={item.description}
          />
        </ScrollView>
      ) : (
        <View className="flex-1 justify-center">
          {enabled && exchange.isPending ? (
            <ActivityIndicator accessibilityLabel="교환 물건 불러오는 중" />
          ) : exchange.isError ? (
            <EmptyState
              title="교환 물건을 불러오지 못했어요."
              action={{ label: '다시 시도', onPress: () => void exchange.refetch() }}
            />
          ) : (
            <EmptyState title="교환 물건을 찾을 수 없어요." />
          )}
        </View>
      )}
      <ChatPostEditSheet
        visible={isMine && menuOpen}
        onClose={() => setMenuOpen(false)}
        onEdit={() => {
          setMenuOpen(false);
          // E-3: 확정된 약속이 있으면 서버가 editable=false 로 준다
          if (item?.editable) {
            router.push({
              pathname: '/chat/offer-edit',
              params: { exchangeId: String(exchangeId), itemId: String(itemId) },
            });
          } else {
            Alert.alert('교환 물건 수정', '약속이 확정된 뒤에는 수정할 수 없어요.');
          }
        }}
      />
    </View>
  );
}
