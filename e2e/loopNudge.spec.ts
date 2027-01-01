import type { Page } from '@playwright/test'

import type { LoopRange } from '../src/core/transport/LoopRange'
import type { PlayRecord } from '../src/core/stats/PlayRecord'
import { expect, test } from './fixtures'
import { holdClock, readStore, seedBookmark, seedPractice, watchErrors } from './support'

/**
 * A command used while a loop nudge is still waiting (issue #76) applies it or drops it at once.
 * The clock is the test's, so the 400 ms never pass by themselves. No sound.
 */
const A = seedBookmark('a', 'Opening', { startBar: 5, endBar: 8 })
const B = seedBookmark('b', 'Middle', { startBar: 17, endBar: 32 })

const shown = (page: Page) => page.getByTestId('loop-value')
/** Longer than a nudge waits: one that was kept for later lands. */
const settle = (page: Page) => page.clock.runFor(600)

const bar = (page: Page) => page.getByTestId('hud-bar-beat')
/** The HUD's place in the song is drawn in a frame; a frame is far less than a nudge waits. */
const frame = (page: Page) => page.clock.runFor(50)

/** Clicks the timeline in the middle of a bar. */
async function clickBar(page: Page, at: number): Promise<void> {
  const box = await page.getByTestId('timeline').boundingBox()
  if (box === null) throw new Error('no timeline')
  await page.mouse.click(box.x + ((at - 0.5) / 64) * box.width, box.y + box.height / 2)
}

const recordedLoops = async (page: Page) =>
  (await readStore<PlayRecord>(page, 'playRecords')).map((r) => r.loop?.endBar)

/** The Minuet with "Opening" loaded, its loop's end nudged from bar 8 to 9, and still waiting. */
async function nudged(page: Page, loaded = true): Promise<void> {
  await page.clock.install()
  await page.goto('./#/')
  await expect(page.getByTestId('hud-bars')).toHaveText('64')
  await seedPractice(page, {
    bookmarks: [A, B],
    appState: [
      {
        key: 'lastOpened:default',
        value: JSON.stringify({ songId: A.songId, bookmarkId: 'a', bar: 5 }),
      },
    ],
  })
  await expect(page.getByTestId('hud-bookmark')).toHaveText('Opening')
  if (loaded) {
    await expect(page.getByTestId('sample-status')).toHaveText('loaded', { timeout: 30_000 })
  }
  await holdClock(page)
  await expect(shown(page)).toHaveText('bars 5–8')
  await page.keyboard.press('w')
  await expect(shown(page)).toHaveText('bars 5–9')
  // Not applied yet.
  await expect(page.getByTestId('timeline-loop-end')).toHaveText('8')
}

test('@loop @bookmarks saved right after a nudge, a bookmark has the loop shown', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await nudged(page)
  // Another tempo: without the nudge this would be a new bookmark too, of the old loop.
  await page.keyboard.press('+')
  await page.keyboard.press('b')
  const saved = async () =>
    (await readStore<{ id: string; config: { loop: LoopRange } }>(page, 'bookmarks')).filter(
      (b) => b.id !== 'a' && b.id !== 'b',
    )
  await expect.poll(async () => (await saved()).length).toBe(1)
  expect((await saved())[0]?.config.loop).toEqual({ startBar: 5, endBar: 9 })
  // Nothing lands afterwards: the new bookmark is what's loaded, unchanged.
  await settle(page)
  await expect(shown(page)).toHaveText('bars 5–9')
  await expect(page.getByTestId('hud-bookmark')).toContainText('5–9')
  await expect(page.getByTestId('hud-custom')).toBeHidden()
  expect(errors).toEqual([])
})

test('@loop Play right after a nudge plays the loop shown, and records only that', async ({
  page,
}) => {
  await nudged(page)
  await page.getByTestId('play-pause').click()
  // Without a moment passing on the page's clock.
  await expect(page.getByTestId('timeline-loop-end')).toHaveText('9')
  const loops = async () =>
    (await readStore<PlayRecord>(page, 'playRecords')).map((r) => r.loop?.endBar)
  await expect.poll(async () => (await loops()).length).toBeGreaterThan(0)
  await settle(page)
  await page.getByTestId('play-pause').click()
  expect(await loops()).toEqual([9])
})

test('@loop Pause right after a nudge applies it at once', async ({ page }) => {
  await nudged(page)
  await settle(page)
  await page.getByTestId('play-pause').click()
  await expect
    .poll(async () => (await readStore<PlayRecord>(page, 'playRecords')).length)
    .toBeGreaterThan(0)
  await page.keyboard.press('w')
  await expect(shown(page)).toHaveText('bars 5–10')
  await expect(page.getByTestId('timeline-loop-end')).toHaveText('9')
  await page.getByTestId('play-pause').click()
  await expect(page.getByTestId('timeline-loop-end')).toHaveText('10')
  // What was played was played on the loop before.
  const loops = (await readStore<PlayRecord>(page, 'playRecords')).map((r) => r.loop?.endBar)
  expect(loops).toEqual([9])
})

test('@loop a nudge is kept when the player is left right after it', async ({ page }) => {
  await nudged(page)
  await page.getByTestId('menu-library').click()
  await expect(page.getByTestId('song-row').first()).toBeVisible()
  await settle(page)
  await page.goBack()
  await expect(page.getByTestId('hud-bars')).toHaveText('64')
  await settle(page)
  await expect(shown(page)).toHaveText('bars 5–9')
  await expect(page.getByTestId('timeline-loop-end')).toHaveText('9')
  // The one the Loop button brings back, too.
  await page.keyboard.press('r')
  await expect(shown(page)).toBeHidden()
  await page.keyboard.press('r')
  await expect(shown(page)).toHaveText('bars 5–9')
})

test('@loop Loop off right after a nudge turns the loop off for good', async ({ page }) => {
  await nudged(page)
  await page.keyboard.press('r')
  await expect(shown(page)).toBeHidden()
  await settle(page)
  await expect(shown(page)).toBeHidden()
  await expect(page.getByTestId('timeline-loop')).toBeHidden()
})

test('@loop @bookmarks Back to bookmark right after a nudge drops it', async ({ page }) => {
  await nudged(page)
  await page.keyboard.press('u')
  await expect(shown(page)).toHaveText('bars 5–8')
  await settle(page)
  await expect(shown(page)).toHaveText('bars 5–8')
  await expect(page.getByTestId('hud-bookmark')).toHaveText('Opening')
})

test('@loop @bookmarks stepping to another bookmark right after a nudge drops it', async ({
  page,
}) => {
  await nudged(page)
  await page.clock.runFor(300)
  await page.keyboard.press(']')
  // At once, and not when its 400 ms are over, while the step still waits for its own.
  await expect(shown(page)).toHaveText('bars 5–8')
  await page.clock.runFor(200)
  await expect(shown(page)).toHaveText('bars 5–8')
  await settle(page)
  await expect(page.getByTestId('hud-bookmark')).toHaveText('Middle')
  await settle(page)
  await expect(shown(page)).toHaveText('bars 17–32')
  await expect(page.getByTestId('timeline-loop-end')).toHaveText('32')
})

test('@loop @bookmarks a bookmark loaded from the picker right after a nudge drops it', async ({
  page,
}) => {
  await nudged(page)
  await page.keyboard.press('o')
  await page.getByTestId('picker-bookmark').filter({ hasText: 'Middle' }).click()
  await page.getByTestId('picker-load').click()
  await expect(page.getByTestId('hud-bookmark')).toHaveText('Middle')
  await settle(page)
  await expect(shown(page)).toHaveText('bars 17–32')
  await expect(page.getByTestId('timeline-loop-end')).toHaveText('32')
})

for (const at of [7, 9]) {
  test(`@loop a click on bar ${at}, inside the nudged loop, applies it and goes there`, async ({
    page,
  }) => {
    await nudged(page)
    await clickBar(page, at)
    await expect(page.getByTestId('timeline-loop-end')).toHaveText('9')
    await frame(page)
    await expect(bar(page)).toHaveText(`${at}:1`)
    // No jump to the loop's start afterwards.
    await settle(page)
    await expect(bar(page)).toHaveText(`${at}:1`)
    await expect(shown(page)).toHaveText('bars 5–9')
  })
}

test('@loop a click outside the nudged loop applies the nudge and lands on its start', async ({
  page,
}) => {
  await nudged(page)
  await page.keyboard.press('x')
  await expect(shown(page)).toHaveText('bars 6–9')
  await clickBar(page, 20)
  // At once, before the 400 ms are over.
  await expect(page.getByTestId('timeline-loop-start')).toHaveText('6')
  await expect(page.getByTestId('timeline-loop-end')).toHaveText('9')
  await frame(page)
  await expect(bar(page)).toHaveText('6:1')
  await settle(page)
  await expect(shown(page)).toHaveText('bars 6–9')
  await expect(bar(page)).toHaveText('6:1')
})

test('@loop with the loop off, a click outside the nudged loop applies the nudge too', async ({
  page,
}) => {
  await nudged(page)
  await page.keyboard.press('r')
  await expect(shown(page)).toBeHidden()
  await page.keyboard.press('w')
  await expect(shown(page)).toHaveText('bars 5–10')
  await clickBar(page, 20)
  // A nudge turns the loop on, so the place outside it is its start.
  await expect(page.getByTestId('timeline-loop-end')).toHaveText('10')
  await settle(page)
  await expect(shown(page)).toHaveText('bars 5–10')
  await expect(bar(page)).toHaveText('5:1')
})

for (const [at, lands] of [
  [8, 8],
  [20, 6],
] as const) {
  test(`@loop a click on bar ${at} in the overview applies the nudge first`, async ({ page }) => {
    await nudged(page)
    await settle(page)
    await page.getByTestId('overview-toggle').click()
    const roll = page.getByTestId('overview-strip').getByTestId('roll')
    await expect(roll).toBeVisible()
    await settle(page)
    const box = await roll.boundingBox()
    if (box === null) throw new Error('no roll')
    await page.keyboard.press('x')
    await expect(shown(page)).toHaveText('bars 6–9')
    await page.mouse.click(box.x + 20 + ((at - 0.5) * (box.width - 40)) / 64, box.y + 120)
    await expect(page.getByTestId('timeline-loop-start')).toHaveText('6')
    await settle(page)
    await expect(bar(page)).toHaveText(`${lands}:1`)
  })
}

test('@loop a click inside the nudged loop while playing plays on from there', async ({ page }) => {
  await nudged(page)
  await settle(page)
  await page.getByTestId('play-pause').click()
  // Play waits for the browser's audio first: nudged before that, all of it is on the new loop.
  await expect(async () => {
    await frame(page)
    await expect(page.getByTestId('transport-state')).toHaveText('playing', { timeout: 100 })
  }).toPass()
  await page.keyboard.press('w')
  await expect(page.getByTestId('timeline-loop-end')).toHaveText('9')
  await clickBar(page, 7)
  await expect(page.getByTestId('timeline-loop-end')).toHaveText('10')
  await settle(page)
  // The audio runs in real time: bar 7 or a little on, with bars to go before the loop wraps.
  await expect(bar(page)).toHaveText(/^([789]|10):/)
  await page.getByTestId('play-pause').click()
  // Each part was recorded on the loop it was played on.
  await expect.poll(() => recordedLoops(page)).toHaveLength(2)
  expect((await recordedLoops(page)).sort()).toEqual([10, 9])
})

for (const how of ['key', 'button'] as const) {
  test(`@loop Next bar (${how}) right after a nudge applies it and steps from where the playhead is`, async ({
    page,
  }) => {
    await nudged(page)
    await clickBar(page, 8)
    await frame(page)
    await page.keyboard.press('w')
    await expect(shown(page)).toHaveText('bars 5–10')
    if (how === 'key') await page.keyboard.press('ArrowRight')
    else await page.getByRole('button', { name: 'Next bar' }).click()
    await expect(page.getByTestId('timeline-loop-end')).toHaveText('10')
    await settle(page)
    await expect(bar(page)).toHaveText('9:1')
  })
}

test('@loop Stop right after a nudge applies it and waits at the new start', async ({ page }) => {
  await nudged(page)
  await page.keyboard.press('x')
  await expect(shown(page)).toHaveText('bars 6–9')
  await page.keyboard.press('Home')
  await expect(page.getByTestId('timeline-loop-start')).toHaveText('6')
  await frame(page)
  await expect(bar(page)).toHaveText('6:1')
})

test('@loop @welcome Home right after a nudge applies it', async ({ page }) => {
  await nudged(page)
  await page.keyboard.press('x')
  await page.keyboard.press('h')
  await expect(page.getByTestId('welcome')).toBeVisible()
  // Hidden under Home, but there. The bar to resume at is the new start.
  await expect(page.getByTestId('timeline-loop-start')).toHaveText('6')
  await expect
    .poll(async () => {
      const rows = await readStore<{ key: string; value: string }>(page, 'appState')
      const last = rows.find((r) => r.key === 'lastOpened:default')
      return last === undefined ? null : (JSON.parse(last.value) as { bar?: number }).bar
    })
    .toBe(6)
})

test('@loop in the loop editor, Play from here right after a nudge plays the loop shown', async ({
  page,
}) => {
  await nudged(page)
  await settle(page)
  await page.getByTestId('menu-loop-editor').click()
  await expect(page.getByTestId('loop-editor')).toBeVisible()
  await page.keyboard.press('w')
  await page.getByTestId('editor-play-from').first().click()
  await expect.poll(async () => (await recordedLoops(page)).length).toBeGreaterThan(0)
  await settle(page)
  expect(await recordedLoops(page)).toEqual([10])
})

test('@loop @bookmarks a bookmark’s bars edited right after a nudge win over it', async ({
  page,
}) => {
  await nudged(page)
  await page.keyboard.press('u')
  await page.getByTestId('menu-loop-editor').click()
  const editor = page.getByTestId('loop-editor')
  await editor.getByTestId('lane-item').filter({ hasText: 'Opening' }).getByRole('button').click()
  await page.keyboard.press('w')
  await editor.getByTestId('editor-from').fill('6')
  await editor.getByTestId('editor-from').press('Enter')
  await expect
    .poll(async () => {
      const all = await readStore<{ id: string; config: { loop: LoopRange } }>(page, 'bookmarks')
      return all.find((b) => b.id === 'a')?.config.loop
    })
    .toEqual({ startBar: 6, endBar: 8 })
  await settle(page)
  await page.getByTestId('editor-back').click()
  await expect(shown(page)).toHaveText('bars 6–8')
  await expect(page.getByTestId('hud-bookmark')).toHaveText('Opening')
})

test('@loop Play waiting for the piano starts on the loop nudged meanwhile', async ({ page }) => {
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/samples/**', async (route) => {
    await held
    await route.fallback()
  })
  await nudged(page, false)
  await settle(page)
  await page.getByTestId('play-pause').click()
  await expect(page.getByTestId('play-pause')).toHaveAttribute('data-waiting', 'yes')
  await page.keyboard.press('w')
  await expect(shown(page)).toHaveText('bars 5–10')
  release()
  await expect(page.getByTestId('timeline-loop-end')).toHaveText('10', { timeout: 20_000 })
  await expect.poll(async () => (await recordedLoops(page)).length).toBeGreaterThan(0)
  expect(await recordedLoops(page)).toEqual([10])
})

test('@loop tempo and metronome changes leave a waiting nudge alone', async ({ page }) => {
  await nudged(page)
  await page.keyboard.press('-')
  await page.keyboard.press('m')
  await expect(shown(page)).toHaveText('bars 5–9')
  await expect(page.getByTestId('timeline-loop-end')).toHaveText('8')
  await settle(page)
  await expect(page.getByTestId('timeline-loop-end')).toHaveText('9')
  await expect(page.getByTestId('hud-tempo-percent')).not.toHaveText('100%')
})
