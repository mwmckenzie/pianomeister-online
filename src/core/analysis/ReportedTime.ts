import type { LoopTempo } from './loopTempo'

/** What the page says of a time through. Only a measured one has figures. */
export type ReportedTime = { readonly at: number; readonly tempoPercent: number } & (
  | {
      readonly result: 'measured'
      /** The attack spread, ms; null if it had none. */
      readonly spread: number | null
      readonly tempo: Pick<
        LoopTempo,
        'startMs' | 'endMs' | 'drift' | 'caughtUp' | 'limitMs' | 'step'
      > | null
    }
  | { readonly result: 'below' }
  | { readonly result: 'unclear' }
)
