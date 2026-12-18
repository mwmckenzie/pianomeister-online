/** Between two #rrggbb colours: 0 is `from`, 1 is `to`. */
export function mixColour(from: string, to: string, t: number): string {
  const parts = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const a = parts(from)
  const b = parts(to)
  const k = Math.max(0, Math.min(1, t))
  return `rgb(${a.map((v, i) => Math.round(v + ((b[i] as number) - v) * k)).join(' ')})`
}
