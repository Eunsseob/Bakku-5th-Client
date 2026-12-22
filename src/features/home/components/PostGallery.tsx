import { Image, type ImageSource } from 'expo-image';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import PostPhotoViewer from './PostPhotoViewer';

export default function PostGallery({
  photos,
  compact,
}: {
  photos: (ImageSource & { uri: string })[];
  compact: boolean;
}) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const photoWidth = width - insets.left - insets.right;
  const photoHeight = compact ? 300 : photoWidth;
  const [photoIndex, setPhotoIndex] = useState(0);
  // 레이지 로딩: 처음엔 첫 장과 다음 장만 받고, 넘길 때마다 다음 장을 미리 받는다.
  // 한 번 받은 장은 계속 그려 둬서 뒤로 넘겨도 다시 받지 않는다
  const [loadedUpTo, setLoadedUpTo] = useState(1);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  return (
    <>
      <View style={{ height: photoHeight }} className="overflow-hidden bg-[#E5E7EB]">
        {photos.length ? (
          <ScrollView
            horizontal
            pagingEnabled
            directionalLockEnabled
            removeClippedSubviews={false}
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(event) => {
              const index = Math.round(event.nativeEvent.contentOffset.x / photoWidth);
              setPhotoIndex(index);
              setLoadedUpTo((upTo) => Math.max(upTo, index + 1));
            }}
          >
            {photos.map((source, index) => (
              <Pressable
                key={`${source.uri}-${index}`}
                accessibilityRole="button"
                accessibilityLabel={`굿즈 사진 ${index + 1} 크게 보기`}
                onPress={() => setViewerIndex(index)}
              >
                {index > loadedUpTo ? (
                  <View style={{ width: photoWidth, height: photoHeight }} />
                ) : (
                  <Image
                    source={source}
                    cachePolicy="memory-disk"
                    priority={index === 0 ? 'high' : 'normal'}
                    transition={150}
                    onLoadStart={() => {
                      if (__DEV__)
                        console.info('[post-images] GET request', {
                          url: source.uri.split(/[?#]/, 1)[0],
                          authenticated: Boolean(source.headers?.Authorization),
                        });
                    }}
                    onLoad={({ source: loaded, cacheType }) => {
                      if (__DEV__)
                        console.info('[post-images] GET loaded', {
                          url: source.uri.split(/[?#]/, 1)[0],
                          width: loaded.width,
                          height: loaded.height,
                          cacheType,
                        });
                    }}
                    onError={({ error }) => {
                      if (__DEV__)
                        console.warn('[post-images] GET error', {
                          url: source.uri.split(/[?#]/, 1)[0],
                          error: error?.replace(source.uri, source.uri.split(/[?#]/, 1)[0]),
                        });
                    }}
                    style={{ width: photoWidth, height: photoHeight }}
                    contentFit="cover"
                  />
                )}
              </Pressable>
            ))}
          </ScrollView>
        ) : (
          <View className="flex-1 items-center justify-center">
            <Text className="font-sans text-[13px] text-[#99A1AF]">사진</Text>
          </View>
        )}
        {!!photos.length && (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              right: 12,
              bottom: 12,
              minWidth: compact ? 41 : 45,
              height: 24,
              borderRadius: 12,
              backgroundColor: compact ? '#000A3161' : 'rgba(0,0,0,0.4)',
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 10,
            }}
          >
            <Text
              className="font-sans"
              style={{
                fontSize: 12,
                lineHeight: 18,
                color: '#FFFFFF',
                includeFontPadding: false,
              }}
            >
              {compact
                ? `${Math.min(photoIndex + 1, photos.length)}/${photos.length}`
                : `${Math.min(photoIndex + 1, photos.length)} / ${photos.length}`}
            </Text>
          </View>
        )}
      </View>
      {viewerIndex !== null && (
        <PostPhotoViewer
          photos={photos}
          initialIndex={viewerIndex}
          onClose={() => setViewerIndex(null)}
        />
      )}
    </>
  );
}
