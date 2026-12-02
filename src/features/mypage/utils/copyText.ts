import { requireOptionalNativeModule } from 'expo';

/**
 * 글자를 클립보드에 복사한다. 복사하지 못하면 false.
 * expo-clipboard 를 넣기 전에 빌드한 앱에는 네이티브 모듈이 없다. 그때 불러오면 try/catch 로도
 * 막을 수 없는 오류 화면이 떠서, 모듈이 있을 때만 불러온다.
 */
export async function copyText(text: string) {
  if (!requireOptionalNativeModule('ExpoClipboard')) return false;
  try {
    const { setStringAsync } = await import('expo-clipboard');
    return await setStringAsync(text);
  } catch {
    return false;
  }
}
