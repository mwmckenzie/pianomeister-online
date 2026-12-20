import { type Page } from '@playwright/test'

import type { PlayRecord } from '../src/core/stats/PlayRecord'
import type { Take } from '../src/core/play/Take'
import { fakeMidi } from './fakeMidi'
import { expect, test } from './fixtures'
import {
  holdClock,
  readStore,
  seedBookmark,
  seedPractice,
  setLoopBars,
  watchErrors,
} from './support'

/** Next / Previous bookmark on the player (fix(m7.5), brief decision 89). No sound. */
const PIANO = 'NV10S'
const MARKS = [
  // Saved in another order than the bars'.
  seedBookmark('c', 'Trio', { startBar: 33, endBar: 40 }, { tempoPercent: 80 }),
  seedBookmark('a', 'Opening', { startBar: 1, endBar: 4 }),
  seedBookmark('b', 'Middle', { startBar: 17, endBar: 32 }, { tempoPercent: 90 }),
]

const toast = (page: Page) => page.getByTestId('toast')
/** What's loaded, as the HUD names it: a bookmark, or Full song. */
const loaded = (page: Page) => page.getByTestId(/^hud-(bookmark|full-song)$/)
/** The stepping pause passes only when the test says so. */
const settle = (page: Page) => page.clock.runFor(450)

/** The HUD's clock and state are drawn in a frame, which waits for the held clock. */
const frame = (page: Page) => page.clock.runFor(50)

/** The Minuet loaded with these bookmarks and the samples in, the page's clock held. */
async function openPlayer(page: Page, bookmarks: readonly object[], path = './#/'): Promise<void> {
  await page.clock.install()
  await page.goto(path)
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
  if (bookmarks.length > 0) await seedPractice(page, { bookmarks })
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
  await expect(page.getByTestId('sample-status')).toHaveText('loaded', { timeout: 30_000 })
}

test('@bookmarks @shortcuts ] and [ step through the song’s bookmarks by bars and stop at both ends', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openPlayer(page, MARKS)
  await holdClock(page)
  await page.keyboard.press(']')
  // Said at once, loaded once stepping pauses.
  await expect(toast(page)).toHaveText(/Opening · Bars 1–4 · 100%/)
  await expect(loaded(page)).toHaveText('Full song')
  await settle(page)
  await expect(loaded(page)).toHaveText('Opening')

  await page.keyboard.press('[')
  await expect(toast(page)).toHaveText(/First bookmark/)
  await settle(page)
  await expect(loaded(page)).toHaveText('Opening')

  for (const [name, notice, tempo, bar] of [
    ['Middle', /Middle · Bars 17–32 · 90%/, '90%', '17:1'],
    ['Trio', /Trio · Bars 33–40 · 80%/, '80%', '33:1'],
  ] as const) {
    await page.keyboard.press(']')
    await expect(toast(page)).toHaveText(notice)
    await settle(page)
    await expect(loaded(page)).toHaveText(name)
    await expect(page.getByTestId('hud-tempo-percent')).toHaveText(tempo)
    await frame(page)
    await expect(page.getByTestId('hud-bar-beat')).toHaveText(bar)
  }
  await page.keyboard.press(']')
  await expect(toast(page)).toHaveCount(1)
  await expect(toast(page)).toHaveText(/Last bookmark/)
  await settle(page)
  await expect(loaded(page)).toHaveText('Trio')
  await page.keyboard.press('[')
  await settle(page)
  await expect(loaded(page)).toHaveText('Middle')
  expect(errors).toEqual([])
})

test('@bookmarks from a setup between bookmarks, the next and previous go by the loop start', async ({
  page,
}) => {
  await openPlayer(page, MARKS)
  await setLoopBars(page, 10, 12)
  await page.getByTestId('open-playback').click()
  await expect(page.getByTestId('hud-custom')).toContainText('Bars 10–12')
  await holdClock(page)
  await page.keyboard.press(']')
  await settle(page)
  await expect(loaded(page)).toHaveText('Middle')

  // A change of tempo: no longer Middle. Its own start bar is neither before nor after.
  await page.keyboard.press('+')
  await expect(page.getByTestId('hud-custom')).toBeVisible()
  await page.keyboard.press('[')
  await settle(page)
  await expect(loaded(page)).toHaveText('Opening')
})

test('@bookmarks a fast run of steps says each one and loads only the last', async ({ page }) => {
  const errors = watchErrors(page)
  await openPlayer(page, MARKS)
  await holdClock(page)
  // Every bookmark the player loads is stored as the last opened one.
  await page.evaluate(() => {
    const seen: string[] = []
    Object.assign(window, { seen })
    const hud = document.querySelector('[data-testid="hud-bookmark"]')?.closest('main')
    new MutationObserver(() => {
      const now = document.querySelector('[data-testid="hud-bookmark"]')?.textContent ?? ''
      if (now !== '' && seen[seen.length - 1] !== now) seen.push(now)
    }).observe(hud ?? document.body, { subtree: true, childList: true, characterData: true })
  })
  for (const name of ['Opening', 'Middle', 'Trio']) {
    await page.keyboard.press(']')
    await expect(toast(page)).toHaveCount(1)
    await expect(toast(page)).toContainText(name)
    await page.clock.runFor(100)
  }
  // Past the end while it's on its way: said, then the bookmark that loads has the last word.
  await page.keyboard.press(']')
  await expect(toast(page)).toContainText('Last bookmark')
  await settle(page)
  await expect(loaded(page)).toHaveText('Trio')
  await expect(toast(page)).toHaveCount(1)
  await expect(toast(page)).toContainText('Trio · Bars 33–40 · 80%')
  const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen)
  expect(seen.filter((name) => name !== 'Full song')).toEqual(['Trio'])
  await page.clock.runFor(2500)
  await expect(toast(page)).toHaveCount(0)
  expect(errors).toEqual([])
})

test('@bookmarks a step overtaken by another choice, or whose bookmark is gone, names nothing', async ({
  page,
}) => {
  await openPlayer(page, MARKS)
  await holdClock(page)
  await page.keyboard.press(']')
  await expect(toast(page)).toContainText('Opening')
  // Another song before the step has loaded.
  await page.keyboard.press('o')
  await settle(page)
  await expect(page.getByTestId('song-picker')).toBeVisible()
  await expect(loaded(page)).toHaveText('Opening')
  await page.keyboard.press('Escape')
  await page.clock.runFor(1000)
  await expect(page.getByTestId('song-picker')).toBeHidden()

  // Deleted in another tab meanwhile: the load finds Full song, and the notice goes.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('pianomeister')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const tx = open.result.transaction('bookmarks', 'readwrite')
          tx.objectStore('bookmarks').delete('b')
          tx.oncomplete = () => {
            open.result.close()
            resolve()
          }
        }
      }),
  )
  await page.keyboard.press(']')
  await expect(toast(page)).toContainText('Middle')
  await settle(page)
  await expect(loaded(page)).toHaveText('Full song')
  await expect(toast(page)).toHaveCount(0)
})

test('@bookmarks a song without bookmarks says so, and playback goes on', async ({ page }) => {
  await openPlayer(page, [])
  await page.keyboard.press('Space')
  await expect(page.getByTestId('transport-state')).toHaveText('playing')
  await page.keyboard.press(']')
  await expect(toast(page)).toHaveText(/No bookmarks in this song/)
  await page.keyboard.press('[')
  await expect(toast(page)).toHaveCount(1)
  await expect(page.getByTestId('transport-state')).toHaveText('playing')
  await expect(loaded(page)).toHaveText('Full song')
})

test('@bookmarks @midi a step while playing stops, loads and saves the take; the ends leave it playing', async ({
  page,
}) => {
  const midi = await fakeMidi(page, { picked: PIANO })
  // Every loop's notes are kept, however few were played.
  await page.addInitScript(() => localStorage.setItem('pianomeister.everyLoop', 'on'))
  await openPlayer(page, MARKS.slice(1), './#/?stats=1')
  await page.waitForFunction(() =>
    (
      window as unknown as { pianomeisterInput?: { connected(): boolean } }
    ).pianomeisterInput?.connected(),
  )
  await holdClock(page)
  const state = page.getByTestId('transport-state')
  const playing = () =>
    expect(async () => {
      await frame(page)
      await expect(state).toHaveText('playing', { timeout: 200 })
    }).toPass()
  await page.keyboard.press(']')
  await settle(page)
  await expect(loaded(page)).toHaveText('Opening')
  await page.keyboard.press('Space')
  await playing()
  // Nothing before it: said, and the song plays on.
  await page.keyboard.press('[')
  await expect(toast(page)).toContainText('First bookmark')
  await frame(page)
  await expect(state).toHaveText('playing')

  await midi.send(PIANO, 0x90, 74, 80)
  await midi.send(PIANO, 0x80, 74, 0)
  await page.keyboard.press(']')
  await frame(page)
  await expect(state).not.toHaveText('playing')
  // Saved at the stop, under the bookmark it was played in: before the next one loads.
  await expect
    .poll(async () =>
      (await readStore<Take>(page, 'takes')).map((t) => [
        t.bookmarkId,
        t.loop?.startBar,
        t.noteCount,
      ]),
    )
    .toEqual([['a', 1, 1]])
  await settle(page)
  await expect(loaded(page)).toHaveText('Middle')
  await frame(page)
  await expect(state).not.toHaveText('playing')
  await expect(page.getByTestId('hud-bar-beat')).toHaveText('17:1')
  const records = await readStore<PlayRecord>(page, 'playRecords')
  expect(records.map((r) => r.bookmarkId)).toEqual(['a'])

  // Play right after a step plays the bookmark stepped to.
  await page.keyboard.press('[')
  await page.keyboard.press('Space')
  await playing()
  await expect(loaded(page)).toHaveText('Opening')
})
