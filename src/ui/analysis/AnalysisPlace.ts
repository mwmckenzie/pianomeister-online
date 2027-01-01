import type { Lens } from '@/core/analysis/Lens'
import type { PassageFilter } from '@/core/analysis/PassageFilter'
import type { LoudnessView } from './LoudnessView'

/** Where a passage's page was when one of its times through was opened in the player. */
export interface AnalysisPlace {
  /** The page's address, and the one it was left for. */
  readonly from: string
  readonly to: string
  readonly filter: PassageFilter
  readonly lens: Lens
  readonly loudnessView: LoudnessView
  readonly more: boolean
  readonly filtersOpen: boolean
  /** Scrolled by, px: the page, the phone's row of tabs and the list of times through. */
  readonly scroll: number
  readonly lensScroll: number
  readonly listScroll: number
  /** The row whose button was pressed: focus goes back to it. */
  readonly row: string
}
