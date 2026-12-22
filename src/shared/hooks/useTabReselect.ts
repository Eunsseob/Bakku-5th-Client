import { useNavigation, useScrollToTop } from 'expo-router';
import { type RefObject, useEffect, useEffectEvent } from 'react';

type Scrollable = Parameters<typeof useScrollToTop>[0] extends RefObject<infer T> ? T : never;

/** 탭 화면의 navigation 중 여기서 쓰는 부분 */
type TabScreenNavigation = {
  addListener(type: 'tabPress', callback: () => void): () => void;
  isFocused(): boolean;
};

/**
 * 하단 탭에서 지금 탭을 다시 누르면 그 탭을 처음 상태로 되돌린다.
 * - 탭 안에 쌓인 화면은 Stack 이 알아서 첫 화면으로 돌린다 (마이 탭)
 * - 목록은 맨 위로 올린다 (scrollRef)
 * - onReselect 로 목록을 새로 읽는다. 탭에 바로 붙은 화면(홈 · 채팅)에서만 불린다
 */
export function useTabReselect(scrollRef: RefObject<Scrollable>, onReselect?: () => void) {
  useScrollToTop(scrollRef);
  const navigation = useNavigation<TabScreenNavigation>();
  const reselect = useEffectEvent(() => onReselect?.());
  useEffect(
    () =>
      navigation.addListener('tabPress', () => {
        if (navigation.isFocused()) reselect();
      }),
    [navigation],
  );
}
