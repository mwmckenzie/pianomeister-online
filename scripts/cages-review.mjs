// npm run cages:review -- [--local=<folder>] [--widest=<n>] [--debug] [<file>:<from>-<to> ...]
// The milestone 11.5 review sheet: passages drawn top-down, By bar against Rolling, with each
// hand's stats, through the app's own code (MIDI import, hands, both cage styles). No WebGL.
//   - the bundled songs and fixtures below are always in it;
//   - `<file>:<from>-<to>` adds bars of a local file (resolved against --local);
//   - `--widest=<n>` adds the n files of --local with the widest By-bar cages (files with
//     right/left track names only: their hands are known for certain).
//   - `--debug` adds the planner's pieces as they are (the detailed Rolling column): they break
//     the hard rule, so they're for debugging only (review round 4).
// Writes test-results/cages-review/index.html; with --docs also one SVG per bundled or fixture
// passage to docs/milestones/m11-5/review/. Local passages are never written outside
// test-results: never commit them. Not part of `npm run check`.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, isAbsolute, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runnerImport } from 'vite'

const root = fileURLToPath(new URL('..', import.meta.url))
const args = process.argv.slice(2)
const option = (name) =>
  args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? null
const local = option('local')
const widest = Number(option('widest') ?? 0)
const docs = args.includes('--docs')
const debug = args.includes('--debug')
const load = async (path) =>
  (await runnerImport(path, { configFile: false, root, logLevel: 'error' })).module

const { parseMidi } = await load('/src/core/song/parseMidi.ts')
const { readMidiFile } = await load('/src/core/midi/readMidiFile.ts')
const { extractNotes } = await load('/src/core/hands/extractNotes.ts')
const { computeVoiceStats } = await load('/src/core/hands/computeVoiceStats.ts')
const { detectSongHands } = await load('/src/core/hands/detectSongHands.ts')
const { assignmentHandOf } = await load('/src/core/hands/assignmentHandOf.ts')
const { SPLIT_ALGORITHMS } = await load('/src/core/hands/SPLIT_ALGORITHMS.ts')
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
const { OUTLINE_RULES } = await load('/src/core/cages/rolling/OUTLINE_RULES.ts')
const { DEFAULT_ROLLING_SETTINGS } = await load(
  '/src/core/cages/rolling/DEFAULT_ROLLING_SETTINGS.ts',
)

const SETTINGS = DEFAULT_ROLLING_SETTINGS
/** The repo's passages (bars inclusive). */
const BUILT_IN = [
  {
    id: 'mockup',
    file: 'test-fixtures/midi/rolling-demo.mid',
    bars: [1, 3],
    why: 'The mockup’s passage: early ribbon, one move not two, L waits for R',
  },
  {
    id: 'minuet-a',
    file: 'test-fixtures/midi/minuet-in-g.mid',
    bars: [1, 16],
    why: 'A melody mostly within a fifth',
  },
  {
    id: 'minuet-b',
    file: 'test-fixtures/midi/minuet-in-g.mid',
    bars: [17, 32],
    why: 'Runs leaving a fifth: moves, ideally in free time',
  },
  {
    id: 'canon-ground',
    file: 'public/songs/canon-in-d.mid',
    bars: [1, 12],
    why: 'The ground bass: octave leaps',
  },
  {
    id: 'canon-fast',
    file: 'public/songs/canon-in-d.mid',
    bars: [45, 56],
    why: 'Fast right-hand runs over more than an octave',
  },
  {
    id: 'invention',
    file: 'test-fixtures/midi/invention-1.mid',
    bars: [1, 8],
    why: 'Two voices close together: overlaps and the delay rule',
  },
  {
    id: 'cages-demo',
    file: 'test-fixtures/midi/cages-demo.mid',
    bars: [1, 14],
    why: 'Milestone 10’s fixture: a mid-bar shift',
  },
  {
    id: 'dense',
    file: 'test-fixtures/midi/dense-short.mid',
    bars: [1, 12],
    why: 'Wide chords: stretched states',
  },
]

/** Hands from right/left track names (a file's truth), or null. */
function namedHands(bytes) {
  const file = readMidiFile(bytes)
  const byTrack = new Map()
  for (const { track, trackName } of computeVoiceStats(file, extractNotes(file))) {
    if (/right|rechts/i.test(trackName)) byTrack.set(track, 'right')
    else if (/left|links/i.test(trackName)) byTrack.set(track, 'left')
  }
  if (new Set(byTrack.values()).size < 2) return null
  return (note) => byTrack.get(note.track) ?? null
}

/** A song with its hands, maps and both cage styles. */
function prepare(path) {
  const bytes = new Uint8Array(readFileSync(path))
  const song = parseMidi(bytes, { fileName: basename(path) })
  const named = namedHands(bytes)
  const handOf =
    named ??
    assignmentHandOf(song.noteIds, detectSongHands(bytes, SPLIT_ALGORITHMS[0].id).resolved.hands) ??
    (() => null)
  const tempoMap = new TempoMap(song.ppq, song.tempoEvents)
  const barMap = BarMap.fromSong(song, null)
  const started = performance.now()
  const rolling = planRollingCages(song.notes, handOf, { tempoMap, barMap }, SETTINGS)
  const ms = performance.now() - started
  const byBar = computeHandCages(song.notes, barMap, handOf)
  return {
    song,
    handOf,
    barMap,
    rolling,
    byBar,
    ms,
    hands: named === null ? 'detected' : 'track names',
  }
}

const COLOR = { right: '#6FA8FF', left: '#F0A35E' }
const KEY_W = 9
const BEAT_H = 22
/** Ids for the outlines' clip paths, unique on the sheet. */
const soft = { count: 0 }

/** One style's drawing of a passage: time up, keys across. */
function drawing(p, from, to, lowKey, highKey, style) {
  const { song, handOf, barMap } = p
  const t0 = barMap.barStartTick(from)
  const t1 = barMap.barEndTick(to)
  const tpb = barMap.ticksPerBeat(from)
  const width = (highKey - lowKey + 1) * KEY_W
  const height = Math.round(((t1 - t0) / tpb) * BEAT_H)
  const x = (midi) => (midi - lowKey) * KEY_W
  const y = (tick) => height - ((Math.min(Math.max(tick, t0), t1) - t0) / tpb) * BEAT_H
  const out = []
  // Bars and beats.
  for (let bar = from; bar <= to; bar++) {
    const ty = y(barMap.barStartTick(bar))
    out.push(
      `<line x1="0" y1="${ty}" x2="${width}" y2="${ty}" stroke="#fff" stroke-opacity="0.18"/>`,
    )
    out.push(`<text x="3" y="${ty - 3}" font-size="9" fill="#6F7A96">${bar}</text>`)
  }
  // Cages.
  const clip = (s, e) => e > t0 && s < t1
  if (style === 'byBar') {
    for (const hand of ['right', 'left']) {
      for (const c of p.byBar[hand]) {
        if (!clip(c.startTick, c.endTick)) continue
        const op = c.carried ? 0.05 : 0.1
        out.push(
          `<rect x="${x(c.low)}" y="${y(c.endTick)}" width="${(c.high - c.low + 1) * KEY_W}" height="${y(c.startTick) - y(c.endTick)}" rx="3" fill="${COLOR[hand]}" fill-opacity="${op}" stroke="${COLOR[hand]}" stroke-width="1.5" stroke-opacity="${c.carried ? 0.5 : 1}"/>`,
        )
      }
    }
  } else if (style === 'simplified') {
    const r = p.rolling
    const ribbon = (m) => {
      const { start, end } = m
      const pts = [
        [x(m.from.lo), y(start)],
        [x(m.from.hi + 1), y(start)],
        [x(m.to.hi + 1), y(end)],
        [x(m.to.lo), y(end)],
      ]
      return `<polygon points="${pts.map((q) => q.join(',')).join(' ')}" fill="${COLOR[m.hand]}" fill-opacity="0.18" stroke="${COLOR[m.hand]}" stroke-width="1" stroke-dasharray="3 3"/>`
    }
    // A move with less free time than a ribbon needs has none: the outlines meet.
    for (const m of outlineMoves(r.outlines, r.moves)) {
      if (m.end - m.start < tpb * OUTLINE_RULES.minRibbonBeats) continue
      if (clip(m.start, m.end)) out.push(ribbon(m))
    }
    for (const o of r.outlines) {
      if (!clip(o.start, o.end)) continue
      // The reached part: the whole outline in the lighter fill.
      const pts = [
        ...o.lo.map((q) => [x(q.key), y(q.tick)]),
        ...[...o.hi].reverse().map((q) => [x(q.key + 1), y(q.tick)]),
      ]
      out.push(
        `<polygon points="${pts.map((q) => q.join(',')).join(' ')}" fill="${COLOR[o.hand]}" fill-opacity="0.08"/>`,
      )
      // The comfortable part: a soft tint with no edge of its own, kept inside the outline, so
      // the outline is the only line (review round 4).
      const id = `o${(soft.count += 1)}`
      out.push(
        `<clipPath id="${id}"><polygon points="${pts.map((q) => q.join(',')).join(' ')}"/></clipPath><g clip-path="url(#${id})"><g filter="url(#soft)">`,
      )
      for (const c of r.positions) {
        if (c.hand !== o.hand || c.start < o.start || c.end > o.end || !clip(c.start, c.end))
          continue
        const q = [
          [x(c.lo), y(c.start)],
          [x(c.hi + 1), y(c.start)],
          [x((c.toHi ?? c.hi) + 1), y(c.end)],
          [x(c.toLo ?? c.lo), y(c.end)],
        ]
        out.push(
          `<polygon points="${q.map((v) => v.join(',')).join(' ')}" fill="${COLOR[c.hand]}" fill-opacity="0.09"/>`,
        )
      }
      for (const rest of r.rests) {
        if (rest.hand !== o.hand || rest.start < o.start || rest.end > o.end) continue
        if (!clip(rest.start, rest.end)) continue
        const c = r.positions.find(
          (q) => q.hand === rest.hand && q.start <= rest.start && q.end >= rest.end,
        )
        if (c === undefined) continue
        out.push(
          `<rect x="${x(c.lo)}" y="${y(rest.end)}" width="${(c.hi - c.lo + 1) * KEY_W}" height="${y(rest.start) - y(rest.end)}" fill="#070A14" fill-opacity="0.3"/>`,
        )
      }
      out.push('</g></g>')
      out.push(
        `<polygon points="${pts.map((q) => q.join(',')).join(' ')}" fill="none" stroke="${COLOR[o.hand]}" stroke-width="1.5" stroke-linejoin="round"/>`,
      )
    }
    for (const o of r.overlaps) {
      if (!clip(o.start, o.end)) continue
      out.push(
        `<rect x="${x(o.lo)}" y="${y(o.end)}" width="${(o.hi - o.lo + 1) * KEY_W}" height="${y(o.start) - y(o.end)}" fill="url(#hatch)"/>`,
      )
    }
  } else {
    const r = p.rolling
    for (const m of r.moves) {
      if (!clip(m.start, Math.max(m.end, m.start + tpb / 8))) continue
      const end = Math.max(m.end, m.start + tpb / 8)
      const start = m.end > m.start ? m.start : m.end - tpb / 8
      const pts = [
        [x(m.from.lo), y(start)],
        [x(m.from.hi + 1), y(start)],
        [x(m.to.hi + 1), y(end)],
        [x(m.to.lo), y(end)],
      ]
      out.push(
        `<polygon points="${pts.map((q) => q.join(',')).join(' ')}" fill="${COLOR[m.hand]}" fill-opacity="0.22" stroke="${COLOR[m.hand]}" stroke-width="1" stroke-dasharray="3 3"/>`,
      )
    }
    for (const c of r.positions) {
      if (!clip(c.start, c.end)) continue
      if (c.toLo !== undefined) {
        // A glide piece: sloped from its keys at the start to its keys at the end.
        const pts = [
          [x(c.lo), y(c.start)],
          [x(c.hi + 1), y(c.start)],
          [x(c.toHi + 1), y(c.end)],
          [x(c.toLo), y(c.end)],
        ]
        out.push(
          `<polygon points="${pts.map((q) => q.join(',')).join(' ')}" fill="${COLOR[c.hand]}" fill-opacity="0.1" stroke="${COLOR[c.hand]}" stroke-width="1.5" stroke-linejoin="round"/>`,
        )
        continue
      }
      const rect = `x="${x(c.lo)}" y="${y(c.end)}" width="${(c.hi - c.lo + 1) * KEY_W}" height="${y(c.start) - y(c.end)}"`
      out.push(
        `<rect ${rect} rx="3" fill="${COLOR[c.hand]}" fill-opacity="0.1" stroke="${COLOR[c.hand]}" stroke-width="1.5"/>`,
      )
      if (c.stretched) {
        out.push(
          `<rect x="${x(c.lo) + 3}" y="${y(c.end) + 3}" width="${(c.hi - c.lo + 1) * KEY_W - 6}" height="${Math.max(0, y(c.start) - y(c.end) - 6)}" rx="2" fill="none" stroke="${COLOR[c.hand]}" stroke-width="0.8"/>`,
        )
      }
    }
    for (const reach of r.reaches) {
      if (!clip(reach.start, reach.end)) continue
      const box = `x="${x(reach.lo)}" y="${y(reach.end)}" width="${(reach.hi - reach.lo + 1) * KEY_W}" height="${Math.max(1, y(reach.start) - y(reach.end))}"`
      out.push(
        `<rect ${box} rx="2" fill="${COLOR[reach.hand]}" fill-opacity="0.1" stroke="${COLOR[reach.hand]}" stroke-width="1" stroke-opacity="0.8"/>`,
      )
      if (reach.hi - reach.lo > SETTINGS.maxStretch) {
        out.push(
          `<rect x="${x(reach.lo) + 2}" y="${y(reach.end) + 2}" width="${(reach.hi - reach.lo + 1) * KEY_W - 4}" height="${Math.max(0, y(reach.start) - y(reach.end) - 4)}" rx="1" fill="none" stroke="${COLOR[reach.hand]}" stroke-width="0.8"/>`,
        )
      }
    }
    for (const rest of r.rests) {
      if (!clip(rest.start, rest.end)) continue
      const c = r.positions.find(
        (q) =>
          q.hand === rest.hand &&
          q.start <= rest.start &&
          q.end >= rest.end &&
          q.toLo === undefined,
      )
      if (c === undefined) continue
      out.push(
        `<rect x="${x(c.lo)}" y="${y(rest.end)}" width="${(c.hi - c.lo + 1) * KEY_W}" height="${y(rest.start) - y(rest.end)}" fill="#070A14" fill-opacity="0.45"/>`,
      )
    }
    for (const o of r.overlaps) {
      if (!clip(o.start, o.end)) continue
      out.push(
        `<rect x="${x(o.lo)}" y="${y(o.end)}" width="${(o.hi - o.lo + 1) * KEY_W}" height="${y(o.start) - y(o.end)}" fill="url(#hatch)"/>`,
      )
    }
  }
  // Notes; those likely in the wrong hand ringed in red (Rolling only: they come from its plan).
  const wrong = new Set(style === 'byBar' ? [] : p.rolling.likelyWrongHand)
  // Simplified: a note's tail after its hand lets go (held by the pedal) is drawn faint.
  const letGo = new Map(
    style === 'simplified' ? p.rolling.pedalHolds.map((h) => [h.id, h.from]) : [],
  )
  for (const n of song.notes) {
    const hand = handOf(n)
    if (hand === null || !clip(n.startTick, n.endTick)) continue
    const ring = wrong.has(n.id) ? ' stroke="#FF4D4D" stroke-width="2"' : ''
    const held = Math.min(n.endTick, letGo.get(n.id) ?? Infinity)
    if (held < n.endTick) {
      out.push(
        `<rect x="${x(n.midi) + 2.5}" y="${y(n.endTick) + 1}" width="${KEY_W - 5}" height="${Math.max(1, y(held) - y(n.endTick) - 1)}" rx="2" fill="none" stroke="${COLOR[hand]}" stroke-opacity="0.6" stroke-dasharray="2 2"/>`,
      )
    }
    out.push(
      `<rect x="${x(n.midi) + 1.5}" y="${y(held) + 1}" width="${KEY_W - 3}" height="${Math.max(2, y(n.startTick) - y(held) - 2)}" rx="2" fill="${COLOR[hand]}" fill-opacity="0.85"${ring}/>`,
    )
  }
  // Keyboard.
  const black = new Set([1, 3, 6, 8, 10])
  for (let k = lowKey; k <= highKey; k++) {
    out.push(
      `<rect x="${x(k) + 0.5}" y="${height + 2}" width="${KEY_W - 1}" height="16" rx="1" fill="${black.has(k % 12) ? '#1A2034' : '#E6E9EF'}"/>`,
    )
    if (k % 12 === 0) {
      out.push(
        `<text x="${x(k) + 1}" y="${height + 30}" font-size="8" fill="#6F7A96">C${k / 12 - 1}</text>`,
      )
    }
  }
  return {
    svg:
      `<svg width="${width}" height="${height + 34}" viewBox="0 0 ${width} ${height + 34}" xmlns="http://www.w3.org/2000/svg" style="background:#0A0F1E;border-radius:8px">` +
      `<defs><pattern id="hatch" width="6" height="6" patternTransform="rotate(45)" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#C8CEDC" fill-opacity="0.08"/><line x1="0" y1="0" x2="0" y2="6" stroke="#C8CEDC" stroke-opacity="0.55" stroke-width="2"/></pattern><filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter></defs>` +
      out.join('') +
      '</svg>',
    width,
  }
}

/** Both styles' stats per hand, inside the passage. */
function stats(p, from, to) {
  const t0 = p.barMap.barStartTick(from)
  const t1 = p.barMap.barEndTick(to)
  const cut = (s) => ({ ...s, start: Math.max(s.start, t0), end: Math.min(s.end, t1) })
  const inside = (s) => s.end > t0 && s.start < t1
  const rows = []
  for (const hand of ['right', 'left']) {
    const bars = p.byBar[hand]
      .map((c) => ({ lo: c.low, hi: c.high, start: c.startTick, end: c.endTick }))
      .filter(inside)
      .map(cut)
    const positions = drawnSpans(p.rolling, hand).filter(inside).map(cut)
    const moves = p.rolling.moves.filter((m) => m.hand === hand && m.end > t0 && m.start < t1)
    const outlined = p.rolling.outlines
      .filter((o) => o.hand === hand)
      .flatMap(outlineSpans)
      .filter(inside)
      .map(cut)
    // The hard rule, over the passage's notes and the whole drawn cage (ribbons included).
    const letGo = new Map(p.rolling.pedalHolds.map((h) => [h.id, h.from]))
    const until = (n) => letGo.get(n.id) ?? Infinity
    const mine = p.song.notes.filter(
      (n) => p.handOf(n) === hand && n.startTick < t1 && n.endTick > t0,
    )
    const ribbons = (ms) =>
      ms
        .filter((m) => m.hand === hand && m.end > m.start)
        .map((m) => ({
          lo: m.from.lo,
          hi: m.from.hi,
          toLo: m.to.lo,
          toHi: m.to.hi,
          start: m.start,
          end: m.end,
        }))
    rows.push({
      hand,
      simplified:
        outlined.length === 0 ? null : cageStats(outlined, moves, p.barMap, SETTINGS.comfortSpan),
      outside: {
        rolling: notesOutsideCage(
          mine,
          [...drawnSpans(p.rolling, hand), ...ribbons(p.rolling.moves)],
          until,
        ).length,
        simplified: notesOutsideCage(
          mine,
          [
            ...p.rolling.outlines.filter((o) => o.hand === hand).flatMap(outlineSpans),
            ...ribbons(outlineMoves(p.rolling.outlines, p.rolling.moves)),
          ],
          until,
        ).length,
      },
      byBar: bars.length === 0 ? null : cageStats(bars, null, p.barMap, SETTINGS.comfortSpan),
      rolling:
        positions.length === 0 ? null : cageStats(positions, moves, p.barMap, SETTINGS.comfortSpan),
      overlaps: p.rolling.overlaps.filter((o) => o.end > t0 && o.start < t1).length,
      wrong: p.song.notes.filter(
        (n) =>
          p.handOf(n) === hand &&
          n.startTick >= t0 &&
          n.startTick < t1 &&
          p.rolling.likelyWrongHand.includes(n.id),
      ).length,
    })
  }
  return rows
}

const pct = (v) => `${Math.round(v * 100)} %`
function statsTable(rows) {
  const cell = (s, f) => (s === null ? '–' : f(s))
  // Simplified draws the same plan: its moves, glides and timing are Rolling's.
  const detail = (td) => (debug ? td : '')
  const line = (label, f, own = true) =>
    `<tr><th>${label}</th>${rows.map((r) => `<td>${cell(r.byBar, f)}</td>${detail(`<td>${cell(r.rolling, f)}</td>`)}<td>${own ? cell(r.simplified, f) : cell(r.rolling, f)}</td>`).join('')}</tr>`
  const same = (label, f) =>
    `<tr><th>${label}</th>${rows.map((r) => `<td>–</td>${detail(`<td>${f(r)}</td>`)}<td>${f(r)}</td>`).join('')}</tr>`
  return (
    `<table><tr><th></th>${rows.map((r) => `<th colspan="${debug ? 3 : 2}">${r.hand === 'right' ? 'Right' : 'Left'} hand</th>`).join('')}</tr>` +
    `<tr><th></th>${rows.map(() => `<th>By bar</th>${detail('<th>Rolling (debug)</th>')}<th>Rolling</th>`).join('')}</tr>` +
    line('Average width', (s) => s.averageWidth.toFixed(1)) +
    line(`Time above ${SETTINGS.comfortSpan}`, (s) => pct(s.aboveComfort)) +
    line('Moves per bar', (s) => s.movesPerBar.toFixed(2), false) +
    line('Glides per bar', (s) => s.glidesPerBar.toFixed(2), false) +
    line('Longest time > 10 (beats)', (s) => s.longestStretchBeats.toFixed(1)) +
    line('Moves in free time', (s) => (s.freeMoves === null ? '–' : pct(s.freeMoves)), false) +
    same('Shared keys (hatched)', (r) => r.overlaps) +
    same('Likely wrong hand (red)', (r) => r.wrong) +
    `<tr><th>Notes outside their cage</th>${rows.map((r) => `<td>–</td>${detail(`<td>${r.outside.rolling}</td>`)}<td>${r.outside.simplified}</td>`).join('')}</tr></table>`
  )
}

/** Where both hands' cages cover a key, and moves that chase, inside the passage (round 5). */
function together(p, from, to) {
  const t0 = p.barMap.barStartTick(from)
  const t1 = p.barMap.barEndTick(to)
  const letGo = new Map(p.rolling.pedalHolds.map((h) => [h.id, h.from]))
  const byHand = { right: [], left: [] }
  for (const n of p.song.notes) {
    const hand = p.handOf(n)
    if (hand !== null) byHand[hand].push(n)
  }
  const at = (t) => Math.max(p.barMap.firstBar, p.barMap.tickToPosition(t).bar)
  const k = outlineOverlaps(
    p.rolling.outlines,
    byHand,
    (n) => letGo.get(n.id) ?? Infinity,
    (t) => p.barMap.ticksPerBeat(at(t)),
    { start: t0, end: t1 },
  ).keyBeats
  const chases = chaseMoves(
    p.rolling.moves.filter((m) => m.end >= t0 && m.end < t1),
    byHand,
    (t) => p.barMap.barEndTick(at(t)) - p.barMap.barStartTick(at(t)),
    SETTINGS.maxStretch,
  )
  const r1 = (v) => v.toFixed(1)
  return `<p class="why">Key-beats both cages cover: shared ${r1(k.shared)}, between crossing notes ${r1(k.crossing)}, other ${r1(k.other)} · chase moves ${chases}</p>`
}

/** One passage's section: the two drawings side by side, then the stats. */
function section(entry, p) {
  const [from, to] = entry.bars
  const t0 = p.barMap.barStartTick(from)
  const t1 = p.barMap.barEndTick(to)
  const pitches = p.song.notes
    .filter((n) => p.handOf(n) !== null && n.endTick > t0 && n.startTick < t1)
    .map((n) => n.midi)
  const lowKey = Math.max(21, Math.min(...pitches) - 4)
  const highKey = Math.min(108, Math.max(...pitches) + 4)
  const byBar = drawing(p, from, to, lowKey, highKey, 'byBar')
  const rolling = debug ? drawing(p, from, to, lowKey, highKey, 'rolling') : null
  const simplified = drawing(p, from, to, lowKey, highKey, 'simplified')
  return {
    html:
      `<section><h2>${entry.title}</h2><p class="why">${entry.why} · bars ${from}–${to} · hands from ${p.hands} · plan ${p.ms.toFixed(0)} ms (whole song)</p>` +
      `<div class="pair"><figure><figcaption>By bar</figcaption>${byBar.svg}</figure>${rolling === null ? '' : `<figure><figcaption>Rolling, planner pieces (debug)</figcaption>${rolling.svg}</figure>`}<figure><figcaption>Rolling</figcaption>${simplified.svg}</figure></div>` +
      statsTable(stats(p, from, to)) +
      together(p, from, to) +
      '</section>',
    svgs: { byBar: byBar.svg, rolling: rolling?.svg ?? null, simplified: simplified.svg },
  }
}

const resolveLocal = (file) => (isAbsolute(file) || local === null ? file : join(local, file))
const passages = BUILT_IN.map((b) => ({
  ...b,
  title: `${b.id} · ${basename(b.file)}`,
  path: join(root, b.file),
  local: false,
}))
for (const arg of args.filter((a) => !a.startsWith('--'))) {
  const match = /^(.*):(\d+)-(\d+)$/.exec(arg)
  if (match === null) {
    console.error(`Not <file>:<from>-<to>: ${arg}`)
    process.exit(1)
  }
  const [, file, from, to] = match
  passages.push({
    id: basename(file),
    title: basename(file),
    why: 'Local passage',
    path: resolveLocal(file),
    bars: [Number(from), Number(to)],
    local: true,
  })
}
if (widest > 0 && local !== null) {
  // The files with the widest By-bar cages, both hands, weighted by time.
  const ranked = []
  for (const name of readdirSync(local)) {
    if (!/\.midi?$/i.test(name)) continue
    try {
      const bytes = new Uint8Array(readFileSync(join(local, name)))
      const song = parseMidi(bytes, { fileName: name })
      const handOf = namedHands(bytes)
      if (handOf === null) continue
      const barMap = BarMap.fromSong(song, null)
      const cages = computeHandCages(song.notes, barMap, handOf)
      const all = [...cages.right, ...cages.left].filter((c) => !c.carried)
      const total = all.reduce((s, c) => s + (c.endTick - c.startTick), 0)
      if (total === 0) continue
      const width =
        all.reduce((s, c) => s + (c.high - c.low) * (c.endTick - c.startTick), 0) / total
      // The 8 bars where the cages are widest.
      const perBar = new Map()
      for (const c of all)
        perBar.set(c.barIndex, Math.max(perBar.get(c.barIndex) ?? 0, c.high - c.low))
      let best = 1
      let bestSum = -1
      for (const bar of perBar.keys()) {
        let sum = 0
        for (let b = bar; b < bar + 8; b++) sum += perBar.get(b) ?? 0
        if (sum > bestSum) {
          bestSum = sum
          best = bar
        }
      }
      ranked.push({ name, width, bar: best })
    } catch {
      // An unreadable file: skipped.
    }
  }
  ranked.sort((a, b) => b.width - a.width)
  for (const r of ranked.slice(0, widest)) {
    passages.push({
      id: r.name,
      title: r.name,
      why: `Widest By-bar cages of the folder (average ${r.width.toFixed(1)} semitones); its widest 8 bars`,
      path: join(local, r.name),
      bars: [r.bar, r.bar + 7],
      local: true,
    })
  }
}

const out = join(root, 'test-results', 'cages-review')
mkdirSync(out, { recursive: true })
const docsDir = join(root, 'docs', 'milestones', 'm11-5', 'review')
if (docs) mkdirSync(docsDir, { recursive: true })
const sections = []
const cache = new Map()
for (const entry of passages) {
  if (!existsSync(entry.path)) {
    console.error(`Missing: ${entry.path}`)
    continue
  }
  const p = cache.get(entry.path) ?? prepare(entry.path)
  cache.set(entry.path, p)
  const last = p.barMap.barCount
  entry.bars = [Math.min(entry.bars[0], last), Math.min(entry.bars[1], last)]
  const s = section(entry, p)
  sections.push(s.html)
  if (docs && !entry.local) {
    writeFileSync(join(docsDir, `${entry.id}-by-bar.svg`), s.svgs.byBar)
    if (s.svgs.rolling !== null)
      writeFileSync(join(docsDir, `${entry.id}-rolling.svg`), s.svgs.rolling)
    writeFileSync(join(docsDir, `${entry.id}-simplified.svg`), s.svgs.simplified)
  }
  console.log(
    `${entry.title}: bars ${entry.bars[0]}–${entry.bars[1]}, ${p.hands}, plan ${p.ms.toFixed(0)} ms`,
  )
}
writeFileSync(
  join(out, 'index.html'),
  `<!doctype html><html><head><meta charset="utf-8"><title>Rolling cages review</title><style>
body{margin:0;padding:24px;background:#05070F;color:#E8ECF6;font:13px 'Inter Tight',system-ui,sans-serif}
h1{font-size:20px;font-weight:500} h2{font-size:16px;font-weight:500;margin:28px 0 4px}
.why{color:#A7B0C6;margin:0 0 10px} .pair{display:flex;gap:24px;align-items:flex-end;flex-wrap:wrap}
figure{margin:0} figcaption{color:#A7B0C6;margin-bottom:6px}
table{border-collapse:collapse;margin-top:10px} th,td{padding:3px 10px;text-align:right;border-bottom:1px solid #1d2438}
th:first-child{text-align:left;color:#A7B0C6;font-weight:400}
</style></head><body><h1>Rolling hand cages: review sheet</h1>
<p class="why">Settings: comfortable span ${SETTINGS.comfortSpan}, maximum stretch ${SETTINGS.maxStretch}, balance ${SETTINGS.balance}, minimum width ${SETTINGS.minWidth}. Rolling: one outline per hand between moves, enclosing every note until the hand lets go; a soft tint marks the comfortable position, the rest of the outline is the reached part; a darker tint is a rest. Dashed bands are move ribbons; a hatch marks keys both hands play while their cages overlap; a move with no free time has no ribbon (the outlines meet); a dashed tail is a note held by the pedal after the hand let go; a red ring marks a note likely in the wrong hand.${debug ? ' Planner pieces (debug): the positions as planned; a thinner box is a brief reach; a double edge is a stretched position. They break the hard rule.' : ''}</p>
${sections.join('\n')}</body></html>`,
)
console.log(`\n${join(out, 'index.html')}`)
