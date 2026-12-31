/** A figure as the page writes it: one decimal under 10, whole above. */
export function measureText(value: number, unit: string, sign: '±' | '' = ''): string {
  const v = Math.abs(value) < 10 ? value.toFixed(1) : String(Math.round(value))
  return `${sign}${sign === '±' ? v.replace('-', '') : v}${unit === '' ? '' : unit === '%' ? '%' : ` ${unit}`}`
}
