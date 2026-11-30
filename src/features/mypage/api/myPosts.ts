import { apiData } from '@/shared/api/client';
import type { HomePost, HomePostsPage } from '@/features/home/api/homePosts';

export const myPostsKey = ['my-posts'] as const;

export type MyPostStatus = 'AVAILABLE' | 'RESERVED' | 'COMPLETED';
export type MyPost = HomePost & { status: MyPostStatus; chatCount: number };
type MyPostsPage = Omit<HomePostsPage, 'content'> & { content: MyPost[] };

export async function getMyPosts(
  status: MyPostStatus,
  cursor: string | undefined,
  signal: AbortSignal,
) {
  const data = await apiData<MyPostsPage>({
    method: 'GET',
    url: '/v1/members/me/posts',
    params: { status, cursor, size: 20 },
    signal,
  });
  if (!Array.isArray(data?.content)) throw new Error('내 교환글 목록을 확인할 수 없어요.');
  return data;
}
