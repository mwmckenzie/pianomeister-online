import type { LoopRange } from '../transport/LoopRange'
import type { AnalysisRules } from './AnalysisRules'
import type { AnalysisNote, AnalysisSong } from './AnalysisSong'
import { causeOfSpread } from './causeOfSpread'
import { chordSpreads } from './chordSpreads'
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
import { measureLoudness } from './measureLoudness'
import type { MeasureValues } from './MeasureValues'
import { measureBars } from './measureBars'
import { measureGroup } from './measureGroup'
import { measureLoop } from './measureLoop'
import { measureNotes } from './measureNotes'
import type { Passage } from './Passage'
import { passageGeometry } from './passageGeometry'
import type { PassageReport } from './PassageReport'
import type { PassageSession } from './PassageSession'
import type { PeriodSide } from './PeriodSide'
import { quantile } from './quantile'
import { releaseBandMs } from './releaseBandMs'
import { REPORT } from './REPORT'
import type { ReportCell } from './ReportCell'
import type { ReportLoop } from './ReportLoop'
import type { ReportNote } from './ReportNote'
import type { ReportSession } from './ReportSession'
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

/** The passage page's figures, from the passage's sessions (milestone 18). */
export function reportPassage(
  key: string,
  passage: Passage,
  sessions: readonly PassageSession[],
  song: AnalysisSong,
  rules: AnalysisRules,
  holdLimitMs: number,
  handsKnown: boolean,
): PassageReport {
  const range: LoopRange = passage.loop ?? {
    startBar: song.barMap.firstBar,
    endBar: song.barMap.barCount,
  }
  const { bars, xOf } = passageGeometry(song, range)
  const kept: Kept[] = sessions.flatMap((s, session) =>
    s.loops.flatMap(({ loop, at }) =>
      loop === null ? [] : [{ loop, figures: measureLoop(loop, song, rules), session, at }],
    ),
  )
  const loops = kept.map((k) => k.loop)
  const lastSession = sessions.length - 1

  const reportSessions: ReportSession[] = sessions.map((s, i) => {
    const own = kept.filter((k) => k.session === i)
    const group = own.length >= ENOUGH.loops ? measureGroup(own.map((k) => k.figures)) : null
    const tempi = (own.length > 0 ? own : s.loops).map((l) =>
      'figures' in l ? l.figures.tempoPercent : l.tempoPercent,
    )
    return {
      at: s.at,
      tempoPercent: quantile(tempi, 0.5),
      kept: own.length,
      below: s.loops.filter((l) => l.result === 'below').length,
      unclear: s.loops.filter((l) => l.result === 'unclear').length,
      cells: s.loops.map(({ at, tempoPercent, result, loop }): ReportCell => {
        if (result !== 'measured') return { at, tempoPercent, result }
        const figures = own.find((k) => k.loop === loop)?.figures
        const tempo = figures?.tempo ?? null
        return {
          at,
          tempoPercent,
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
      values: group === null ? NOTHING : groupValues(group),
      cause:
        group === null
          ? null
          : causeOfSpread(
              own.map((k) => k.loop),
              song,
              holdLimitMs,
            ),
    }
  })
  const reportLoops: ReportLoop[] = kept.map((k) => ({
    at: k.at,
    session: k.session,
    tempoPercent: k.loop.tempoPercent,
    values: loopValues(k.figures),
  }))

  const lastTempo = reportSessions[lastSession]?.tempoPercent ?? 100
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
      bandMs: releaseBandMs(note, lastTempo, rules),
    }
  })

  // The last loops through each bar: older ones would only run together.
  const recentFirst = [...kept].reverse()
  const throughBar = new Map<number, number>()
  const drawn = new Set<LoopAnalysis>()
  const press = {
    note: [] as number[],
    attack: [] as number[],
    release: [] as (number | null)[],
    releaseKind: [] as (0 | 1 | 2 | 3 | null)[],
    velocity: [] as number[],
    recent: [] as (0 | 1)[],
  }
  for (const { loop, session } of recentFirst) {
    const open = new Set<number>()
    for (let bar = loop.startBar; bar <= loop.endBar; bar++) {
      const count = (throughBar.get(bar) ?? 0) + 1
      throughBar.set(bar, count)
      if (count <= REPORT.dotLoops) open.add(bar)
    }
    if (open.size === 0) continue
    drawn.add(loop)
    loop.notes.forEach((index, i) => {
      const note = noteAt(index)
      if (!open.has(note.bar)) return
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
      press.recent.push(session === lastSession ? 1 : 0)
    })
  }
  const recentLoops = loops.filter((l) => drawn.has(l))

  const middleTempo = new Map<number, number[]>()
  for (const loop of loops) {
    for (const t of localTempos(loop, song)) {
      const x = (xOf(t.fromSec) + xOf(t.toSec)) / 2
      const list = middleTempo.get(x)
      if (list === undefined) middleTempo.set(x, [t.percent])
      else list.push(t.percent)
    }
  }
  const middle = [...middleTempo]
    .filter(([, values]) => values.length >= ENOUGH.loops)
    .sort((a, b) => a[0] - b[0])

  const together = recentLoops.flatMap((loop) => handsTogether(loop, song))
  const pedalUnit = (loop: LoopAnalysis) => loop.tempoPercent / 100_000
  const pedal = recentLoops.map((loop) => {
    const start = xOf(secAtBar(song, loop.startBar))
    const end = xOf(secAtBar(song, loop.endBar + 1))
    const { ups, upMs, downShare } = loop.pedal
    if (ups.length === 0) return { down: downShare > 0.5 ? [[start, end] as const] : [], ups: [] }
    const down: (readonly [number, number])[] = []
    let from = start
    ups.forEach((sec, i) => {
      const x = xOf(sec)
      if (x > from) down.push([from, x])
      const ms = upMs[i]
      from = ms === null || ms === undefined ? end : xOf(sec + ms * pedalUnit(loop))
    })
    if (from < end) down.push([from, end])
    return { down, ups: ups.map(xOf) }
  })

  const chords = loops.flatMap((loop) => chordSpreads(loop, song))
  const bySec = new Map<number, typeof chords>()
  for (const chord of chords) bySec.set(chord.sec, [...(bySec.get(chord.sec) ?? []), chord])
  const often = [...bySec.values()].sort((a, b) => b.length - a.length)[0]
  const chord =
    often === undefined
      ? null
      : (() => {
          const order = [...(often[0]?.notes ?? [])]
            .map((n) => n.note)
            .sort((a, b) => noteAt(a).midi - noteAt(b).midi)
          return {
            x: xOf(often[0]?.sec ?? 0),
            midi: order.map((n) => noteAt(n).midi),
            rows: often
              .slice(-REPORT.dotLoops)
              .map((c) => order.map((n) => c.notes.find((q) => q.note === n)?.afterMs ?? 0)),
          }
        })()

  const lenses: Lens[] = ['attack', 'release', 'tempo', 'pedal', 'loudness']
  if (passage.hands === 'both') lenses.push('together')
  if (chords.length > 0) lenses.push('chords')

  const enough = reportSessions.flatMap((s, i) => (s.kept >= ENOUGH.loops ? [i] : []))
  const last = enough[enough.length - 1] ?? null
  const before = enough.length > 1 ? (enough[enough.length - 2] as number) : null
  const best =
    last === null
      ? null
      : (enough
          .slice(0, -1)
          .filter(
            (i) =>
              (reportSessions[i]?.tempoPercent ?? 0) >= (reportSessions[last]?.tempoPercent ?? 0),
          )
          .filter((i) => reportSessions[i]?.values.attackSpread != null)
          .sort(
            (a, b) =>
              (reportSessions[a]?.values.attackSpread ?? 0) -
              (reportSessions[b]?.values.attackSpread ?? 0),
          )[0] ?? null)

  const lastAt = kept[kept.length - 1]?.at ?? 0
  const side = (own: readonly Kept[], at = own[0]?.at ?? 0): PeriodSide => ({
    at,
    tempoPercent: quantile(
      own.map((k) => k.loop.tempoPercent),
      0.5,
    ),
    loops: own.length,
    bars: measureBars(
      own.map((k) => k.loop),
      song,
      range,
      passage.hands,
      rules,
    ).filter((b) => b.hand === null),
    notes: measureNotes(
      own.map((k) => k.loop),
      song,
      range,
      passage.hands,
      rules,
    ),
  })
  const recentMonth = kept.filter((k) => k.at > lastAt - REPORT.periodMs)
  const monthBefore = kept.filter(
    (k) => k.at <= lastAt - REPORT.periodMs && k.at > lastAt - 2 * REPORT.periodMs,
  )
  const periods =
    recentMonth.length >= ENOUGH.loops && monthBefore.length >= ENOUGH.loops
      ? { kind: 'month' as const, before: side(monthBefore), after: side(recentMonth) }
      : last !== null && before !== null
        ? {
            kind: 'session' as const,
            before: side(
              kept.filter((k) => k.session === before),
              sessions[before]?.at,
            ),
            after: side(
              kept.filter((k) => k.session === last),
              sessions[last]?.at,
            ),
          }
        : null

  const steadiness = (own: readonly Kept[]) =>
    own.flatMap((k) =>
      k.figures.attack === null
        ? []
        : [{ tempoPercent: k.loop.tempoPercent, spread: k.figures.attack.spread }],
    )
  const holds = holdsAt(steadiness(recentMonth), holdLimitMs)
  const holdsOverTime: { at: number; tempoPercent: number }[] = []
  for (let w = 0; w < REPORT.holdWeeks; w++) {
    const to = lastAt - (REPORT.holdWeeks - 1 - w) * REPORT.weekMs
    const from = to - REPORT.holdSpanWeeks * REPORT.weekMs
    const held = holdsAt(steadiness(kept.filter((k) => k.at <= to && k.at > from)), holdLimitMs).at
    if (held !== null) holdsOverTime.push({ at: to, tempoPercent: held })
  }
  const weeks = new Set(kept.map((k) => Math.floor((lastAt - k.at) / REPORT.weekMs))).size

  const barFigures = measureBars(loops, song, range, passage.hands, rules)
  const newest = new Set(kept.filter((k) => k.session === lastSession).map((k) => k.loop))

  return {
    key,
    passage,
    phrases: passage.loop === null,
    bookmarkId: null,
    bars,
    notes,
    lenses,
    kept: kept.length,
    below: reportSessions.reduce((n, s) => n + s.below, 0),
    unclear: reportSessions.reduce((n, s) => n + s.unclear, 0),
    sessions: reportSessions,
    loops: reportLoops,
    compare: { last, before, best },
    barFigures,
    noteFigures: measureNotes(loops, song, range, passage.hands, rules),
    presses: press,
    tempo: {
      loops: recentLoops.map((loop) => {
        const local = localTempos(loop, song)
        return {
          x: local.map((t) => (xOf(t.fromSec) + xOf(t.toSec)) / 2),
          percent: local.map((t) => t.percent),
        }
      }),
      middle: {
        x: middle.map(([x]) => x),
        percent: middle.map(([, values]) => quantile(values, 0.5)),
      },
    },
    loudness: measureLoudness(
      loops,
      recentLoops,
      newest,
      song,
      passage.hands,
      handsKnown,
      barFigures,
    ),
    together: { x: together.map((t) => xOf(t.sec)), ms: together.map((t) => t.leftAfterMs) },
    pedal,
    chord,
    pedalMarks: song.pedalUps.length > 0,
    loudnessShape: loops.some((loop) => loudnessAgainstSong(loop, song) !== null),
    periods,
    holds: { limitMs: holdLimitMs, ...holds },
    holdsOverTime,
    weeks,
  }
}

function secAtBar(song: AnalysisSong, bar: number): number {
  return song.tempoMap.tickToSeconds(song.barMap.barStartTick(bar))
}
