import type { Page } from '@playwright/test'

import { expect, test } from './fixtures'
import { setting, watchErrors } from './support'

/**
 * Playback options (milestone 11 Phase 1d): one docked panel with tempo, loop, pre-roll and
 * metronome; the right column's toggles bring back what was chosen, or open the panel at their
 * section when nothing was.
 */

const panel = (page: Page) => page.getByTestId('playback-panel')

async function openPlayer(page: Page): Promise<void> {
  await page.goto('./#/')
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
}

test('@player C opens and closes Playback options; × and Esc close it, focus goes back', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  await page.keyboard.press('c')
  await expect(panel(page)).toBeVisible()
  // Its first control has focus, not the × (whose tooltip would take the first Esc).
  await expect(page.getByTestId('tempo-slider').getByRole('slider')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(panel(page)).toBeHidden()

  await page.getByTestId('open-playback').click()
  await expect(panel(page)).toBeVisible()
  await expect(page.getByTestId('open-playback')).toHaveAttribute('aria-expanded', 'true')
  await page.getByTestId('docked-panel-close').click()
  await expect(panel(page)).toBeHidden()
  await expect(page.getByTestId('open-playback')).toBeFocused()

  // The shortcut again, while focus is on the player.
  await page.getByTestId('stage').click()
  await page.keyboard.press('c')
  await expect(panel(page)).toBeVisible()
  // From inside the panel too: the key toggles it.
  await page.keyboard.press('c')
  await expect(panel(page)).toBeHidden()
  expect(errors).toEqual([])
})

test('@player the tempo icon swaps the chosen tempo and 100%; with none chosen it opens Tempo', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  const toggle = page.getByTestId('toggle-tempo')
  await toggle.click()
  await expect(panel(page)).toBeVisible()
  await expect(page.getByTestId('tempo-slider').getByRole('slider')).toBeFocused()
  // 100% → 85% in 5% steps.
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowLeft')
  await expect(page.getByTestId('tempo-value')).toHaveText('85%')
  await page.keyboard.press('Escape')
  await expect(panel(page)).toBeHidden()

  await toggle.click()
  await expect(page.getByTestId('tempo-value')).toHaveCount(0)
  await expect(page.getByTestId('hud-tempo')).toHaveText('100% of 126 bpm')
  await toggle.click()
  await expect(page.getByTestId('tempo-value')).toHaveText('85%')
  await expect(panel(page)).toBeHidden()
  expect(errors).toEqual([])
})

test('@player the pre-roll icon turns the count-in off and back on; with none chosen it opens Pre-roll', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  const toggle = page.getByTestId('toggle-pre-roll')
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await toggle.click()
  await expect(panel(page)).toBeVisible()
  const beats = setting(page, 'practice.preRollBeats').getByRole('slider')
  await expect(beats).toBeFocused()
  // The slider runs right to left (counting back from the bar): ← adds beats.
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowLeft')
  await expect(page.getByTestId('pre-roll-value')).toHaveText('4 beats')
  await page.keyboard.press('Escape')

  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByTestId('pre-roll-value')).toHaveCount(0)
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('pre-roll-value')).toHaveText('4 beats')
  await expect(panel(page)).toBeHidden()
  expect(errors).toEqual([])
})

test('@loop the loop icon loops the last range; with none chosen it opens Loop', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  const toggle = page.getByTestId('toggle-loop')
  await toggle.click()
  await expect(panel(page)).toBeVisible()
  await expect(page.locator('[data-section="loop"] :focus')).toHaveCount(1)
  await page.getByTestId('loop-from').fill('5')
  await page.getByTestId('loop-from').press('Enter')
  await page.getByTestId('loop-to').fill('8')
  await page.getByTestId('loop-to').press('Enter')
  await page.getByTestId('loop-set').click()
  await expect(page.getByTestId('loop-value')).toHaveText('bars 5–8')
  await page.keyboard.press('Escape')
  await expect(panel(page)).toBeHidden()

  await toggle.click()
  await expect(page.getByTestId('loop-value')).toHaveCount(0)
  await toggle.click()
  await expect(page.getByTestId('loop-value')).toHaveText('bars 5–8')
  await expect(panel(page)).toBeHidden()
  expect(errors).toEqual([])
})

test('@player the metronome mode chosen in the panel is what its icon turns on', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  await page.getByTestId('open-playback').click()
  await page.getByTestId('metronome-on-mode').getByText('Pre-roll only').click()
  await page.getByTestId('docked-panel-close').click()
  await expect(page.getByTestId('metronome-value')).toHaveCount(0)
  await page.getByTestId('toggle-metronome').click()
  await expect(page.getByTestId('metronome-value')).toHaveText('pre-roll')
  expect(errors).toEqual([])
})

test('@player in the panel only the × has a tooltip, to its left', async ({ page }) => {
  await openPlayer(page)
  await page.getByTestId('open-playback').click()
  const open = page.locator('.tooltip:not([data-state="closed"])')
  // Focus opens a tooltip at once where there is one; two frames later there's still none.
  await setting(page, 'audio.metronomeVolume').getByRole('button', { name: /Reset/ }).focus()
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  )
  await expect(open).toHaveCount(0)
  const close = page.getByTestId('docked-panel-close')
  await close.hover()
  await expect(open).toContainText('Close playback options')
  const tip = await open.boundingBox()
  const button = await close.boundingBox()
  expect((tip?.x ?? 0) + (tip?.width ?? 0)).toBeLessThanOrEqual((button?.x ?? 0) + 1)
})
