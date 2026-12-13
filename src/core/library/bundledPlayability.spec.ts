// @vitest-environment node
import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { detectSongHands } from '../hands/detectSongHands'
import { extractNotes } from '../hands/extractNotes'
import { fileSplitContext } from '../hands/fileSplitContext'
import type { HandLetter } from '../hands/HandLetter'
import { playabilityIssues } from '../hands/playabilityIssues'
import { readMidiFile } from '../midi/readMidiFile'
import { parseMidi } from '../song/parseMidi'
import { BarMap } from '../timing/BarMap'
import type { SongManifest } from './SongManifest'

const songsDir = new URL('../../../public/songs/', import.meta.url)
const manifest = JSON.parse(
  readFileSync(new URL('manifest.json', songsDir), 'utf8'),
) as SongManifest

/**
 * Places that are the score as written, not a wrong hand (milestone 12, round 5): notes the
 * pedal holds while the hand plays on, and chords the file has in one hand. By file, as
 * "hand kind bar" in the score's bars.
 */
const AS_WRITTEN: Readonly<Record<string, readonly string[]>> = {
  // The low E♭ octave and bar 17's B♭ last three beats under the pedal.
  'debussy-clair-de-lune.mid': ['R notes 17', 'L notes 15', 'L notes 15', 'L notes 17'],
  // B♭1 with E♭3, and B♭1 with F3 and A♭3: chords in the bass track as piano-midi.de wrote them.
  'beethoven-pathetique-2.mid': ['L width 24', 'L width 26'],
}

describe('every bundled song is playable as its hands are detected', () => {
  it.each(manifest.songs.map((entry) => ({ name: entry.fileName, entry })))(
    '$name',
    ({ entry }) => {
      const bytes = new Uint8Array(readFileSync(new URL(entry.fileName, songsDir)))
      const file = readMidiFile(bytes)
      const hands = detectSongHands(bytes, 'beam').resolved.hands
      const notes = extractNotes(file).flatMap((n, i) => {
        const hand = hands[i]
        return hand === 'R' || hand === 'L' ? [{ ...n, hand: hand as HandLetter }] : []
      })
      const song = {
        ...parseMidi(bytes, { fileName: entry.fileName }),
        barOneStartTick: entry.barOneStartTick,
      }
      const bars = BarMap.fromSong(song, null)
      const found = playabilityIssues(notes, fileSplitContext(file).seconds).map(
        (p) => `${p.hand} ${p.kind} ${bars.tickToPosition(p.tick).bar}`,
      )
      expect(found).toEqual(AS_WRITTEN[entry.fileName] ?? [])
    },
  )
})
