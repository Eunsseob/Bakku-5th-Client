import type { ConfigContext, ExpoConfig } from 'expo/config';

// eslint-disable-next-line @typescript-eslint/no-require-imports -- app.config 는 Node 에서 실행된다 (@types/node 없음)
const { existsSync } = require('fs') as { existsSync: (path: string) => boolean };

// 네이버 로그인이 끝나고 앱으로 돌아올 iOS URL scheme. 네이버 개발자센터의 iOS URL Scheme 과 같아야 한다.
// 앱 기본 scheme(bakku)과 겹치면 bakku:// 링크가 모두 네이버 로그인으로 넘어가므로 따로 둔다.
// login.tsx 의 serviceUrlSchemeIOS 와 같은 값이어야 한다.
const NAVER_LOGIN_URL_SCHEME = 'bakkunaverlogin';

const kakaoAppKey = process.env.EXPO_PUBLIC_KAKAO_APP_KEY?.trim();
if (!kakaoAppKey) {
  console.warn('EXPO_PUBLIC_KAKAO_APP_KEY 가 없어 카카오 로그인 네이티브 설정을 건너뜁니다.');
}

// FCM(React Native Firebase) 설정 파일. Firebase 콘솔(bakku-462e0)에서 받아 프로젝트 루트에 둔다.
// 둘 다 없으면 Firebase 네이티브 설정을 건너뛴다 (푸시 토큰을 받지 못하고, 앱은 그대로 동작한다).
// 하나만 있으면 없는 쪽 플랫폼 prebuild 가 파일 경로가 없다는 오류로 멈춘다.
const IOS_GOOGLE_SERVICES = './GoogleService-Info.plist';
const ANDROID_GOOGLE_SERVICES = './google-services.json';
const hasIosFirebase = existsSync(IOS_GOOGLE_SERVICES);
const hasAndroidFirebase = existsSync(ANDROID_GOOGLE_SERVICES);
const hasFirebase = hasIosFirebase || hasAndroidFirebase;
if (!hasFirebase) {
  console.warn('GoogleService-Info.plist · google-services.json 이 없어 FCM 설정을 건너뜁니다.');
}

// app.json 의 설정에 .env 값이 필요한 네이티브 설정을 더한다 (app.json 은 환경 변수를 읽지 못한다).
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  ios: {
    ...config.ios,
    ...(hasIosFirebase && { googleServicesFile: IOS_GOOGLE_SERVICES }),
  },
  android: {
    ...config.android,
    ...(hasAndroidFirebase && { googleServicesFile: ANDROID_GOOGLE_SERVICES }),
  },
  plugins: [
    ...(config.plugins ?? []),
    // iOS: 카카오톡 · 네이버 앱 로그인 후 돌아오는 URL 처리 (kakao-login · naver-login 보다 앞에 둔다)
    ['./plugins/withSocialLoginOpenUrl', { naverUrlScheme: NAVER_LOGIN_URL_SCHEME }],
    // 카카오 로그인: 네이티브 앱 키 · kakao{앱키} 리다이렉트 scheme · 카카오톡 앱 로그인 설정
    ...(kakaoAppKey
      ? [['@react-native-seoul/kakao-login', { kakaoAppKey }] as [string, object]]
      : []),
    // 네이버 로그인(iOS): 네이버 앱 로그인 scheme 조회 · 로그인 후 돌아올 URL scheme
    ['@react-native-seoul/naver-login', { urlScheme: NAVER_LOGIN_URL_SCHEME }],
    // 네이버 지도: 지도 키를 AndroidManifest / Info.plist 에 넣고 위치 권한을 추가한다
    [
      '@mj-studio/react-native-naver-map',
      {
        client_id: process.env.EXPO_PUBLIC_NAVER_MAP_CLIENT_ID,
        android: { ACCESS_FINE_LOCATION: true, ACCESS_COARSE_LOCATION: true },
      },
    ],
    // FCM: Firebase 설정 파일을 네이티브 프로젝트에 넣고 메시지 수신 서비스를 등록한다
    ...(hasFirebase ? ['@react-native-firebase/app', '@react-native-firebase/messaging'] : []),
    [
      'expo-build-properties',
      {
        // 네이버 지도 Android SDK 는 네이버 전용 Maven 저장소에서 받는다
        android: { extraMavenRepos: ['https://repository.map.naver.com/archive/maven'] },
        // React Native Firebase v27 은 iOS 에서 SPM + dynamic framework 만 지원한다
        ...(hasIosFirebase && { ios: { useFrameworks: 'dynamic' } }),
      },
    ],
  ],
});
