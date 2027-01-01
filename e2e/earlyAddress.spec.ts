import type { Page } from '@playwright/test'

import { expect, test } from './fixtures'

/**
 * An address changed while the first page's script is still on its way is followed (issue #82):
 * typed, Back and Forward. The script waits until the change is made, so there's no luck in it.
 */
const library = (page: Page) => page.getByTestId('song-row').first()
const stats = (page: Page) => page.getByTestId('stats-page')

/** Runs `open`, and `change` while `view`'s script is asked for but not there yet. */
async function changeWhileLoading(
  page: Page,
  view: string,
  open: () => Promise<unknown>,
  change: () => Promise<unknown>,
): Promise<void> {
  let release = () => {}
  const released = new Promise<void>((resolve) => (release = resolve))
  const script = new RegExp(`/assets/${view}-[^/]*\\.js`)
  await page.route(script, async (route) => {
    await released
    await route.continue()
  })
  const asked = page.waitForRequest(script)
  await open()
  await asked
  await change()
  release()
}

const type = (page: Page, hash: string) => () =>
  page.evaluate((to) => void (window.location.hash = to), hash)

test('@library @stats an address typed while the first page loads is followed', async ({
  page,
}) => {
  await changeWhileLoading(page, 'StatsView', () => page.goto('./#/stats'), type(page, '#/library'))
  await expect(library(page)).toBeVisible()
  await expect(stats(page)).toHaveCount(0)
  expect(new URL(page.url()).hash).toBe('#/library')
})

test('@library @stats Back and Forward while the first page loads are followed', async ({
  page,
}) => {
  await page.goto('./#/library')
  await expect(library(page)).toBeVisible()
  await page.goto('./#/stats')
  await expect(stats(page)).toBeVisible()

  const reload = () => page.reload()
  await changeWhileLoading(page, 'StatsView', reload, () => page.evaluate(() => history.back()))
  await expect(library(page)).toBeVisible()
  expect(new URL(page.url()).hash).toBe('#/library')

  await changeWhileLoading(page, 'LibraryView', reload, () =>
    page.evaluate(() => history.forward()),
  )
  await expect(stats(page)).toBeVisible()
  expect(new URL(page.url()).hash).toBe('#/stats')
})

test('@welcome @library an address typed while Welcome loads is followed', async ({ page }) => {
  await changeWhileLoading(page, 'WelcomeView', () => page.goto('./'), type(page, '#/library'))
  await expect(library(page)).toBeVisible()
  await expect(page.getByTestId('welcome')).toHaveCount(0)
})
