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
  (
    await runnerImport(path, {
      configFile: false,
      root,
      logLevel: 'error',
      resolve: { alias: { '@': `${root}src` } },
    })
  ).module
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
const { outlineSpans } = await load('/src/core/cages/rolling/outlineSpans.ts')
const { outlineMoves } = await load('/src/core/cages/rolling/outlineMoves.ts')
const { notesOutsideCage } = await load('/src/core/cages/rolling/notesOutsideCage.ts')
const { outlineOverlaps } = await load('/src/core/cages/rolling/outlineOverlaps.ts')
const { chaseMoves } = await load('/src/core/cages/rolling/chaseMoves.ts')
const { edgeAt } = await load('/src/core/cages/rolling/edgeAt.ts')
const { rollingCageQuads } = await load('/src/engine/model/rollingCageQuads.ts')
const { rollingBorderFaults } = await load('/src/engine/model/rollingBorderFaults.ts')
const { KEYBOARD } = await load('/src/engine/model/KEYBOARD.ts')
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
/** Moves as spans, for the containment check: a note may be inside a ribbon. */
const ribbons = (moves) =>
  moves
    .filter((m) => m.end > m.start)
    .map((m) => ({
      lo: m.from.lo,
      hi: m.from.hi,
      toLo: m.to.lo,
      toHi: m.to.hi,
      start: m.start,
      end: m.end,
    }))
/**
 * Sides where the two hands' drawn cages touch (the same x within half a black key) without
 * both borders inset (review round 6, as rollingCageQuads.spec checks).
 */
function bare(rolling, beat) {
  const of = (hand) => rollingCageQuads(rolling, hand, beat).filter((q) => q.kind === 'cage')
  const at = (q, t, side) => {
    const f = (t - q.startTick) / (q.endTick - q.startTick)
    return side === 0 ? q.x0 + (q.x0End - q.x0) * f : q.x1 + (q.x1End - q.x1) * f
  }
  const near = KEYBOARD.blackWidth / 2 + 1e-6
  const lefts = of('left').sort((a, b) => a.startTick - b.startTick)
  let count = 0
  for (const r of of('right')) {
    for (const l of lefts) {
      if (l.startTick >= r.endTick) break
      const from = Math.max(r.startTick, l.startTick)
      const to = Math.min(r.endTick, l.endTick)
      if (to <= from) continue
      const m = (from + to) / 2
      if (Math.abs(at(r, m, 0) - at(l, m, 1)) <= near && (r.inset?.[0] !== 1 || l.inset?.[1] !== 1))
        count++
      if (Math.abs(at(l, m, 0) - at(r, m, 1)) <= near && (l.inset?.[0] !== 1 || r.inset?.[1] !== 1))
        count++
    }
  }
  return count
}

const sums = { byBar: {}, rolling: {}, simplified: {} }
const counts = { byBar: 0, rolling: 0, simplified: 0 }
const outside = { rolling: 0, simplified: 0 }
const outsideFiles = { rolling: [], simplified: [] }
const files = []
let overlaps = 0
/** Key-beats both outlines cover, by kind (review round 5: only shared should remain). */
const keyBeats = { shared: 0, crossing: 0, other: 0 }
let chases = 0
let moveCount = 0
/** Outline beats wider than the stretch: forced by notes sounding together, in a glide, other. */
const wider = { forced: 0, glide: 0, other: 0 }
let outlineBeats = 0
/** Review round 6: time with no cage and no ribbon between a hand's outlines (beats). */
let gapBeats = 0
/** Corners where an outline is under one key wide, or off a whole key. */
let narrow = 0
let fractional = 0
/** Border faults of the drawn outlines by kind, and touching sides without both borders. */
const faults = { missing: 0, extra: 0, split: 0, narrow: 0 }
let bareTouches = 0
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
    const letGoAt = new Map(rolling.pedalHolds.map((h) => [h.id, h.from]))
    const byHand = { right: [], left: [] }
    for (const n of song.notes) {
      const hand = handOf(n)
      if (hand !== null) byHand[hand].push(n)
    }
    const beatOf = (t) =>
      barMap.ticksPerBeat(Math.max(barMap.firstBar, barMap.tickToPosition(t).bar))
    const barOf = (t) => {
      const b = Math.max(barMap.firstBar, barMap.tickToPosition(t).bar)
      return barMap.barEndTick(b) - barMap.barStartTick(b)
    }
    const kb = outlineOverlaps(
      rolling.outlines,
      byHand,
      (n) => letGoAt.get(n.id) ?? Infinity,
      beatOf,
    ).keyBeats
    for (const k of Object.keys(keyBeats)) keyBeats[k] += kb[k]
    const chased = chaseMoves(rolling.moves, byHand, barOf, S.maxStretch)
    chases += chased
    moveCount += rolling.moves.length
    // The octave ceiling: outline time wider than the maximum stretch, in beats, by cause.
    for (const o of rolling.outlines) {
      for (const s of outlineSpans(o)) {
        const beats = (s.end - s.start) / beatOf(s.start)
        outlineBeats += beats
        if (Math.max(s.hi - s.lo, (s.toHi ?? s.hi) - (s.toLo ?? s.lo)) <= S.maxStretch) continue
        const sounding = byHand[o.hand]
          .filter(
            (n) =>
              n.startTick < s.end && Math.min(n.endTick, letGoAt.get(n.id) ?? Infinity) > s.start,
          )
          .map((n) => n.midi)
        const glide = rolling.positions.some(
          (p) => p.hand === o.hand && p.toLo !== undefined && p.start < s.end && p.end > s.start,
        )
        const cause =
          sounding.length > 0 && Math.max(...sounding) - Math.min(...sounding) > S.maxStretch
            ? 'forced'
            : glide
              ? 'glide'
              : 'other'
        wider[cause] += beats
      }
    }
    // Review round 6: no gaps, every piece at least a key, borders closed and both shown.
    for (const hand of ['right', 'left']) {
      const mine = rolling.outlines.filter((o) => o.hand === hand).sort((a, b) => a.start - b.start)
      for (let i = 1; i < mine.length; i++) {
        const a = mine[i - 1]
        const b = mine[i]
        const ribbon = rolling.moves.some(
          (m) => m.hand === hand && m.start === a.end && m.end === b.start,
        )
        if (b.start > a.end && !ribbon) gapBeats += (b.start - a.end) / beatOf(a.end)
      }
      for (const o of mine) {
        fractional += [...o.lo, ...o.hi].filter((p) => !Number.isInteger(p.key)).length
        for (const t of [...o.lo, ...o.hi].map((p) => p.tick)) {
          for (const after of [false, true]) {
            if (edgeAt(o.hi, t, after) < edgeAt(o.lo, t, after)) narrow++
          }
        }
      }
      const quads = rollingCageQuads(rolling, hand, beatOf)
      for (const f of rollingBorderFaults(quads, KEYBOARD.blackWidth)) faults[f.kind]++
    }
    bareTouches += bare(rolling, beatOf)
    const row = {
      name,
      ms: Math.round(took),
      overlaps: rolling.overlaps.length,
      likelyWrongHand: rolling.likelyWrongHand.length,
      keyBeats: kb,
      chaseMoves: chased,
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
      const handMoves = rolling.moves.filter((m) => m.hand === hand)
      const outlined = rolling.outlines.filter((o) => o.hand === hand).flatMap(outlineSpans)
      const c = cageStats(outlined, handMoves, barMap, S.comfortSpan)
      row[hand] = { byBar: a, rolling: b, simplified: c }
      for (const k of KEYS) {
        if (a[k] !== null) sums.byBar[k] = (sums.byBar[k] ?? 0) + a[k]
        sums.rolling[k] = (sums.rolling[k] ?? 0) + b[k]
        sums.simplified[k] = (sums.simplified[k] ?? 0) + c[k]
      }
      counts.byBar++
      counts.rolling++
      counts.simplified++
      // The hard rule: every note inside its hand's drawn cage until the hand lets go.
      const letGo = new Map(rolling.pedalHolds.map((h) => [h.id, h.from]))
      const until = (n) => letGo.get(n.id) ?? Infinity
      const mine = song.notes.filter((n) => handOf(n) === hand)
      const simplifiedMoves = outlineMoves(rolling.outlines, handMoves)
      for (const [style, spans, ms] of [
        ['rolling', positions, handMoves],
        ['simplified', outlined, simplifiedMoves],
      ]) {
        const out = notesOutsideCage(mine, [...spans, ...ribbons(ms)], until)
        outside[style] += out.length
        row[hand][`${style}Outside`] = out.map((n) => n.id)
        if (out.length > 0) outsideFiles[style].push(`${name} ${hand} ${out.length}`)
      }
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
console.log(
  `${''.padEnd(22)}${'By bar'.padStart(10)}${'Rolling'.padStart(10)}${'Simplified'.padStart(12)}`,
)
for (const k of KEYS) {
  const a = k === 'freeMoves' ? '–' : fmt(k, mean('byBar', k))
  console.log(
    `${k.padEnd(22)}${a.padStart(10)}${fmt(k, mean('rolling', k)).padStart(10)}${fmt(k, mean('simplified', k)).padStart(12)}`,
  )
}
console.log(
  `notes outside their cage: Rolling ${outside.rolling}, simplified ${outside.simplified}`,
)
for (const style of ['rolling', 'simplified']) {
  for (const line of outsideFiles[style].slice(0, 8)) console.log(`  ${style}: ${line}`)
}
console.log(
  `likely wrong hand: ${wrong} notes of ${notesTotal} (${((wrong / Math.max(1, notesTotal)) * 100).toFixed(2)} %)`,
)
console.log(
  `marked overlaps: ${overlaps} in all; planner ${ms.toFixed(0)} ms in all, ${(ms / Math.max(1, files.length)).toFixed(0)} ms a file`,
)
const r1 = (v) => v.toFixed(1)
console.log(
  `key-beats both outlines cover: shared ${r1(keyBeats.shared)}, crossing ${r1(keyBeats.crossing)}, other ${r1(keyBeats.other)}`,
)
console.log(`chase moves: ${chases} of ${moveCount} moves`)
console.log(
  `outline time wider than ${S.maxStretch}: ${r1(wider.forced + wider.glide + wider.other)} of ${r1(outlineBeats)} beats (notes sounding together ${r1(wider.forced)}, glides ${r1(wider.glide)}, other ${r1(wider.other)})`,
)
console.log(
  `gap time between a hand's cages: ${r1(gapBeats)} beats; corners under one key wide: ${narrow}, off a whole key: ${fractional}`,
)
console.log(
  `drawn borders: missing ${faults.missing}, extra ${faults.extra}, pieces under one key ${faults.narrow}; touching sides without both borders ${bareTouches}; outlines split into closed pieces (allowed) ${faults.split}`,
)
const json = option('json')
if (json !== null) writeFileSync(json, JSON.stringify({ settings: S, files }, null, 1))
