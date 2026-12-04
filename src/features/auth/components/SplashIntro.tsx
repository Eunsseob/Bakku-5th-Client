import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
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

// 네이티브 스플래시(app.json expo-splash-screen, splash-icon.png)와 같은 공을 작게 줄인 이미지 (빨리 뜨게)
const SPLASH_BALL = require('@/assets/images/splash-ball.png');
// Android 네이티브 스플래시(imageWidth 120)에서 공 지름이 약 110dp 로 보여서 같은 크기로 맞춘다
const SPLASH_BALL_SIZE = 113;

// 피그마 A-1 스플래시(375 x 812)에서 로고 윗변이 351px
const FRAME_HEIGHT = 812;
const LOGO_TOP = 351;

// 심볼(공)이 네이티브 스플래시에서 이어져 잠깐 머물다가, 살짝 찌그러진 뒤 통 튀어 오르며 사라진다
const BALL_HOLD = 700;
const BALL_SQUASH = 120;
const BALL_HOP = 300;
const LETTER_STAGGER = 110;
// 공이 튀어 오르는 동안 첫 글자가 떨어지기 시작한다
const FIRST_LETTER_DELAY = BALL_HOLD + BALL_SQUASH + 160;
const BOUNCE_DURATION = 1290;
const HOLD_AFTER_BOUNCE = 450;
/** 동작 줄이기를 켠 기기: 로고만 잠깐 보여 준다 */
const REDUCED_MOTION_DURATION = 800;
/** 공 이미지가 뜬 뒤부터, 글자가 다 튀고 잠깐 멈춰 다음 화면으로 넘어갈 때까지 */
const SPLASH_INTRO_DURATION =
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
function BouncingLetter({ letter, index, dropFrom, animate, started }: BouncingLetterProps) {
  const y = useSharedValue(animate ? -dropFrom : 0);
  const stretch = useSharedValue(animate ? 1.2 : 1);
  const opacity = useSharedValue(animate ? 0 : 1);

  useEffect(() => {
    if (!animate || !started) return;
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
  }, [animate, started, index, opacity, stretch, y]);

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
  /** 공 이미지가 뜬 뒤에 시간을 재기 시작한다 */
  started: boolean;
};

/** A-1 스플래시: 피그마 보라 그라데이션 위에서 Bakku 글자가 하나씩 떨어져 통통 튄다 */
export default function SplashIntro({ onFinish }: { onFinish: () => void }) {
  const { height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const animate = !reduceMotion;
  const logoTop = (height * LOGO_TOP) / FRAME_HEIGHT;

  // 공 이미지가 늦게 뜨면 머무는 시간이 줄어 앞이 잘려 보이므로, 이미지가 뜬 뒤에 시작한다 (안 뜨면 0.6초 뒤)
  const [started, setStarted] = useState(false);
  useEffect(() => {
    const fallback = setTimeout(() => setStarted(true), 600);
    return () => clearTimeout(fallback);
  }, []);
  useEffect(() => {
    if (!started) return;
    // 공이 화면에 뜬 뒤에 네이티브 스플래시를 내려서, 심볼이 끊기지 않고 이어지게 한다
    SplashScreen.hide();
    const timer = setTimeout(onFinish, animate ? SPLASH_INTRO_DURATION : REDUCED_MOTION_DURATION);
    return () => clearTimeout(timer);
  }, [animate, onFinish, started]);

  // 네이티브 스플래시의 공이 잠깐 머물다가 찌그러졌다 튀어 오르며 사라지고, 그 자리에 글자가 떨어진다
  const ball = useSharedValue(animate ? 1 : 0);
  const ballY = useSharedValue(0);
  const ballSquash = useSharedValue(1);
  useEffect(() => {
    if (!animate || !started) return;
    ballSquash.value = withDelay(
      BALL_HOLD,
      withSequence(
        withTiming(0.78, { duration: BALL_SQUASH, easing: rise }),
        withTiming(1.15, { duration: 150, easing: rise }),
        withTiming(1, { duration: 150 }),
      ),
    );
    ballY.value = withDelay(
      BALL_HOLD + BALL_SQUASH,
      withTiming(-80, { duration: BALL_HOP, easing: rise }),
    );
    ball.value = withDelay(
      BALL_HOLD + BALL_SQUASH + 60,
      withTiming(0, { duration: BALL_HOP - 40, easing: Easing.in(Easing.quad) }),
    );
  }, [animate, started, ball, ballSquash, ballY]);
  const ballStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, ball.value * 1.5),
    transform: [
      { translateY: ballY.value },
      { scale: ball.value },
      { scaleX: 1 + (1 - ballSquash.value) * 0.6 },
      { scaleY: ballSquash.value },
    ],
  }));

  return (
    <View style={styles.root} accessibilityLabel="Bakku" accessibilityRole="image">
      <StatusBar style="light" />
      <GradientBackground id="splashBackground" stops={SPLASH_BACKGROUND} />
      <View pointerEvents="none" style={styles.ball}>
        <Animated.View style={[{ transformOrigin: 'bottom' }, ballStyle]}>
          <Image
            source={SPLASH_BALL}
            style={styles.ballImage}
            contentFit="contain"
            onDisplay={() => setStarted(true)}
          />
        </Animated.View>
      </View>
      <View style={[styles.logo, { top: logoTop }]}>
        {LOGO_LETTERS.map((letter, index) => (
          <BouncingLetter
            key={letter.key}
            letter={letter}
            index={index}
            dropFrom={logoTop + LOGO_HEIGHT}
            animate={animate}
            started={started}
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
