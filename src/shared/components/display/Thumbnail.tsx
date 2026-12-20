import { semantic } from '@/design-tokens';
import { Image, type ImageProps, type ImageSource } from 'expo-image';
import { ImageSquareIcon } from 'phosphor-react-native/src/icons/ImageSquare';
import { View } from 'react-native';

// BDS Thumbnail: 이미지 썸네일. 이미지가 없으면 대체 이미지(fallbackImage)를 보여준다.
export type ThumbnailRatio = '1:1' | '4:5' | '3:4' | '2:3' | '9:16';
export type ThumbnailOrientation = 'portrait' | 'landscape';
/** angular: 각진 모서리, curved: 16px 둥근 모서리, rounded: 원형(1:1 에서만) */
export type ThumbnailCornerStyle = 'angular' | 'curved' | 'rounded';
export type ThumbnailVariant = 'outlined' | 'hollow';

type ThumbnailProps = {
  source?: ImageSource | string | null;
  /** 이미지 캐시 방식. 기본은 메모리+디스크라 목록을 다시 그리거나 다시 들어와도 다시 받지 않는다. */
  cachePolicy?: ImageProps['cachePolicy'];
  /** 받는 순서. 목록 썸네일은 기본(normal), 화면 밖 미리 받기는 low */
  priority?: ImageProps['priority'];
  ratio?: ThumbnailRatio;
  orientation?: ThumbnailOrientation;
  cornerStyle?: ThumbnailCornerStyle;
  variant?: ThumbnailVariant;
  /** 짧은 변 길이(px). 기본 120 */
  size?: number;
  accessibilityLabel?: string;
  className?: string;
};

const RATIO: Record<ThumbnailRatio, number> = {
  '1:1': 1,
  '4:5': 5 / 4,
  '3:4': 4 / 3,
  '2:3': 3 / 2,
  '9:16': 16 / 9,
};

const CORNER: Record<ThumbnailCornerStyle, string> = {
  angular: '',
  curved: 'rounded-2xl',
  rounded: 'rounded-full',
};

export function Thumbnail({
  source,
  cachePolicy = 'memory-disk',
  priority,
  ratio = '1:1',
  orientation = 'portrait',
  cornerStyle = 'angular',
  variant = 'outlined',
  size = 120,
  accessibilityLabel,
  className,
}: ThumbnailProps) {
  const long = Math.round(size * RATIO[ratio]);
  const width = orientation === 'portrait' ? size : long;
  const height = orientation === 'portrait' ? long : size;
  // 대체 이미지 아이콘은 긴 변의 40% (Figma fallbackImage: 80px 프레임에 32px 아이콘)
  const iconSize = Math.round(Math.max(width, height) * 0.4);

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      className={`overflow-hidden ${source ? 'bg-surface-deeper' : ''} ${CORNER[cornerStyle]} ${variant === 'outlined' ? 'border border-stroke-alpha-subtler' : ''} ${className ?? ''}`}
      style={{ width, height }}
    >
      {source ? (
        // 받는 동안은 회색 바탕, 받으면 살짝 페이드 (캐시에서 바로 오면 페이드 없이 보인다)
        <Image
          source={source}
          cachePolicy={cachePolicy}
          priority={priority}
          transition={150}
          contentFit="cover"
          style={{ flex: 1 }}
        />
      ) : (
        <View className="flex-1 items-center justify-center bg-surface-deeper">
          <ImageSquareIcon size={iconSize} color={semantic.stroke.assistive} weight="bold" />
        </View>
      )}
    </View>
  );
}
