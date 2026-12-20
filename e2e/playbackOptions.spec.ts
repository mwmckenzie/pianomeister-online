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

/** A fresh profile (nothing remembered), after a reload: what the bug report described. */
async function freshAfterReload(page: Page): Promise<void> {
  await openPlayer(page)
  await page.reload()
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
}

test('@player on a fresh profile after a reload, every right-column icon toggles; none opens the panel', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await freshAfterReload(page)
  // Tempo: the Default practice tempo (75%), then back to 100%.
  await page.getByTestId('toggle-tempo').click()
  await expect(page.getByTestId('tempo-value')).toHaveText('75%')
  await page.getByTestId('toggle-tempo').click()
  await expect(page.getByTestId('tempo-value')).toHaveCount(0)
  // Loop: the playhead's bar and the next three.
  await page.getByTestId('toggle-loop').click()
  await expect(page.getByTestId('loop-value')).toHaveText('bars 1–4')
  await page.getByTestId('toggle-loop').click()
  await expect(page.getByTestId('loop-value')).toHaveCount(0)
  // Pre-roll: one bar's worth of beats (the Minuet is in 3/4).
  await page.getByTestId('toggle-pre-roll').click()
  await expect(page.getByTestId('pre-roll-value')).toHaveText('3 beats')
  await page.getByTestId('toggle-pre-roll').click()
  await expect(page.getByTestId('pre-roll-value')).toHaveCount(0)
  // Metronome, as before.
  await page.getByTestId('toggle-metronome').click()
  await expect(page.getByTestId('toggle-metronome')).toHaveAttribute('aria-pressed', 'true')
  await page.getByTestId('toggle-metronome').click()
  await expect(page.getByTestId('toggle-metronome')).toHaveAttribute('aria-pressed', 'false')
  await expect(panel(page)).toBeHidden()
  expect(errors).toEqual([])
})

test('@player the tempo and loop icons bring back the song’s own tempo and loop after a reload', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await freshAfterReload(page)
  // Choose 85% and bars 5–8 in the panel.
  await page.getByTestId('open-playback').click()
  const tempo = page.getByTestId('tempo-slider').getByRole('slider')
  await tempo.focus()
  for (let i = 0; i < 3; i++) await tempo.press('ArrowDown')
  await expect(page.getByTestId('tempo-value')).toHaveText('85%')
  await page.getByTestId('loop-from').fill('5')
  await page.getByTestId('loop-from').press('Enter')
  await page.getByTestId('loop-to').fill('8')
  await page.getByTestId('loop-to').press('Enter')
  await page.getByTestId('loop-set').click()
  await expect(page.getByTestId('loop-value')).toHaveText('bars 5–8')

  await page.reload()
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
  // Full song starts at 100% with the loop off; the icons bring back what this song had.
  await expect(page.getByTestId('tempo-value')).toHaveCount(0)
  await expect(page.getByTestId('loop-value')).toHaveCount(0)
  await page.getByTestId('toggle-tempo').click()
  await expect(page.getByTestId('tempo-value')).toHaveText('85%')
  await page.getByTestId('toggle-loop').click()
  await expect(page.getByTestId('loop-value')).toHaveText('bars 5–8')
  await expect(panel(page)).toBeHidden()
  expect(errors).toEqual([])
})

test('@settings the Default practice tempo is what the tempo icon turns on for a new song', async ({
  page,
}) => {
  await freshAfterReload(page)
  await page.getByTestId('menu-settings').click()
  await page.getByTestId('tab-practice').click()
  const value = page.getByTestId('setting-practice-defaultTempo-value')
  await expect(value).toHaveText('75%')
  await setting(page, 'practice.defaultTempo').getByRole('slider').focus()
  await page.keyboard.press('Shift+ArrowRight')
  await expect(value).toHaveText('80%')
  await page.getByTestId('close-settings').click()
  await page.getByTestId('toggle-tempo').click()
  await expect(page.getByTestId('tempo-value')).toHaveText('80%')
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
  // It's placed a moment after it opens: beside the button, to its left.
  await expect
    .poll(async () => {
      const tip = await open.boundingBox()
      const button = await close.boundingBox()
      if (tip === null || button === null) return null
      const gap = button.x - (tip.x + tip.width)
      return gap >= -1 && gap < 40
    })
    .toBe(true)
})
