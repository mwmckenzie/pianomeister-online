import type { PassageSession } from './PassageSession'
import type { SessionTempo } from './SessionTempo'

/** The tempos a session played, the slowest first. */
export function sessionTempos({ loops }: PassageSession): readonly SessionTempo[] {
  const measured = new Map<number, number>()
  for (const { tempoPercent, loop } of loops) {
    measured.set(tempoPercent, (measured.get(tempoPercent) ?? 0) + (loop === null ? 0 : 1))
  }
  return [...measured]
    .map(([tempoPercent, count]) => ({ tempoPercent, measured: count }))
    .sort((a, b) => a.tempoPercent - b.tempoPercent)
}
