import type { Page } from '@playwright/test'

import { expect, test } from './fixtures'
import { choose, openSidebarSection, segment, watchErrors } from './support'

/**
 * Milestone 11 Phase 3: the quality levels on the playfield panel's Device tab (mockup
 * QGQuality) and the frame cap. Functional tests start at Lite (playwright.config.ts).
 */

interface Seams {
  readonly pianomeisterEngineStats: () => { readonly rendered: number }
  readonly pianomeisterQuality: {
    readonly probed: (level: string) => void
    readonly stepDown: () => void
    readonly status: () => { readonly probed: string; readonly current: string }
  }
}

/** Auto with the probe's pick given (the seam), as if this device had been checked. */
async function chooseAuto(page: Page, probed: string): Promise<void> {
  await openSidebarSection(page, 'render')
  await choose(page, page.getByTestId('setting-render-quality-control'), 'Auto')
  await page.evaluate(
    (level) => (window as unknown as Seams).pianomeisterQuality.probed(level),
    probed,
  )
}

const stepDown = (page: Page) =>
  page.evaluate(() => (window as unknown as Seams).pianomeisterQuality.stepDown())

const rendered = (page: Page): Promise<number> =>
  page.evaluate(() => (window as unknown as Seams).pianomeisterEngineStats().rendered)

async function openPlayer(page: Page): Promise<void> {
  await page.goto('./#/?stats=1')
  await expect(page.getByTestId('sample-status')).toHaveText('loaded', { timeout: 60_000 })
}

test('@settings the Device tab: the level select with its hints, its line, frame rate, Motion settings…', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  await openSidebarSection(page, 'render')
  const quality = page.getByTestId('setting-render-quality-control')
  await expect(quality).toContainText('Lite')
  // Each level has a short line in the list.
  await quality.click()
  await expect(page.getByRole('option', { name: /Balanced/ })).toContainText(
    'quarter bloom, simpler heavy fills',
  )
  await page.keyboard.press('Escape')
  // The line under it says what the level does.
  await choose(page, quality, 'Balanced')
  await expect(page.getByTestId('quality-status')).toHaveText(
    'Balanced: quarter-resolution bloom, simpler Smoke, Liquid, Crystal and Bubbles.',
  )
  await choose(page, quality, 'Lite')
  await expect(page.getByTestId('quality-status')).toHaveText(
    'Lite: soft glow instead of bloom, simpler fills and heads, 30 fps.',
  )
  // Frame rate is the device's own, never "· modified".
  await segment(page, 'render.frameRate', '30')
  await expect(page.getByTestId('quality-status')).not.toContainText('modified')
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem('pianomeister.settings') ?? '{}').settings.render
            .frameRate,
      ),
    )
    .toBe('30')
  // Reduce motion isn't repeated: the link opens Settings at Appearance → Motion.
  await page.getByTestId('open-motion-settings').click()
  await expect(page.getByTestId('section-motion')).toBeInViewport()
  expect(errors).toEqual([])
})

test('@player the frame cap holds 30 fps at Lite while playing', async ({ page }) => {
  await openPlayer(page)
  // Functional tests run at frame rate 60 (playwright.config.ts): back to Lite's own, 30.
  await openSidebarSection(page, 'render')
  await segment(page, 'render.frameRate', 'Auto')
  await page.getByTestId('close-sidebar').click()
  await page.getByTestId('play-pause').click()
  await expect(page.getByTestId('transport-state')).toHaveText('playing')
  // Past the first frames, then two seconds of playing.
  await expect.poll(() => rendered(page)).toBeGreaterThan(10)
  const from = await rendered(page)
  const started = Date.now()
  await page.evaluate(() => new Promise<void>((resolve) => setTimeout(resolve, 2000)))
  const fps = ((await rendered(page)) - from) / ((Date.now() - started) / 1000)
  expect(fps).toBeLessThanOrEqual(31.5)
  expect(fps).toBeGreaterThan(5)
})

test('@settings Auto: the probed level, its details, the switch, and a step down "for now"', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  await chooseAuto(page, 'balanced')
  const quality = page.getByTestId('setting-render-quality-control')
  await expect(quality).toContainText('Auto')
  await expect(quality.getByTestId('select-detail')).toHaveText('· Balanced on this device')
  await expect(page.getByTestId('quality-status')).toHaveText(
    'Balanced: quarter-resolution bloom, simpler Smoke, Liquid, Crystal and Bubbles.',
  )
  // The stored details are the probed level's.
  await expect
    .poll(() =>
      page.evaluate(() => {
        const r = JSON.parse(localStorage.getItem('pianomeister.settings') ?? '{}').settings.render
        return [r.quality, r.bloomResolution, r.particleBudget]
      }),
    )
    .toEqual(['auto', 'quarter', 1024])
  // Only with Auto: the switch and "Run the check again".
  await expect(page.getByTestId('setting-render-autoStepDown')).toBeVisible()
  await expect(page.getByTestId('quality-recheck')).toHaveText('Run the check again')
  // The engine draws at Balanced: quarter-resolution bloom.
  await expect(page.getByTestId('render-readout')).toContainText('bloom ')
  // Playback stutters: one level down, said in the select and the line, and drawn: no bloom.
  await stepDown(page)
  await expect(quality.getByTestId('select-detail')).toHaveText('· Lite for now')
  await expect(page.getByTestId('render-readout')).not.toContainText('bloom ')
  await expect(page.getByTestId('quality-status')).toContainText(
    'Playback stuttered, so effects are reduced',
  )
  // A hand-picked level: no switch, no check.
  await choose(page, quality, 'High')
  await expect(page.getByTestId('setting-render-autoStepDown')).toBeHidden()
  await expect(page.getByTestId('quality-recheck')).toBeHidden()
  expect(errors).toEqual([])
})

test('@player Auto: "Effects reduced for smooth playback" once per session; it opens the Device tab', async ({
  page,
}) => {
  await openPlayer(page)
  await chooseAuto(page, 'balanced')
  await page.getByTestId('close-sidebar').click()
  await stepDown(page)
  const note = page.getByTestId('toast').filter({ hasText: 'Effects reduced for smooth playback' })
  await expect(note).toHaveCount(1)
  await note.getByTestId('toast-device settings').click()
  await expect(page.getByTestId('sidebar-device')).toBeVisible()
  await expect(note).toHaveCount(0)
  // A second step down this session (a new play): no second note.
  await stepDown(page)
  await expect
    .poll(() =>
      page.evaluate(() => (window as unknown as Seams).pianomeisterQuality.status().current),
    )
    .toBe('minimal')
  await expect(note).toHaveCount(0)
})

test.describe('Device tab next to the mockup', () => {
  test.use({ viewport: { width: 1600, height: 1050 } })

  test('@visual Device tab: Balanced, and the Quality select open (mockup QGQuality)', async ({
    page,
  }) => {
    await openPlayer(page)
    await openSidebarSection(page, 'render')
    const quality = page.getByTestId('setting-render-quality-control')
    await choose(page, quality, 'Balanced')
    await expect(page.getByRole('listbox')).toBeHidden()
    const sidebar = page.getByTestId('playfield-sidebar')
    await sidebar.screenshot({ path: 'test-results/visual/quality/device-tab.png' })
    await quality.click()
    await expect(page.getByRole('option', { name: /Minimal/ })).toBeVisible()
    await sidebar.screenshot({ path: 'test-results/visual/quality/device-tab-menu.png' })
    await page.screenshot({ path: 'test-results/visual/quality/device-tab-menu-page.png' })
  })

  test('@visual Device tab with Auto: on this device, for now, and the menu (mockup QGQuality)', async ({
    page,
  }) => {
    await openPlayer(page)
    await chooseAuto(page, 'balanced')
    const quality = page.getByTestId('setting-render-quality-control')
    await expect(quality.getByTestId('select-detail')).toHaveText('· Balanced on this device')
    const sidebar = page.getByTestId('playfield-sidebar')
    await sidebar.screenshot({ path: 'test-results/visual/quality/auto-on-this-device.png' })
    // The menu, open over "on this device" as in the mockup; it fades in: shot once still.
    await quality.click()
    await expect(page.getByRole('option', { name: /Auto/ })).toBeVisible()
    await page.waitForFunction(() =>
      document.getAnimations().every((a) => a.playState !== 'running'),
    )
    await sidebar.screenshot({ path: 'test-results/visual/quality/auto-menu.png' })
    await page.keyboard.press('Escape')
    await expect(page.getByRole('listbox')).toBeHidden()
    await stepDown(page)
    await expect(quality.getByTestId('select-detail')).toHaveText('· Lite for now')
    await sidebar.screenshot({ path: 'test-results/visual/quality/auto-for-now.png' })
  })
})
