export const exchangeExpiryWarningMs = 10 * 60_000;

export function formatExchangeTimeLeft(remainingMs: number) {
  const minutes = Math.ceil(remainingMs / 60_000);
  const hours = Math.floor(minutes / 60);
  const leftoverMinutes = minutes % 60;
  if (!hours) return `${minutes}분`;
  return leftoverMinutes ? `${hours}시간 ${leftoverMinutes}분` : `${hours}시간`;
}
