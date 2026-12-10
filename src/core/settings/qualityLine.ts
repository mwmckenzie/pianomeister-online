import { isQualityModified } from './applyQualityLevel'
import type { PlayerSettings } from './PlayerSettings'
import { QUALITY_LEVEL_TEXT } from './QUALITY_LEVEL_TEXT'

/**
 * The Device tab's line under Quality: what the level does, and "· modified" once a DETAIL or
 * RESOLUTION setting was changed by hand ("Balanced · modified: quarter-resolution bloom, …").
 */
export function qualityLine(render: PlayerSettings['render']): string {
  const level = render.quality
  const name = level.charAt(0).toUpperCase() + level.slice(1)
  const head = isQualityModified(render) ? `${name} · modified` : name
  return `${head}: ${QUALITY_LEVEL_TEXT[level].does}.`
}
