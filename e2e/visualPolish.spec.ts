import { readFile } from 'node:fs/promises'

import { type Page } from '@playwright/test'
import { expect, test } from './fixtures'

import { SETTINGS_VERSION } from '../src/core/settings/loadSettings'

import { CLARITY_DEMO, LONG_DEMO, openSong } from './contactSheet'
import { LABELS_RENDER, POLISH_RENDER, POLISH_RENDER_V6 } from './pinnedQuality'
import {
  choose,
  nudge,
  openSidebarSection,
  sceneAtRest,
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

async function openPlayer(page: Page, query = '?stats=1') {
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

/** Moves the page's clock on (page.clock.install() first), its frames and timers with it. */
const pass = (page: Page, ms: number) => page.clock.runFor(ms)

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
  // The programs of what changed are built, and key presses and the held glow have come to rest.
  await sceneAtRest(page)
  await settle(page, 2)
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

test('@looks looks: Default first, apply with Undo, changes saved across close and switch, edited, Reset to original', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  await page.getByTestId('toggle-sidebar').click()
  const select = page.getByTestId('look-select')
  // A new player starts on Default (fix(m9)).
  await expect(select).toHaveText('Default')

  await select.click()
  await page.getByRole('option', { name: 'Classic', exact: true }).click()
  await expect(select).toHaveText('Classic')
  await page.getByTestId('toast-undo').click()
  await expect(select).toHaveText('Default')
  // Default stays in the list after switching away (it used to vanish).
  await select.click()
  await page.getByRole('option', { name: 'Classic', exact: true }).click()
  await select.click()
  await expect(page.getByRole('option', { name: 'Default', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')

  // A change is saved into Classic at once: no Save, and "· edited" with Reset to original.
  await openSidebarSection(page, 'lines')
  await segment(page, 'lines.nowStyle', 'Neon')
  await expect(select).toContainText('Classic')
  await expect(select).toContainText('edited')
  await expect(page.getByTestId('look-save')).toHaveCount(0)
  await expect(page.getByTestId('look-reset-original')).toBeVisible()
  const neon = setting(page, 'lines.nowStyle').locator('[data-value="neon"]')
  await expect(neon).toHaveAttribute('data-state', 'on')

  // Closing the panel and switching looks lose nothing.
  await page.getByTestId('close-sidebar').click()
  await page.getByTestId('toggle-sidebar').click()
  await expect(select).toContainText('edited')
  await select.click()
  await page.getByRole('option', { name: 'Study', exact: true }).click()
  await expect(neon).not.toHaveAttribute('data-state', 'on')
  await select.click()
  await page.getByRole('option', { name: 'Classic · edited', exact: true }).click()
  await expect(neon).toHaveAttribute('data-state', 'on')

  // Reset to original: Classic as shipped, Undo brings the change back.
  await page.getByTestId('look-reset-original').click()
  await expect(neon).not.toHaveAttribute('data-state', 'on')
  await expect(select).not.toContainText('edited')
  await page.getByTestId('toast-undo').click()
  await expect(neon).toHaveAttribute('data-state', 'on')
  expect(errors).toEqual([])
})

test('@looks looks: save as new, its own changes are "edited" with Reset to original, persist, delete picks Default', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  await page.getByTestId('toggle-sidebar').click()
  const select = page.getByTestId('look-select')
  await select.click()
  await page.getByRole('option', { name: 'Classic', exact: true }).click()
  await openSidebarSection(page, 'lines')
  await segment(page, 'lines.nowStyle', 'Neon')
  await page.getByTestId('look-save-new').click()
  await page.getByTestId('look-name').fill('Neon night')
  await page.getByTestId('look-name-save').click()
  await expect(select).toHaveText('Neon night')

  // Its original is what it was saved with: a change is "edited", Reset to original goes back.
  await segment(page, 'lines.nowStyle', 'Glowing')
  await expect(select).toContainText('Neon night')
  await expect(select).toContainText('edited')
  const actions = page.getByTestId('look-picker').locator('.actions')
  // The header's actions stay on one line at the panel's width (fix(m9)).
  const [saveBox, resetBox] = await Promise.all([
    page.getByTestId('look-save-new').boundingBox(),
    page.getByTestId('look-reset-original').boundingBox(),
  ])
  expect(Math.abs((saveBox?.y ?? 0) - (resetBox?.y ?? 100))).toBeLessThan(2)
  await expect(actions).toBeVisible()
  await page.getByTestId('look-reset-original').click()
  const neon = setting(page, 'lines.nowStyle').locator('[data-value="neon"]')
  await expect(neon).toHaveAttribute('data-state', 'on')
  await expect(select).toHaveText('Neon night')

  // A change, then a reload straight away: the look has it (the screen is adopted on load).
  await segment(page, 'lines.nowStyle', 'Glowing')
  await page.reload()
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
  await expect(page.getByTestId('playfield-sidebar')).toBeVisible()
  await expect(page.getByTestId('look-select')).toContainText('Neon night')
  await expect(page.getByTestId('look-select')).toContainText('edited')

  await page.getByTestId('look-menu').click()
  await page.getByTestId('look-delete').click()
  await expect(page.getByTestId('look-select')).toHaveText('Default')
  await page.getByTestId('toast-undo').click()
  await expect(page.getByTestId('look-select')).toContainText('Neon night')
  expect(errors).toEqual([])
})

test('@looks the settings v17 upgrade: overrides become pins, no look picked becomes "My look"', async ({
  page,
}) => {
  const errors = watchErrors(page)
  // A v16 store as milestone 17 wrote it: no look picked, "Set for all looks" used once.
  // Over the project's seed: this is the store the page reads.
  await page.addInitScript(() => {
    localStorage.setItem(
      'pianomeister.settings',
      JSON.stringify({
        version: 16,
        settings: { lines: { nowGlow: 1.5 }, render: { bloomStrength: 0.45 } },
        looks: {
          active: null,
          saved: [],
          overrides: {
            'builtin:classic': { 'render.bloomStrength': 0.45 },
            'builtin:study': { 'render.bloomStrength': 0.45 },
          },
        },
      }),
    )
  })
  await openPlayer(page)
  await page.getByTestId('toggle-sidebar').click()
  await expect(page.getByTestId('look-select')).toHaveText('My look')
  const pins = page.getByTestId('look-pins')
  await expect(pins).toBeVisible()
  await expect(pins.getByTestId('look-pin-render-bloomStrength')).toBeVisible()
  // What was on screen stays: the old default where the store had nothing (pedal band on).
  await openSidebarSection(page, 'cages')
  await expect(setting(page, 'pedal.show').getByRole('checkbox')).toBeChecked()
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
  await expect(select).toHaveText('Default')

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
  await page.clock.install()
  await seed(page, { ...ANIMATED, appearance: { motion: 'full' } })
  await openPlayer(page)
  // Keys and pulses from loading settle first (wall-clock fades): wait for a still frame.
  const a = await stableFrame(page)
  await pass(page, 400)
  expect(await changedPixels(page, a, await frame(page))).toBeLessThan(50)
  expect(errors).toEqual([])
})

test('@looks reduced motion stops animated fills', async ({ page }) => {
  const errors = watchErrors(page)
  await page.clock.install()
  await seed(page, { ...ANIMATED, appearance: { motion: 'reduced' } })
  await openPlayer(page)
  // Keys and pulses from loading settle first (wall-clock fades): wait for a still frame.
  const a = await stableFrame(page)
  await pass(page, 400)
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
  await page.clock.install()
  await seed(page, LIVELY)
  await openPlayer(page)
  await expect(page.getByTestId('sample-status')).toHaveText('loaded', { timeout: 60_000 })
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible()
  // Some notes in, with their pulses and particles in flight.
  await pass(page, 700)
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  // Pulses, flashes and particles in flight finish, then nothing moves: wait for a still frame.
  const still = await stableFrame(page)
  await pass(page, 500)
  expect(await changedPixels(page, still, await frame(page))).toBeLessThan(50)
  expect(errors).toEqual([])
})

test('@looks seeking while paused starts no pulse', async ({ page }) => {
  test.setTimeout(90_000)
  const errors = watchErrors(page)
  await page.clock.install()
  await seed(page, LIVELY)
  await openPlayer(page)
  await expect(page.getByTestId('sample-status')).toHaveText('loaded', { timeout: 60_000 })
  for (let bar = 0; bar < 2; bar++) {
    await page.getByRole('button', { name: 'Next bar' }).click()
    // Straight after the seek, a pulse would still be bright; a second later it's gone.
    const now = await frame(page)
    await pass(page, 1000)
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

/** The overlap pass's labels now. */
const labelsNow = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { pianomeisterLabels: () => LabelSnapshot[] }).pianomeisterLabels(),
  )

/**
 * The overlap pass's labels on each frame of `seconds` of playing, on the capture seam's own clock:
 * no frame is late, however slow the machine. At 30 fps: every frame is drawn in full, which on a
 * software renderer keeps a core busy that the test beside this one needs.
 */
function playLabels(page: Page, seconds: number): Promise<LabelSnapshot[][]> {
  return page.evaluate((length) => {
    const w = window as unknown as {
      pianomeisterLabels: () => LabelSnapshot[]
      pianomeisterCapture: Capture
    }
    w.pianomeisterCapture.start(1)
    const frames: LabelSnapshot[][] = []
    for (let i = 0; i < length * 30; i++) {
      w.pianomeisterCapture.step(w.pianomeisterCapture.tickAt(1, i / 30), 1 / 30)
      frames.push(w.pianomeisterLabels())
    }
    return frames
  }, seconds)
}

/**
 * Changes between consecutive frames that would read as a blink or a jump: a shown label hiding,
 * a label fading out (other than its distance and handover fades, which aren't in `shown`), or a
 * stack slot changing.
 */
function labelFlips(frames: readonly LabelSnapshot[][]): string[] {
  const flips: string[] = []
  for (let f = 1; f < frames.length; f++) {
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
  query = '?stats=1',
) {
  await openSong(page, file, title)
  await page.evaluate(
    (value) => localStorage.setItem('pianomeister.settings', value),
    JSON.stringify({ version: SETTINGS_VERSION, settings: { names: { mode: 'notes' }, render } }),
  )
  await page.goto(`./#/${query}`)
  await page.reload()
  await expect(page.getByTestId('hud-title')).toHaveText(title)
  await expect(page.getByTestId('sample-status')).toHaveText('loaded', { timeout: 60_000 })
}

for (const song of [
  // Ten-note chords: labels wait for room, then show for good.
  {
    title: 'Long demo',
    file: LONG_DEMO,
    check: (l: LabelSnapshot) => l.state === 'hidden',
  },
  // Chords in neighbouring lanes: stacked labels.
  { title: 'Clarity demo', file: CLARITY_DEMO, check: (l: LabelSnapshot) => l.slot > 0 },
] as const) {
  test(`@looks note labels never blink or jump while playing (${song.title})`, async ({ page }) => {
    test.setTimeout(120_000)
    const errors = watchErrors(page)
    // At Lite with CI's overrides (e2e/pinnedQuality.ts): cheap frames.
    await openWithLabels(page, song.file, song.title, LABELS_RENDER, '?stats=1&capture=1')
    const frames = await playLabels(page, 3)
    expect(labelFlips(frames)).toEqual([])
    const all = frames.flat()
    expect(all.length).toBeGreaterThan(0)
    // The passage really exercises the rule (hidden labels, or stacked ones).
    expect(all.some(song.check)).toBe(true)
    expect(errors).toEqual([])
  })
}

test('@looks a seek places note labels at once (no fades)', async ({ page }) => {
  const errors = watchErrors(page)
  // One frame after each seek, on the capture seam: a fade would still be under way in it.
  await openWithLabels(page, LONG_DEMO, 'Long demo', LABELS_RENDER, '?stats=1&capture=1')
  await page.evaluate(() =>
    (window as unknown as { pianomeisterCapture: Capture }).pianomeisterCapture.start(1),
  )
  for (let bar = 1; bar <= 4; bar++) {
    await page.evaluate((to) => {
      const { pianomeisterCapture: capture } = window as unknown as { pianomeisterCapture: Capture }
      capture.step(capture.tickAt(to, 0), 1 / 60, false)
    }, bar)
    const labels = await labelsNow(page)
    expect(labels.length).toBeGreaterThan(0)
    // Every label is fully in or out straight away.
    expect(labels.filter((l) => l.shown !== 0 && l.shown !== 1)).toEqual([])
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
  // The Default look's (fix(m9)).
  await expect(glow).toHaveText('0.75×')
  // Many slider positions snap to one step on a log slider: each key press still moves on.
  await nudge(page, 'lines.bordersGlow', 'ArrowLeft')
  await expect
    .poll(async () => Number.parseFloat((await glow.textContent()) ?? ''))
    .toBeLessThan(0.75)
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
  // Rolling cages come from a worker: every frame compared has them.
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (
            window as unknown as { pianomeisterCages: () => { style: string } | null }
          ).pianomeisterCages()?.style,
      ),
    )
    .toBe('rolling')
  const palette = page.getByTestId('setting-notes-palette-control')
  // The baseline after one recolouring: the edge rims drawn at load differ by a few hundred
  // pixels from the same set recoloured (an engine issue found in fix(m9), in its report; it
  // showed once the default set stopped being the engine's starting colours).
  await choose(page, palette, 'Default')
  await stableFrame(page)
  await choose(page, palette, '7 Color Default')
  const before = await stableFrame(page)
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
  // Back to the Default look's own set (fix(m9)): the frame from before.
  await choose(page, palette, '7 Color Default')
  // Taken as `before` was, once the scene is still.
  expect(await changedPixels(page, before, await stableFrame(page))).toBeLessThan(200)
  expect(errors).toEqual([])
})

/** The capture seam (`?capture=1`): frames only when asked, on a synthetic clock. */
interface Capture {
  start(seed?: number): void
  tickAt(bar: number, seconds: number): number
  step(tick: number, dt: number, playing?: boolean): void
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
