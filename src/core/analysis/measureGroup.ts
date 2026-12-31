import { ENOUGH } from './ENOUGH'
import type { GroupFigures } from './GroupFigures'
import type { LoopFigures } from './LoopFigures'
import { quantile } from './quantile'

/** The measures of a session or a period, from its loops'. Null without a loop. */
export function measureGroup(loops: readonly LoopFigures[]): GroupFigures | null {
  if (loops.length === 0) return null
  const middle = (value: (loop: LoopFigures) => number | null | undefined): number | null => {
    const values = loops.flatMap((loop) => value(loop) ?? [])
    return values.length < ENOUGH.loops ? null : quantile(values, 0.5)
  }
  const sum = (key: keyof LoopFigures['releases']) =>
    loops.reduce((total, loop) => total + loop.releases[key], 0)
  const tempos = loops.map((l) => l.tempoPercent)
  return {
    loops: loops.length,
    tempoPercent: quantile(tempos, 0.5),
    attack: middle((l) => l.attack?.middle),
    attackSpread: middle((l) => l.attack?.spread),
    release: middle((l) => l.release?.middle),
    releaseSpread: middle((l) => l.release?.spread),
    releases: {
      inTime: sum('inTime'),
      early: sum('early'),
      earlyPedalled: sum('earlyPedalled'),
      heldOver: sum('heldOver'),
    },
    tempoAverage: middle((l) => l.tempo?.average),
    tempoVariation: middle((l) => l.tempo?.variation),
    tempoDrift: middle((l) => l.tempo?.drift),
    loudness: middle((l) => l.loudness?.middle),
    loudnessSpread: middle((l) => l.loudness?.spread),
    loudnessRight: middle((l) => l.loudnessByHand.right?.spread),
    loudnessLeft: middle((l) => l.loudnessByHand.left?.spread),
    shapeSpread: middle((l) => l.shape?.spread),
    together: middle((l) => l.together?.middle),
    togetherSpread: middle((l) => l.together?.spread),
    chords: middle((l) => l.chords?.middle),
    pedalChanges: middle((l) => l.pedal.changes),
    pedalUpMs: middle((l) => l.pedal.upMs),
    pedalAgainstSong: middle((l) => l.pedal.againstSong?.middle),
    pedalSounding: middle((l) => l.pedal.sounding),
  }
}
