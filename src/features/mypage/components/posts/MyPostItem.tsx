import { semantic } from '@/design-tokens';
import { postImageSource } from '@/features/home/api/postDetail';
import { exchangeExpiryWarningMs } from '@/features/home/utils/exchangeExpiry';
import { timeAgo } from '@/features/home/utils/timeAgo';
import { ArrowsClockwiseIcon } from 'phosphor-react-native/src/icons/ArrowsClockwise';
import { DotsThreeVerticalIcon } from 'phosphor-react-native/src/icons/DotsThreeVertical';
import { Pressable, Text, View } from 'react-native';

import { useImageSource } from '@/features/appointment/chat/hooks/useImageSource';
import { exchangeExpiryWarningMs } from '@/features/home/utils/exchangeExpiry';
import { timeAgo } from '@/features/home/utils/timeAgo';
import { Badge, Divider, Icon, IconButton, TextDivider, Thumbnail } from '@/shared/components';

import type { MyPostResponse } from '../../api/mypageApi';

// BDS Feed Item (G-2 내 교환글 카드): 썸네일 128 · 제목 · 위치 · 시간 · 배지 · 바꾸고 싶은 아이템

/** 교환 가능: 지금교환 · 곧 만료(10분 안) / 예약중 / 교환 완료. 지금교환은 교환 가능일 때만 보여준다 */
function Badges({ post, now }: { post: MyPostResponse; now: number }) {
  if (post.status === 'COMPLETED') {
    return (
      <Badge hierarchy="tertiary" variant="alpha" size="md" muted>
        교환 완료
      </Badge>
    );
  }
  if (post.status === 'RESERVED') {
    return (
      <Badge hierarchy="tertiary" variant="alpha" size="md">
        예약중
      </Badge>
    );
  }
  // 목록을 받은 뒤에 끝난 지금교환은 배지를 뺀다
  const remainingMs = post.nowExchangeEndsAt ? Date.parse(post.nowExchangeEndsAt) - now : Infinity;
  if (!post.nowExchange || remainingMs <= 0) return null;
  return (
    <View className="flex-row items-center gap-1">
      <Badge hierarchy="accent" variant="alpha" size="md">
        지금교환
      </Badge>
      {remainingMs <= exchangeExpiryWarningMs ? (
        <Badge theme="red" variant="solid" size="md">
          곧 만료
        </Badge>
      ) : null}
    </View>
  );
}

type MyPostItemProps = {
  post: MyPostResponse;
  /** 'n분 전' · '곧 만료' 를 계산하는 기준 시각 */
  now: number;
  onPress: () => void;
  onMore: () => void;
};

export function MyPostItem({ post, now, onPress, onMore }: MyPostItemProps) {
  const imageSource = useImageSource();
  const age = timeAgo(post.createdAt, now);
  return (
    <View className="gap-4">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${post.title} 상세 보기`}
        onPress={onPress}
        className="flex-row items-start gap-3"
      >
        <Thumbnail
          source={imageSource(post.thumbnailUrl ?? undefined)}
          size={128}
          cornerStyle="curved"
          variant="outlined"
          accessibilityLabel="굿즈 사진"
        />
        <View className="flex-1 gap-3">
          <View className="gap-2">
            <View className="gap-0.5">
              {/* 오른쪽 28 은 ⋮ 자리 (20 + 간격 8) */}
              <Text
                numberOfLines={1}
                className="pr-7 font-sans text-label-lg font-medium text-object-bolder"
              >
                {post.title}
              </Text>
              <View className="flex-row items-center gap-1">
                <Text
                  numberOfLines={1}
                  className="shrink font-sans text-label-sm font-normal text-object-alternative"
                >
                  {post.regionName}
                </Text>
                {age ? (
                  <>
                    <TextDivider />
                    <Text className="font-sans text-label-sm font-normal text-object-alternative">
                      {age}
                    </Text>
                  </>
                ) : null}
              </View>
            </View>
            <Badges post={post} now={now} />
          </View>
          {/* Callout: 바꾸고 싶은 아이템 */}
          <View className="flex-row items-start gap-1.5 rounded-8 bg-surface-deep p-2">
            <View className="py-[3px]">
              <Icon icon={ArrowsClockwiseIcon} size="sm" color={semantic.object.assistive} />
            </View>
            <Text
              numberOfLines={1}
              className="flex-1 font-sans text-label-md font-medium text-object-normal"
            >
              {post.wantedItem ?? '상관없음'}
            </Text>
          </View>
        </View>
      </Pressable>
      {/* 카드를 누르는 영역과 겹치지 않게 따로 둔다 */}
      <IconButton
        icon={DotsThreeVerticalIcon}
        accessibilityLabel={`${post.title} 더보기`}
        size="lg"
        onPress={onMore}
        className="absolute right-0 top-px"
      />
      <Divider />
    </View>
  );
}
