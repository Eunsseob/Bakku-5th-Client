import { apiData } from '@/shared/api/client';

import type { HomePost, HomePostsPage } from './homePosts';

export type MemberPost = HomePost & { status: 'AVAILABLE' };
type MemberPostsPage = Omit<HomePostsPage, 'content'> & { content: MemberPost[] };

export async function getMemberPosts(
  memberId: string,
  cursor: string | undefined,
  signal: AbortSignal,
) {
  const data = await apiData<MemberPostsPage>({
    method: 'GET',
    url: `/v1/members/${encodeURIComponent(memberId)}/posts`,
    params: { cursor, size: 20 },
    signal,
  });
  if (!Array.isArray(data?.content)) throw new Error('교환글 목록을 확인할 수 없어요.');
  return data;
}
