const secondsPerDay = 86_400;

/** 'n분 전' 부터 센다. 1분이 안 된 글도 '1분 전' (초 단위는 보여주지 않는다) */
export function timeAgo(createdAt: string, now: number) {
  const seconds = Math.max(0, Math.floor((now - Date.parse(createdAt)) / 1000));
  if (!Number.isFinite(seconds)) return null;
  if (seconds < 3600) return `${Math.max(1, Math.floor(seconds / 60))}분 전`;
  if (seconds < secondsPerDay) return `${Math.floor(seconds / 3600)}시간 전`;
  const days = Math.floor(seconds / secondsPerDay);
  if (days < 7) return `${days}일 전`;
  if (days < 30) return `${Math.floor(days / 7)}주 전`;
  return `${Math.floor(days / 30)}달 전`;
}
