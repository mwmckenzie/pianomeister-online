import type { Page } from '@playwright/test'

import { expect, test } from './fixtures'
import { SONG_IDS, seedPractice, watchErrors } from './support'

/**
 * Milestone 11 Phase 4: the picture follows the audio clock. Each frame's song position comes
 * from the clock when it is drawn, so a stalled main thread makes the next frame skip ahead,
 * never lag, a loop end never shows past it, and a playlist seam carries on.
 */

interface Frame {
  readonly visual: number
  readonly seconds: number
  readonly swaps: number
}

interface Timing {
  record(on: boolean): void
  frames(): readonly Frame[]
  stall(ms: number): void
  loop(range: { startBar: number; endBar: number } | null): void
  loopSec(): { start: number; end: number } | null
  position(): number
}

interface Listening {
  play(id: string): void
  state(): { parts: readonly { endSec: number }[] } | null
}

type Seams = { pianomeisterTiming: Timing; pianomeisterListening: Listening }

const timing = <T>(page: Page, read: (w: Seams) => T): Promise<T> =>
  page.evaluate(`(${read.toString()})(window)`)

/**
 * Stalls the main thread for `ms` when the position reaches `seconds`, by a timer set for that
 * moment: looking every frame, a slow machine could step over it.
 */
const stallAt = (page: Page, seconds: number, ms: number) =>
  page.evaluate(
    ([at, stall]) =>
      new Promise<void>((resolve) => {
        const t = (window as unknown as Seams).pianomeisterTiming
        const loop = t.loopSec()
        const now = t.position()
        // Already past it: the next pass of the loop.
        const pass = loop === null || now < at ? 0 : loop.end - loop.start
        setTimeout(
          () => {
            t.stall(stall)
            resolve()
          },
          Math.max(0, at - now + pass) * 1000,
        )
      }),
    [seconds, ms] as const,
  )

/** Waits until this is true of the frames recorded so far. */
const recorded = (page: Page, enough: (frames: readonly Frame[]) => boolean) =>
  expect
    .poll(async () => enough(await timing(page, (w) => w.pianomeisterTiming.frames())), {
      timeout: 60_000,
    })
    .toBe(true)

/** Pairs of frames, each step in song time against the step of the clock it was drawn for. */
const steps = (frames: readonly Frame[]) =>
  frames.slice(1).map((f, i) => {
    const prev = frames[i] as Frame
    return { prev, next: f, dClock: f.visual - prev.visual, dSong: f.seconds - prev.seconds }
  })

async function open(page: Page): Promise<void> {
  test.setTimeout(150_000)
  await page.goto('./#/?stats=1')
  await expect(page.getByTestId('sample-status')).toHaveText('loaded', { timeout: 60_000 })
}

test('@player after a 200 ms stall the next frame skips ahead to the clock, never lags', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await open(page)
  await page.getByTestId('play-pause').click()
  await expect(page.getByTestId('transport-state')).toHaveText('playing')
  await timing(page, (w) => w.pianomeisterTiming.record(true))
  const stalls = (frames: readonly Frame[]) => steps(frames).filter((p) => p.dClock > 0.18).length
  for (const n of [1, 2, 3]) {
    const at = await timing(page, (w) => w.pianomeisterTiming.position())
    await stallAt(page, at + 0.3, 250)
    await recorded(page, (frames) => stalls(frames) >= n)
  }
  await timing(page, (w) => w.pianomeisterTiming.record(false))
  const pairs = steps(await timing(page, (w) => w.pianomeisterTiming.frames()))
  const stalled = pairs.filter((p) => p.dClock > 0.18)
  expect(stalled.length).toBeGreaterThanOrEqual(3)
  // Every step, the stalled ones included, moves the song exactly as far as the clock (100 %).
  for (const p of pairs) expect(Math.abs(p.dSong - p.dClock)).toBeLessThan(0.001)
  expect(errors).toEqual([])
})

test('@player at a loop end, a stalled frame shows the next pass, never past the loop end or before its start', async ({
  page,
}) => {
  await open(page)
  await timing(page, (w) => w.pianomeisterTiming.loop({ startBar: 2, endBar: 2 }))
  const loop = await timing(page, (w) => w.pianomeisterTiming.loopSec())
  expect(loop).not.toBeNull()
  const { start, end } = loop as { start: number; end: number }
  await page.getByTestId('play-pause').click()
  await expect(page.getByTestId('transport-state')).toHaveText('playing')
  await timing(page, (w) => w.pianomeisterTiming.record(true))
  const wrapsOf = (frames: readonly Frame[]) => steps(frames).filter((p) => p.dSong < 0)
  for (let pass = 0; pass < 3; pass++) {
    const before = wrapsOf(await timing(page, (w) => w.pianomeisterTiming.frames())).length
    // The stall starts just before the loop end and runs past it, also when it starts late.
    await stallAt(page, end - 0.3, 500)
    await recorded(page, (frames) => wrapsOf(frames).length > before)
  }
  // Then passes with no stall: the frames right after a wrap run an output latency behind it.
  await recorded(page, (frames) => wrapsOf(frames).length >= 6)
  await timing(page, (w) => w.pianomeisterTiming.record(false))
  const frames = await timing(page, (w) => w.pianomeisterTiming.frames())
  // Every frame stays inside the loop. Before the first wrap, play has just started at the
  // loop start and the picture is an output latency behind it, as the sound is.
  const firstWrap = steps(frames).findIndex((p) => p.dSong < 0) + 1
  expect(firstWrap).toBeGreaterThan(0)
  for (const f of frames) expect(f.seconds).toBeLessThanOrEqual(end + 1e-6)
  for (const f of frames.slice(firstWrap)) expect(f.seconds).toBeGreaterThanOrEqual(start - 1e-6)
  const wraps = wrapsOf(frames)
  expect(wraps.length).toBeGreaterThanOrEqual(5)
  for (const { prev, next, dClock } of wraps) {
    // A frame longer than a whole pass says nothing about where the wrap was.
    if (dClock > end - start) continue
    // The clock time of the wrap, from the frame before it; the next frame is that far in.
    const wrapAt = prev.visual + (end - prev.seconds)
    expect(Math.abs(next.seconds - (start + (next.visual - wrapAt)))).toBeLessThan(0.002)
  }
})

test('@playlists at a seam, with a stall, every frame carries on from the clock', async ({
  page,
}) => {
  await open(page)
  await seedPractice(page, {
    playlists: [
      {
        id: 'p',
        profileId: 'default',
        name: 'Seam',
        lookId: null,
        entries: [SONG_IDS.minuet, SONG_IDS.invention].map((songId) => ({ songId, lookId: null })),
        shuffle: false,
        repeat: 'off',
        createdAt: new Date(0).toISOString(),
        updatedAt: new Date(0).toISOString(),
        lastPlayedAt: null,
      },
    ],
  })
  await page.reload()
  await expect(page.getByTestId('sample-status')).toHaveText('loaded', { timeout: 60_000 })
  await page.getByTestId('stage').click({ position: { x: 640, y: 500 } })
  await timing(page, (w) => w.pianomeisterListening.play('p'))
  await expect(page.getByTestId('transport-state')).toHaveText('playing')
  await expect
    .poll(() => timing(page, (w) => w.pianomeisterListening.state()?.parts.length))
    .toBe(1)
  const seamSec = await timing(page, (w) => w.pianomeisterListening.state()?.parts[0]?.endSec ?? 0)
  await page.evaluate(
    (s) =>
      (
        window as unknown as { pianomeisterListening: { seek: (x: number) => void } }
      ).pianomeisterListening.seek(s),
    seamSec - 4,
  )
  await timing(page, (w) => w.pianomeisterTiming.record(true))
  await expect
    .poll(() => timing(page, (w) => w.pianomeisterListening.state()?.parts.length), {
      timeout: 10_000,
    })
    .toBe(2)
  await stallAt(page, seamSec - 0.5, 250)
  // Frames on both sides of the swap to the next song's own timeline.
  await recorded(page, (frames) => {
    const last = frames.at(-1)?.swaps ?? 0
    const after = frames.filter((f) => f.swaps === last).length
    return last > (frames[0]?.swaps ?? 0) && after > 10 && frames.length - after > 10
  })
  await timing(page, (w) => w.pianomeisterTiming.record(false))
  const pairs = steps(await timing(page, (w) => w.pianomeisterTiming.frames()))
  expect(pairs.some((p) => p.dClock > 0.18)).toBe(true)
  // A timeline swap may move its coordinates; within one, every step follows the clock.
  const within = pairs.filter((p) => p.prev.swaps === p.next.swaps)
  expect(within.length).toBeGreaterThan(15)
  for (const p of within) expect(Math.abs(p.dSong - p.dClock)).toBeLessThan(0.001)
})
