import { ChatCircleIcon } from 'phosphor-react-native/src/icons/ChatCircle';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { BakkuLogo } from './BakkuLogo';
import { GradientBackground } from './GradientBackground';

type LoginLayoutProps = {
  onKakao: () => void;
  onNaver: () => void;
  /** Apple 로그인을 쓸 수 없는 기기(Android 등)에서는 넘기지 않아 버튼을 숨긴다 */
  onApple?: () => void;
  /** 개발 빌드에서만: 에뮬레이터는 소셜 로그인이 안 돼서 홈으로 바로 간다 */
  onDevSkip?: () => void;
};

// 피그마 A-2 소셜 로그인(3576:74654) 배경: 위 27.956% 흰색 → 73.83% #F5F0FF
const LOGIN_BACKGROUND = [
  { offset: 0, color: '#FFFFFF' },
  { offset: 0.27956, color: '#FFFFFF' },
  { offset: 0.7383, color: '#F5F0FF' },
  { offset: 1, color: '#F5F0FF' },
];

// 피그마 BDS 로그인 버튼(3281:65531)의 Apple 로고
function AppleLogo() {
  return (
    <Svg width={20} height={20} viewBox="0 0 20 20" fill="none">
      <Path
        d="M7.46296 18.2898C8.53024 18.2898 8.99834 17.5502 10.3278 17.5502C11.6572 17.5502 11.9755 18.2617 13.1551 18.2617C14.3347 18.2617 15.0931 17.157 15.8327 16.0709C16.6565 14.8258 16.9936 13.6087 17.0217 13.5525C16.9468 13.5338 14.7186 12.5882 14.7186 9.95747C14.7186 7.67311 16.4787 6.64327 16.5723 6.56837C15.4114 4.84574 13.6419 4.80829 13.1645 4.80829C11.8631 4.80829 10.7959 5.6228 10.1218 5.6228C9.40091 5.6228 8.44597 4.8551 7.31316 4.8551C5.15988 4.8551 2.97851 6.69008 2.97851 10.1447C2.97851 12.2886 3.79301 14.5636 4.78539 16.0335C5.63734 17.2787 6.38631 18.2991 7.46296 18.2991V18.2898ZM10.2061 4.60232C10.9831 4.60232 11.9661 4.05932 12.5466 3.33844C13.0709 2.68309 13.4547 1.7656 13.4547 0.848108C13.4547 0.7264 13.4453 0.59533 13.4173 0.501709C12.5466 0.539158 11.5074 1.10089 10.8801 1.85922C10.3839 2.43967 9.93455 3.33844 9.93455 4.26529C9.93455 4.39636 9.95327 4.53679 9.972 4.5836C10.0282 4.59296 10.1124 4.60232 10.2061 4.60232Z"
        fill="#FFFFFF"
      />
    </Svg>
  );
}

export default function LoginLayout({ onKakao, onNaver, onApple, onDevSkip }: LoginLayoutProps) {
  const insets = useSafeAreaInsets();
  const providers = [
    {
      label: '카카오톡으로 시작하기',
      onPress: onKakao,
      backgroundColor: '#FEE500',
      color: '#191919',
      labelStyle: undefined,
      icon: <ChatCircleIcon size={20} weight="fill" color="#191919" />,
    },
    {
      label: '네이버로 시작하기',
      onPress: onNaver,
      backgroundColor: '#03A94D',
      color: '#FFFFFF',
      labelStyle: styles.naverLabel,
      icon: <Text style={styles.naverIcon}>N</Text>,
    },
    ...(onApple
      ? [
          {
            label: 'Apple로 시작하기',
            onPress: onApple,
            backgroundColor: '#000000',
            color: '#FFFFFF',
            labelStyle: undefined,
            icon: <AppleLogo />,
          },
        ]
      : []),
  ];
  return (
    <View className="flex-1">
      <GradientBackground id="loginBackground" stops={LOGIN_BACKGROUND} />
      <View
        className="flex-1"
        style={{
          paddingTop: insets.top,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        }}
      >
        <ScrollView
          className="flex-1"
          style={{ minHeight: 0 }}
          contentContainerStyle={{
            alignItems: 'center',
            // 피그마: 로고 윗변 231px (상태 표시줄 44px 포함)
            paddingTop: Math.max(24, 231 - Math.max(insets.top, 44)),
            paddingBottom: 32,
            paddingHorizontal: 20,
          }}
          showsVerticalScrollIndicator={false}
        >
          <BakkuLogo width={172} variant="gradient" />
          <Text
            className="mt-[14px] text-center font-sans text-title-2 font-semibold text-black"
            style={{ includeFontPadding: false }}
          >
            수집의 기쁨을 함께 나눠요
          </Text>
          <Text
            className="mt-2 text-center font-sans text-label-md font-medium text-object-neutral"
            style={{ includeFontPadding: false }}
          >
            {'가지고 있는 굿즈를 내가 원하는 굿즈로,\n바꾸에서 교환을 시작해볼까요?'}
          </Text>
        </ScrollView>
        <View style={styles.buttonArea}>
          <View style={styles.buttons}>
            {providers.map(({ label, onPress, backgroundColor, color, labelStyle, icon }) => (
              <View key={label} style={[styles.buttonFrame, { backgroundColor }]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  onPress={onPress}
                  style={styles.button}
                >
                  <View
                    accessible={false}
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                    style={styles.icon}
                  >
                    {icon}
                  </View>
                  <Text style={[styles.label, { color }, labelStyle]}>{label}</Text>
                </Pressable>
              </View>
            ))}
          </View>
        </View>
        <View style={[styles.footer, { marginBottom: insets.bottom }]}>
          {onDevSkip ? (
            <Pressable accessibilityRole="button" onPress={onDevSkip} hitSlop={8}>
              <Text className="font-sans text-label-md text-object-neutral underline">
                개발용 · 홈으로 바로 가기
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  buttonArea: { alignItems: 'center', paddingHorizontal: 20 },
  // 피그마: 버튼 아래 130px (iPhone 홈 인디케이터 34px 포함)
  footer: { height: 96, alignItems: 'center', justifyContent: 'center' },
  buttons: { width: '100%', maxWidth: 335, gap: 8 },
  buttonFrame: { borderRadius: 4, overflow: 'hidden' },
  button: {
    width: '100%',
    minHeight: 44,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  icon: {
    width: 20,
    height: 20,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  naverIcon: { color: '#FFFFFF', fontSize: 18, fontWeight: 'bold', includeFontPadding: false },
  naverLabel: { width: 114, transform: [{ translateY: -1.4 }] },
  label: {
    flexShrink: 1,
    fontFamily: 'Pretendard',
    fontWeight: '600',
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: -0.16,
    textAlign: 'center',
    includeFontPadding: false,
  },
});
