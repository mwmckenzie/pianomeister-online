import { ENOUGH } from './ENOUGH'
import { quantile } from './quantile'

/** A kept loop's tempo and attack spread. */
interface Steadiness {
  readonly tempoPercent: number
  readonly spread: number
}

/**
 * Per tempo played, the loops' attack spreads and their middle; and the highest tempo whose middle
 * loop is within the limit, from ENOUGH.loops loops on.
 */
export function holdsAt(loops: readonly Steadiness[], limitMs: number) {
  const byTempo = new Map<number, number[]>()
  for (const { tempoPercent, spread } of loops) {
    const list = byTempo.get(tempoPercent)
    if (list === undefined) byTempo.set(tempoPercent, [spread])
    else list.push(spread)
  }
  const tempi = [...byTempo]
    .sort((a, b) => a[0] - b[0])
    .map(([tempoPercent, spreads]) => {
      const middle = quantile(spreads, 0.5)
      return {
        tempoPercent,
        spreads,
        middle,
        within: spreads.length >= ENOUGH.loops && middle <= limitMs,
      }
    })
  const within = tempi.filter((t) => t.within).map((t) => t.tempoPercent)
  return { tempi, at: within.length === 0 ? null : Math.max(...within) }
}
