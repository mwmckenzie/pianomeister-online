import type { Song } from '../song/Song'
import { CALIBRATION } from './CALIBRATION'

const PPQ = 480
/** Beats before the first note: the highway shows it coming. */
const LEAD_BEATS = 4
const NOTE_TICKS = 200
const COUNT = CALIBRATION.practice + CALIBRATION.counted
export const CALIBRATION_BEAT_SEC = 60 / CALIBRATION.bpm
/** Seconds from the calibration song's start to its first note. */
export const CALIBRATION_LEAD_SEC = LEAD_BEATS * CALIBRATION_BEAT_SEC

/** What calibration puts on the highway (milestone 17): one key, a note on every beat. */
export function calibrationSong(): Song {
  const notes = Array.from({ length: COUNT }, (_, i) => {
    const startTick = (LEAD_BEATS + i) * PPQ
    return {
      id: `0:${i}`,
      track: 0,
      midi: CALIBRATION.midi,
      channel: 0,
      startTick,
      endTick: startTick + NOTE_TICKS,
      velocity: 90,
    }
  })
  const durationTicks = (LEAD_BEATS + COUNT) * PPQ
  return {
    id: 'calibration',
    title: 'Calibration',
    format: 0,
    trackCount: 1,
    ppq: PPQ,
    notes,
    noteIds: notes.map((n) => n.id),
    channels: [],
    tempoEvents: [{ tick: 0, microsPerQuarter: CALIBRATION_BEAT_SEC * 1e6 }],
    timeSignatureEvents: [],
    pedalIntervals: [],
    durationTicks,
    durationSeconds: (durationTicks / PPQ) * CALIBRATION_BEAT_SEC,
  }
}

/** The calibration song's tick, `sec` after its first note (negative: before it). */
export function calibrationTick(sec: number): number {
  return Math.max(0, (LEAD_BEATS + sec / CALIBRATION_BEAT_SEC) * PPQ)
}
