import type { TimeSignature } from './TimeSignature'

/**
 * How many of the signature's units make one beat of the meter: three in compound meters (6/8, 9/8,
 * 12/8, 6/4: the dotted beat), else one. Cut time's unit is the half note already. 3/8 and 3/4 have
 * three beats of their own.
 */
export function unitsPerMeterBeat({ numerator }: TimeSignature): number {
  return numerator > 3 && numerator % 3 === 0 ? 3 : 1
}
