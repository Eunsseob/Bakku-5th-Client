import { uuid } from 'expo';
import { File, Paths } from 'expo-file-system';

// 앱 설치 단위 기기 ID. 처음 실행 때 만든 UUID 를 앱 문서 폴더에 저장해 두고 계속 쓴다.
// 로그인 · 가입(deviceId)과 푸시 토큰 등록(DV-1)에 같은 값을 보낸다. 앱을 지우면 새로 만든다.

const FILE_NAME = 'device-id';

let cached: string | undefined;

export function getDeviceId() {
  if (cached) return cached;
  try {
    const file = new File(Paths.document, FILE_NAME);
    if (file.exists) {
      const saved = file.textSync().trim();
      if (saved) return (cached = saved);
    }
    const created = uuid.v4();
    file.writeSync(created);
    return (cached = created);
  } catch (error) {
    // 저장하지 못해도 이번 실행 동안은 같은 값을 쓴다 (웹 등)
    if (__DEV__) console.warn('기기 ID 를 저장하지 못했어요.', error);
    return (cached = uuid.v4());
  }
}
