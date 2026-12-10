import type { Page } from '@playwright/test'

import { expect, test } from './fixtures'
import { choose, openSidebarSection, segment, watchErrors } from './support'

/**
 * Milestone 11 Phase 3: the quality levels on the playfield panel's Device tab (mockup
 * QGQuality) and the frame cap. Functional tests start at Lite (playwright.config.ts).
 */

interface Seams {
  readonly pianomeisterEngineStats: () => { readonly rendered: number }
}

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
})
