import type { PractisedHands } from './PractisedHands'

const HANDS: Readonly<Record<PractisedHands, string>> = {
  left: 'left hand',
  right: 'right hand',
  both: 'both hands',
}

/**
 * The song info's line about playing along (milestone 18), or null when there is nothing to say:
 * which hand is practised when it's one of the two, that the song leaves it silent (never
 * invisible), and that nothing is recorded before the keyboard is calibrated.
 */
export function playingAlongLine(state: {
  readonly practising: PractisedHands
  readonly silenced: boolean
  /** Recording is on, but the keyboard isn't calibrated. */
  readonly needsCalibration: boolean
}): string | null {
  const { practising, silenced, needsCalibration } = state
  if (practising === 'both' && !silenced) {
    return needsCalibration ? 'Calibrate to start recording' : null
  }
  const hands = HANDS[practising]
  // Short enough for a phone held upright: a silenced hand is the one practised.
  if (needsCalibration) {
    const what = silenced ? `${hands} silenced` : `practising ${hands}`
    return `${what.charAt(0).toUpperCase()}${what.slice(1)} · calibrate to record`
  }
  return `Practising ${hands}${silenced ? ' · silenced' : ''}`
}
