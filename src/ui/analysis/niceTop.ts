/** A round top for an axis: 98 → 100, 683 → 700, 1186 → 1200, 7.3 → 8. */
export function niceTop(top: number): number {
  const step =
    top > 1000 ? 200 : top > 200 ? 100 : top > 50 ? 50 : top > 10 ? 10 : top > 2 ? 2 : 0.5
  return Math.ceil(top / step - 1e-9) * step
}
