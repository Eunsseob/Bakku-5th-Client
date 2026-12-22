import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

/**
 * 'n분 전' · 남은 시간처럼 시간에 따라 바뀌는 글자를 위한 현재 시각.
 * 글자는 분 단위라 30초마다만 맞춘다 (시각이 바뀌면 화면을 다시 그리므로 자주 바꾸지 않는다).
 * 화면이 가려져 있으면 멈추고, 다시 보이면 바로 맞춘다.
 */
export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(Date.now);
  useFocusEffect(
    useCallback(() => {
      setNow(Date.now());
      const timer = setInterval(() => setNow(Date.now()), intervalMs);
      return () => clearInterval(timer);
    }, [intervalMs]),
  );
  return now;
}
