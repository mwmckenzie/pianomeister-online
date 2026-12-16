import { type Page } from '@playwright/test'
import { expect, test } from './fixtures'

import { writeMidiFile } from '../src/core/midi/writeMidiFile'
import { demoMidi } from '../src/core/testing/handDemos'
import { watchErrors } from './support'

/** Thirty short songs, each its own notes (uploads are told apart by their bytes). */
const SONGS = Array.from({ length: 30 }, (_, i) => ({
  name: `Shell song ${String(i + 1).padStart(2, '0')}`,
  buffer: Buffer.from(
    writeMidiFile(
      demoMidi.file([
        demoMidi.notes(
          Array.from({ length: 8 }, (_, n) => ({ midi: 40 + i + n, start: n * 240, length: 200 })),
          0,
        ),
      ]),
    ),
  ),
}))

/** Where the frame's × and title are: they must be the same on every page (decision 133). */
async function framePlace(page: Page): Promise<{ close: number[]; title: number }> {
  return page.evaluate(() => {
    const close = document.querySelector('[data-page-close]')?.getBoundingClientRect()
    const title = document.querySelector('.page-title')?.getBoundingClientRect()
    if (close === undefined || title === undefined) throw new Error('no page frame')
    return { close: [Math.round(close.x), Math.round(close.y)], title: Math.round(title.y) }
  })
}

/** The page's frame after it has settled (its list scrolled to the selected song). */
async function settledPlace(page: Page, own: string): Promise<{ close: number[]; title: number }> {
  // Pages are lazy chunks: wait for this one, by something only it has, before measuring it.
  await expect(page.getByTestId(own).first()).toBeVisible()
  await expect(page.locator('[data-page-close]')).toBeVisible()
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  )
  return framePlace(page)
}

for (const size of [
  { width: 1440, height: 900 },
  { width: 1472, height: 828 },
]) {
  test(`@library the page frame stays put on every page, with a song far down the list selected (${size.width} × ${size.height})`, async ({
    page,
  }) => {
    test.setTimeout(90_000)
    const errors = watchErrors(page)
    await page.setViewportSize(size)
    await page.goto('./#/library')
    await page
      .getByTestId('upload-input')
      .setInputFiles(
        SONGS.map((s) => ({ name: `${s.name}.mid`, mimeType: 'audio/midi', buffer: s.buffer })),
      )
    // A song far down the list, played: the Library selects it and centres it in the list.
    const far = page
      .getByTestId('song-row')
      .filter({ has: page.getByTestId('song-title').getByText('Shell song 28', { exact: true }) })
    await far.click()
    await page.getByTestId('details-play').click()
    await expect(page.getByTestId('hud-title')).toHaveText('Shell song 28')

    await page.goto('./#/stats')
    const expected = await settledPlace(page, 'stats-page')
    await page.goto('./#/library')
    await expect(
      page.getByTestId('song-row').filter({
        has: page.getByTestId('song-title').getByText('Shell song 28', { exact: true }),
      }),
    ).toHaveAttribute('aria-selected', 'true')
    // The list itself scrolled to it (it's still centred there)…
    await expect(
      page.getByTestId('song-row').filter({
        has: page.getByTestId('song-title').getByText('Shell song 28', { exact: true }),
      }),
    ).toBeInViewport()
    // …but the frame didn't move.
    expect(await settledPlace(page, 'song-row')).toEqual(expected)
    await page.getByTestId('tab-bookmarks').click()
    expect(await settledPlace(page, 'bookmark-manager')).toEqual(expected)
    await page.getByTestId('tab-playlists').click()
    expect(await settledPlace(page, 'playlists-page')).toEqual(expected)
    await page.getByTestId('tab-library').click()
    expect(await settledPlace(page, 'song-row')).toEqual(expected)
    // Settings opens over the player (AppPage), in the same frame.
    await page.goto('./#/')
    await expect(page.getByTestId('hud-title')).toHaveText('Shell song 28')
    await page.getByTestId('toggle-sidebar').click()
    await page.getByTestId('open-all-settings').click()
    await expect(page.getByTestId('settings-window')).toBeVisible()
    // Once its opening animation is over.
    await expect.poll(() => framePlace(page)).toEqual(expected)
    expect(errors).toEqual([])
  })
}
