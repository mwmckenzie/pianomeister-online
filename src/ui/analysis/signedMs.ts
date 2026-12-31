/** "−100 ms", "+2.5 s": signed, so a chart's axis reads without its caption. */
export function signedMs(ms: number): string {
  const size = Math.abs(ms)
  const sign = ms < 0 ? '−' : ms > 0 ? '+' : ''
  return `${sign}${size >= 1000 ? `${Number((size / 1000).toFixed(1))} s` : `${Math.round(size)} ms`}`
}
