import type { Page } from '@playwright/test'

import { expect, test } from './fixtures'
import { watchErrors } from './support'

/**
 * The Esc rule (milestone 11 Phase 1d): Esc closes only the topmost layer, one per press:
 * tooltip, then dialog, then side panel or page.
 */

const tooltip = (page: Page) => page.locator('.tooltip:not([data-state="closed"])')

async function openPlayer(page: Page): Promise<void> {
  await page.goto('./#/')
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
}

test('@settings Esc closes one layer per press: a dialog over Settings, a tooltip, then Settings', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  await page.getByTestId('menu-settings').click()
  const settings = page.getByTestId('settings-window')
  await expect(settings).toBeVisible()
  await page.getByTestId('tab-profiles').click()
  await page.getByTestId('profile-new').click()
  await page.getByTestId('profile-new-name').fill('Sam')
  await page.getByTestId('profile-create').click()
  await page.getByTestId('profile-delete').last().click()
  const dialog = page.getByTestId('profile-delete-dialog')
  await expect(dialog).toBeVisible()

  // 1. The dialog, and only it (Settings used to close with it).
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(settings).toBeVisible()
  // 2. A tooltip over Settings.
  await page.getByTestId('close-settings').focus()
  await expect(tooltip(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(tooltip(page)).toBeHidden()
  await expect(settings).toBeVisible()
  // 3. Settings.
  await page.keyboard.press('Escape')
  await expect(settings).toBeHidden()
  expect(errors).toEqual([])
})

test('@player Esc closes one layer per press: a page over the side panel, a tooltip, then the panel', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  await page.getByTestId('open-playback').click()
  const panel = page.getByTestId('playback-panel')
  await expect(panel).toBeVisible()

  // 1. A page opened over the panel closes first; the panel stays.
  await page.getByTestId('menu-settings').click()
  const settings = page.getByTestId('settings-window')
  await expect(settings).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(settings).toBeHidden()
  await expect(panel).toBeVisible()
  // 2. A tooltip in the panel.
  await panel.getByRole('button', { name: 'Close playback options' }).focus()
  await expect(tooltip(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(tooltip(page)).toBeHidden()
  await expect(panel).toBeVisible()
  // 3. The panel.
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  expect(errors).toEqual([])
})
