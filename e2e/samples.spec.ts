import { type Page, type Route } from '@playwright/test'
import { expect, test } from './fixtures'

import { SONG_IDS, seedPractice, watchErrors } from './support'

/**
 * Milestone 14: the piano in two passes. The first pass (29 files) is let through and the rest
 * held back, so the swap to the full piano happens while a song, a loop or a crossfade plays.
 * Silent: Playwright's Chrome is muted, and nothing here checks sound, only the status line, the
 * transport and that no note starts twice (`?stats=1`'s count of each note's start).
 */
const FIRST_PASS_FILES = 29
const ALL_FILES = 226

interface Held {
  /** Requests held so far. */
  readonly held: () => number
  /** Lets every sample through from now on, the held ones first. */
  readonly release: () => Promise<void>
  /** Lets the first `n` requests through (the first pass), holding the rest. */
  readonly allow: (n: number) => Promise<void>
}

/** Holds the sample requests after the first `through`. Routing turns the HTTP cache off. */
async function holdSamples(page: Page, through: number): Promise<Held> {
  let allowed = through
  let passed = 0
  let open = false
  const held: Route[] = []
  await page.route('**/samples/**', async (route) => {
    if (open || passed < allowed) {
      passed++
      await route.fallback()
    } else held.push(route)
  })
  const releaseUpTo = async () => {
    while (held.length > 0 && (open || passed < allowed)) {
      passed++
      await (held.shift() as Route).fallback()
    }
  }
  return {
    held: () => held.length,
    release: async () => {
      open = true
      await releaseUpTo()
    },
    allow: async (n) => {
      allowed = n
      await releaseUpTo()
    },
  }
}

/** `?stats=1`'s listening hook, in the page. */
interface ListeningHook {
  play: (id: string) => void
  state: () => { parts: { songId: string; startSec: number }[]; current: number } | null
  position: () => number
  seek: (seconds: number) => void
}
declare global {
  // Defined in the page by the player with ?stats=1; called inside page.evaluate.
  function listening(): ListeningHook
}

const status = (page: Page) => page.getByTestId('sample-status')
const starts = (page: Page) =>
  page.evaluate(() =>
    (
      window as unknown as {
        pianomeisterSamples: { starts: () => { started: number; doubled: number } | null }
      }
    ).pianomeisterSamples.starts(),
  )
const barOf = async (page: Page) =>
  Number.parseInt(
    ((await page.getByTestId('hud-bar-beat').textContent()) ?? '').split(':')[0] ?? '',
    10,
  )

/** Waits until the loop has wrapped `count` times more: the position going back, in the page. */
const wraps = (page: Page, count: number) =>
  page.evaluate(
    (n) =>
      new Promise<void>((resolve) => {
        const { position } = (
          window as unknown as { pianomeisterTiming: { position: () => number } }
        ).pianomeisterTiming
        let last = position()
        let left = n
        const timer = setInterval(() => {
          const now = position()
          if (now < last && --left === 0) {
            clearInterval(timer)
            resolve()
          }
          last = now
        }, 50)
      }),
    count,
  )

test('@player the first pass plays as "Basic piano"; the full piano takes over mid-song, no note started twice', async ({
  page,
}) => {
  test.setTimeout(150_000)
  const errors = watchErrors(page)
  const samples = await holdSamples(page, FIRST_PASS_FILES)
  await page.goto('./#/?stats=1')
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
  await expect(status(page)).toHaveText('Basic piano', { timeout: 30_000 })
  await expect(status(page)).toHaveAttribute('data-stage', 'basic')
  await expect(status(page)).toBeVisible()
  // The second pass has started, and is held.
  await expect.poll(samples.held).toBeGreaterThan(0)
  // All but the last file while stopped (the idle limit); the last one mid-song, so the swap
  // lands at a known moment, however long the rest takes to load on a slow runner.
  await samples.allow(ALL_FILES - 1)
  await expect.poll(samples.held, { timeout: 60_000 }).toBe(1)

  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await expect(page.getByTestId('transport-state')).toHaveText('playing')
  await expect.poll(() => barOf(page)).toBeGreaterThanOrEqual(2)
  expect((await starts(page))?.started).toBeGreaterThan(0)

  await samples.release()
  await expect(status(page)).toHaveText('loaded', { timeout: 30_000 })
  await expect(status(page)).toHaveAttribute('data-stage', 'full')
  await expect(status(page)).toHaveClass(/visually-hidden/)
  const swappedAt = await barOf(page)
  const before = (await starts(page))?.started ?? 0
  await expect(page.getByTestId('transport-state')).toHaveText('playing')
  // Playing on: notes keep starting after the swap, none of them twice.
  await expect.poll(() => barOf(page)).toBeGreaterThanOrEqual(swappedAt + 2)
  const after = await starts(page)
  expect(after?.started).toBeGreaterThan(before)
  expect(after?.doubled).toBe(0)
  expect(errors).toEqual([])
})

test('@player @loop the full piano takes over inside a one-bar loop; it keeps wrapping, no note started twice', async ({
  page,
}) => {
  test.setTimeout(150_000)
  const errors = watchErrors(page)
  const samples = await holdSamples(page, FIRST_PASS_FILES)
  await page.goto('./#/?stats=1')
  await expect(status(page)).toHaveText('Basic piano', { timeout: 30_000 })
  await page.getByTestId('open-playback').click()
  await page.getByTestId('loop-from').fill('2')
  await page.getByTestId('loop-from').press('Enter')
  await page.getByTestId('loop-to').fill('2')
  await page.getByTestId('loop-to').press('Enter')
  await page.getByTestId('loop-set').click()
  await expect(page.getByTestId('loop-value')).toHaveText('bar 2')
  await page.keyboard.press('Escape')
  // All but the last file while stopped (the idle limit); the last one inside the loop, so the swap
  // lands at a known moment, however long the rest takes to load on a slow runner.
  await samples.allow(ALL_FILES - 1)
  await expect.poll(samples.held, { timeout: 60_000 }).toBe(1)

  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await expect(page.getByTestId('transport-state')).toHaveText('playing')
  await wraps(page, 1)
  await samples.release()
  await expect(status(page)).toHaveText('loaded', { timeout: 30_000 })
  // Two more wraps after the swap (a bar is about 1.4 s).
  await wraps(page, 2)
  expect((await starts(page))?.doubled).toBe(0)
  expect(errors).toEqual([])
})

test('@playlists listening waits for the first pass; the full piano takes over during a crossfade, no note started twice', async ({
  page,
}) => {
  test.setTimeout(150_000)
  const errors = watchErrors(page)
  // `listening()` in the page, for the evaluates below.
  await page.addInitScript(() => {
    ;(globalThis as unknown as { listening: () => unknown }).listening = () =>
      (globalThis as unknown as { pianomeisterListening: unknown }).pianomeisterListening
  })
  await page.goto('./#/?stats=1')
  await expect(page.getByTestId('hud-title')).toBeVisible()
  const at = '2026-12-14T10:00:00.000Z'
  await seedPractice(page, {
    playlists: [
      {
        id: 'pl',
        profileId: 'default',
        name: 'Two',
        lookId: null,
        entries: [SONG_IDS.minuet, SONG_IDS.canon].map((songId) => ({ songId, lookId: null })),
        shuffle: false,
        repeat: 'off',
        createdAt: at,
        updatedAt: at,
        lastPlayedAt: null,
      },
    ],
  })
  // The longest crossfade: room for the swap inside it, on a slow machine too.
  await page.evaluate(() => {
    const stored = JSON.parse(localStorage.getItem('pianomeister.settings') ?? '{}')
    stored.settings = { ...stored.settings, audio: { ...stored.settings?.audio, crossfade: 8 } }
    localStorage.setItem('pianomeister.settings', JSON.stringify(stored))
  })
  // Every sample held: nothing plays yet.
  const samples = await holdSamples(page, 0)
  await page.reload()
  await expect(page.getByTestId('hud-title')).toBeVisible()
  await expect.poll(samples.held).toBeGreaterThan(0)
  await page.evaluate(() => listening().play('pl'))
  await expect(page.getByTestId('listening-hud')).toBeVisible()
  // Listening's HUD has no status line: the hook says where the loading is.
  const stage = () =>
    page.evaluate(() =>
      (
        window as unknown as { pianomeisterSamples: { stage: () => string | null } }
      ).pianomeisterSamples.stage(),
    )
  expect(await stage()).toBe('loading')
  await expect(page.getByTestId('transport-state')).not.toHaveText('playing')

  // The first pass in: listening starts by itself, on the basic piano.
  await samples.allow(FIRST_PASS_FILES)
  await expect(page.getByTestId('transport-state')).toHaveText('playing', { timeout: 30_000 })
  expect(await stage()).toBe('basic')

  // Paused, every file of the second pass but one (the idle limit), then close to the seam and
  // playing; the last file once both songs sound, so the swap lands inside the crossfade.
  await page.keyboard.press('Space')
  await expect(page.getByTestId('transport-state')).toHaveText('paused')
  await samples.allow(ALL_FILES - 1)
  await expect.poll(samples.held, { timeout: 60_000 }).toBe(1)
  await expect
    .poll(() => page.evaluate(() => listening().state()?.parts[0]?.endSec ?? 0))
    .toBeGreaterThan(0)
  const end = await page.evaluate(() => listening().state()?.parts[0]?.endSec ?? 0)
  await page.evaluate((s) => listening().seek(s - 20), end)
  await page.keyboard.press('Space')
  await expect(page.getByTestId('transport-state')).toHaveText('playing')
  // The next song joins the timeline a little before the seam, 12 s from here.
  await expect
    .poll(() => page.evaluate(() => listening().state()?.parts.length ?? 0), { timeout: 40_000 })
    .toBe(2)
  const seam = await page.evaluate(() => listening().state()?.parts[1]?.startSec ?? 0)
  // Looked at in the page, every frame, so the moment isn't missed between two questions.
  await page.waitForFunction((s) => listening().position() > s + 0.2, seam, { timeout: 40_000 })
  const swapped = page.waitForFunction(
    () => {
      const { pianomeisterSamples } = window as unknown as {
        pianomeisterSamples: { stage: () => string | null }
      }
      if (pianomeisterSamples.stage() !== 'full') return null
      return { position: listening().position(), parts: listening().state()?.parts.length }
    },
    undefined,
    { timeout: 30_000 },
  )
  await samples.release()
  // Swapped while both songs played.
  const swap = (await (await swapped).jsonValue()) as { position: number; parts: number }
  expect(swap.parts).toBe(2)
  expect(swap.position).toBeLessThan(end)
  // Into the next song, still playing.
  const playingSong = () =>
    page.evaluate(() => {
      const state = listening().state()
      return state?.parts[state.current]?.songId
    })
  await expect.poll(playingSong, { timeout: 30_000 }).toBe(SONG_IDS.canon)
  await expect(page.getByTestId('transport-state')).toHaveText('playing')
  expect((await starts(page))?.doubled).toBe(0)
  expect(errors).toEqual([])
})

test('@player the first pass is 29 files: "Basic piano" and Play once they are in, the rest held', async ({
  page,
}) => {
  test.setTimeout(150_000)
  const samples = await holdSamples(page, 0)
  await page.goto('./#/?stats=1')
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
  // Only the first pass is asked for while it loads: the second waits for it.
  await expect.poll(() => samples.held(), { timeout: 30_000 }).toBe(FIRST_PASS_FILES)
  await samples.allow(FIRST_PASS_FILES)
  await expect(status(page)).toHaveText('Basic piano', { timeout: 30_000 })
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await expect(page.getByTestId('transport-state')).toHaveText('playing')
  await expect.poll(() => barOf(page)).toBeGreaterThanOrEqual(2)
  await expect(status(page)).toHaveText('Basic piano')
  await samples.release()
})
