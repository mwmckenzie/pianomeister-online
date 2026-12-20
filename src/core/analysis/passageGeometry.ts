import type { LoopRange } from '../transport/LoopRange'
import type { AnalysisSong } from './AnalysisSong'
import type { ReportBar } from './ReportBar'

interface PassageGeometry {
  readonly bars: readonly ReportBar[]
  /** Beats from the passage's start to this song second; its first bar's start is 0. */
  readonly xOf: (sec: number) => number
}

/** Where things go on the passage page: in beats, so its drawing doesn't depend on the tempo. */
export function passageGeometry(song: AnalysisSong, range: LoopRange): PassageGeometry {
  const { barMap, tempoMap } = song
  const bars: ReportBar[] = []
  const xByBar = new Map<number, number>()
  let x = 0
  for (let bar = range.startBar; bar <= range.endBar; bar++) {
    const beats = barMap.beatsPerBar(bar)
    bars.push({ bar, x, beats })
    xByBar.set(bar, x)
    x += beats
  }
  const xOf = (sec: number): number => {
    const { bar, beat, beatFraction } = barMap.tickToPosition(tempoMap.secondsToTick(sec))
    if (bar < range.startBar) return 0
    if (bar > range.endBar) return x
    return (xByBar.get(bar) ?? 0) + beat - 1 + beatFraction
  }
  return { bars, xOf }
}
