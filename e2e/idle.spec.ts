import type { Page } from '@playwright/test'

import { expect, test } from './fixtures'
import { CHROMIUM_RENDER } from './pinnedQuality'
import { SETTINGS_VERSION } from '../src/core/settings/loadSettings'
import {
  holdClock,
  nudge,
  openSidebarSection,
  SONG_IDS,
  seedPractice,
  watchErrors,
} from './support'

/**
 * Milestone 11, Phase 1a: nothing is drawn while nothing moves. The page's clock is the test's:
 * frames come only with runFor, so no check depends on how fast the machine draws.
 */

interface Seams {
  readonly pianomeisterEngineStats: () => {
    readonly rendered: number
    readonly frames: number
    readonly averageIntervalMs: number
  }
  readonly pianomeisterRenderInfo: () => { readonly programs: number }
  readonly pianomeisterRedraw: () => void
  readonly pianomeisterAtRest: () => boolean
  readonly pianomeisterTiming: { readonly position: () => number }
  readonly pianomeisterParticles: () => {
    readonly particles: { readonly live: number }
    readonly smoke: { readonly live: number }
  }
  readonly frameRequests: () => number
}

const seam = <T>(page: Page, read: (w: Seams) => T): Promise<T> =>
  page.evaluate(`(${read.toString()})(window)`)

const rendered = (page: Page) => seam(page, (w) => w.pianomeisterEngineStats().rendered)
const programs = (page: Page) => seam(page, (w) => w.pianomeisterRenderInfo().programs)

/** Lets the page's clock run until the scene is at rest; the frames drawn by then. */
async function rest(page: Page): Promise<number> {
  await expect(async () => {
    await page.clock.runFor(500)
    expect(await seam(page, (w) => w.pianomeisterAtRest())).toBe(true)
  }).toPass({ timeout: 30_000 })
  return rendered(page)
}

async function open(page: Page, look: 'default' | 'particles' = 'default'): Promise<void> {
  // Before the frame counter below, which then counts this clock's frames.
  await page.clock.install()
  await page.addInitScript(
    ({ particles, render, version }) => {
      const raf = window.requestAnimationFrame.bind(window)
      let requests = 0
      window.requestAnimationFrame = (run) => {
        requests++
        return raf(run)
      }
      Object.assign(window, { frameRequests: () => requests })
      if (!particles) return
      const effects = { sparks: true, explosion: true, sustain: 'smoke', pulse: true }
      localStorage.setItem(
        'pianomeister.settings',
        JSON.stringify({
          version,
          settings: { effects, render, appearance: { homeOnNewSession: false } },
        }),
      )
    },
    { particles: look === 'particles', render: CHROMIUM_RENDER, version: SETTINGS_VERSION },
  )
  await page.goto('./#/?stats=1')
  await settled(page)
}

/** Loaded, and the clock held. */
async function settled(page: Page): Promise<void> {
  await expect(page.getByTestId('sample-status')).toHaveText('loaded', { timeout: 60_000 })
  await holdClock(page)
}

/** Waits until the song moves: Play first wakes the sound, which takes its own time. */
async function moving(page: Page): Promise<void> {
  const position = () => seam(page, (w) => w.pianomeisterTiming.position())
  const from = await position()
  await expect.poll(position).toBeGreaterThan(from)
}

/** Plays for this many frames of the page's clock. */
async function playFor(page: Page, frames: number): Promise<void> {
  const from = await rendered(page)
  await page.getByTestId('play-pause').click()
  await moving(page)
  await page.clock.runFor(frames * 17)
  expect(await rendered(page)).toBeGreaterThan(from + frames / 2)
}

test('@player @smoke at rest nothing is drawn, and the HUD asks for no frames', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await open(page)
  const stopped = await rest(page)
  const asked = await seam(page, (w) => w.frameRequests())
  await page.clock.runFor(1000)
  expect(await rendered(page)).toBe(stopped)
  expect(await seam(page, (w) => w.frameRequests())).toBe(asked)

  await playFor(page, 20)
  await page.getByTestId('play-pause').click()
  const paused = await rest(page)
  await page.clock.runFor(1000)
  expect(await rendered(page)).toBe(paused)
  expect(errors).toEqual([])
})

test('@player paused, a seek, a setting, a resize and a redraw each draw, then rest', async ({
  page,
}) => {
  await open(page)
  const changes: readonly (readonly [string, () => Promise<unknown>])[] = [
    ['seek', () => page.keyboard.press('ArrowRight')],
    ['resize', () => page.setViewportSize({ width: 1100, height: 700 })],
    ['tab shown', () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))],
    ['redraw', () => seam(page, (w) => w.pianomeisterRedraw())],
    ['reduced motion', () => page.emulateMedia({ reducedMotion: 'reduce' })],
  ]
  for (const [name, change] of changes) {
    const before = await rest(page)
    await change()
    // A resize reaches the page a moment later, by itself.
    await expect(async () => {
      await page.clock.runFor(50)
      expect(await rendered(page)).toBeGreaterThan(before)
    }, name).toPass()
    expect((await rest(page)) - before, name).toBeLessThan(120)
  }
  const bar = await page.getByTestId('hud-bar').textContent()
  await page.keyboard.press('ArrowRight')
  await page.clock.runFor(50)
  // The HUD, at rest, follows the seek.
  await expect(page.getByTestId('hud-bar')).not.toHaveText(bar ?? '')
  await openSidebarSection(page, 'camera')
  const before = await rest(page)
  await nudge(page, 'camera.tiltDeg', 'ArrowRight')
  await page.clock.runFor(50)
  expect(await rendered(page)).toBeGreaterThan(before)
})

test('@player what rest leaves on screen is what a later frame would show', async ({ page }) => {
  await open(page, 'particles')
  await playFor(page, 90)
  await page.getByTestId('play-pause').click()
  await rest(page)
  const live = await seam(page, (w) => {
    const { particles, smoke } = w.pianomeisterParticles()
    return particles.live + smoke.live
  })
  expect(live).toBe(0)
  const at = { clip: { x: 300, y: 200, width: 600, height: 500 } }
  const settled = await page.screenshot(at)
  await page.clock.runFor(1500)
  for (let i = 0; i < 3; i++) {
    await seam(page, (w) => w.pianomeisterRedraw())
    await rest(page)
  }
  const later = await page.screenshot(at)
  expect(later.equals(settled)).toBe(true)
})

test('@player playing on after a rest draws at once, compiles nothing and skips no time', async ({
  page,
}) => {
  await open(page)
  await playFor(page, 20)
  await page.getByTestId('play-pause').click()
  const still = await rest(page)
  const compiled = await programs(page)
  /** The time steps of the last frames, added up. */
  const steps = () =>
    seam(page, (w) => {
      const { frames, averageIntervalMs } = w.pianomeisterEngineStats()
      return frames * averageIntervalMs
    })
  await page.clock.runFor(4000)
  const stepped = await steps()
  // The song's position across the resume, read in the same task as the click.
  const position = () => seam(page, (w) => w.pianomeisterTiming.position())
  const parked = await position()
  const { before, after } = await page.evaluate(() => {
    const timing = (window as unknown as { pianomeisterTiming: { position: () => number } })
      .pianomeisterTiming
    const button = document.querySelector<HTMLElement>('[data-testid="play-pause"]')
    const from = timing.position()
    button?.click()
    return { before: from, after: timing.position() }
  })
  // The four seconds at rest weren't played.
  expect(before).toBe(parked)
  expect(after - before).toBeLessThan(0.1)
  // The very next frame draws, and nothing is compiled for it.
  await moving(page)
  await page.clock.runFor(34)
  expect(await rendered(page)).toBeGreaterThan(still)
  await page.clock.runFor(340)
  await expect(page.getByTestId('transport-state')).toHaveText('playing')
  expect(await rendered(page)).toBeGreaterThan(still + 5)
  expect(await programs(page)).toBe(compiled)
  // The engine's clock didn't take the rest for one long step.
  expect((await steps()) - stepped).toBeLessThan(3000)
})

test('@playlists listening, paused, rests; its HUD follows a seek', async ({ page }) => {
  await open(page)
  await seedPractice(page, {
    playlists: [
      {
        id: 'p',
        profileId: 'default',
        name: 'Idle',
        lookId: null,
        entries: [SONG_IDS.invention, SONG_IDS.minuet].map((songId) => ({ songId, lookId: null })),
        shuffle: false,
        repeat: 'off',
        createdAt: new Date(0).toISOString(),
        updatedAt: new Date(0).toISOString(),
        lastPlayedAt: null,
      },
    ],
  })
  await page.clock.resume()
  await page.reload()
  await settled(page)
  await page.getByTestId('stage').click({ position: { x: 640, y: 500 } })
  const from = await rendered(page)
  await page.evaluate(() =>
    (
      window as unknown as { pianomeisterListening: { play: (id: string) => void } }
    ).pianomeisterListening.play('p'),
  )
  // Once both songs are read, it plays.
  await expect(async () => {
    await page.clock.runFor(100)
    expect(await rendered(page)).toBeGreaterThan(from + 5)
  }).toPass()
  await page.clock.runFor(1500)
  expect(await rendered(page)).toBeGreaterThan(from + 60)
  await page.keyboard.press('Space')
  const still = await rest(page)
  const asked = await seam(page, (w) => w.frameRequests())
  await page.clock.runFor(1000)
  expect(await rendered(page)).toBe(still)
  expect(await seam(page, (w) => w.frameRequests())).toBe(asked)
  await page.evaluate(() =>
    (
      window as unknown as { pianomeisterListening: { seek: (s: number) => void } }
    ).pianomeisterListening.seek(12),
  )
  await page.clock.runFor(100)
  expect(await rendered(page)).toBeGreaterThan(still)
})
