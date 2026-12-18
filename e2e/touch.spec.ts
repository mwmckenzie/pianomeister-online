import { type Locator, type Page } from '@playwright/test'

import { formFactorOf, PHONE_LANDSCAPE_TOP_BAND } from '../src/core/layout/formFactorOf'
import { boxMeetsZone } from '../src/core/zone/boxMeetsZone'
import type { ProtectedZone } from '../src/core/zone/ProtectedZone'
import { CHROMIUM_RENDER } from './pinnedQuality'
import { SETTINGS_VERSION } from '../src/core/settings/loadSettings'
import { expect, test } from './fixtures'
import { watchErrors } from './support'

/**
 * Milestone 13, phase 1: the phone landscape player at 792 × 360 (Matt's phone with Chrome's
 * bars), touch emulated. The two icon columns are round buttons opening drawers that keep
 * playing; once the controls auto-hide the app drawer closes and the tools drawer fades to three
 * tools; panels open over the player and pause it.
 */
test.use({ hasTouch: true, isMobile: true, actionTimeout: 10_000 })

/**
 * The functional project's pinned render level. The controls stay unless `hide`: then they go
 * after 1 s of no touch, which a slow machine can use up between any two steps.
 */
async function seedSettings(page: Page, lookAheadBeats?: number, hide = false): Promise<void> {
  await page.addInitScript(
    (value) => localStorage.setItem('pianomeister.settings', value),
    JSON.stringify({
      version: SETTINGS_VERSION,
      settings: {
        render: CHROMIUM_RENDER,
        appearance: { homeOnNewSession: false, hideControls: hide, hideControlsAfter: 1 },
        ...(lookAheadBeats === undefined ? {} : { highway: { lookAheadBeats } }),
      },
    }),
  )
}

async function openPlayer(page: Page, lookAheadBeats?: number, hide = false): Promise<void> {
  await seedSettings(page, lookAheadBeats, hide)
  await page.goto('./#/?stats=1')
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
  await expect(page.getByTestId('sample-status')).toHaveClass(/visually-hidden/)
}

/**
 * Resizes the page and waits until the player has followed: its layout is the new form factor's,
 * and the engine's zone, from the resized canvas, is inside the new viewport. Measured sooner, the
 * controls are still where the old layout had them.
 */
async function resizeTo(page: Page, size: { width: number; height: number }): Promise<void> {
  await page.setViewportSize(size)
  await expect(page.locator('main.player')).toContainClass(formFactorOf(size.width, size.height))
  await expect
    .poll(async () => {
      const box = (await zone(page))?.keyboard
      return box !== undefined && box.right <= size.width + 1 && box.bottom <= size.height + 1
    })
    .toBe(true)
}

/** Canon in D (4/4, the tight case: two bars are 8 of the 10 look-ahead beats), at a desktop
 * size through the picker, then back to the phone's. */
async function openCanon(page: Page, lookAheadBeats?: number, hide = false): Promise<void> {
  const phone = page.viewportSize()
  await page.setViewportSize({ width: 1280, height: 800 })
  await openPlayer(page, lookAheadBeats, hide)
  await page.getByTestId('open-picker').click()
  await page.getByTestId('song-picker').getByText('Canon in D', { exact: true }).click()
  await page.getByRole('button', { name: 'Load full song' }).click()
  await expect(page.getByTestId('hud-title')).toHaveText('Canon in D')
  if (phone !== null) await resizeTo(page, phone)
}

/** Which of these cross the engine's zone now. */
async function crossing(page: Page, targets: Record<string, Locator>): Promise<string[]> {
  const z = await zone(page)
  expect(z, 'the engine reports the zone').not.toBeNull()
  const found: string[] = []
  for (const [name, locator] of Object.entries(targets)) {
    if (boxMeetsZone(await boxOf(locator), z as ProtectedZone)) found.push(name)
  }
  return found
}

/** The HUD a phone shows, paused: text, transport and the two round buttons. */
const hudTargets = (page: Page): Record<string, Locator> => ({
  title: page.getByTestId('hud-title'),
  barBeat: page.getByTestId('hud-bar-beat'),
  bpm: page.getByTestId('hud-bpm'),
  time: page.getByTestId('hud-position'),
  stop: page.getByTestId('stop'),
  previousBar: page.getByRole('button', { name: 'Previous bar' }),
  play: page.getByTestId('play-pause'),
  nextBar: page.getByRole('button', { name: 'Next bar' }),
  menu: page.getByTestId('open-app-drawer'),
  tools: page.getByTestId('open-tools-drawer'),
})

/** The tools drawer faded while playing. */
const fadedTargets = (page: Page): Record<string, Locator> => ({
  tempoDown: page.getByTestId('faded-tempo-down'),
  tempoUp: page.getByTestId('faded-tempo-up'),
  loop: page.getByTestId('faded-loop'),
  metronome: page.getByTestId('faded-metronome'),
  tools: page.getByTestId('open-tools-drawer'),
})

/** Plays, then opens the tools drawer and waits for it to fade (the drawer covers the transport). */
async function fadeTools(page: Page): Promise<void> {
  await play(page)
  await page.getByTestId('open-tools-drawer').tap()
  await expect(page.getByTestId('faded-loop')).toBeVisible()
}

async function play(page: Page): Promise<void> {
  await page.getByTestId('play-pause').tap()
  await expect(page.getByTestId('transport-state')).toHaveText('playing')
}

const zone = (page: Page) =>
  page.evaluate(
    () =>
      (window as { pianomeisterZone?: () => ProtectedZone | null }).pianomeisterZone?.() ?? null,
  )

async function boxOf(locator: Locator) {
  const b = await locator.boundingBox()
  if (b === null) throw new Error('not on screen')
  return { left: b.x, top: b.y, right: b.x + b.width, bottom: b.y + b.height }
}

/** Every box's bottom edge, for the top band's check. */
async function bottoms(targets: Record<string, Locator>): Promise<Record<string, number>> {
  const out: Record<string, number> = {}
  for (const [name, locator] of Object.entries(targets)) out[name] = (await boxOf(locator)).bottom
  return out
}

/** The transport and the faded tools: both live in the top band (decision 139). */
const bandTargets = (page: Page): Record<string, Locator> => ({
  stop: page.getByTestId('stop'),
  previousBar: page.getByRole('button', { name: 'Previous bar' }),
  play: page.getByTestId('play-pause'),
  nextBar: page.getByRole('button', { name: 'Next bar' }),
})
const fadedBand = (page: Page): Record<string, Locator> => ({
  tempoDown: page.getByTestId('faded-tempo-down'),
  tempoUp: page.getByTestId('faded-tempo-up'),
  loop: page.getByTestId('faded-loop'),
  metronome: page.getByTestId('faded-metronome'),
})

/**
 * Decision 139's third exception holds: the transport and the faded tools in the top band (to
 * y 76), and the HUD clear of the zone, in this meter at this look-ahead.
 */
async function holdsTopBand(page: Page, meter: '3/4' | '4/4', lookAhead: number): Promise<void> {
  if (meter === '4/4') await openCanon(page, lookAhead, true)
  else await openPlayer(page, lookAhead, true)
  for (const [name, bottom] of Object.entries(await bottoms(bandTargets(page)))) {
    expect(bottom, name).toBeLessThanOrEqual(PHONE_LANDSCAPE_TOP_BAND)
  }
  expect(await crossing(page, hudTargets(page))).toEqual([])
  await fadeTools(page)
  for (const [name, bottom] of Object.entries(await bottoms(fadedBand(page)))) {
    expect(bottom, name).toBeLessThanOrEqual(PHONE_LANDSCAPE_TOP_BAND)
  }
  expect(await crossing(page, fadedTargets(page))).toEqual([])
}

/**
 * Every test at the smallest and the largest phone of each orientation in the installed range
 * (brief decision 140, round 7: standalone, after the system bars), the same assertions at each.
 */
const LANDSCAPE = [
  { width: 640, height: 340 },
  { width: 930, height: 430 },
] as const
const PORTRAIT = [
  { width: 360, height: 640 },
  { width: 430, height: 900 },
] as const

for (const viewport of LANDSCAPE) {
  test.describe(`landscape ${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport })

    test('@touch @smoke the landscape phone player: two round buttons, its HUD clear of the zone', async ({
      page,
    }) => {
      const errors = watchErrors(page)
      await openPlayer(page)
      // The columns are gone; their two buttons are where they start on the desktop.
      await expect(page.getByTestId('app-menu')).toHaveCount(0)
      await expect(page.getByTestId('toggle-loop')).toHaveCount(0)
      for (const id of ['open-app-drawer', 'open-tools-drawer']) {
        const box = await boxOf(page.getByTestId(id))
        expect(box.right - box.left, id).toBeGreaterThanOrEqual(44)
        expect(box.bottom - box.top, id).toBeGreaterThanOrEqual(44)
      }
      // Paused after playing is practising: nothing of the HUD crosses the zone (decision 131),
      // the transport included since round 3 (on the bpm's line, option B).
      await play(page)
      await page.getByTestId('play-pause').tap()
      await expect(page.getByTestId('transport-state')).not.toHaveText('playing')
      expect(await crossing(page, hudTargets(page))).toEqual([])
      expect(errors).toEqual([])
    })

    test('@touch the app drawer keeps playing, and closes itself when the controls hide', async ({
      page,
    }) => {
      await openPlayer(page, undefined, true)
      await play(page)
      await page.getByTestId('open-app-drawer').tap()
      // No touch for the auto-hide time: back to ☰.
      await expect(page.getByTestId('player-controls').first()).toHaveClass(/hidden/)
      await expect(page.getByTestId('app-drawer')).toBeHidden()
      await expect(page.getByTestId('transport-state')).toHaveText('playing')
    })

    test('@touch an item of the app drawer leaves for its place, with the song playing till then', async ({
      page,
    }) => {
      await openPlayer(page)
      await play(page)
      await page.getByTestId('open-app-drawer').tap()
      const drawer = page.getByTestId('app-drawer')
      await expect(drawer).toBeVisible()
      await expect(drawer.getByTestId('drawer-settings')).toHaveText('Settings')
      await expect(page.getByTestId('transport-state')).toHaveText('playing')
      await drawer.getByTestId('drawer-library').tap()
      await expect(page).toHaveURL(/#\/library/)
    })

    test('@touch the tools drawer: tempo by the Settings step, and faded to three tools while playing', async ({
      page,
    }) => {
      await openPlayer(page, undefined, true)
      await page.getByTestId('open-tools-drawer').tap()
      const drawer = page.getByTestId('tools-drawer')
      await expect(drawer).toBeVisible()
      await expect(drawer.getByTestId('tools-tempo-value')).toHaveText('100 %')
      await drawer.getByTestId('tools-tempo-down').tap()
      // The default tempo step is 5 %.
      await expect(drawer.getByTestId('tools-tempo-value')).toHaveText('95 %')
      await expect(page.getByTestId('hud-tempo-percent')).toHaveText('95%')
      await drawer.getByTestId('tools-loop').tap()
      await expect(drawer.getByTestId('tools-loop')).toHaveAttribute('aria-pressed', 'true')

      // Playing (the transport is under the drawer: shut it, play, open it again).
      await drawer.getByTestId('drawer-close').tap()
      await play(page)
      await page.getByTestId('open-tools-drawer').tap()
      await expect(page.getByTestId('faded-loop')).toBeVisible()
      await expect(drawer).toBeHidden()
      await expect(page.getByTestId('transport-state')).toHaveText('playing')
      // The faded tools still work: + steps the tempo back, without waking the drawer for long.
      await page.getByTestId('faded-tempo-up').tap()
      await expect(page.getByTestId('hud-tempo-percent')).toHaveText('100%')
      await expect(page.getByTestId('faded-metronome')).toHaveAttribute('aria-pressed', 'false')
    })

    test('@touch Playback options opens over the player, which keeps its size and pauses', async ({
      page,
    }) => {
      await openPlayer(page)
      const before = await boxOf(page.getByTestId('stage'))
      await play(page)
      await page.getByTestId('open-tools-drawer').tap()
      await page.getByTestId('tools-playback').tap()
      await expect(page.getByTestId('playback-panel')).toBeVisible()
      await expect(page.getByTestId('transport-state')).not.toHaveText('playing')
      expect(await boxOf(page.getByTestId('stage'))).toEqual(before)
      // The loop's From and To with touch-sized − and +.
      const nudge = await boxOf(page.getByTestId('loop-from-up'))
      expect(nudge.bottom - nudge.top).toBeGreaterThanOrEqual(44)
      // The keyboard switch is a phone-upright thing.
      await expect(page.getByTestId('keyboard-fit')).toHaveCount(0)
      // A tap on the dimmed player beside it closes it.
      await page.getByTestId('panel-scrim').tap({ position: { x: 100, y: 200 } })
      await expect(page.getByTestId('playback-panel')).toBeHidden()
    })

    test("@touch the Playfield panel over the player: the Look tab's sections open on their own", async ({
      page,
    }) => {
      await openPlayer(page)
      await page.getByTestId('open-app-drawer').tap()
      await page.getByTestId('drawer-playfield').tap()
      const panel = page.getByTestId('playfield-sidebar')
      await expect(panel).toBeVisible()
      await panel.getByTestId('sidebar-tab-look').tap()
      await panel.getByTestId('look-row-highwayStyle').tap()
      await expect(panel.getByTestId('look-section-back')).toHaveText('Highway style')
      await expect(panel.getByTestId('look-row-loop')).toHaveCount(0)
      await panel.getByTestId('look-section-back').tap()
      await expect(panel.getByTestId('look-row-loop')).toBeVisible()
      // Save current look… is in ⋯ here.
      await expect(panel.getByTestId('look-save-new')).toHaveCount(0)
      await panel.getByTestId('look-menu').tap()
      await expect(page.getByTestId('look-save-new')).toBeVisible()
    })

    // Decision 139's third exception: in landscape the top band (to y 76, the transport row's bottom)
    // is outside the zone at any look-ahead. The transport and the faded tools stay inside it, and
    // the HUD clear of the zone, at the shortest and the longest look-ahead, in 3/4 and 4/4.
    for (const meter of ['3/4', '4/4'] as const) {
      for (const lookAhead of [2, 32]) {
        test(`@touch landscape, ${meter}, look-ahead ${lookAhead}: the transport and the faded tools in the top band`, async ({
          page,
        }) => {
          await holdsTopBand(page, meter, lookAhead)
        })
      }
    }

    test('@touch a tap outside an open drawer closes it, and playback goes on', async ({
      page,
    }) => {
      await openPlayer(page)
      await play(page)
      await page.getByTestId('open-app-drawer').tap()
      await expect(page.getByTestId('app-drawer')).toBeVisible()
      await page.getByTestId('stage').tap({ position: { x: 400, y: 200 } })
      await expect(page.getByTestId('app-drawer')).toBeHidden()
      await expect(page.getByTestId('transport-state')).toHaveText('playing')
      // Its own button toggles it, and opening one drawer shuts the other.
      await page.getByTestId('open-app-drawer').tap()
      await expect(page.getByTestId('app-drawer')).toBeVisible()
      await page.getByTestId('open-tools-drawer').tap()
      await expect(page.getByTestId('tools-drawer')).toBeVisible()
      await expect(page.getByTestId('app-drawer')).toBeHidden()
    })

    test('@touch the app drawer scrolls its 44 px rows, its bottom edge fading while more sit below', async ({
      page,
    }) => {
      await openPlayer(page)
      await page.getByTestId('open-app-drawer').tap()
      const rows = page.getByTestId('app-drawer').getByTestId('drawer-rows')
      const row = await boxOf(page.getByTestId('drawer-home'))
      expect(row.bottom - row.top).toBeGreaterThanOrEqual(44)
      await expect(rows).toHaveAttribute('data-more', 'yes')
      await page.getByTestId('drawer-profile').scrollIntoViewIfNeeded()
      await expect(rows).toHaveAttribute('data-more', 'no')
    })
  })
}
for (const viewport of PORTRAIT) {
  test.describe(`portrait ${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport })

    test('@touch the portrait player: the HUD stacked above the playfield, out of the zone', async ({
      page,
    }) => {
      await openPlayer(page)
      // The playfield starts under the HUD's band.
      const canvas = await boxOf(page.getByTestId('stage'))
      const transport = await boxOf(page.getByTestId('play-pause'))
      expect(canvas.top).toBeGreaterThanOrEqual(transport.bottom)
      await play(page)
      await page.getByTestId('play-pause').tap()
      await expect(page.getByTestId('transport-state')).not.toHaveText('playing')
      expect(await crossing(page, hudTargets(page))).toEqual([])
    })

    test('@touch portrait: the faded tools keep out of the zone, and ☰ steps aside', async ({
      page,
    }) => {
      await openPlayer(page, undefined, true)
      await fadeTools(page)
      expect(await crossing(page, fadedTargets(page))).toEqual([])
      // ☰ steps aside while the tools are faded; a touch brings it back.
      await expect(page.getByTestId('open-app-drawer')).toHaveCSS('opacity', '0')
    })

    test('@touch portrait: the app drawer is only as tall as its rows', async ({ page }) => {
      await openPlayer(page)
      await page.getByTestId('open-app-drawer').tap()
      const drawer = await boxOf(page.getByTestId('app-drawer'))
      const last = await boxOf(page.getByTestId('drawer-profile'))
      expect(drawer.bottom - last.bottom).toBeLessThan(24)
      expect(drawer.bottom).toBeLessThan(700)
    })

    test('@touch portrait: panels come up from the bottom and pause; Full 88 in Playback options', async ({
      page,
    }) => {
      await openPlayer(page)
      await play(page)
      await page.getByTestId('open-tools-drawer').tap()
      await page.getByTestId('tools-playback').tap()
      const panel = page.getByTestId('playback-panel')
      await expect(panel).toBeVisible()
      await expect(page.getByTestId('transport-state')).not.toHaveText('playing')
      const box = await boxOf(panel)
      // A sheet from the bottom, about two-thirds of the height.
      expect(box.top).toBeGreaterThan(viewport.height * 0.3)
      expect(Math.round(box.bottom)).toBe(viewport.height)
      expect(Math.round(box.right - box.left)).toBe(viewport.width)
      // A fresh profile fits the keyboard to the song's octaves, as drawn: the hit line runs past
      // both edges (4 octaves at a phone's width); with Full 88 it's inside the screen.
      const fit = page.getByTestId('keyboard-fit')
      await expect(fit.getByText('Fit song', { exact: true })).toHaveAttribute('data-state', 'on')
      const hitLine = async () => {
        const z = await zone(page)
        return z === null ? 0 : z.highway[1].x - z.highway[0].x
      }
      expect(await hitLine()).toBeGreaterThan(viewport.width * 1.3)
      await fit.getByText('Full 88', { exact: true }).tap()
      await expect.poll(hitLine).toBeLessThan(viewport.width)
      await expect
        .poll(() => page.evaluate(() => localStorage.getItem('pianomeister.ui')))
        .toContain('"full88":true')
    })
  })
}

test('@touch a desktop window keeps the icon columns and docks its panels', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await openPlayer(page)
  await expect(page.getByTestId('app-menu')).toBeVisible()
  await expect(page.getByTestId('open-app-drawer')).toHaveCount(0)
  const before = await boxOf(page.getByTestId('stage'))
  await page.getByTestId('open-playback').tap()
  await expect(page.getByTestId('playback-panel')).toBeVisible()
  // Docked beside: the stage narrows.
  expect((await boxOf(page.getByTestId('stage'))).right).toBeLessThan(before.right)
})

/**
 * Round 8: the narrow sideways phones, where bar:beat is 32 px (under 720 wide) or just back to 40
 * (720): the top band holds at the shortest and longest look-ahead, in 3/4 and 4/4.
 */
for (const viewport of [
  { width: 700, height: 340 },
  { width: 720, height: 360 },
] as const) {
  test.describe(`narrow landscape ${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport })
    for (const meter of ['3/4', '4/4'] as const) {
      for (const lookAhead of [2, 32]) {
        test(`@touch landscape, ${meter}, look-ahead ${lookAhead}: the top band holds`, async ({
          page,
        }) => {
          await holdsTopBand(page, meter, lookAhead)
        })
      }
    }
  })
}
