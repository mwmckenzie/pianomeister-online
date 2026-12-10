// Writes test-fixtures/midi/rolling-demo.mid: the passage of the milestone 11.5 mockup
// (docs/design/m11-5/source/QGCagesRolling.dc.html), our own content: three bars of 4/4, the
// right hand moving up after G4, the left hand climbing in three positions.
// Run with: node scripts/make-rolling-demo.mjs

import { writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import tonejsMidi from '@tonejs/midi'

const { Midi } = tonejsMidi
const BEAT = 480

const midi = new Midi()
midi.header.name = 'Rolling cages demo'
midi.header.tempos.push({ ticks: 0, bpm: 90 })
midi.header.timeSignatures.push({ ticks: 0, timeSignature: [4, 4] })

const right = midi.addTrack()
right.channel = 0
right.name = 'Right hand'
const left = midi.addTrack()
left.channel = 1
left.name = 'Left hand'

/** [midi, from beat, to beat] */
const RIGHT = [
  [72, 0, 1],
  [71, 1, 2],
  [69, 2, 3],
  [67, 3, 4],
  [69, 4, 5],
  [67, 5, 6],
  [76, 6.5, 7],
  [77, 7, 8],
  [76, 8, 9],
  [74, 9, 10],
  [72, 10, 11],
  [74, 11, 12],
]
const LEFT = [
  [48, 0, 2],
  [55, 2, 3],
  [52, 3, 3.5],
  [57, 4, 5],
  [60, 5, 6],
  [64, 6, 6.5],
  [69, 7, 8],
  [64, 8, 10],
  [67, 10, 11],
  [65, 11, 12],
]
for (const [track, notes] of [
  [right, RIGHT],
  [left, LEFT],
]) {
  for (const [pitch, from, to] of notes) {
    track.addNote({
      midi: pitch,
      ticks: Math.round(from * BEAT),
      durationTicks: Math.round((to - from) * BEAT),
      velocity: 0.7,
    })
  }
}

const out = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  'test-fixtures',
  'midi',
  'rolling-demo.mid',
)
await writeFile(out, Buffer.from(midi.toArray()))
console.log(`wrote ${out}`)
