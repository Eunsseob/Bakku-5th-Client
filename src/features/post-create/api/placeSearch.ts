export type PlaceResult = {
  id: string;
  name: string;
  address: string;
  regionName?: string;
  category: string;
  latitude: number;
  longitude: number;
};

export class PlaceSearchConnectionError extends Error {}

export async function searchPlaces(query: string, signal?: AbortSignal): Promise<PlaceResult[]> {
  const response = await fetch(`/api/places?query=${encodeURIComponent(query.trim())}`, {
    signal,
  }).catch((cause: unknown) => {
    if (signal?.aborted) throw cause;
    throw new PlaceSearchConnectionError('장소 검색 서버에 연결할 수 없어요.', { cause });
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.message || '장소 검색에 실패했어요.');
  return body.places;
}
