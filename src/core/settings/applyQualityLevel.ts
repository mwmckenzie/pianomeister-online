import type { PlayerSettings } from './PlayerSettings'
import { QUALITY_LEVELS, type QualityCost } from './QUALITY_LEVELS'
import type { QualityLevel } from './QualityLevel'

type Render = PlayerSettings['render']

/** The render settings with a level chosen and its settings applied. */
export function applyQualityLevel(render: Render, level: QualityLevel): Render {
  return { ...render, quality: level, ...QUALITY_LEVELS[level].cost }
}

/** True when a level's setting was changed after it was chosen ("Balanced · modified"). */
export function isQualityModified(render: Render): boolean {
  const cost = QUALITY_LEVELS[render.quality].cost
  return (Object.keys(cost) as (keyof QualityCost)[]).some((key) => render[key] !== cost[key])
}
