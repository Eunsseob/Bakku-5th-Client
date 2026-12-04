import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

type GradientStop = { offset: number; color: string };

type GradientBackgroundProps = {
  /** 위(0) → 아래(1) 세로 그라데이션 */
  stops: GradientStop[];
  id: string;
};

/**
 * 부모를 꽉 채우는 세로 그라데이션 배경.
 * Svg 에 width/height="100%" 를 주면 Android 에서 아래가 비는 경우가 있어서, 실제 크기를 재서 그린다.
 */
export function GradientBackground({ stops, id }: GradientBackgroundProps) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  return (
    <View
      pointerEvents="none"
      // Svg 가 아래 끝까지 못 그리는 기기가 있어서, 남는 곳은 마지막 색으로 채운다
      // (크기를 재기 전 첫 프레임에는 칠하지 않아 화면 전체가 마지막 색으로 번쩍이지 않게 한다)
      style={[
        StyleSheet.absoluteFill,
        size ? { backgroundColor: stops[stops.length - 1]?.color } : null,
      ]}
      onLayout={({ nativeEvent }) => setSize(nativeEvent.layout)}
    >
      {size ? (
        <Svg width={size.width} height={size.height}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              {stops.map(({ offset, color }) => (
                <Stop key={offset} offset={offset} stopColor={color} />
              ))}
            </LinearGradient>
          </Defs>
          <Rect width={size.width} height={size.height} fill={`url(#${id})`} />
        </Svg>
      ) : null}
    </View>
  );
}
