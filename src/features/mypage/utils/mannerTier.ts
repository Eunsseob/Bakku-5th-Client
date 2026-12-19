import { primitive, semantic } from '@/design-tokens';

import type { MannerTier } from '../api/mypageApi';

// 매너 지표 구간별 이름 · 색 (Figma 3627:52068 · 3627:52036). 아이콘은 GradeIcon

/** 교환 0회라 서버가 등급을 주지 않아도 교환연습생으로 보여준다 (G1-1 내 프로필(초기 상태) 3863:53340) */
export const DEFAULT_MANNER_TIER: MannerTier = 'TRAINEE';

type TierStyle = {
  /** 마이페이지 배지 글자 (3627:52068) */
  label: string;
  /** 내 프로필 카드 제목 (3627:52036). 배지와 달리 띄어 쓴다 */
  title: string;
  /** 마이페이지 배지. 프로콜렉터는 accent, 나머지는 테마 색 */
  badge: { hierarchy: 'accent' } | { theme: 'blue' | 'green' };
  /** 내 프로필 카드 제목 색 */
  titleClassName: string;
  /** 점수 바 색 (왼쪽 → 오른쪽) */
  bar: [string, string];
};

export const MANNER_TIERS: Record<MannerTier, TierStyle> = {
  PRO_COLLECTOR: {
    label: '프로콜렉터',
    title: '프로 컬렉터',
    badge: { hierarchy: 'accent' },
    titleClassName: 'text-accent-bold',
    bar: [primitive.purple[150], primitive.violet[300]],
  },
  GOODS_HUNTER: {
    label: '굿즈헌터',
    title: '굿즈 헌터',
    badge: { theme: 'blue' },
    titleClassName: 'text-theme-sky-bold',
    bar: [semantic.theme.sky.neutral, semantic.theme.sky.neutral],
  },
  TRAINEE: {
    label: '교환연습생',
    title: '교환 연습생',
    badge: { theme: 'green' },
    titleClassName: 'text-theme-emerald-bold',
    bar: [semantic.theme.emerald.alternative, semantic.theme.emerald.alternative],
  },
};
