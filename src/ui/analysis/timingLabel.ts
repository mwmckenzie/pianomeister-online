/** "17 ms late", "9 ms early", or "on time" within 5 ms. */
export function timingLabel(
  ms: number,
  words: { early: string; late: string } = { early: 'early', late: 'late' },
): string {
  if (Math.abs(ms) < 5) return 'on time'
  return `${Math.round(Math.abs(ms))} ms ${ms < 0 ? words.early : words.late}`
}
