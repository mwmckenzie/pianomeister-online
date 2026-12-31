import type { LoopTempo } from './loopTempo'

/** One time through as the page lists it. Only a measured one has figures. */
export type ReportCell = { readonly at: number; readonly tempoPercent: number } & (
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
