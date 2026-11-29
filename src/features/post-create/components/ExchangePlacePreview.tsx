import MapCanvas from '@/features/home/components/MapCanvas';
import { Button, PlacePin, TopNavigation } from '@/shared/components';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { PlaceResult } from '../api/placeSearch';

type ExchangePlacePreviewProps = {
  place: PlaceResult;
  onBack: () => void;
  onSearch: (query: string) => void;
  onConfirm: () => void;
};

export default function ExchangePlacePreview({
  place,
  onBack,
  onSearch,
  onConfirm,
}: ExchangePlacePreviewProps) {
  const insets = useSafeAreaInsets();

  return (
    <View className="absolute inset-0 bg-white">
      <MapCanvas point={place} preview initialZoom={17} showCenterPin={false} />
      <PlacePin centered />
      <View pointerEvents="none" className="absolute inset-x-4 top-1/2 mt-3 items-center">
        <Text
          numberOfLines={1}
          className="rounded bg-[#2E303D] px-1.5 py-[3px] text-center font-sans text-[12px] leading-[18px] text-white"
          style={{ includeFontPadding: false, letterSpacing: -0.12 }}
        >
          {place.name}
        </Text>
      </View>
      <View
        className="absolute inset-x-0 top-0 bg-white"
        style={{
          paddingLeft: insets.left,
          paddingRight: insets.right,
        }}
      >
        <TopNavigation
          type="searchField"
          onBack={onBack}
          search={{
            clearIcon: 'x',
            accessibilityLabel: '장소 검색',
            value: place.name,
            className: '!bg-[#00264E0D]',
            leadingIconVisible: false,
            onFocus: () => onSearch(place.name),
            onClear: () => onSearch(''),
          }}
        />
      </View>
      <View
        className="absolute inset-x-0 bottom-0 overflow-hidden rounded-t-24 bg-white"
        style={{ paddingBottom: Math.max(34, insets.bottom) }}
      >
        <View className="h-3 items-center justify-end">
          <View className="h-1 w-12 rounded-max bg-object-subtlest" />
        </View>
        <View className="gap-1 px-4 py-3.5">
          <Text
            accessibilityRole="header"
            className="font-sans text-[20px] leading-[26px] text-[#2E303D]"
            style={{ includeFontPadding: false, letterSpacing: -0.2 }}
          >
            {place.name}
          </Text>
          <Text
            className="font-sans text-[15px] leading-6 text-[#00051E8D]"
            style={{ includeFontPadding: false }}
          >
            {place.address}
          </Text>
        </View>
        <View className="px-4 pb-2 pt-3">
          <Button
            hierarchy="primary"
            size="lg"
            onPress={onConfirm}
            className="self-stretch !bg-[#000212D1]"
          >
            장소 선택하기
          </Button>
        </View>
      </View>
    </View>
  );
}
