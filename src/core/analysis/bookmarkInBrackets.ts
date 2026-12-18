/** Longer names are cut short: the bars stay the title (milestone 18, round 1 decision F). */
const MAX = 24

/** " (B section)" after the bars, shortened when long; nothing without a name of its own. */
export function bookmarkInBrackets(name: string | null | undefined, bars: string): string {
  const own = name?.trim() ?? ''
  if (own === '' || own === bars) return ''
  return ` (${own.length > MAX ? `${own.slice(0, MAX - 1).trimEnd()}…` : own})`
}
