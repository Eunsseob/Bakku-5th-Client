import { postImageSource } from '@/features/home/api/postDetail';
import { useAuthStore } from '@/shared/api/useAuthStore';

/**
 * 이미지 주소 → expo-image source.
 * 서버 이미지(IMG-2)는 로그인 토큰이 있어야 열린다. 방금 고른 사진(기기 주소)은 그대로 쓴다.
 */
export function useImageSource() {
  const accessToken = useAuthStore((state) => state.accessToken);

  return (url: string | undefined) => {
    if (!url) return null;
    if (!accessToken || !/^(https?:\/\/|\/)/.test(url)) return { uri: url };
    // postImageSource 가 주소로 cacheKey 를 정해서 토큰이 재발급돼도, 다른 화면에서 받은 사진도
    // 다시 받지 않는다
    return postImageSource(url, accessToken);
  };
}
