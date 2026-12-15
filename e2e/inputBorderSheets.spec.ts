import { test } from './fixtures'
import { BUILT_IN_LOOKS } from '../src/core/looks/BUILT_IN_LOOKS'
import { lookSettings } from '../src/core/looks/lookValues'
import { DEFAULT_SETTINGS } from '../src/core/settings/DEFAULT_SETTINGS'
import { QUALITY_LEVEL_ORDER, QUALITY_LEVELS } from '../src/core/settings/QUALITY_LEVELS'
import {
  BLACK_NOTES_DEMO,
  type Cell,
  frameWith,
  openSong,
  type Settings,
  writeSheet,
} from './contactSheet'
import { fakeMidi } from './fakeMidi'

/** Milestone 17 review sheets: the lit border on every look and level (npm run test:visual -- -g "input border"). */
const OUT = 'test-results/visual/m17'
const CROP = { x: 380, y: 330, width: 520, height: 390 }
const PRESSED = [60, 61, 64, 66]
test.use({ viewport: { width: 1280, height: 720 } })

function settingsFor(id: string, level: keyof typeof QUALITY_LEVELS = 'high'): Settings {
  const look = BUILT_IN_LOOKS.find((l) => l.id === id)
  if (look === undefined) throw new Error(id)
  const base = lookSettings(DEFAULT_SETTINGS, look) as unknown as Settings
  return {
    ...base,
    camera: { ...base.camera, distanceOffset: -0.4 },
    render: { ...base.render, quality: level, ...QUALITY_LEVELS[level].cost },
  }
}

for (const set of ['looks', 'levels'] as const) {
  test(`@visual input border: ${set}`, async ({ page, browser }) => {
    test.setTimeout(900_000)
    const midi = await fakeMidi(page)
    await openSong(page, BLACK_NOTES_DEMO, 'Black notes demo')
    await midi.plug('NV10S')
    await page.evaluate(() => {
      const picked = { key: 'Kawai|NV10S', name: 'NV10S' }
      localStorage.setItem('pianomeister.midi', JSON.stringify({ picked, answered: [picked.key] }))
      sessionStorage.setItem('fakeMidiGranted', 'yes')
    })
    const cases =
      set === 'looks'
        ? BUILT_IN_LOOKS.map((l) => ({ label: l.name, settings: settingsFor(l.id) }))
        : ['builtin:classic', 'builtin:crystal'].flatMap((id) =>
            QUALITY_LEVEL_ORDER.map((level) => ({
              label: `${id.replace('builtin:', '')} ${level}`,
              settings: settingsFor(id, level),
            })),
          )
    const cells: Cell[] = []
    for (const { label, settings } of cases) {
      const png = await frameWith(page, settings, 5, CROP, 3, {
        ready: async () => {
          for (const key of PRESSED) await midi.send('NV10S', 0x90, key, 80)
        },
      })
      cells.push({ label, png })
    }
    await writeSheet(
      browser,
      `${OUT}/${set}.jpg`,
      `Lit border, ${set}: F3 A3 A♯3 song only · C4 C♯4 both · E4 F♯4 pressed only`,
      cells,
      set === 'looks' ? 4 : 5,
      set === 'looks' ? 480 : 420,
    )
  })
}
