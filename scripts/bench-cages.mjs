// npm run bench:cages -- <folder> [--limit=<n>] [--json=<file>]
// Milestone 11.5 corpus stats: By bar against Rolling over a local folder's files with tracks
// named right/left (their hands are known for certain), per hand: average width, time above the
// comfortable span, moves per bar, longest stretch over 10 semitones, moves in free time, marked
// overlaps, and the planner's time. Never commit such files. Not part of `npm run check`.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runnerImport } from 'vite'

const root = fileURLToPath(new URL('..', import.meta.url))
const args = process.argv.slice(2)
const option = (name) =>
  args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? null
const folder = args.find((a) => !a.startsWith('--'))
if (folder === undefined) {
  console.error('Usage: npm run bench:cages -- <folder> [--limit=<n>] [--json=<file>]')
  process.exit(1)
}
const limit = Number(option('limit') ?? Infinity)
const load = async (path) =>
  (await runnerImport(path, { configFile: false, root, logLevel: 'error' })).module
const { parseMidi } = await load('/src/core/song/parseMidi.ts')
const { readMidiFile } = await load('/src/core/midi/readMidiFile.ts')
const { extractNotes } = await load('/src/core/hands/extractNotes.ts')
const { computeVoiceStats } = await load('/src/core/hands/computeVoiceStats.ts')
const { BarMap } = await load('/src/core/timing/BarMap.ts')
const { TempoMap } = await load('/src/core/timing/TempoMap.ts')
const { computeHandCages } = await load('/src/core/cages/computeHandCages.ts')
const { planRollingCages } = await load('/src/core/cages/rolling/planRollingCages.ts')
const { cageStats } = await load('/src/core/cages/rolling/cageStats.ts')
const { drawnSpans } = await load('/src/core/cages/rolling/drawnSpans.ts')
const { DEFAULT_ROLLING_SETTINGS: S } = await load(
  '/src/core/cages/rolling/DEFAULT_ROLLING_SETTINGS.ts',
)

const KEYS = [
  'averageWidth',
  'aboveComfort',
  'movesPerBar',
  'glidesPerBar',
  'longestStretchBeats',
  'freeMoves',
]
const sums = { byBar: {}, rolling: {} }
const counts = { byBar: 0, rolling: 0 }
const files = []
let overlaps = 0
let wrong = 0
let notesTotal = 0
let ms = 0
for (const name of readdirSync(folder).sort()) {
  if (files.length >= limit) break
  if (!/\.midi?$/i.test(name)) continue
  try {
    const bytes = new Uint8Array(readFileSync(join(folder, name)))
    const file = readMidiFile(bytes)
    const byTrack = new Map()
    for (const { track, trackName } of computeVoiceStats(file, extractNotes(file))) {
      if (/right|rechts/i.test(trackName)) byTrack.set(track, 'right')
      else if (/left|links/i.test(trackName)) byTrack.set(track, 'left')
    }
    if (new Set(byTrack.values()).size < 2) continue
    const handOf = (n) => byTrack.get(n.track) ?? null
    const song = parseMidi(bytes, { fileName: name })
    const barMap = BarMap.fromSong(song, null)
    const started = performance.now()
    const rolling = planRollingCages(
      song.notes,
      handOf,
      { tempoMap: new TempoMap(song.ppq, song.tempoEvents), barMap },
      S,
    )
    const took = performance.now() - started
    ms += took
    overlaps += rolling.overlaps.length
    wrong += rolling.likelyWrongHand.length
    notesTotal += song.notes.filter((n) => handOf(n) !== null).length
    const byBar = computeHandCages(song.notes, barMap, handOf)
    const row = {
      name,
      ms: Math.round(took),
      overlaps: rolling.overlaps.length,
      likelyWrongHand: rolling.likelyWrongHand.length,
    }
    for (const hand of ['right', 'left']) {
      const bars = byBar[hand].map((c) => ({
        lo: c.low,
        hi: c.high,
        start: c.startTick,
        end: c.endTick,
      }))
      const positions = drawnSpans(rolling, hand)
      if (bars.length === 0 || positions.length === 0) continue
      const a = cageStats(bars, null, barMap, S.comfortSpan)
      const b = cageStats(
        positions,
        rolling.moves.filter((m) => m.hand === hand),
        barMap,
        S.comfortSpan,
      )
      row[hand] = { byBar: a, rolling: b }
      for (const k of KEYS) {
        if (a[k] !== null) sums.byBar[k] = (sums.byBar[k] ?? 0) + a[k]
        sums.rolling[k] = (sums.rolling[k] ?? 0) + b[k]
      }
      counts.byBar++
      counts.rolling++
    }
    files.push(row)
  } catch (e) {
    console.log(`${name}: can't be read (${e.message})`)
  }
}
const mean = (style, k) => (sums[style][k] ?? 0) / Math.max(1, counts[style])
const fmt = (k, v) =>
  k === 'aboveComfort' || k === 'freeMoves' ? `${(v * 100).toFixed(0)} %` : v.toFixed(2)
console.log(`${files.length} files with named hands; ${counts.rolling} hands; mean per hand:`)
console.log(`${''.padEnd(22)}${'By bar'.padStart(10)}${'Rolling'.padStart(10)}`)
for (const k of KEYS) {
  const a = k === 'freeMoves' ? '–' : fmt(k, mean('byBar', k))
  console.log(`${k.padEnd(22)}${a.padStart(10)}${fmt(k, mean('rolling', k)).padStart(10)}`)
}
console.log(
  `likely wrong hand: ${wrong} notes of ${notesTotal} (${((wrong / Math.max(1, notesTotal)) * 100).toFixed(2)} %)`,
)
console.log(
  `marked overlaps: ${overlaps} in all; planner ${ms.toFixed(0)} ms in all, ${(ms / Math.max(1, files.length)).toFixed(0)} ms a file`,
)
const json = option('json')
if (json !== null) writeFileSync(json, JSON.stringify({ settings: S, files }, null, 1))
