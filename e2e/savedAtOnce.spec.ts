import type { Locator, Page } from '@playwright/test'

import { fakeMidi } from './fakeMidi'
import { expect, test } from './fixtures'
import { readStore, seedBookmark, seedPractice, SONG_IDS } from './support'

/**
 * What the screen shows is stored, even when the page is reloaded the next moment. On a slow
 * device (the CPU at a sixth of its speed) each of these was lost: the change showed first, and
 * the reload came before it was written. Polled: what the browser dropped with the page is written
 * as the next one opens the database.
 */
const SLOW = 6

async function slowDown(page: Page): Promise<void> {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: SLOW })
}

/** Clicks these in one go, then reloads as soon as the screen has drawn the change. */
async function clickThenReload(page: Page, buttons: Locator): Promise<void> {
  await Promise.all([
    page.waitForEvent('load'),
    buttons.evaluateAll((all) => {
      for (const button of all) (button as HTMLElement).click()
      requestAnimationFrame(() => location.reload())
    }),
  ])
  await expect(page.locator('#app')).not.toBeEmpty()
}

const names = async (page: Page, store: 'looks' | 'stages') =>
  (await readStore<{ name: string }>(page, store)).map((row) => row.name)

test.beforeEach(() => test.setTimeout(120_000))

/** The next page has to start first, at a sixth of the speed. */
const STARTED = { timeout: 60_000 }

test('@bookmarks an edited bookmark is stored when the page reloads right after', async ({
  page,
}) => {
  await page.goto('./#/')
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
  await seedPractice(page, {
    bookmarks: [{ ...seedBookmark('b', 'Middle', { startBar: 9, endBar: 16 }), checkBars: true }],
  })
  await page.goto('./#/bookmarks')
  await page.getByTestId('bookmark-row').filter({ hasText: 'Middle' }).click()
  await expect(page.getByTestId('bookmark-bars-checked')).toBeVisible()
  await slowDown(page)
  await clickThenReload(page, page.getByTestId('bookmark-bars-checked'))
  await expect
    .poll(
      async () => (await readStore<{ checkBars?: boolean }>(page, 'bookmarks'))[0]?.checkBars,
      STARTED,
    )
    .toBeUndefined()
})

test('@looks an edited look, and a deleted one, are stored when the page reloads right after', async ({
  page,
}) => {
  await page.goto('./#/')
  await page.getByTestId('toggle-sidebar').click()
  await page.getByTestId('sidebar-tab-look').click()
  await page.getByTestId('look-save-new').click()
  await page.getByTestId('look-name').fill('Before')
  await page.getByTestId('look-name-save').click()
  await expect(page.getByTestId('look-select')).toContainText('Before')
  await page.getByTestId('look-menu').click()
  await page.getByTestId('look-rename').click()
  await page.getByTestId('look-name').fill('After')
  await slowDown(page)
  await clickThenReload(page, page.getByTestId('look-name-save'))
  await expect.poll(() => names(page, 'looks'), STARTED).toEqual(['After'])

  await page.getByTestId('look-menu').click()
  await expect(page.getByTestId('look-delete')).toBeEnabled()
  await clickThenReload(page, page.getByTestId('look-delete'))
  await expect.poll(() => names(page, 'looks'), STARTED).toEqual([])
})

test('@stages an edited stage, and a deleted one, are stored when the page reloads right after', async ({
  page,
}) => {
  await page.goto('./#/')
  await page.getByTestId('toggle-sidebar').click()
  await page.getByTestId('sidebar-tab-stage').click()
  await page.getByTestId('stage-menu').click()
  await page.getByTestId('stage-save-new').click()
  await page.getByTestId('stage-name').fill('Before')
  await page.getByTestId('stage-name-save').click()
  await expect(page.getByTestId('stage-select')).toContainText('Before')
  await page.getByTestId('stage-menu').click()
  await page.getByTestId('stage-rename').click()
  await page.getByTestId('stage-name').fill('After')
  await slowDown(page)
  await clickThenReload(page, page.getByTestId('stage-name-save'))
  await expect.poll(() => names(page, 'stages'), STARTED).toEqual(['After'])

  await page.getByTestId('stage-menu').click()
  await expect(page.getByTestId('stage-delete')).toBeEnabled()
  await clickThenReload(page, page.getByTestId('stage-delete'))
  await expect.poll(() => names(page, 'stages'), STARTED).toEqual([])
})

test('@playlists songs added in quick succession are all stored when the page reloads right after', async ({
  page,
}) => {
  await page.goto('./#/playlists')
  await page.getByTestId('playlist-new').click()
  await expect(page.getByTestId('playlist-name')).toBeFocused()
  const add = page.getByTestId('playlist-add-button')
  await expect(add).not.toHaveCount(0)
  await slowDown(page)
  // Every song in the list, one click after another without a pause.
  const count = await add.count()
  await clickThenReload(page, add)
  await expect
    .poll(
      async () => (await readStore<{ entries: unknown[] }>(page, 'playlists'))[0]?.entries.length,
      STARTED,
    )
    .toBe(count)
})

test('@welcome the stopped bar is still stored when the app is opened and reloaded without playing', async ({
  page,
}) => {
  await page.goto('./#/')
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
  const key = 'lastOpened:default'
  const stopped = { songId: SONG_IDS.minuet, bookmarkId: null, bar: 26 }
  await seedPractice(page, { appState: [{ key, value: JSON.stringify(stopped) }] })
  await slowDown(page)
  await page.reload()
  await expect(page.getByTestId('hud-bar-beat')).toHaveText('26:1')
  await page.reload()
  await expect(page.getByTestId('hud-bar-beat')).toHaveText('26:1')
  const rows = await readStore<{ key: string; value: string }>(page, 'appState')
  expect(JSON.parse(rows.find((r) => r.key === key)?.value ?? '{}')).toEqual(stopped)
})

for (const how of ['while playing', 'right after a pause'] as const) {
  test(`@stats @midi practice time and the take are stored when the page reloads ${how}`, async ({
    page,
  }) => {
    // One note is too little to be kept: the developer switch keeps it all.
    await page.addInitScript(() => localStorage.setItem('pianomeister.everyLoop', 'on'))
    const midi = await fakeMidi(page, { picked: 'NV10S' })
    await page.goto('./#/?stats=1')
    await expect(page.getByTestId('sample-status')).toHaveText('loaded', { timeout: 60_000 })
    interface Seams {
      readonly pianomeisterInput: { connected(): boolean }
      readonly pianomeisterTiming: { position(): number }
    }
    await page.waitForFunction(() => (window as unknown as Seams).pianomeisterInput.connected())
    await page.getByTestId('play-pause').click()
    const past = (seconds: number) =>
      page.waitForFunction(
        (s) => (window as unknown as Seams).pianomeisterTiming.position() > s,
        seconds,
      )
    await past(1)
    await midi.send('NV10S', 0x90, 60, 80)
    await midi.send('NV10S', 0x80, 60, 0)
    await past(2)
    await slowDown(page)
    if (how === 'while playing') await page.reload()
    else await clickThenReload(page, page.getByTestId('play-pause'))
    const played = async () => {
      const [record] = await readStore<{ id: string; playedMs: number }>(page, 'playRecords')
      return record
    }
    await expect.poll(async () => (await played())?.playedMs, STARTED).toBeGreaterThan(1500)
    await expect
      .poll(async () => (await readStore(page, 'takes'))[0], STARTED)
      .toMatchObject({ id: (await played())?.id, noteCount: 1 })
  })
}

for (const how of ['while playing', 'right after a pause'] as const) {
  test(`@welcome @player the bar playback was at is kept when the page reloads ${how}`, async ({
    page,
  }) => {
    await page.goto('./#/?stats=1')
    await expect(page.getByTestId('sample-status')).toHaveText('loaded', { timeout: 60_000 })
    await page.getByTestId('play-pause').click()
    const bar = async () => Number(await page.getByTestId('hud-bar').textContent())
    await expect.poll(bar).toBeGreaterThanOrEqual(3)
    await slowDown(page)
    if (how === 'while playing') await page.reload()
    else await clickThenReload(page, page.getByTestId('play-pause'))
    // The player opens where it was.
    await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G', STARTED)
    await expect.poll(bar, STARTED).toBeGreaterThanOrEqual(3)
    await expect(page.getByTestId('transport-state')).not.toHaveText('playing')
  })
}
