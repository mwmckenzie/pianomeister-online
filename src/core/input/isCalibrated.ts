import type { MidiPrefs } from './MidiPrefs'

/**
 * Whether the picked keyboard's timing is known (milestone 18): nothing is recorded before. The
 * offset may have been changed by hand since; one put back to 0 by a reset is no calibration.
 */
export function isCalibrated(
  prefs: Pick<MidiPrefs, 'picked' | 'calibrated'>,
  inputOffsetMs: number,
): boolean {
  const { picked, calibrated } = prefs
  if (picked === null || calibrated === null || calibrated.key !== picked.key) return false
  return inputOffsetMs !== 0 || calibrated.offsetMs === 0
}
