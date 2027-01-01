import type { ExpectedNote } from '../play/ExpectedNote'
import { judgeMatch } from '../play/judgeMatch'
import { matchTake } from '../play/matchTake'
import { practisedIn } from '../play/practisedIn'
import type { SongKey } from '../play/SongKey'
import { songSecAt } from '../play/songSecAt'
import type { Take, TakeAnchor } from '../play/Take'
import { TAKE_UNITS_PER_MS } from '../play/TakeInput'
import type { TakeUnit } from '../play/TakeUnit'
import type { UnitSpan } from '../play/unitSpans'
import { anchorAt } from './anchorAt'
import { handOfPress } from './handOfPress'
import type { OwnPress } from './OwnPress'

/**
 * The presses of one time through, and each one's hand. A press that is a note of the song goes
 * with that note, however early or late it came. Another one goes by the clock, but within a beat
 * of the edge with the nearest press that is a note. A time through that couldn't be lined up goes
 * by the clock alone: what matched there matched by chance.
 */
export function pressesOf(
  take: Take,
  keys: readonly SongKey[],
  units: readonly TakeUnit[],
  place: {
    readonly pass: number
    readonly unit: number
    readonly span: UnitSpan
    readonly anchors: readonly TakeAnchor[]
  },
  options: { readonly windowBeats: number; readonly keepFrom: number },
): readonly OwnPress[] {
  const { pass, span, anchors } = place
  const unit = units[place.unit] as TakeUnit
  const match = matchTake(take, keys, options.windowBeats)
  const isClear = judgeMatch(take, match, keys, units, options.keepFrom).some(
    (t) => t.pass === pass && t.startBar === unit.startBar && t.result !== 'unclear',
  )
  const noteOf = new Map<number, ExpectedNote>()
  if (isClear) {
    for (const m of match.bothHands)
      noteOf.set(m.played, match.expected[m.expected] as ExpectedNote)
  }
  const startSec = (e: ExpectedNote) => (keys[e.note] as SongKey).startSec
  const isOwn = (e: ExpectedNote) =>
    e.pass === pass && startSec(e) >= unit.startSec && startSec(e) < unit.endSec

  // Someone who was followed came to the edges earlier or later than the song did.
  const line = isClear ? match.followed.get(pass) : undefined
  const shiftAt = (ms: number) => line?.shiftAt(ms) ?? 0
  const spanFrom = span.from / TAKE_UNITS_PER_MS
  const spanTo = span.to / TAKE_UNITS_PER_MS
  const from = spanFrom + shiftAt(spanFrom)
  const to = spanTo + shiftAt(spanTo)
  const beatSec = keys.find((k) => k.startSec >= unit.startSec)?.beatSec ?? 0.5
  const beatMs = (beatSec * 100_000) / take.tempoPercent

  const matched = match.played.flatMap(({ atMs }, i) => {
    const note = noteOf.get(i)
    return note === undefined ? [] : [{ atMs, isOwn: isOwn(note) }]
  })
  const nearest = (ms: number) => {
    let best: (typeof matched)[number] | null = null
    for (const m of matched) {
      if (best === null || Math.abs(m.atMs - ms) < Math.abs(best.atMs - ms)) best = m
    }
    return best !== null && Math.abs(best.atMs - ms) < beatMs ? best.isOwn : null
  }
  const songSec = (ms: number) => {
    const then = ms - shiftAt(ms - shiftAt(ms))
    return songSecAt(anchorAt(anchors, then * TAKE_UNITS_PER_MS), then)
  }

  const practising = practisedIn(take)
  return match.played.flatMap(({ midi, atMs }, index): OwnPress[] => {
    const note = noteOf.get(index)
    if (note !== undefined) {
      return isOwn(note) ? [{ index, hand: (keys[note.note] as SongKey).hand }] : []
    }
    const isInside = atMs >= from && atMs < to
    const isNearEdge = Math.min(Math.abs(atMs - from), Math.abs(atMs - to)) < beatMs
    if (!(isNearEdge ? (nearest(atMs) ?? isInside) : isInside)) return []
    const hand = practising === 'both' ? handOfPress(midi, songSec(atMs), keys) : practising
    return [{ index, hand }]
  })
}
