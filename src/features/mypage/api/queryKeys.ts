import type { MyPostStatus } from './mypageApi';

export const mypageKeys = {
  me: ['members', 'me'] as const,
  blocks: ['members', 'me', 'blocks'] as const,
  withdrawalNotice: ['members', 'me', 'withdrawal-notice'] as const,
  noShows: ['members', 'me', 'no-shows'] as const,
  /** 내 게시글 목록 · 개수 · 받은 요청 전체 (다시 읽을 때) */
  posts: ['members', 'me', 'posts'] as const,
  postList: (status: MyPostStatus) => ['members', 'me', 'posts', 'list', status] as const,
  postCounts: ['members', 'me', 'posts', 'counts'] as const,
  /** 받은 요청이 하나라도 있는지 */
  postHasRequests: (postId: number) => ['members', 'me', 'posts', postId, 'has-requests'] as const,
  /** G-4 교환 완료로 바꾸기 후보 */
  completionCandidates: (postId: number) =>
    ['members', 'me', 'posts', postId, 'completion-candidates'] as const,
  notificationSettings: ['members', 'me', 'notification-settings'] as const,
};
