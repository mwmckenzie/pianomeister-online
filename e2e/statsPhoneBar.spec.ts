import type { Page } from '@playwright/test'

import { expect, test } from './fixtures'
import { seedTakes } from './openAnalysis'
import { practisedTake } from './practisedTakes'
import { choose, readStore, seedPractice, SONG_IDS } from './support'

/**
 * Stats' top bar on a phone (issue #81): the range on one row, the song and "Practice analysis" on
 * the next, and the same height whatever is chosen. From takes made up by rules. No sound.
 */
const LONG = 'Allegretto in A minor (from The First Steps, Op. 82)'

/** Practice of three songs, and a measured take of one of them. */
async function seed(page: Page, measured: 'minuet' | 'allegretto'): Promise<void> {
  const startedAt = Date.now() - 86_400_000
  const record = (songId: string) => ({
    id: songId,
    profileId: 'default',
    sessionId: songId,
    songId,
    bookmarkId: `full:${songId}`,
    startedAt,
    playedMs: 900_000,
    plays: 4,
    tempoPercent: 75,
    loop: null,
  })
  const loop = { startBar: 1, endBar: 4 }
  await seedTakes(page, [
    practisedTake({
      of: measured,
      id: measured,
      startedAt,
      loop,
      times: 6,
      practising: 'both',
      play: () => ({}),
    }),
  ])
  await seedPractice(page, {
    bookmarks: [],
    playRecords: [record(SONG_IDS.minuet), record(SONG_IDS.canon), record(SONG_IDS.allegretto)],
  })
}

interface Box {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

async function boxOf(page: Page, testId: string): Promise<Box> {
  const box = await page.getByTestId(testId).boundingBox()
  if (box === null) throw new Error(`${testId} isn't shown`)
  return box
}

/** The bar as it should be, with the song chosen; its height. */
async function expectTwoRows(page: Page, width: number, withButton: boolean): Promise<number> {
  await expect(page.getByTestId('stats-analysis')).toHaveCount(withButton ? 1 : 0)
  const range = await boxOf(page, 'stats-range')
  const song = await boxOf(page, 'stats-song')
  // The range is one row, across the bar.
  const tops = await page
    .getByTestId('stats-range')
    .locator('[data-value]')
    .evaluateAll((all) => all.map((e) => Math.round(e.getBoundingClientRect().top)))
  expect(tops).toHaveLength(4)
  expect(new Set(tops).size).toBe(1)
  expect(range.x).toBe(16)
  expect(range.width).toBe(width - 32)
  // The song is under it, on one row: its words on one line.
  expect(song.x).toBe(16)
  expect(song.y).toBeGreaterThanOrEqual(range.y + range.height)
  expect(song.height).toBe(44)
  let end = song.x + song.width
  if (withButton) {
    const button = await boxOf(page, 'stats-analysis')
    expect(button.y).toBe(song.y)
    expect(button.height).toBe(song.height)
    expect(button.x).toBeGreaterThanOrEqual(end)
    // Its words fit inside it.
    expect(
      await page.getByTestId('stats-analysis').evaluate((e) => e.scrollWidth <= e.clientWidth),
    ).toBe(true)
    end = button.x + button.width
  }
  expect(end).toBe(width - 16)
  return (await page.locator('.page-head').boundingBox())?.height ?? 0
}

const isCut = (page: Page) =>
  page
    .getByTestId('stats-song')
    .locator('> span')
    .first()
    .evaluate((e) => e.scrollWidth > e.clientWidth)

for (const width of [390, 360]) {
  test(`@stats @touch on a phone ${width} px wide the top bar is two rows, whatever is chosen`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 780 })
    await page.goto('./#/stats')
    await expect(page.getByTestId('stats-page')).toBeVisible()
    await seed(page, 'minuet')
    const song = page.getByTestId('stats-song')
    const heights: number[] = []

    await expect(song).toHaveAccessibleName('Song: All songs')
    heights.push(await expectTwoRows(page, width, false))
    await choose(page, song, 'Minuet in G')
    await expect(page.getByTestId('stats-analysis')).toBeVisible()
    heights.push(await expectTwoRows(page, width, true))
    await choose(page, song, 'Canon in D')
    heights.push(await expectTwoRows(page, width, false))
    await choose(page, song, LONG)
    heights.push(await expectTwoRows(page, width, false))

    // The same song, now with a measured take.
    await seed(page, 'allegretto')
    await expect.poll(async () => (await readStore(page, 'takes')).length).toBe(2)
    await expect(song).toHaveAccessibleName('Song: All songs')
    await song.click()
    // Whole in the list, and as the button's name and hint; cut in the button.
    const option = page.getByRole('option', { name: LONG, exact: true })
    await expect(option).toBeVisible()
    expect(await option.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true)
    await option.click()
    await expect(page.getByTestId('stats-analysis')).toBeVisible()
    heights.push(await expectTwoRows(page, width, true))
    expect(await isCut(page)).toBe(true)
    await expect(song).toHaveAccessibleName(`Song: ${LONG}`)
    await expect(song).toHaveAttribute('title', LONG)

    expect(new Set(heights).size).toBe(1)
  })
}
