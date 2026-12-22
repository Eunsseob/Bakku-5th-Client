import { semantic } from '@/design-tokens';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

// BDS 로딩 Loading (Figma 3371:59637 · ↳ Loading/Spinner 3371:59475)
// 막대 8개가 0.1초마다 45°씩 시계 방향으로 넘어간다 (animation=1 → 8, 한 바퀴 0.8초).

/** 위(12시)에서 시계 방향 순서. 맨 위가 가장 진하고, 반시계 방향으로 꼬리가 옅어진다 */
const BAR_OPACITY = [1, 0.05, 0.08, 0.16, 0.29, 0.44, 0.63, 0.91];
const STEP_MS = 100;
const STEPS = BAR_OPACITY.length;

export type LoadingSpinnerSize = 'md' | 'sm';
/** md 48 (디자인 원본), sm 24 (목록 아래 · 검색창 안처럼 좁은 자리) */
const SPINNER_SIZE: Record<LoadingSpinnerSize, number> = { md: 48, sm: 24 };

type LoadingSpinnerProps = {
  size?: LoadingSpinnerSize;
  /** 막대 색. 기본은 디자인대로 흰색(어두운 박스 위). 밝은 바탕에 바로 놓으면 진한 색을 준다 */
  color?: string;
};

/** 박스 없이 막대만. 화면을 가리는 로딩은 Loading 을 쓴다 */
export function LoadingSpinner({
  size = 'md',
  color = semantic.object.inverse.boldest,
}: LoadingSpinnerProps) {
  const box = SPINNER_SIZE[size];
  // 48 기준 막대 4×12, 중심에서 18 떨어짐
  const barWidth = box / 12;
  const barHeight = box / 4;
  const distance = box / 2 - barHeight / 2;

  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withRepeat(
      withTiming(1, { duration: STEP_MS * STEPS, easing: Easing.linear }),
      -1,
    );
    return () => cancelAnimation(progress);
  }, [progress]);
  // 부드럽게 돌지 않고 칸 단위로 끊어서 넘어간다 (Figma 프로토타입이 0.1초마다 즉시 전환)
  const rotate = useAnimatedStyle(() => ({
    transform: [{ rotate: `${Math.min(Math.floor(progress.value * STEPS), STEPS - 1) * 45}deg` }],
  }));

  return (
    <Animated.View style={[{ width: box, height: box }, rotate]}>
      {BAR_OPACITY.map((opacity, index) => (
        <View
          key={index}
          style={{
            position: 'absolute',
            left: (box - barWidth) / 2,
            top: (box - barHeight) / 2,
            width: barWidth,
            height: barHeight,
            borderRadius: barWidth / 2,
            backgroundColor: color,
            opacity,
            transform: [{ rotate: `${index * 45}deg` }, { translateY: -distance }],
          }}
        />
      ))}
    </Animated.View>
  );
}

/** 디자인 박스: 스피너 48 + 안쪽 여백 20 × 2 */
const BOX_SIZE = SPINNER_SIZE.md + 20 * 2;

type LoadingProps =
  | {
      /** 박스 없이 작은 스피너만, 놓인 자리에 그린다 (목록 아래 더 불러오기 · 검색창 안 · 화면 일부 영역) */
      inline: true;
      accessibilityLabel?: string;
      /** 자리 잡기용 (py-4 등) */
      className?: string;
      overlay?: never;
    }
  | {
      /** 기본: 디자인의 어두운 둥근 박스. 어디에 두든 화면 정가운데에 뜬다 (자리 잡기 코드 필요 없음) */
      inline?: false;
      /** 화면 전체를 덮어 아래를 누르지 못하게 한다 (업로드 중처럼 기다려야 할 때) */
      overlay?: boolean;
      accessibilityLabel?: string;
      className?: never;
    };

export function Loading(props: LoadingProps) {
  const accessibilityLabel = props.accessibilityLabel ?? '불러오는 중';
  if (props.inline) {
    return (
      <View
        accessibilityRole="progressbar"
        accessibilityLabel={accessibilityLabel}
        className={`items-center justify-center ${props.className ?? ''}`}
      >
        <LoadingSpinner size="sm" color={semantic.object.assistive} />
      </View>
    );
  }
  return (
    <ScreenCenteredLoading
      overlay={props.overlay ?? false}
      accessibilityLabel={accessibilityLabel}
    />
  );
}

/**
 * 부모를 덮는 투명한 층을 깔고, 그 층이 화면 어디에 있는지 재서 박스를 화면 정가운데로 옮긴다.
 * 그래서 쓰는 쪽은 헤더 아래 · 목록 안 어디에 두든 가운데 맞추는 코드를 따로 쓰지 않는다.
 * 위치를 재기 전 한 프레임은 숨겨 둔다 (엉뚱한 자리에서 튀지 않게).
 */
function ScreenCenteredLoading({
  overlay,
  accessibilityLabel,
}: {
  overlay: boolean;
  accessibilityLabel: string;
}) {
  const layer = useRef<ComponentRef<typeof View>>(null);
  const screen = useWindowDimensions();
  const [origin, setOrigin] = useState<{ x: number; y: number } | null>(null);

  return (
    <View
      ref={layer}
      onLayout={() => layer.current?.measureInWindow((x, y) => setOrigin({ x, y }))}
      // overlay 가 아니면 터치를 그대로 통과시켜 헤더 뒤로가기 등을 누를 수 있다
      pointerEvents={overlay ? 'auto' : 'none'}
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      className={`absolute inset-0 ${overlay ? 'z-50' : ''}`}
    >
      <View
        className="absolute rounded-24 bg-fill-alternative p-5"
        style={
          origin
            ? {
                left: screen.width / 2 - origin.x - BOX_SIZE / 2,
                top: screen.height / 2 - origin.y - BOX_SIZE / 2,
              }
            : { opacity: 0 }
        }
      >
        <LoadingSpinner />
      </View>
    </View>
  );
}
