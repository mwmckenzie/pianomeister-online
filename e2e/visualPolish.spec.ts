import { readFile } from 'node:fs/promises'

import { type Page } from '@playwright/test'
import { expect, test } from './fixtures'

import { MAX_PLAY_STEP_QUARTERS } from '../src/engine/model/songClock'
import { SETTINGS_VERSION } from '../src/core/settings/loadSettings'

import { CLARITY_DEMO, LONG_DEMO, openSong } from './contactSheet'
import { LABELS_RENDER, POLISH_RENDER, POLISH_RENDER_V6 } from './pinnedQuality'
import {
  choose,
  nudge,
  openSidebarSection,
  readStore,
  segment,
  setting,
  watchErrors,
} from './support'

// Each test opens its own page and settings, so the file's tests run in parallel, over every
// worker of the shard that gets the file, not one worker in turn (milestone 11 Phase 5: CI's
// shard 4 went from 9.3 to 5.4 min). Shards still split by file.
test.describe.configure({ mode: 'parallel' })

type Settings = Record<string, Record<string, unknown>>

/**
 * Seeds v6 settings (sections merged over the defaults) before the app loads, at the project's
 * pinned level (e2e/pinnedQuality.ts) unless they set render settings of their own.
 */
async function seed(page: Page, settings: Settings) {
  const render = { ...POLISH_RENDER_V6, ...settings.render }
  await page.addInitScript(
    (value) => localStorage.setItem('pianomeister.settings', value),
    JSON.stringify({ version: 6, settings: { ...settings, render } }),
  )
}

async function openPlayer(page: Page, query = '') {
  await page.goto(`./#/${query}`)
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
}

/**
 * A frame once the scene has settled (samples loaded, layout and fonts done, wall-clock fades
 * finished): two consecutive frames the same. Waits on the scene, not a fixed time, so load
 * only makes it slower.
 */
async function stableFrame(page: Page): Promise<string> {
  await expect(page.getByTestId('sample-status')).toHaveText('loaded', { timeout: 60_000 })
  let previous = await frame(page)
  for (let i = 0; i < 20; i++) {
    const next = await frame(page)
    // The same tolerance the stillness checks use: a few anti-aliasing pixels may flicker.
    if (next === previous || (await changedPixels(page, previous, next)) < 50) return next
    previous = next
  }
  throw new Error('The scene never settled')
}

/** Lets real time pass in the page (frames keep rendering meanwhile). */
const pause = (page: Page, ms: number) =>
  page.evaluate((delay) => new Promise<void>((resolve) => setTimeout(resolve, delay)), ms)

/** Waits for a few rendered frames. */
async function settle(page: Page, frames = 12) {
  await page.evaluate(
    (count) =>
      new Promise<void>((resolve) => {
        let n = 0
        const tick = () => (++n >= count ? resolve() : requestAnimationFrame(tick))
        requestAnimationFrame(tick)
      }),
    frames,
  )
}

/**
 * The canvas pixels, as a comparable string. The HUD drawn over the canvas (sample loading,
 * hints, toasts) is hidden for the shot, so only the scene is compared.
 */
async function frame(page: Page): Promise<string> {
  // Long enough for key presses and the held glow to reach their resting state.
  await settle(page, 30)
  const hide = await page.addStyleTag({
    content: '* { visibility: hidden !important; } canvas { visibility: visible !important; }',
  })
  const shot = (await page.locator('canvas').first().screenshot()).toString('base64')
  await hide.evaluate((el) => el.remove())
  return shot
}

/**
 * How many pixels differ by more than 4/255 in any channel between two frames. Animation
 * (flicker, smoke, a pulse) changes whole notes — thousands of pixels; settling keys and
 * bloom rounding touch a few. `band` limits it to rows between two fractions of the height.
 */
async function changedPixels(
  page: Page,
  a: string,
  b: string,
  band: readonly [number, number] = [0, 1],
): Promise<number> {
  return page.evaluate(
    async ([first, second, [top, bottom]]) => {
      const pixels = async (png: string) => {
        const image = new Image()
        image.src = `data:image/png;base64,${png}`
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.width = image.width
        canvas.height = image.height
        const context = canvas.getContext('2d') as CanvasRenderingContext2D
        context.drawImage(image, 0, 0)
        return context.getImageData(0, 0, image.width, image.height)
      }
      const [x, y] = [await pixels(first), await pixels(second)]
      const from = Math.floor(x.height * top) * x.width * 4
      const to = Math.floor(x.height * bottom) * x.width * 4
      let changed = 0
      for (let i = from; i < to; i += 4) {
        const d = Math.max(
          Math.abs((x.data[i] ?? 0) - (y.data[i] ?? 0)),
          Math.abs((x.data[i + 1] ?? 0) - (y.data[i + 1] ?? 0)),
          Math.abs((x.data[i + 2] ?? 0) - (y.data[i + 2] ?? 0)),
        )
        if (d > 4) changed++
      }
      return changed
    },
    [a, b, band] as const,
  )
}

/** Settings under which every milestone 9 row is shown (dependent rows included). */
const EVERYTHING_SHOWN: Settings = {
  lines: { borders: true, octaves: true },
  noteStyle: { headFill: 'gradient', sustainFill: 'stripes' },
  effects: {
    scalingSparks: true,
    flame: true,
    explosion: true,
    glitter: true,
    sustain: 'embers',
    keyCone: true,
    breathing: true,
  },
  pedal: { border: true },
  names: { mode: 'both' },
  render: { quality: 'high', bloomResolution: 'full', particleBudget: 4096, shaderDetail: 'high' },
}

/**
 * Works every control of a sidebar section once (m9 decision 17) and puts it back, so the rows
 * that depend on it stay shown: toggles flip twice, choices go through every option and back,
 * sliders go to both ends (no row depends on a number).
 */
async function workSection(page: Page, section: string) {
  await openSidebarSection(page, section)
  const rows = page
    .getByTestId(`section-${section}`)
    .locator('[data-testid^="setting-"].setting-row')
  const ids = await rows.evaluateAll((els) =>
    els
      .filter((el) => !el.hasAttribute('data-disabled'))
      .map((el) => ({
        id: el.getAttribute('data-testid') ?? '',
        kind: [...el.classList].find((c) => c.startsWith('kind-')) ?? '',
      })),
  )
  for (const { id, kind } of ids) {
    const control = page.getByTestId(`${id}-control`)
    if (kind === 'kind-boolean') {
      await control.click()
      await control.click()
    } else if (kind === 'kind-number') {
      const handle = control.getByRole('slider')
      await handle.focus()
      await handle.press('End')
      await handle.press('Home')
    } else if (kind === 'kind-choice') {
      const isSelect = await control.evaluate((el) => el.tagName === 'BUTTON')
      if (isSelect) {
        const original = (await control.textContent())?.trim() ?? ''
        await control.click()
        // An option's label without its hint (the quality levels' short lines).
        const labels = await page.getByRole('option').evaluateAll((els) =>
          els.map((el) => {
            const copy = el.cloneNode(true) as HTMLElement
            copy.querySelectorAll('.select-hint').forEach((hint) => hint.remove())
            return copy.textContent?.trim() ?? ''
          }),
        )
        await page.keyboard.press('Escape')
        for (const label of [...labels, original]) await choose(page, control, label)
      } else {
        const segments = control.locator('[data-value]')
        const original = control.locator('[data-state="on"]')
        const originalValue = await original.getAttribute('data-value')
        const count = await segments.count()
        for (let i = 0; i < count; i++) await segments.nth(i).click()
        await control.locator(`[data-value="${originalValue}"]`).click()
      }
    }
  }
  expect(ids.length).toBeGreaterThan(0)
}

for (const section of ['lines', 'noteStyle', 'effects', 'cages', 'names', 'render']) {
  test(`@looks every control in "${section}" applies without console errors`, async ({ page }) => {
    test.setTimeout(240_000)
    const errors = watchErrors(page)
    await seed(page, EVERYTHING_SHOWN)
    await openPlayer(page)
    await workSection(page, section)
    await settle(page)
    expect(errors).toEqual([])
  })
}

test('@looks new playfield controls change what the highway shows', async ({ page }) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  const before = await frame(page)
  await openSidebarSection(page, 'lines')
  await segment(page, 'lines.nowStyle', 'Neon')
  const neon = await frame(page)
  expect(neon).not.toEqual(before)
  await openSidebarSection(page, 'noteStyle')
  await choose(page, page.getByTestId('setting-noteStyle-sustainFill-control'), 'Diagonal stripes')
  const stripes = await frame(page)
  expect(stripes).not.toEqual(neon)
  await openSidebarSection(page, 'highwayStyle')
  await nudge(page, 'highway.vignette', 'End')
  expect(await frame(page)).not.toEqual(stripes)
  expect(errors).toEqual([])
})

test('@looks quality levels set their device settings; a tweak shows "modified"', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  await openSidebarSection(page, 'render')
  const budget = page.getByTestId('setting-render-particleBudget-value')
  // The project's pinned level (e2e/pinnedQuality.ts).
  await expect(budget).toHaveText(String(POLISH_RENDER.particleBudget))
  const quality = page.getByTestId('setting-render-quality-control')
  await choose(page, quality, 'Ultra')
  await expect(budget).toHaveText('4096')
  await expect(page.getByTestId('render-readout')).toContainText('bloom')
  await choose(page, quality, 'Lite')
  await expect(budget).toHaveText('512')
  await expect(page.getByTestId('render-readout')).not.toContainText('bloom')
  // The line under the level says what it sets, and "modified" once something differs.
  await expect(page.getByTestId('quality-status')).not.toContainText('modified')
  await nudge(page, 'render.particleBudget', 'ArrowRight')
  await expect(page.getByTestId('quality-status')).toContainText('Lite · modified')
  await choose(page, quality, 'Balanced')
  await expect(page.getByTestId('quality-status')).not.toContainText('modified')
  // Bloom (a look setting in Effects since milestone 11.6) is greyed out while bloom is off.
  await choose(page, quality, 'Lite')
  await openSidebarSection(page, 'effects')
  await expect(setting(page, 'render.bloomStrength')).toHaveAttribute('data-disabled', 'true')
  // …and says why.
  await expect(
    page
      .getByTestId('section-effects-hint')
      .filter({ hasText: 'Needs bloom (quality Balanced or higher)' }),
  ).toBeVisible()
  await expect(page.getByTestId('setting-render-bloomStrength-hint')).toBeHidden()
  await openSidebarSection(page, 'effects')
  await expect(page.getByTestId('setting-effects-keyCone-hint')).toHaveText(
    'Needs shader detail Medium or High',
  )
  expect(errors).toEqual([])
})

test('@looks looks: apply with Undo, modified, save as new, persist, delete with Undo', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  await page.getByTestId('toggle-sidebar').click()
  const select = page.getByTestId('look-select')
  await expect(select).toContainText('Defaults')

  await select.click()
  await page.getByRole('option', { name: 'Classic', exact: true }).click()
  await expect(select).toContainText('Classic')
  await expect(select).not.toContainText('modified')
  await page.getByTestId('toast-undo').click()
  await expect(select).toContainText('Defaults')

  await select.click()
  await page.getByRole('option', { name: 'Classic', exact: true }).click()
  await openSidebarSection(page, 'lines')
  await segment(page, 'lines.nowStyle', 'Neon')
  // "· modified" sits in the select itself (milestone 11.6).
  await expect(select).toContainText('Classic')
  await expect(select).toContainText('modified')
  // Built-in looks can't be overwritten: only "Save as new…".
  await expect(page.getByTestId('look-save')).toBeHidden()
  await page.getByTestId('look-save-new').click()
  await page.getByTestId('look-name').fill('Neon night')
  await page.getByTestId('look-name-save').click()
  await expect(select).toContainText('Neon night')
  await expect(select).not.toContainText('modified')

  // The look is written to the database in the background; a reload before the write commits
  // loses it (milestone 11 Phase 5, round 2). Reload once it's stored.
  await expect
    .poll(async () => (await readStore<{ name: string }>(page, 'looks')).map((l) => l.name))
    .toContain('Neon night')
  await page.reload()
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
  // The panel's open state is kept across reloads (brief decision 63).
  await expect(page.getByTestId('playfield-sidebar')).toBeVisible()
  await expect(page.getByTestId('look-select')).toContainText('Neon night')

  await page.getByTestId('look-menu').click()
  await page.getByTestId('look-delete').click()
  await expect(page.getByTestId('look-select')).toContainText('Custom')
  await page.getByTestId('toast-undo').click()
  await expect(page.getByTestId('look-select')).toContainText('Neon night')
  expect(errors).toEqual([])
})

test('@looks looks: save, rename, export, delete, import the file back, Undo; cost stays', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await seed(page, {
    render: {
      // Stored as the old Low, which v14 makes Balanced; Balanced's pixel ratio too, so it isn't
      // "· modified".
      quality: 'low',
      bloomResolution: 'quarter',
      particleBudget: 1024,
      shaderDetail: 'low',
      maxPixelRatio: 1.25,
    },
  })
  await openPlayer(page)
  await page.getByTestId('toggle-sidebar').click()
  const select = page.getByTestId('look-select')
  const menu = page.getByTestId('look-menu')
  const toast = (text: string) => page.getByTestId('toast').filter({ hasText: text })

  await openSidebarSection(page, 'lines')
  await segment(page, 'lines.nowStyle', 'Neon')
  await page.getByTestId('look-save-new').click()
  await page.getByTestId('look-name').fill('Night')
  await page.getByTestId('look-name-save').click()
  await expect(select).toContainText('Night')

  await menu.click()
  await page.getByTestId('look-rename').click()
  await page.getByTestId('look-name').fill('Night drive')
  await page.getByTestId('look-name-save').click()
  await expect(select).toContainText('Night drive')

  await menu.click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('look-export').click(),
  ])
  expect(download.suggestedFilename()).toBe('Night drive.pmlook.json')
  const path = test.info().outputPath('night-drive.pmlook.json')
  await download.saveAs(path)
  const file = JSON.parse(await readFile(path, 'utf8'))
  expect(file).toMatchObject({ format: 'pianomeister-look', version: SETTINGS_VERSION })
  expect(file.looks[0]).toMatchObject({ name: 'Night drive' })
  expect(file.looks[0].settings.lines.nowStyle).toBe('neon')
  // A look is the look of the playfield: the stage (camera) and device cost never travel with it.
  expect(file.looks[0].settings.camera).toBeUndefined()
  expect(file.looks[0].settings.render).not.toHaveProperty('quality')

  await menu.click()
  await page.getByTestId('look-delete').click()
  await expect(select).toContainText('Custom')

  // Pick Classic, then import the exported file back: added, not applied, Apply offered.
  await select.click()
  await page.getByRole('option', { name: 'Classic', exact: true }).click()
  await page.getByTestId('look-file').setInputFiles(path)
  await expect(toast('Imported look "Night drive"')).toBeVisible()
  await expect(select).toContainText('Classic')
  await page.getByTestId('toast-apply').click()
  await expect(select).toContainText('Night drive')
  const stored = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('pianomeister.settings') ?? '{}'))
  await expect.poll(async () => (await stored()).settings.lines.nowStyle).toBe('neon')
  await expect(page.getByTestId('look-select')).not.toContainText('modified')
  await page.getByTestId('toast-undo').click()
  await expect(select).toContainText('Classic')

  // Device cost was never touched by any look.
  await openSidebarSection(page, 'render')
  await expect(page.getByTestId('quality-status')).not.toContainText('modified')
  await expect(setting(page, 'render.quality')).toContainText('Balanced')
  await page.getByTestId('sidebar-tab-look').click()

  // A file that isn't a look changes nothing and says so.
  await page.getByTestId('look-file').setInputFiles({
    name: 'notes.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"hello": 1}'),
  })
  await expect(toast("That isn't a PianoMeister look file")).toBeVisible()
  expect(errors).toEqual([])
})

test('@looks note names on and off', async ({ page }) => {
  const errors = watchErrors(page)
  // Reduced motion keeps the scene still (the held glow pulses otherwise), so frames compare.
  await seed(page, { highway: { lookAheadBeats: 4 }, appearance: { motion: 'reduced' } })
  await openPlayer(page)
  await openSidebarSection(page, 'names')
  const off = await stableFrame(page)
  await segment(page, 'names.mode', 'Both')
  const on = await frame(page)
  expect(on).not.toEqual(off)
  await segment(page, 'names.mode', 'Off')
  // Back to the frame without names, within the flicker stableFrame itself allows (exact
  // equality failed 3 of 8 on main).
  expect(await changedPixels(page, off, await stableFrame(page))).toBeLessThan(50)
  // Note-label rows stay in view, greyed out; the shared reason is said once, at the top.
  await expect(setting(page, 'names.offset')).toHaveAttribute('data-disabled', 'true')
  const sectionHints = page.getByTestId('section-names-hint')
  // Only the root cause: names off implies "not on notes" (and "not on keys").
  await expect(sectionHints).toHaveText(['Needs note names on'])
  await expect(page.getByTestId('setting-names-offset-hint')).toBeHidden()
  expect(errors).toEqual([])
})

const ANIMATED = { noteStyle: { headFill: 'hotCore', sustainFill: 'smoke' } }

test('@looks animated fills hold still while stopped, even with full motion', async ({ page }) => {
  // Looping animation runs only while playing (brief decision 119), so the frame settles.
  const errors = watchErrors(page)
  await seed(page, { ...ANIMATED, appearance: { motion: 'full' } })
  await openPlayer(page)
  // Keys and pulses from loading settle first (wall-clock fades): wait for a still frame.
  const a = await stableFrame(page)
  await pause(page, 400)
  expect(await changedPixels(page, a, await frame(page))).toBeLessThan(50)
  expect(errors).toEqual([])
})

test('@looks reduced motion stops animated fills', async ({ page }) => {
  const errors = watchErrors(page)
  await seed(page, { ...ANIMATED, appearance: { motion: 'reduced' } })
  await openPlayer(page)
  // Keys and pulses from loading settle first (wall-clock fades): wait for a still frame.
  const a = await stableFrame(page)
  await pause(page, 400)
  expect(await changedPixels(page, a, await frame(page))).toBeLessThan(50)
  expect(errors).toEqual([])
})

test('@looks Copy look puts the current look on the clipboard as .pmlook.json', async ({
  page,
  context,
}) => {
  const errors = watchErrors(page)
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await openPlayer(page)
  await page.getByTestId('toggle-sidebar').click()
  await page.getByTestId('look-select').click()
  await page.getByRole('option', { name: 'Classic', exact: true }).click()
  await page.getByTestId('look-copy').click()
  await expect(page.getByTestId('toast').filter({ hasText: 'Copied look "Classic"' })).toBeVisible()
  const file = JSON.parse(await page.evaluate(() => navigator.clipboard.readText()))
  expect(file).toMatchObject({ format: 'pianomeister-look', version: SETTINGS_VERSION })
  expect(file.looks).toHaveLength(1)
  expect(file.looks[0]).toMatchObject({ id: 'builtin:classic', name: 'Classic' })
  expect(file.looks[0].settings.lines.nowStyle).toBe('thin')
  // Device cost never travels with a look.
  expect(file.looks[0].settings.render).not.toHaveProperty('quality')
  expect(file.looks[0].settings.render).not.toHaveProperty('particleBudget')
  expect(errors).toEqual([])
})

/** Everything that animates on, at full motion. */
const LIVELY = {
  noteStyle: { headFill: 'hotCore', sustainFill: 'smoke' },
  effects: { sustain: 'embers', breathing: true, pulse: true },
  appearance: { motion: 'full' },
}

test('@looks a paused frame settles, then holds still', async ({ page }) => {
  test.setTimeout(90_000)
  const errors = watchErrors(page)
  await seed(page, LIVELY)
  await openPlayer(page)
  await expect(page.getByTestId('sample-status')).toHaveText('loaded', { timeout: 60_000 })
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible()
  await pause(page, 2000)
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  // Pulses, flashes and particles in flight finish, then nothing moves: wait for a still frame.
  const still = await stableFrame(page)
  await pause(page, 500)
  expect(await changedPixels(page, still, await frame(page))).toBeLessThan(50)
  expect(errors).toEqual([])
})

test('@looks seeking while paused starts no pulse', async ({ page }) => {
  test.setTimeout(90_000)
  const errors = watchErrors(page)
  await seed(page, LIVELY)
  await openPlayer(page)
  await expect(page.getByTestId('sample-status')).toHaveText('loaded', { timeout: 60_000 })
  for (let bar = 0; bar < 2; bar++) {
    await page.getByRole('button', { name: 'Next bar' }).click()
    // Straight after the seek, a pulse would still be bright; a second later it's gone.
    const now = await frame(page)
    await pause(page, 1000)
    expect(await changedPixels(page, now, await frame(page))).toBeLessThan(50)
  }
  expect(errors).toEqual([])
})

interface LabelSnapshot {
  readonly id: string
  readonly state: 'new' | 'hidden' | 'shown'
  readonly shown: number
  readonly slot: number
}

/** The overlap pass's labels on each animation frame, for `ms`, with the song's position. */
function sampleLabels(
  page: Page,
  ms: number,
): Promise<{ readonly frames: LabelSnapshot[][]; readonly at: number[] }> {
  return page.evaluate(
    (duration) =>
      new Promise<{ frames: LabelSnapshot[][]; at: number[] }>((resolve) => {
        const w = window as unknown as {
          pianomeisterLabels: () => LabelSnapshot[]
          pianomeisterTiming: { position: () => number }
        }
        const frames: LabelSnapshot[][] = []
        const at: number[] = []
        const end = performance.now() + duration
        const tick = () => {
          frames.push(w.pianomeisterLabels())
          at.push(w.pianomeisterTiming.position())
          if (performance.now() < end) requestAnimationFrame(tick)
          else resolve({ frames, at })
        }
        requestAnimationFrame(tick)
      }),
    ms,
  )
}

/**
 * Changes between consecutive frames that would read as a blink or a jump: a shown label hiding,
 * a label fading out (other than its distance and handover fades, which aren't in `shown`), or a
 * stack slot changing. A frame where the song jumped is left out: the engine takes a step of more
 * than two quarter notes (a stall that long, on a slow runner) for a seek, which places every
 * label afresh by design (brief decision 114; `MAX_PLAY_STEP_QUARTERS`).
 */
function labelFlips(
  frames: readonly LabelSnapshot[][],
  jumped: (f: number) => boolean = () => false,
): string[] {
  const flips: string[] = []
  for (let f = 1; f < frames.length; f++) {
    if (jumped(f)) continue
    const before = new Map((frames[f - 1] ?? []).map((l) => [l.id, l]))
    for (const label of frames[f] ?? []) {
      const prev = before.get(label.id)
      if (prev === undefined) continue
      if (prev.state === 'shown' && label.state !== 'shown') flips.push(`${label.id} hid @${f}`)
      if (label.shown < prev.shown) flips.push(`${label.id} faded out @${f}`)
      if (label.slot !== prev.slot) flips.push(`${label.id} moved slot @${f}`)
    }
  }
  return flips
}

/** Opens a song with note names on notes and the test hook. */
async function openWithLabels(
  page: Page,
  file = LONG_DEMO,
  title = 'Long demo',
  render: object = POLISH_RENDER,
) {
  await openSong(page, file, title)
  await page.evaluate(
    (value) => localStorage.setItem('pianomeister.settings', value),
    JSON.stringify({ version: SETTINGS_VERSION, settings: { names: { mode: 'notes' }, render } }),
  )
  await page.goto('./#/?stats=1')
  await page.reload()
  await expect(page.getByTestId('hud-title')).toHaveText(title)
  await expect(page.getByTestId('sample-status')).toHaveText('loaded', { timeout: 60_000 })
}

for (const song of [
  // Ten-note chords: labels wait for room, then show for good.
  {
    title: 'Long demo',
    file: LONG_DEMO,
    bpm: 132,
    check: (l: LabelSnapshot) => l.state === 'hidden',
  },
  // Chords in neighbouring lanes: stacked labels.
  { title: 'Clarity demo', file: CLARITY_DEMO, bpm: 90, check: (l: LabelSnapshot) => l.slot > 0 },
] as const) {
  test(`@looks note labels never blink or jump while playing (${song.title})`, async ({ page }) => {
    test.setTimeout(120_000)
    const errors = watchErrors(page)
    // At Lite with CI's overrides (e2e/pinnedQuality.ts): cheap frames, so few count as jumps.
    await openWithLabels(page, song.file, song.title, LABELS_RENDER)
    await page.getByRole('button', { name: 'Play', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible()
    const { frames, at } = await sampleLabels(page, 5000)
    await page.getByRole('button', { name: 'Pause', exact: true }).click()
    const jumpSec = (MAX_PLAY_STEP_QUARTERS * 60) / song.bpm
    const jumped = (f: number) => (at[f] ?? 0) - (at[f - 1] ?? 0) > jumpSec
    expect(labelFlips(frames, jumped)).toEqual([])
    // Nearly every frame is checked: a jump is a rare stall, not the norm.
    expect(frames.filter((_, f) => f > 0 && jumped(f)).length).toBeLessThan(3)
    const all = frames.flat()
    expect(all.length).toBeGreaterThan(0)
    // The passage really exercises the rule (hidden labels, or stacked ones).
    expect(all.some(song.check)).toBe(true)
    expect(errors).toEqual([])
  })
}

test('@looks a seek places note labels at once (no fades)', async ({ page }) => {
  test.setTimeout(120_000)
  const errors = watchErrors(page)
  await openWithLabels(page)
  for (let bar = 0; bar < 3; bar++) {
    await page.getByRole('button', { name: 'Next bar' }).click()
    const {
      frames: [first],
    } = await sampleLabels(page, 0)
    expect(first?.length ?? 0).toBeGreaterThan(0)
    // Paused, nothing moves: every label is fully in or out straight away.
    expect((first ?? []).filter((l) => l.shown !== 0 && l.shown !== 1)).toEqual([])
  }
  expect(errors).toEqual([])
})

test('@looks log sliders step through the dense low end; a limited size says why', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  await openSidebarSection(page, 'lines')
  const glow = page.getByTestId('setting-lines-bordersGlow-value')
  await expect(glow).toHaveText('0.30×')
  // Near the low end many slider positions snap to one step: each key press still moves on.
  await nudge(page, 'lines.bordersGlow', 'ArrowLeft')
  await expect(glow).toHaveText('0.29×')
  await nudge(page, 'lines.bordersGlow', 'Home')
  await expect(glow).toHaveText('0.00×')
  await nudge(page, 'lines.bordersGlow', 'ArrowRight')
  await expect(glow).toHaveText('0.05×')
  await nudge(page, 'lines.bordersGlow', 'End')
  await expect(glow).toHaveText('3.00×')

  await openSidebarSection(page, 'effects')
  const limit = page.getByTestId('setting-effects-minScale-limit')
  await expect(limit).toBeHidden()
  // Size at loudest down to 0.5×, below Size at softest (0.6×): the engine clamps the softest.
  await nudge(page, 'effects.maxScale', 'Home')
  await expect(page.getByTestId('setting-effects-maxScale-value')).toHaveText('0.50×')
  await expect(limit).toHaveText('Limited by Size at loudest')
  // The stored softest size stays as set.
  await expect(page.getByTestId('setting-effects-minScale-value')).toHaveText('0.60×')
  await nudge(page, 'effects.maxScale', 'End')
  await expect(limit).toBeHidden()
  expect(errors).toEqual([])
})

test('@looks note colours recolour the notes and the keys', async ({ page }) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  // The baseline with the sidebar open: opening it reframes the canvas.
  await openSidebarSection(page, 'notes')
  const before = await stableFrame(page)
  const palette = page.getByTestId('setting-notes-palette-control')
  await choose(page, palette, 'Mono')
  await expect(setting(page, 'notes.paletteMono')).toBeVisible()
  const mono = await frame(page)
  // The highway's notes (upper part) and the keys' approach colours (bottom fifth) both change.
  expect(await changedPixels(page, before, mono, [0.1, 0.75])).toBeGreaterThan(200)
  expect(await changedPixels(page, before, mono, [0.8, 1])).toBeGreaterThan(50)
  await choose(page, palette, 'Two-tone')
  await expect(setting(page, 'notes.paletteWhite')).toBeVisible()
  await expect(setting(page, 'notes.paletteMono')).toBeHidden()
  expect(await changedPixels(page, mono, await frame(page), [0.1, 0.75])).toBeGreaterThan(200)
  await choose(page, palette, 'Default')
  expect(await changedPixels(page, before, await frame(page))).toBeLessThan(200)
  expect(errors).toEqual([])
})

/** The capture seam (`?capture=1`): frames only when asked, on a synthetic clock. */
interface Capture {
  start(seed?: number): void
  tickAt(bar: number, seconds: number): number
  step(tick: number, dt: number): void
  loop(range: { startBar: number; endBar: number } | null, preRollBeats?: number): void
}

/** Sets the loop (or none), lets the app apply it, and draws one frame at the same tick. */
async function loopFrame(
  page: Page,
  range: { startBar: number; endBar: number } | null,
): Promise<string> {
  await page.evaluate(async (r) => {
    const api = (window as unknown as { pianomeisterCapture: Capture }).pianomeisterCapture
    api.loop(r, 2)
    // The practice watcher applies the loop to the transport and the engine before the next task.
    await new Promise((resolve) => setTimeout(resolve, 0))
    // Rolling cages plan a loop of their own in the worker (milestone 11.5): they follow once
    // it's back, so each frame compared waits for the cages to have the loop (or none).
    const cages = (window as unknown as { pianomeisterCages: () => { rollingLoop: unknown } })
      .pianomeisterCages
    while ((cages().rollingLoop === null) !== (r === null))
      await new Promise((resolve) => setTimeout(resolve, 10))
    api.step(api.tickAt(2, 0.2), 0)
  }, range)
  const canvas = page.locator('canvas').first()
  return (await canvas.screenshot()).toString('base64')
}

test('@looks @smoke the first frame after a loop change shows it: no stale or flashing frame', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openPlayer(page, '?capture=1&stats=1')
  // Rolling cages come from a worker: the frames compared must all have them.
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (
            window as unknown as { pianomeisterCages: () => { style: string } | null }
          ).pianomeisterCages()?.style ?? null,
      ),
    )
    .toBe('rolling')
  await page.evaluate(() =>
    (window as unknown as { pianomeisterCapture: Capture }).pianomeisterCapture.start(1),
  )
  const hide = await page.addStyleTag({
    content: '* { visibility: hidden !important; } canvas { visibility: visible !important; }',
  })
  const none = await loopFrame(page, null)
  const looped = await loopFrame(page, { startBar: 2, endBar: 3 })
  // On: dimmed outside, lines, the repeat — at once, not a frame later.
  expect(await changedPixels(page, none, looped)).toBeGreaterThan(500)
  // Off again: exactly the frame without a loop; on again: exactly the looped frame.
  expect(await changedPixels(page, none, await loopFrame(page, null))).toBeLessThan(20)
  expect(
    await changedPixels(page, looped, await loopFrame(page, { startBar: 2, endBar: 3 })),
  ).toBeLessThan(20)
  await hide.evaluate((el) => el.remove())
  expect(errors).toEqual([])
})
