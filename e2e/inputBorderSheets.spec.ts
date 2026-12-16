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

interface Capture {
  start(seed?: number): void
  tickAt(bar: number, seconds: number): number
  step(tick: number, dt: number, playing?: boolean): void
  mark(midi: number, verdict: 'right' | 'wrong'): void
}

/** The two optional effects, at the moments the approved mockups show (docs/design/m17/r3-*.jpg). */
test('@visual input border: right and wrong', async ({ page, browser }) => {
  test.setTimeout(900_000)
  const midi = await fakeMidi(page, { picked: 'NV10S' })
  await openSong(page, BLACK_NOTES_DEMO, 'Black notes demo')
  const crop = { x: 480, y: 480, width: 340, height: 240 }
  /** Frames with `keys` down and marked, `moments` ms after the press. */
  async function shots(
    settings: Settings,
    keys: readonly number[],
    marked: readonly number[],
    verdict: 'right' | 'wrong',
    moments: readonly number[],
  ): Promise<Buffer[]> {
    const pngs: Buffer[] = []
    let shown = false
    for (const at of moments) {
      const step = (dt: number) =>
        page.evaluate((seconds) => {
          const c = (window as unknown as { pianomeisterCapture: Capture }).pianomeisterCapture
          c.step(c.tickAt(5, 0), seconds, false)
        }, dt)
      if (!shown) {
        await frameWith(page, settings, 5, crop, 3, {
          query: '&capture=1',
          ready: async () => {
            for (const key of keys) await midi.send('NV10S', 0x90, key, 80)
          },
        })
        await page.evaluate(() =>
          (window as unknown as { pianomeisterCapture: Capture }).pianomeisterCapture.start(),
        )
        await page.addStyleTag({
          content:
            '* { visibility: hidden !important; } canvas { visibility: visible !important; }',
        })
        for (let i = 0; i < 30; i++) await step(1 / 60)
        await page.evaluate(
          ([list, kind]) => {
            const c = (window as unknown as { pianomeisterCapture: Capture }).pianomeisterCapture
            for (const key of list) c.mark(key, kind)
          },
          [marked, verdict] as const,
        )
        await step(0)
        shown = true
      } else await step((at - (moments[pngs.length - 1] ?? 0)) / 1000)
      const box = await page.locator('canvas').first().boundingBox()
      pngs.push(
        await page.screenshot({
          clip: { ...crop, x: (box?.x ?? 0) + crop.x, y: (box?.y ?? 0) + crop.y },
        }),
      )
    }
    return pngs
  }

  const right: Cell[] = []
  const moments = [0, 100, 250]
  const cases = [
    ...['classic', 'study', 'crystal', 'inferno', 'mist', 'neon'].map((id) => ({
      name: `R3 white core · ${id}`,
      settings: settingsFor(`builtin:${id}`),
    })),
    { name: 'R3 · study · minimal', settings: settingsFor('builtin:study', 'minimal') },
  ]
  for (const { name, settings } of cases) {
    const pngs = await shots(settings, [60, 61], [60, 61], 'right', moments)
    pngs.forEach((png, i) => right.push({ label: `${name} · ${moments[i]} ms`, png }))
  }
  await writeSheet(
    browser,
    `${OUT}/right.jpg`,
    'Acknowledge right notes, R3: the line widens inwards with a white core, fading over 250 ms',
    right,
    6,
    330,
  )
  const wrong: Cell[] = []
  for (const id of ['study', 'crystal', 'inferno', 'hazard']) {
    const [png] = await shots(settingsFor(`builtin:${id}`), [60, 64, 66], [64, 66], 'wrong', [0])
    if (png !== undefined) wrong.push({ label: `W3 grey · ${id}`, png })
  }
  await writeSheet(
    browser,
    `${OUT}/wrong.jpg`,
    'Mark wrong keys: C4 is right (border only), E4 and F♯4 match no song note',
    wrong,
    4,
    400,
  )
})

/** A press, held, and under the pedal alone, as in the approved mockup (docs/design/m17/r5-states.jpg). */
test('@visual input border: press, held, pedal', async ({ page, browser }) => {
  test.setTimeout(900_000)
  const midi = await fakeMidi(page, { picked: 'NV10S' })
  await openSong(page, BLACK_NOTES_DEMO, 'Black notes demo')
  const crop = { x: 480, y: 480, width: 340, height: 240 }
  const keys = [60, 61, 64]
  const cells: Cell[] = []
  const cases = [
    ...['classic', 'study', 'crystal', 'inferno', 'mist', 'neon'].map((id) => ({
      name: id,
      settings: settingsFor(`builtin:${id}`),
    })),
    { name: 'study, minimal quality', settings: settingsFor('builtin:study', 'minimal') },
  ]
  for (const { name, settings } of cases) {
    await frameWith(page, settings, 5, crop, 3, { query: '&capture=1' })
    const step = (seconds: number) =>
      page.evaluate((dt) => {
        const c = (window as unknown as { pianomeisterCapture: Capture }).pianomeisterCapture
        c.step(c.tickAt(5, 0), dt, false)
      }, seconds)
    const shot = async (label: string) => {
      const box = await page.locator('canvas').first().boundingBox()
      const clip = { ...crop, x: (box?.x ?? 0) + crop.x, y: (box?.y ?? 0) + crop.y }
      cells.push({ label: `${name} · ${label}`, png: await page.screenshot({ clip }) })
    }
    const all = async (status: number, velocity: number) => {
      for (const key of keys) await midi.send('NV10S', status, key, velocity)
    }
    await page.evaluate(() =>
      (window as unknown as { pianomeisterCapture: Capture }).pianomeisterCapture.start(),
    )
    await page.addStyleTag({
      content: '* { visibility: hidden !important; } canvas { visibility: visible !important; }',
    })
    // The keys go down first, then are pressed again, so every frame has them all the way down.
    await all(0x90, 80)
    for (let i = 0; i < 30; i++) await step(1 / 60)
    await all(0x80, 0)
    await all(0x90, 80)
    await step(0)
    await shot('press')
    await step(0.06)
    await shot('60 ms')
    for (let i = 0; i < 10; i++) await step(1 / 60)
    await shot('held')
    await midi.send('NV10S', 0xb0, 64, 127)
    await all(0x80, 0)
    for (let i = 0; i < 30; i++) await step(1 / 60)
    await shot('released, pedal down')
    await midi.send('NV10S', 0xb0, 64, 0)
    await step(0)
    await shot('pedal up')
  }
  await writeSheet(
    browser,
    `${OUT}/states.jpg`,
    'Press, held, pedal: C4 and C♯4 also lit by the song, E4 pressed only',
    cells,
    5,
    380,
  )
})
