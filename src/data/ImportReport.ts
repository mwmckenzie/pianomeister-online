import type { ColourSetMerge } from '@/core/color/ColourSetMerge'
import type { BackupMergePlan } from '@/core/library/BackupMergePlan'
import type { ImportPlan } from '@/core/library/ImportPlan'
import type { LookOverrides } from '@/core/looks/LookOverrides'

import type { UploadResult } from './UploadResult'

export interface ImportReport extends Omit<ImportPlan, 'setMeta' | 'setOverrides'> {
  readonly uploads: readonly UploadResult[]
  /** What happened to the backup's profiles (brief decision 75). */
  readonly profiles: BackupMergePlan['summary']
  /** Saved looks the backup added (milestone 9.1). */
  readonly looksAdded: number
  /** Note colour sets the backup adds; the settings store applies them (milestone 10.6). */
  readonly colourSets: ColourSetMerge
  /** Stages the backup added (milestone 11.6). */
  readonly stagesAdded: number
  /** The backup's built-in look overrides; the settings store merges them (milestone 11.6). */
  readonly lookOverrides: LookOverrides
}
