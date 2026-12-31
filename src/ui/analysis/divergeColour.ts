import { ANALYSIS_COLOURS } from './ANALYSIS_COLOURS'
import { mixColour } from './mixColour'

/** Grey on time, bluer the earlier, more orange the later, fully so at `full`. */
export function divergeColour(value: number, full: number): string {
  const { early, late, middle } = ANALYSIS_COLOURS
  return mixColour(middle, value < 0 ? early : late, Math.abs(value) / full)
}
