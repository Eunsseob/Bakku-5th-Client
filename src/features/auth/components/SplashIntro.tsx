import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { LOGO_HEIGHT, LOGO_LETTERS, LOGO_WIDTH, type LogoLetter, LogoLetterSvg } from './BakkuLogo';
import { GradientBackground } from './GradientBackground';

// 피그마 A-1 스플래시(3576:74746) 배경: 아래에서 12.869% #D97EFF → 44.108% #9C43FF
const SPLASH_BACKGROUND = [
  { offset: 0, color: '#9C43FF' },
  { offset: 0.55892, color: '#9C43FF' },
  { offset: 0.87131, color: '#D97EFF' },
  { offset: 1, color: '#D97EFF' },
];

// 네이티브 스플래시(app.json expo-splash-screen)와 같은 공 이미지 · 크기. 바꾸면 둘 다 바꿀 것
const SPLASH_BALL = require('@/assets/images/splash-icon.png');
const SPLASH_BALL_SIZE = 120;

// 피그마 A-1 스플래시(375 x 812)에서 로고 윗변이 351px
const FRAME_HEIGHT = 812;
const LOGO_TOP = 351;

const LETTER_STAGGER = 110;
const FIRST_LETTER_DELAY = 220;
const BOUNCE_DURATION = 1290;
const HOLD_AFTER_BOUNCE = 450;
/** 글자가 다 튀고 잠깐 멈춘 뒤 다음 화면으로 넘어갈 때까지 */
export const SPLASH_INTRO_DURATION =
  FIRST_LETTER_DELAY +
  LETTER_STAGGER * (LOGO_LETTERS.length - 1) +
  BOUNCE_DURATION +
  HOLD_AFTER_BOUNCE;

const fall = Easing.in(Easing.quad);
const rise = Easing.out(Easing.quad);

/**
 * 글자 하나: 위에서 늘어난 채로 떨어져 바닥에 찌그러지고(squash),
 * 늘어나며(stretch) 한 번 더 통 튄 뒤 작게 한 번 더 튀고 멈춘다.
 */
function BouncingLetter({ letter, index, dropFrom, animate }: BouncingLetterProps) {
  const y = useSharedValue(animate ? -dropFrom : 0);
  const stretch = useSharedValue(animate ? 1.2 : 1);
  const opacity = useSharedValue(animate ? 0 : 1);

  useEffect(() => {
    if (!animate) return;
    const delay = FIRST_LETTER_DELAY + index * LETTER_STAGGER;
    opacity.value = withDelay(delay, withTiming(1, { duration: 120 }));
    y.value = withDelay(
      delay,
      withSequence(
        withTiming(0, { duration: 420, easing: fall }),
        withTiming(0, { duration: 90 }),
        withTiming(-30, { duration: 210, easing: rise }),
        withTiming(0, { duration: 200, easing: fall }),
        withTiming(0, { duration: 70 }),
        withTiming(-8, { duration: 120, easing: rise }),
        withTiming(0, { duration: 120, easing: fall }),
      ),
    );
    stretch.value = withDelay(
      delay,
      withSequence(
        withTiming(1.2, { duration: 420 }),
        withTiming(0.66, { duration: 90, easing: rise }),
        withTiming(1.12, { duration: 210, easing: rise }),
        withTiming(1, { duration: 200 }),
        withTiming(0.84, { duration: 70 }),
        withTiming(1.04, { duration: 120 }),
        withSpring(1, { damping: 9, stiffness: 220 }),
      ),
    );
  }, [animate, index, opacity, stretch, y]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { translateY: y.value },
      // 세로로 찌그러지면 가로로 퍼지게 해서 부피가 그대로인 것처럼 보이게 한다
      { scaleX: 1 + (1 - stretch.value) * 0.6 },
      { scaleY: stretch.value },
    ],
  }));

  return (
    <Animated.View
      style={[
        styles.letter,
        { left: letter.x, width: letter.width, transformOrigin: 'bottom' },
        style,
      ]}
    >
      <LogoLetterSvg letter={letter} />
    </Animated.View>
  );
}

type BouncingLetterProps = {
  letter: LogoLetter;
  index: number;
  dropFrom: number;
  animate: boolean;
};

/** A-1 스플래시: 피그마 보라 그라데이션 위에서 Bakku 글자가 하나씩 떨어져 통통 튄다 */
export default function SplashIntro() {
  const { height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const animate = !reduceMotion;
  const logoTop = (height * LOGO_TOP) / FRAME_HEIGHT;

  // 네이티브 스플래시의 공이 작아지며 사라지고, 그 자리에 글자가 떨어진다
  const ball = useSharedValue(animate ? 1 : 0);
  useEffect(() => {
    if (animate) ball.value = withTiming(0, { duration: 260, easing: Easing.in(Easing.back(2)) });
  }, [animate, ball]);
  const ballStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, ball.value * 1.5),
    transform: [{ scale: ball.value }],
  }));

  return (
    <View style={styles.root} accessibilityLabel="Bakku" accessibilityRole="image">
      <StatusBar style="light" />
      <GradientBackground id="splashBackground" stops={SPLASH_BACKGROUND} />
      <Animated.View pointerEvents="none" style={[styles.ball, ballStyle]}>
        <Image source={SPLASH_BALL} style={styles.ballImage} contentFit="contain" />
      </Animated.View>
      <View style={[styles.logo, { top: logoTop }]}>
        {LOGO_LETTERS.map((letter, index) => (
          <BouncingLetter
            key={letter.key}
            letter={letter}
            index={index}
            dropFrom={logoTop + LOGO_HEIGHT}
            animate={animate}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#9C43FF' },
  ball: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ballImage: { width: SPLASH_BALL_SIZE, height: SPLASH_BALL_SIZE },
  logo: {
    position: 'absolute',
    alignSelf: 'center',
    width: LOGO_WIDTH,
    height: LOGO_HEIGHT,
  },
  letter: { position: 'absolute', top: 0, height: LOGO_HEIGHT },
});
