import { useQuery } from '@tanstack/react-query';

import { getPostDetail } from '@/features/home/api/postDetail';

import { chatKeys } from '../api/queryKeys';

/**
 * 약속 장소 기본값: 교환글(PO-3)에 적힌 희망 장소.
 * 목업 방이거나 글이 삭제됐거나 읽지 못하면 없고, 그때는 직접 고른다.
 */
export function usePreferredPlace(postId: number | undefined) {
  const { data } = useQuery({
    queryKey: chatKeys.preferredPlace(postId ?? 0),
    queryFn: ({ signal }) => getPostDetail(String(postId), signal),
    enabled: postId !== undefined,
    select: ({ place }) => ({
      place: { name: place.name, lat: place.lat, lng: place.lng },
      regionName: place.regionName,
    }),
  });
  return data;
}
