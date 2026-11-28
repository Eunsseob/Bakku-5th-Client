import { Badge, Icon, TextDivider } from '@/shared/components';
import { MapTrifoldIcon } from 'phosphor-react-native/src/icons/MapTrifold';
import { UserIcon } from 'phosphor-react-native/src/icons/User';
import { Pressable, Text, View } from 'react-native';

import type { PostDetailResponse } from '../api/postDetail';
import { formatExchangeTimeLeft } from '../utils/exchangeExpiry';
import MapCanvas from './MapCanvas';

type Props = {
  post: PostDetailResponse;
  category: string;
  age: string | null;
  exchangeTimeLeft?: number;
  expiringSoon: boolean;
  onMapPress: () => void;
  onAuthorPress: () => void;
};

const fieldText = 'font-sans text-[14px] leading-5 tracking-[-0.14px]';
const metadataText = 'font-sans text-[13px] leading-5 text-[#00051E8D]';

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row gap-4">
      <Text className={`w-[52px] ${fieldText} text-[#00051E8D]`}>{label}</Text>
      <Text className={`flex-1 ${fieldText} text-[#2E303D]`}>{value}</Text>
    </View>
  );
}

export default function OtherPostDetails({
  post,
  category,
  age,
  exchangeTimeLeft,
  expiringSoon,
  onMapPress,
  onAuthorPress,
}: Props) {
  const { place } = post;

  return (
    <>
      <View className="gap-1 px-4 py-4">
        {exchangeTimeLeft !== undefined && (
          <View className="mb-2 flex-row items-center gap-1.5">
            <Badge hierarchy="accent" variant="alpha" size="lg">
              지금교환
            </Badge>
            {expiringSoon && (
              <Badge theme="red" size="lg">
                곧 만료
              </Badge>
            )}
          </View>
        )}
        <Text
          accessibilityRole="header"
          className="font-sans text-[20px] leading-[26px] tracking-[-0.2px] text-[#1A1B27]"
        >
          {post.title}
        </Text>
        <View className="flex-row flex-wrap items-center gap-1.5">
          <Text className={metadataText}>{place.name}</Text>
          {age && (
            <>
              <TextDivider />
              <Text className={metadataText}>{age}</Text>
            </>
          )}
        </View>
        {exchangeTimeLeft !== undefined && (
          <View className="mt-3 min-h-12 flex-row items-center gap-2 rounded-xl border border-[#EAEBF0] px-4 py-2">
            <Text className={`flex-1 ${fieldText} text-[#00051E8D]`}>교환 가능 시간</Text>
            <Text
              className={`${fieldText} text-right ${expiringSoon ? 'text-[#EC0042]' : 'text-[#000419AA]'}`}
            >
              {`${formatExchangeTimeLeft(exchangeTimeLeft)} 남음`}
            </Text>
          </View>
        )}
      </View>
      <View className="mx-4 h-px bg-[#00264E0D]" />
      <View className="gap-6 px-4 py-6">
        <View className="gap-3">
          <DetailField label="교환 희망" value={post.wantedItem ?? '상관없음'} />
          <DetailField label="카테고리" value={category} />
          <DetailField label="상품상태" value={post.opened ? '개봉' : '미개봉'} />
        </View>
        {!!post.description && (
          <Text className="font-sans text-[15px] leading-6 text-[#2E303D]">{post.description}</Text>
        )}
        {!!post.tags?.length && (
          <View className="flex-row flex-wrap gap-2">
            {post.tags.map((tag) => (
              <View key={tag} className="min-h-5 justify-center rounded bg-[#F2F4F6] px-1.5">
                <Text className="font-sans text-[11px] leading-4 text-[#555866]">{tag}</Text>
              </View>
            ))}
          </View>
        )}
        <View className="flex-row items-center gap-1.5">
          <Text className="font-sans text-[12px] leading-[18px] text-[#00051E8D]">
            요청 {post.requestCount}
          </Text>
          <TextDivider />
          <Text className="font-sans text-[12px] leading-[18px] text-[#00051E8D]">
            조회 {post.viewCount ?? 0}
          </Text>
        </View>
      </View>
      <View className="h-2.5 bg-[#F2F4F6]" />
      <View className="gap-3 px-4 py-6">
        <Text accessibilityRole="header" className={`${fieldText} font-semibold text-[#1A1B27]`}>
          교환 장소
        </Text>
        <View className="h-[120px] overflow-hidden rounded-xl border border-[#00264E0D] bg-[#F2F4F6]">
          <MapCanvas point={{ latitude: place.lat, longitude: place.lng }} preview />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="교환 장소 지도 보기"
            onPress={onMapPress}
            hitSlop={8}
            className="absolute bottom-2 right-2 h-[22px] min-w-[72px] flex-row items-center justify-center gap-1 rounded-md bg-white px-1"
          >
            <Icon icon={MapTrifoldIcon} size="xs" color="#000419AA" />
            <Text className="font-sans text-[12px] leading-[18px] text-[#464855]">지도 보기</Text>
          </Pressable>
        </View>
        <View className="gap-3">
          <DetailField label="위치" value={place.name} />
          {!!place.memo && <DetailField label="상세 주소" value={place.memo} />}
        </View>
      </View>
      <View className="h-2.5 bg-[#F2F4F6]" />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${post.author.nickname} 프로필 보기`}
        className="min-h-[92px] flex-row items-center gap-3 px-4 py-6"
        onPress={onAuthorPress}
      >
        <View className="size-11 items-center justify-center rounded-full border border-[#00264E0D] bg-[#000D4B25]">
          <Icon icon={UserIcon} size="xl" weight="fill" color="#FFFFFF" />
        </View>
        <View className="flex-1">
          <Text className="font-sans text-[16px] leading-[22px] tracking-[-0.16px] text-[#2E303D]">
            {post.author.nickname}
          </Text>
          <Text className={metadataText}>교환완료 {post.author.completedCount}회</Text>
        </View>
      </Pressable>
    </>
  );
}
