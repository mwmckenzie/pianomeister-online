import { playsHand } from '../play/playsHand'
import type { PractisedHands } from '../play/PractisedHands'
import type { LoopRange } from '../transport/LoopRange'
import type { AnalysisSong } from './AnalysisSong'

/**
 * The notes there are to play in these bars with these hands, by index: a unison of two voices or
 * hands is one key, its first note.
 */
export function writtenNotes(
  song: AnalysisSong,
  bars: LoopRange,
  hands: PractisedHands,
): readonly number[] {
  const seen = new Set<string>()
  return song.notes.flatMap((note, index) => {
    if (note.bar < bars.startBar || note.bar > bars.endBar) return []
    const key = `${note.midi}@${note.startSec}`
    if (!playsHand(hands, note.hand) || seen.has(key)) return []
    seen.add(key)
    return [index]
  })
}
