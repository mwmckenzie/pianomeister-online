import type { CagePlanInput } from '@/core/cages/rolling/CagePlanInput'
import type { RollingCages } from '@/core/cages/rolling/RollingCages'
import type { HandExportOptions } from '@/core/hands/applyHandAssignment'
import type { CachedHands } from '@/core/hands/CachedHands'
import type { DetectedHands } from '@/core/hands/DetectedHands'
import type { HandReview } from '@/core/hands/HandReview'
import type { HandSettings } from '@/core/hands/HandSettings'
import type { SongMeter } from '@/core/timing/SongMeter'

export type HandsRequest =
  | { readonly kind: 'detect'; readonly bytes: Uint8Array; readonly algorithm: string }
  | {
      readonly kind: 'resolve'
      readonly bytes: Uint8Array
      readonly settings: HandSettings
    }
  | {
      readonly kind: 'review'
      readonly bytes: Uint8Array
      readonly settings: HandSettings
      readonly meter: SongMeter
    }
  | {
      readonly kind: 'export'
      readonly bytes: Uint8Array
      readonly settings: HandSettings
      readonly options: HandExportOptions
    }
  | { readonly kind: 'cages'; readonly input: CagePlanInput }

export type HandsResult = DetectedHands | CachedHands | HandReview | Uint8Array | RollingCages

export type HandsReply =
  | { readonly id: number; readonly result: HandsResult }
  | { readonly id: number; readonly error: string }
