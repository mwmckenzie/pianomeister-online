import { type Page } from '@playwright/test'

import { test } from './fixtures'

/**
 * An iPhone sideways (range-safari): the notch's inset on the left, the home bar's at the bottom.
 * Chromium can't emulate env(safe-area-inset-*), so the app's own tokens take the values.
 */
export async function emulateSafeAreas(page: Page): Promise<void> {
  if (test.info().project.name !== 'range-safari') return
  await page.addInitScript(() => {
    const root = document.documentElement.style
    root.setProperty('--safe-left', '47px')
    root.setProperty('--safe-right', '47px')
    root.setProperty('--safe-bottom', '21px')
  })
}
