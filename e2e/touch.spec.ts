import { type Locator, type Page } from '@playwright/test'

import { boxMeetsZone } from '../src/core/zone/boxMeetsZone'
import type { ProtectedZone } from '../src/core/zone/ProtectedZone'
import { CHROMIUM_RENDER_V6 } from './pinnedQuality'
import { expect, test } from './fixtures'
import { watchErrors } from './support'

/**
 * Milestone 13, phase 1: the phone landscape player at 792 × 360 (Matt's phone with Chrome's
 * bars), touch emulated. The two icon columns are round buttons opening drawers that keep
 * playing; once the controls auto-hide the app drawer closes and the tools drawer fades to three
 * tools; panels open over the player and pause it.
 */
test.use({ viewport: { width: 792, height: 360 }, hasTouch: true, isMobile: true })

/** The functional project's pinned render level, with the controls hiding after 1 s of no touch. */
async function seedSettings(page: Page): Promise<void> {
  await page.addInitScript(
    (value) => localStorage.setItem('pianomeister.settings', value),
    JSON.stringify({
      version: 6,
      settings: {
        render: CHROMIUM_RENDER_V6,
        appearance: { homeOnNewSession: false, hideControls: true, hideControlsAfter: 1 },
      },
    }),
  )
}

async function openPlayer(page: Page): Promise<void> {
  await seedSettings(page)
  await page.goto('./#/?stats=1')
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
  await expect(page.getByTestId('sample-status')).toHaveClass(/visually-hidden/)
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
  // Paused after playing is practising: the HUD's text and the two buttons stay out of the zone
  // (decision 131). Not the transport: at 792 × 360 the board's place for it, under the bpm,
  // crosses the zone's right edge (Stop and Previous bar); an open question in round 2's report.
  await play(page)
  await page.getByTestId('play-pause').tap()
  await expect(page.getByTestId('transport-state')).not.toHaveText('playing')
  const z = await zone(page)
  expect(z).not.toBeNull()
  const hud = [
    'hud-title',
    'hud-bar-beat',
    'hud-bpm',
    'hud-position',
    'open-app-drawer',
    'open-tools-drawer',
  ]
  const crossing: string[] = []
  for (const id of hud) {
    if (boxMeetsZone(await boxOf(page.getByTestId(id)), z as ProtectedZone)) crossing.push(id)
  }
  expect(crossing).toEqual([])
  expect(errors).toEqual([])
})

test('@touch the app drawer keeps playing, and closes itself when the controls hide', async ({
  page,
}) => {
  await openPlayer(page)
  await play(page)
  await page.getByTestId('open-app-drawer').tap()
  const drawer = page.getByTestId('app-drawer')
  await expect(drawer).toBeVisible()
  await expect(drawer.getByTestId('drawer-settings')).toHaveText('Settings')
  await expect(page.getByTestId('transport-state')).toHaveText('playing')
  // No touch for the auto-hide time: back to ☰.
  await expect(drawer).toBeHidden()
  await expect(page.getByTestId('transport-state')).toHaveText('playing')
  // An item leaves for its place and shuts the drawer.
  await page.getByTestId('open-app-drawer').tap()
  await drawer.getByTestId('drawer-library').tap()
  await expect(page).toHaveURL(/#\/library/)
})

test('@touch the tools drawer: tempo by the Settings step, and faded to three tools while playing', async ({
  page,
}) => {
  await openPlayer(page)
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
