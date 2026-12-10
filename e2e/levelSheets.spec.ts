import { expect, test } from './fixtures'

import { BUILT_IN_LOOKS } from '../src/core/looks/BUILT_IN_LOOKS'
import { lookSettings } from '../src/core/looks/lookValues'
import { DEFAULT_SETTINGS } from '../src/core/settings/DEFAULT_SETTINGS'
import { QUALITY_LEVEL_ORDER, QUALITY_LEVELS } from '../src/core/settings/QUALITY_LEVELS'
import {
  type Cell,
  frameWith,
  LONG_DEMO,
  openSong,
  type Settings,
  writeSheet,
} from './contactSheet'

/**
 * Milestone 11 Phase 3 review sheets (npm run test:visual -- -g "level sheet"): each look at
 * every quality level, the same paused frame (Long demo, bar 4, ?animTime=3), committed as JPEGs
 * in docs/design/m11-phase3/.
 */
const OUT = 'docs/design/m11-phase3'

const look = (id: string): Settings => {
  const found = BUILT_IN_LOOKS.find((l) => l.id === id)
  if (found === undefined) throw new Error(id)
  return lookSettings(DEFAULT_SETTINGS, found) as unknown as Settings
}

for (const [id, name] of [
  ['builtin:classic', 'Classic'],
  ['builtin:study', 'Study'],
  ['builtin:crystal', 'Crystal'],
] as const) {
  test(`@visual level sheet: ${name} at every level`, async ({ page, browser }) => {
    test.setTimeout(600_000)
    await openSong(page, LONG_DEMO, 'Long demo')
    const cells: Cell[] = []
    for (const level of QUALITY_LEVEL_ORDER) {
      const base = look(id)
      const settings: Settings = {
        ...base,
        render: { ...base.render, quality: level, ...QUALITY_LEVELS[level].cost },
        handCages: { ...base.handCages, show: true },
      }
      cells.push({ label: `${name} · ${level}`, png: await frameWith(page, settings, 4) })
    }
    await writeSheet(
      browser,
      `${OUT}/levels-${name.toLowerCase()}.jpg`,
      `${name} at each quality level (Ultra, High, Balanced, Lite, Minimal) — Long demo, bar 4, paused, hand cages on`,
      cells,
      3,
      620,
    )
    expect(cells).toHaveLength(5)
  })
}
