import type { LoopRange } from '../transport/LoopRange'
import type { AnalysisRules } from './AnalysisRules'
import { applyPassageFilter } from './applyPassageFilter'
import type { AnalysisNote, AnalysisSong } from './AnalysisSong'
import { causeOfSpread } from './causeOfSpread'
import { chordSpreads } from './chordSpreads'
import type { ComparedSession } from './ComparedSession'
import { ENOUGH } from './ENOUGH'
import { groupValues } from './groupValues'
import { handsTogether } from './handsTogether'
import { holdsAt } from './holdsAt'
import type { Lens } from './Lens'
import { localTempos } from './localTempos'
import type { LoopAnalysis } from './LoopAnalysis'
import type { LoopFigures } from './LoopFigures'
import { loopValues } from './loopValues'
import { loudnessAgainstSong } from './loudnessAgainstSong'
import { loudnessParts } from './loudnessParts'
import { measureLoudness } from './measureLoudness'
import type { MeasureValues } from './MeasureValues'
import { measureBars } from './measureBars'
import { measureGroup } from './measureGroup'
import { measureLoop } from './measureLoop'
import { measureNotes } from './measureNotes'
import type { Passage } from './Passage'
import type { PassageFilter } from './PassageFilter'
import { passageGeometry } from './passageGeometry'
import type { PassageReport } from './PassageReport'
import type { PassageSession } from './PassageSession'
import { quantile } from './quantile'
import { releaseBandMs } from './releaseBandMs'
import { REPORT } from './REPORT'
import type { ReportCell } from './ReportCell'
import type { ReportNote } from './ReportNote'
import type { ReportSession } from './ReportSession'
import { sessionTempos } from './sessionTempos'
import type { TempoGroup } from './TempoGroup'
import { writtenNotes } from './writtenNotes'

const NOTHING: MeasureValues = {
  attack: null,
  attackSpread: null,
  release: null,
  releaseSpread: null,
  tempoVariation: null,
  tempoDrift: null,
  loudness: null,
  loudnessSpread: null,
  loudnessRight: null,
  loudnessLeft: null,
  together: null,
  togetherSpread: null,
  chords: null,
  pedalChanges: null,
  pedalUpMs: null,
}

interface Kept {
  readonly loop: LoopAnalysis
  readonly figures: LoopFigures
  readonly session: number
  readonly at: number
}

interface Context {
  readonly song: AnalysisSong
  readonly rules: AnalysisRules
  readonly holdLimitMs: number
  readonly handsKnown: boolean
}

/**
 * The passage page's figures, from the passage's sessions: for the session, tempo and comparison
 * the filter asks for (milestone 19).
 */
export function reportPassage(
  key: string,
  passage: Passage,
  sessions: readonly PassageSession[],
  asked: PassageFilter,
  { song, rules, holdLimitMs, handsKnown }: Context,
): PassageReport {
  const range: LoopRange = passage.loop ?? {
    startBar: song.barMap.firstBar,
    endBar: song.barMap.barCount,
  }
  const { bars, xOf } = passageGeometry(song, range)
  const filter = applyPassageFilter(sessions, asked)
  const all: Kept[] = sessions.flatMap((s, session) =>
    s.loops.flatMap(({ loop, at }) =>
      loop === null ? [] : [{ loop, figures: measureLoop(loop, song, rules), session, at }],
    ),
  )
  const reportSessions = sessions.map((s, i) =>
    reportSession(
      s,
      all.filter((k) => k.session === i),
    ),
  )

  // The chart: the primary session and the comparison, both at the chosen tempo only.
  const compared = new Set(filter.compared)
  const atTempo = all.filter((k) => k.loop.tempoPercent === filter.tempoPercent)
  const own = atTempo.filter((k) => k.session === filter.primary)
  const earlier = atTempo.filter((k) => compared.has(k.session))
  const loops = own.map((k) => k.loop)
  const earlierLoops = earlier.map((k) => k.loop)
  const isPrimary = new Set(loops)
  // Below it: both at every tempo.
  const inRange = all.filter((k) => k.session === filter.primary || compared.has(k.session))

  const noteAt = (index: number) => song.notes[index] as AnalysisNote
  const written = writtenNotes(song, range, passage.hands)
  const notes: ReportNote[] = written.map((index) => {
    const note = noteAt(index)
    const x = xOf(note.startSec)
    return {
      index,
      midi: note.midi,
      hand: note.hand,
      bar: note.bar,
      x,
      length: Math.max(0.05, xOf(note.endSec) - x),
      barStart: note.beat < 1 + 1e-3,
      bandMs: releaseBandMs(note, filter.tempoPercent ?? 100, rules),
    }
  })

  // The primary session is drawn in full; of the comparison the newest loops through each bar, as
  // older ones would only run together.
  const throughBar = new Map<number, number>()
  const openBars = new Map<LoopAnalysis, ReadonlySet<number>>()
  for (const loop of [...earlierLoops].reverse()) {
    const open = new Set<number>()
    for (let bar = loop.startBar; bar <= loop.endBar; bar++) {
      const count = (throughBar.get(bar) ?? 0) + 1
      throughBar.set(bar, count)
      if (count <= REPORT.dotLoops) open.add(bar)
    }
    if (open.size > 0) openBars.set(loop, open)
  }
  /** Oldest first, the primary session's last: on top of the others. */
  const drawn = [...earlierLoops.filter((l) => openBars.has(l)), ...loops]
  /** For rows from the top down: the primary session's first, the newest of each on top. */
  const inRows = [...[...loops].reverse(), ...earlierLoops.filter((l) => openBars.has(l)).reverse()]

  const press = {
    note: [] as number[],
    attack: [] as number[],
    release: [] as (number | null)[],
    releaseKind: [] as (0 | 1 | 2 | 3 | null)[],
    velocity: [] as number[],
    primary: [] as (0 | 1)[],
  }
  for (const loop of drawn) {
    const open = openBars.get(loop)
    loop.notes.forEach((index, i) => {
      const note = noteAt(index)
      if (open !== undefined && !open.has(note.bar)) return
      const release = loop.release[i] ?? null
      const band = releaseBandMs(note, loop.tempoPercent, rules)
      press.note.push(index)
      press.attack.push(loop.attack[i] as number)
      press.release.push(release)
      press.releaseKind.push(
        release === null
          ? null
          : Math.abs(release) <= band
            ? 0
            : release > 0
              ? 3
              : loop.pedalled[i] === 1
                ? 2
                : 1,
      )
      press.velocity.push(loop.velocity[i] as number)
      press.primary.push(isPrimary.has(loop) ? 1 : 0)
    })
  }

  const middleTempo = (of: readonly LoopAnalysis[]) => {
    const byPlace = new Map<number, number[]>()
    for (const loop of of) {
      for (const t of localTempos(loop, song)) {
        const x = (xOf(t.fromSec) + xOf(t.toSec)) / 2
        const list = byPlace.get(x)
        if (list === undefined) byPlace.set(x, [t.percent])
        else list.push(t.percent)
      }
    }
    const middle = [...byPlace]
      .filter(([, values]) => values.length >= ENOUGH.loops)
      .sort((a, b) => a[0] - b[0])
    return { x: middle.map(([x]) => x), percent: middle.map(([, values]) => quantile(values, 0.5)) }
  }

  const together = drawn.flatMap((loop) =>
    handsTogether(loop, song).map((t) => ({ ...t, primary: isPrimary.has(loop) })),
  )
  const pedalUnit = (loop: LoopAnalysis) => loop.tempoPercent / 100_000
  const pedal = inRows.map((loop) => {
    const primary = isPrimary.has(loop)
    const start = xOf(secAtBar(song, loop.startBar))
    const end = xOf(secAtBar(song, loop.endBar + 1))
    const { ups, upMs, downShare } = loop.pedal
    if (ups.length === 0) {
      return { down: downShare > 0.5 ? [[start, end] as const] : [], ups: [], primary }
    }
    const down: (readonly [number, number])[] = []
    let from = start
    ups.forEach((sec, i) => {
      const x = xOf(sec)
      if (x > from) down.push([from, x])
      const ms = upMs[i]
      from = ms === null || ms === undefined ? end : xOf(sec + ms * pedalUnit(loop))
    })
    if (from < end) down.push([from, end])
    return { down, ups: ups.map(xOf), primary }
  })

  // Of all the practice, so that the filter doesn't change which chord it is.
  const chordsOf = new Map(all.map((k) => [k.loop, chordSpreads(k.loop, song)]))
  const chords = [...chordsOf.values()].flat()
  const bySec = new Map<number, number>()
  for (const { sec } of chords) bySec.set(sec, (bySec.get(sec) ?? 0) + 1)
  const [often] = [...bySec].sort((a, b) => b[1] - a[1])
  const chordAt = (sec: number) => {
    const order = [...(chords.find((c) => c.sec === sec)?.notes ?? [])]
      .map((n) => n.note)
      .sort((a, b) => noteAt(a).midi - noteAt(b).midi)
    return {
      x: xOf(sec),
      midi: order.map((n) => noteAt(n).midi),
      rows: inRows.flatMap((loop) =>
        (chordsOf.get(loop) ?? [])
          .filter((c) => c.sec === sec)
          .map((c) => ({
            ms: order.map((n) => c.notes.find((q) => q.note === n)?.afterMs ?? 0),
            primary: isPrimary.has(loop),
          })),
      ),
    }
  }

  const lenses: Lens[] = ['attack', 'release', 'tempo', 'pedal', 'loudness']
  if (passage.hands === 'both') lenses.push('together')
  if (chords.length > 0) lenses.push('chords')

  // At the chosen tempo, session by session.
  const sessionAt = (i: number): readonly ComparedSession[] => {
    const { loops: count, values } = groupOf(atTempo.filter((k) => k.session === i))
    return count < ENOUGH.loops ? [] : [{ at: sessions[i]?.at ?? 0, values }]
  }
  const before = sessions.slice(0, filter.primary).flatMap((_, i) => sessionAt(i))
  const [primarySession = null] = sessionAt(filter.primary)
  const spreadOf = (s: ComparedSession) => s.values.attackSpread ?? Infinity
  const best = before
    .filter((s) => s.values.attackSpread !== null)
    .reduce<ComparedSession | null>(
      (a, b) => (a === null || spreadOf(b) < spreadOf(a) ? b : a),
      null,
    )

  const figuresOf = (of: readonly LoopAnalysis[]) => ({
    bars: measureBars(of, song, range, passage.hands, rules),
    notes: measureNotes(of, song, range, passage.hands, rules),
  })
  const figures = figuresOf(loops)
  const earlierFigures =
    earlier.length < ENOUGH.loops ? { bars: [], notes: [] } : figuresOf(earlierLoops)
  const sideOf = ({ bars, notes }: typeof figures) => ({
    bars: bars.filter((b) => b.hand === null),
    notes,
  })

  const steadiness = (own: readonly Kept[]) =>
    own.flatMap((k) =>
      k.figures.attack === null
        ? []
        : [{ tempoPercent: k.loop.tempoPercent, spread: k.figures.attack.spread }],
    )
  const holds = holdsAt(steadiness(inRange), holdLimitMs)
  const holdsOverTime: { at: number; tempoPercent: number }[] = []
  const lastAt = inRange[inRange.length - 1]?.at ?? 0
  const weeksBack = Math.ceil((lastAt - (inRange[0]?.at ?? 0)) / REPORT.weekMs)
  for (let w = weeksBack; w >= 0; w--) {
    const to = lastAt - w * REPORT.weekMs
    const from = to - REPORT.holdSpanWeeks * REPORT.weekMs
    const held = holdsAt(
      steadiness(inRange.filter((k) => k.at <= to && k.at > from)),
      holdLimitMs,
    ).at
    if (held !== null) holdsOverTime.push({ at: to, tempoPercent: held })
  }
  const weeks = new Set(inRange.map((k) => Math.floor((lastAt - k.at) / REPORT.weekMs))).size

  const hands = new Set(written.map((index) => noteAt(index).hand))
  const primaryGroup = groupOf(own)

  return {
    key,
    passage,
    phrases: passage.loop === null,
    bookmarkId: null,
    bars,
    notes,
    lenses,
    sessions: reportSessions,
    filter,
    primary: {
      ...primaryGroup,
      cause: own.length < ENOUGH.loops ? null : causeOfSpread(loops, song, holdLimitMs),
    },
    before: groupOf(earlier),
    notDrawn: earlierLoops.filter((l) => !openBars.has(l)).length,
    barFigures: figures.bars,
    noteFigures: figures.notes,
    presses: press,
    tempo: {
      loops: drawn.map((loop) => {
        const local = localTempos(loop, song)
        return {
          x: local.map((t) => (xOf(t.fromSec) + xOf(t.toSec)) / 2),
          percent: local.map((t) => t.percent),
          primary: isPrimary.has(loop),
        }
      }),
      middle: middleTempo(loops),
      before: middleTempo(earlierLoops),
    },
    loudness: measureLoudness(
      { loops, bars: figures.bars },
      { loops: earlierLoops, bars: earlierFigures.bars },
      drawn,
      song,
      passage.hands,
      loudnessParts(passage.hands, handsKnown, hands),
    ),
    together: {
      x: together.map((t) => xOf(t.sec)),
      ms: together.map((t) => t.leftAfterMs),
      primary: together.map((t) => t.primary),
    },
    pedal,
    chord: often === undefined ? null : chordAt(often[0]),
    pedalMarks: song.pedalUps.length > 0,
    loudnessShape: all.some(({ loop }) => loudnessAgainstSong(loop, song) !== null),
    loops: inRange.map((k) => ({
      at: k.at,
      session: k.session,
      tempoPercent: k.loop.tempoPercent,
      values: loopValues(k.figures),
    })),
    compare: { primary: primarySession, before: before[before.length - 1] ?? null, best },
    overSessions: [...filter.compared, filter.primary].flatMap(sessionAt),
    periods:
      own.length < ENOUGH.loops || earlier.length < ENOUGH.loops
        ? null
        : { before: sideOf(earlierFigures), after: sideOf(figures) },
    holds: { limitMs: holdLimitMs, ...holds },
    holdsOverTime,
    weeks,
  }
}

function secAtBar(song: AnalysisSong, bar: number): number {
  return song.tempoMap.tickToSeconds(song.barMap.barStartTick(bar))
}

/** The measured times through as one: the middle one's figures, if there are enough. */
function groupOf(kept: readonly Kept[]): TempoGroup {
  const group = kept.length < ENOUGH.loops ? null : measureGroup(kept.map((k) => k.figures))
  return { loops: kept.length, values: group === null ? NOTHING : groupValues(group) }
}

/** A session as the page lists it. */
function reportSession(session: PassageSession, kept: readonly Kept[]): ReportSession {
  const { at, loops } = session
  return {
    at,
    tempi: sessionTempos(session),
    kept: kept.length,
    below: loops.filter((l) => l.result === 'below').length,
    unclear: loops.filter((l) => l.result === 'unclear').length,
    cells: loops.map(({ loop, ...time }): ReportCell => {
      const { at, takeId, pass, startBar, tempoPercent, result } = time
      const place = { at, takeId, pass, startBar, tempoPercent }
      if (result !== 'measured') return { ...place, result }
      const figures = kept.find((k) => k.loop === loop)?.figures
      const tempo = figures?.tempo ?? null
      return {
        ...place,
        result,
        spread: figures?.attack?.spread ?? null,
        tempo: tempo && {
          startMs: tempo.startMs,
          endMs: tempo.endMs,
          drift: tempo.drift,
          caughtUp: tempo.caughtUp,
          limitMs: tempo.limitMs,
          step: tempo.step,
        },
      }
    }),
  }
}
