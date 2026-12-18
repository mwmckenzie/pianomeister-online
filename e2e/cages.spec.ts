import { type Page } from '@playwright/test'
import { expect, test } from './fixtures'

import {
  choose,
  holdClock,
  openSidebarSection,
  seedPractice,
  segment,
  setLoopBars,
  setting,
  SONG_IDS,
  watchErrors,
} from './support'

/**
 * Milestone 10: hand cages. Each hand's keys per bar on the highway, from the song's hand
 * assignment; the toggles apply at render time.
 */

interface CageInfo {
  right: { count: number; visible: boolean }
  left: { count: number; visible: boolean }
  order: { pedal: number; cages: number; notes: number }
  style: 'byBar' | 'rolling' | 'none'
  rollingLoop: { startTick: number; endTick: number } | null
  appear: number
  masked: boolean
}

const cages = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { pianomeisterCages: () => CageInfo | null }).pianomeisterCages(),
  )

async function openPlayer(page: Page): Promise<void> {
  await page.goto('./#/?stats=1')
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
  await expect.poll(async () => (await cages(page))?.right.count ?? 0).toBeGreaterThan(0)
}

const toggle = (page: Page, key: string) => setting(page, key).getByRole('checkbox')

test('@cages @smoke both hands have cages, drawn over the pedal cage and behind the notes', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  const info = await cages(page)
  expect(info?.right.visible).toBe(true)
  expect(info?.left.visible).toBe(true)
  expect(info?.left.count).toBeGreaterThan(0)
  expect(info?.order.cages).toBeGreaterThan(info?.order.pedal ?? Infinity)
  expect(info?.order.cages).toBeLessThan(info?.order.notes ?? -Infinity)
  expect(errors).toEqual([])
})

test('@cages the global and per-hand toggles apply at once, without rebuilding', async ({
  page,
}) => {
  await openPlayer(page)
  const before = await cages(page)
  await openSidebarSection(page, 'cages')
  await toggle(page, 'handCages.left').uncheck()
  await expect.poll(async () => (await cages(page))?.left.visible).toBe(false)
  expect((await cages(page))?.right.visible).toBe(true)
  await toggle(page, 'handCages.show').uncheck()
  await expect.poll(async () => (await cages(page))?.right.visible).toBe(false)
  // The per-hand toggles hide with the global one.
  await expect(toggle(page, 'handCages.left')).toBeHidden()
  await toggle(page, 'handCages.show').check()
  await toggle(page, 'handCages.left').check()
  await expect.poll(async () => (await cages(page))?.left.visible).toBe(true)
  // Nothing was recomputed: the same cages.
  const after = await cages(page)
  expect([after?.right.count, after?.left.count]).toEqual([before?.right.count, before?.left.count])
  // The toggles are stored.
  await toggle(page, 'handCages.right').uncheck()
  await page.reload()
  // Rolling's cages arrive after the song: the left one's first, then the right one is off.
  await expect.poll(async () => (await cages(page))?.left.visible).toBe(true)
  expect((await cages(page))?.right.visible).toBe(false)
})

test('@cages Rolling: drawn once its plan arrives; switching style swaps only the cages', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  // The Default look starts on Rolling.
  await openSidebarSection(page, 'cages')
  await segment(page, 'handCages.style', 'By bar')
  await expect.poll(async () => (await cages(page))?.style).toBe('byBar')
  const byBar = await cages(page)
  await expect(setting(page, 'handCages.comfortSpan')).toBeHidden()
  await segment(page, 'handCages.style', 'Rolling')
  // The plan comes from the hands worker.
  await expect.poll(async () => (await cages(page))?.style).toBe('rolling')
  const rolling = await cages(page)
  expect(rolling?.right.visible).toBe(true)
  expect(rolling?.left.count).toBeGreaterThan(0)
  // Rolling's own settings show with it.
  await expect(setting(page, 'handCages.comfortSpan')).toBeVisible()
  await expect(setting(page, 'handCages.showMoves')).toBeVisible()
  await segment(page, 'handCages.style', 'By bar')
  await expect.poll(async () => (await cages(page))?.style).toBe('byBar')
  const back = await cages(page)
  expect([back?.right.count, back?.left.count]).toEqual([byBar?.right.count, byBar?.left.count])
  // Stored: Rolling again after a reload.
  await segment(page, 'handCages.style', 'Rolling')
  await page.reload()
  await expect.poll(async () => (await cages(page))?.style).toBe('rolling')
  expect(errors).toEqual([])
})

// The masks were switched only with the settings, so a plan arriving after the song drew its
// borders over the notes' edges until the next change; a shown pedal cage hid it (fix(m9)).
test('@cages Rolling: the notes are masked out of its cages from its arrival, without pedal sections', async ({
  page,
}) => {
  await openPlayer(page)
  await expect.poll(async () => (await cages(page))?.style).toBe('rolling')
  expect((await cages(page))?.masked).toBe(true)
  // The Default look has the pedal sections off: nothing else asks for the masks.
  await openSidebarSection(page, 'cages')
  await expect(toggle(page, 'pedal.show')).not.toBeChecked()
})

test('@cages Rolling: its cages fade in when the plan arrives, and settle fully shown (milestone 15)', async ({
  page,
}) => {
  test.setTimeout(90_000)
  const errors = watchErrors(page)
  await openPlayer(page)
  await openSidebarSection(page, 'cages')
  await segment(page, 'handCages.style', 'Rolling')
  await expect.poll(async () => (await cages(page))?.style).toBe('rolling')
  // A fresh page with Rolling stored, on a clock the test moves frame by frame: whenever the plan
  // arrives, its fade is seen from the start.
  await page.clock.install()
  await holdClock(page)
  await page.reload()
  const appear: number[] = []
  await expect(async () => {
    await page.clock.runFor(16)
    const info = await cages(page)
    if (info?.style === 'rolling') appear.push(info.appear)
    expect(appear.length).toBeGreaterThanOrEqual(30)
  }).toPass({ intervals: [0], timeout: 60_000 })
  // Part of the way in on some frames: a fade, not a pop; never back; then fully shown.
  expect(appear.filter((a) => a > 0 && a < 1).length).toBeGreaterThan(3)
  expect(appear).toEqual([...appear].sort((a, b) => a - b))
  expect(appear.at(-1)).toBe(1)
  expect(errors).toEqual([])
})

test('@cages @library a change of hand assignment in the Library updates the cages', async ({
  page,
}) => {
  await openPlayer(page)
  const both = await cages(page)
  // The Minuet's left hand is track 1 (channel 0): Hidden leaves only the right hand's cages.
  await page.goto('./#/library')
  await page
    .getByTestId('song-row')
    .filter({ has: page.getByTestId('song-title').getByText('Minuet in G', { exact: true }) })
    .click()
  await choose(page, page.getByTestId('hand-voice-1:0'), 'Hidden')
  await openPlayer(page)
  expect((await cages(page))?.left.count).toBe(0)
  expect((await cages(page))?.left.visible).toBe(false)
  expect((await cages(page))?.right.count).toBe(both?.right.count)
  await page.goto('./#/library')
  await page
    .getByTestId('song-row')
    .filter({ has: page.getByTestId('song-title').getByText('Minuet in G', { exact: true }) })
    .click()
  await choose(page, page.getByTestId('hand-voice-1:0'), 'Left')
  await openPlayer(page)
  expect((await cages(page))?.left.count).toBe(both?.left.count)
})

test('@cages @loop Rolling: a loop gets a plan of its own inside it, the song’s back when it goes', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  await openSidebarSection(page, 'cages')
  await segment(page, 'handCages.style', 'Rolling')
  await expect.poll(async () => (await cages(page))?.style).toBe('rolling')
  expect((await cages(page))?.rollingLoop).toBeNull()
  await page.keyboard.press('Escape')
  // Every frame until the loop's plan arrives: the song's cages stay up, never blank (round 8).
  await page.evaluate(() => {
    const w = window as unknown as {
      pianomeisterCages: () => {
        style: string
        right: { count: number; visible: boolean }
      } | null
      cageFrames: { style: string; count: number; visible: boolean }[]
    }
    w.cageFrames = []
    const sample = () => {
      const info = w.pianomeisterCages()
      if (info !== null) w.cageFrames.push({ style: info.style, ...info.right })
      if (w.cageFrames.length < 600) requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  })
  await setLoopBars(page, 5, 8)
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('loop-value')).toHaveText('bars 5–8')
  // The Minuet is in 3/4 at 480 ticks a beat: bars 5–8 are ticks 5760 to 11520.
  await expect
    .poll(async () => (await cages(page))?.rollingLoop)
    .toEqual({ startTick: 5760, endTick: 11520 })
  expect((await cages(page))?.style).toBe('rolling')
  const frames = await page.evaluate(
    () =>
      (window as unknown as { cageFrames: { style: string; count: number; visible: boolean }[] })
        .cageFrames,
  )
  expect(frames.length).toBeGreaterThan(0)
  // Rolling throughout: not blank, and not By bar's cages standing in.
  expect(frames.filter((f) => f.style !== 'rolling' || f.count === 0 || !f.visible)).toEqual([])
  await page.getByTestId('toggle-loop').click()
  await expect(page.getByTestId('loop-value')).toBeHidden()
  await expect.poll(async () => (await cages(page))?.rollingLoop ?? null).toBeNull()
  // The same loop again: its plan is kept, so the cages have it by the next frame (no poll).
  await page.getByTestId('toggle-loop').click()
  await expect(page.getByTestId('loop-value')).toHaveText('bars 5–8')
  const next = await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() =>
          resolve(
            (
              window as unknown as {
                pianomeisterCages: () => { rollingLoop: unknown } | null
              }
            ).pianomeisterCages()?.rollingLoop,
          ),
        ),
      ),
  )
  expect(next).toEqual({ startTick: 5760, endTick: 11520 })
  expect(errors).toEqual([])
})

test('@cages @playlists Rolling in listening: each song’s own plan, placed on the timeline', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  await seedPractice(page, {
    playlists: [
      {
        id: 'p',
        profileId: 'default',
        name: 'Two',
        // Study has Rolling cages.
        lookId: 'builtin:study',
        entries: [SONG_IDS.minuet, SONG_IDS.invention].map((songId) => ({ songId, lookId: null })),
        shuffle: false,
        repeat: 'off',
        createdAt: 1,
        updatedAt: 1,
        lastPlayedAt: null,
      },
    ],
  })
  await page.reload()
  await page.waitForFunction(() => 'pianomeisterListening' in window)
  await page.evaluate(() =>
    (
      window as unknown as { pianomeisterListening: { play(id: string): void } }
    ).pianomeisterListening.play('p'),
  )
  await expect(page.getByTestId('listening-hud')).toBeVisible()
  await expect.poll(async () => (await cages(page))?.style).toBe('rolling')
  const info = await cages(page)
  expect(info?.right.count).toBeGreaterThan(0)
  expect(info?.left.count).toBeGreaterThan(0)
  expect(errors).toEqual([])
})
