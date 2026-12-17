import type { Locator, Page } from '@playwright/test'

import { expect, test } from './fixtures'
import { SONG_IDS, watchErrors } from './support'

/**
 * Milestone 11 Phase 1e: every page on the shared shell. Its × and Esc go back to where it was
 * opened from; Esc closes an open tooltip first (the Esc rule); the × is in the same spot on
 * every page, Settings included.
 */

async function openPlayer(page: Page): Promise<void> {
  await page.goto('./#/')
  await expect(page.getByTestId('hud-bars')).toHaveText('64')
}

/** The visible ×'s box, rounded: the same on every page. */
async function closeSpot(page: Page): Promise<string> {
  const box = await page.locator('[data-page-close]').filter({ visible: true }).boundingBox()
  return box === null ? 'none' : [box.x, box.y, box.width, box.height].map(Math.round).join(',')
}

/** Esc with the ×'s tooltip open closes only the tooltip; the next closes the page. */
async function escTooltipThenPage(page: Page, shown: Locator): Promise<void> {
  // Pointed at anew until it shows: a page still settling can slip out from under the pointer.
  await expect(async () => {
    await page.mouse.move(5, 400)
    await page.locator('[data-page-close]').filter({ visible: true }).hover()
    await expect(page.getByRole('tooltip')).toBeVisible({ timeout: 2_000 })
  }).toPass()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('tooltip')).toHaveCount(0)
  await expect(shown).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(shown).toHaveCount(0)
}

test('@library the Library, Bookmarks and Playlists close back to where they were opened', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  await page.getByTestId('menu-library').click()
  await expect(page.getByTestId('song-row').first()).toBeVisible()
  const spot = await closeSpot(page)
  // The tabs replace each other: × leaves all three at once, for the player.
  await page.getByTestId('tab-bookmarks').click()
  await expect(page.getByTestId('bookmark-manager')).toBeVisible()
  expect(await closeSpot(page)).toBe(spot)
  await page.getByTestId('tab-playlists').click()
  await expect(page.getByTestId('playlists-page')).toBeVisible()
  expect(await closeSpot(page)).toBe(spot)
  await page.getByTestId('page-close').click()
  await expect(page.getByTestId('hud-title')).toBeVisible()

  // From Home, back to Home; Esc as the topmost layer.
  await page.keyboard.press('h')
  await expect(page.getByTestId('welcome')).toBeVisible()
  await page.getByTestId('menu-library').click()
  await expect(page.getByTestId('song-row').first()).toBeVisible()
  await escTooltipThenPage(page, page.getByTestId('song-row').first())
  await expect(page.getByTestId('welcome')).toBeVisible()
  expect(errors).toEqual([])
})

test('@stats Stats closes back to where it was opened, by × or Esc', async ({ page }) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  await page.getByTestId('menu-stats').click()
  await expect(page.getByTestId('stats-page')).toBeVisible()
  await escTooltipThenPage(page, page.getByTestId('stats-page'))
  await expect(page.getByTestId('hud-title')).toBeVisible()
  expect(errors).toEqual([])
})

test('@hands Review hands closes to the Library on its song', async ({ page }) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  await page.goto(`./#/hands/${SONG_IDS.minuet}`)
  await expect(page.getByTestId('review-counts')).toHaveText(/Right [1-9]\d* notes/)
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('review-hands')).toHaveCount(0)
  await expect(
    page
      .getByTestId('song-row')
      .filter({ has: page.getByTestId('song-title').getByText('Minuet in G', { exact: true }) }),
  ).toHaveAttribute('aria-selected', 'true')
  expect(errors).toEqual([])
})

test('@settings About: the copyright above the credits, and the third-party notices in a new tab', async ({
  page,
}) => {
  await openPlayer(page)
  await page.keyboard.press(',')
  await page.getByRole('tab', { name: 'About' }).click()
  await expect(page.getByTestId('about-copyright')).toHaveText(
    '© 2026 Matthew McKenzie. All rights reserved.',
  )
  const notices = page.getByTestId('about-notices')
  await expect(notices).toHaveAttribute(
    'href',
    'https://github.com/mwmckenzie/pianomeister-online/blob/main/THIRD_PARTY_NOTICES.md',
  )
  await expect(notices).toHaveAttribute('target', '_blank')
  // Above the credits: the copyright comes first in the tab.
  const above = await page.evaluate(() => {
    const copyright = document.querySelector('[data-testid="about-copyright"]')
    const credits = [...document.querySelectorAll('h3')].find((h) => h.textContent === 'Credits')
    return copyright !== null && credits !== undefined
      ? Boolean(copyright.compareDocumentPosition(credits) & Node.DOCUMENT_POSITION_FOLLOWING)
      : false
  })
  expect(above).toBe(true)
})

test('@bench the benchmark is a full page: × and Esc back to About', async ({ page }) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  await page.keyboard.press(',')
  await page.getByRole('tab', { name: 'About' }).click()
  const settingsSpot = await closeSpot(page)
  await page.getByTestId('about-bench').click()
  await expect(page.getByTestId('bench-page')).toBeVisible()
  await expect(page.getByTestId('settings-window')).toHaveCount(0)
  expect(await closeSpot(page)).toBe(settingsSpot)
  await escTooltipThenPage(page, page.getByTestId('bench-page'))
  expect(errors).toEqual([])
})

test('@loop the loop editor’s × lines up with the other pages’ and goes back', async ({ page }) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  await page.getByTestId('menu-stats').click()
  await expect(page.getByTestId('stats-page')).toBeVisible()
  const spot = await closeSpot(page)
  await page.getByTestId('page-close').click()
  await expect(page.getByTestId('hud-title')).toBeVisible()
  await page.getByTestId('stage').click()
  await page.keyboard.press('KeyE')
  await expect(page.getByTestId('loop-editor')).toBeVisible()
  expect(await closeSpot(page)).toBe(spot)
  await escTooltipThenPage(page, page.getByTestId('loop-editor'))
  await expect(page.getByTestId('hud-title')).toBeVisible()
  expect(errors).toEqual([])
})
