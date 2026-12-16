// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { TempoMap } from '../timing/TempoMap'
import { CALIBRATION } from './CALIBRATION'
import { CALIBRATION_LEAD_SEC, calibrationSong, calibrationTick } from './calibrationSong'

describe('calibrationSong', () => {
  it('has a note on every beat, where the clock puts them', () => {
    const song = calibrationSong()
    const tempo = new TempoMap(song.ppq, song.tempoEvents)
    expect(song.notes).toHaveLength(CALIBRATION.practice + CALIBRATION.counted)
    song.notes.forEach((note, i) => {
      const sec = (i * 60) / CALIBRATION.bpm
      expect(note.startTick).toBeCloseTo(calibrationTick(sec), 6)
      expect(tempo.tickToSeconds(note.startTick)).toBeCloseTo(CALIBRATION_LEAD_SEC + sec, 5)
    })
    expect(calibrationTick(-CALIBRATION_LEAD_SEC - 1)).toBe(0)
  })
})
