// @vitest-environment node
import { describe, expect, it } from 'vitest'

import type { PlayRecord } from '../stats/PlayRecord'
import { ANALYSIS_VERSION } from './ANALYSIS_VERSION'
import { analysisKey } from './analysisKey'
import { groupPassages } from './groupPassages'
import { passageOf } from './passageOf'

const LOOP = { startBar: 20, endBar: 35 }
let id = 0
const record = (fields: Partial<PlayRecord>): PlayRecord => ({
  id: String(id++),
  profileId: 'p',
  sessionId: 's',
  songId: 'song',
  bookmarkId: null,
  startedAt: id * 1000,
  playedMs: 500,
  plays: 1,
  loop: LOOP,
  tempoPercent: 80,
  handAudio: { right: 'on', left: 'on' },
  ...fields,
})

describe('passages', () => {
  it('are the song, the exact bars and the hands, and nothing else', () => {
    const others = [
      record({ practising: 'left' }),
      record({ practising: 'both' }),
      record({ practising: 'right', loop: { startBar: 21, endBar: 35 } }),
      record({ practising: 'right', loop: null }),
      record({ practising: 'right', songId: 'another' }),
    ]
    const same = [
      record({ practising: 'right', silenced: true }),
      record({ practising: 'right', silenced: false, tempoPercent: 60, bookmarkId: 'b' }),
      record({ practising: 'right', metronomeMode: 'always', preRollBeats: 4 }),
      // Without the keyboard, by the hand silent in the song.
      record({ handAudio: { right: 'muted', left: 'on' } }),
    ]
    const groups = groupPassages([...others, ...same])
    expect(groups).toHaveLength(6)
    // The most recently practised first.
    expect(groups[0]).toMatchObject({
      key: 'song|20-35|right',
      passage: { songId: 'song', loop: LOOP, hands: 'right' },
      playedMs: 2000,
    })
    expect(groups[0]?.records.map((r) => r.id)).toEqual(same.map((r) => r.id))
  })

  it.each([
    ['on', 'on', 'both'],
    ['muted', 'on', 'right'],
    ['on', 'muted', 'left'],
    // A solo says nothing about the hand practised (Matt, round 3); only a mute does.
    ['on', 'solo', 'both'],
    ['solo', 'on', 'both'],
    ['solo', 'solo', 'both'],
    ['muted', 'solo', 'right'],
    ['muted', 'muted', 'both'],
  ] as const)('without a keyboard, right %s and left %s: %s', (right, left, hands) => {
    expect(passageOf(record({ handAudio: { right, left } }))?.hands).toBe(hands)
  })

  it('older records: what was silent for the player, and none without a setup', () => {
    expect(passageOf(record({ youPlay: 'left' }))?.hands).toBe('left')
    expect(passageOf(record({ youPlay: 'none' }))?.hands).toBe('both')
    const { loop: _, ...old } = record({})
    expect(passageOf(old)).toBeNull()
    expect(groupPassages([old])).toEqual([])
  })
})

describe("a stored analysis's key", () => {
  const take = { end: 1000, loops: [] }
  const song = { hands: 'RRLL', override: null }
  const options = { windowBeats: 0.25, keepFrom: 50 }
  const key = analysisKey(take, song, options)

  it('changes with the version, a hand, the meter, the window and the take', () => {
    const others = [
      analysisKey(take, song, options, ANALYSIS_VERSION + 1),
      analysisKey(take, { ...song, hands: 'RRLR' }, options),
      analysisKey(
        take,
        {
          ...song,
          override: { barOneStartTick: 0, timeSignature: { numerator: 3, denominator: 4 } },
        },
        options,
      ),
      analysisKey(take, song, { ...options, windowBeats: 0.3 }),
      analysisKey({ ...take, end: 2000 }, song, options),
    ]
    expect(new Set([key, ...others]).size).toBe(6)
    expect(analysisKey(take, song, options)).toBe(key)
  })

  it('with the minimum only where every loop was recorded', () => {
    const lower = { ...options, keepFrom: 20 }
    expect(analysisKey(take, song, lower)).toBe(key)
    const every = { ...take, everyLoop: true as const }
    expect(analysisKey(every, song, lower)).not.toBe(analysisKey(every, song, options))
  })
})
