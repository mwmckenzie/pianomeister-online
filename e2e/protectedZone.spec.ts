import type { Page } from '@playwright/test'

import { boxMeetsZone } from '../src/core/zone/boxMeetsZone'
import type { ProtectedZone } from '../src/core/zone/ProtectedZone'
import { expect, test } from './fixtures'
import { watchErrors } from './support'

/**
 * Design rule 1, the protected zone (brief decision 131; milestone 11 Phase 1d): while
 * practising, playing or paused, no toast, dialog, popover, menu, tooltip or hint may cross the
 * highway from the hit line up to two bars ahead (the trapezoid the keyboard's width makes) or
 * the keyboard. The zone comes from the engine (`pianomeisterZone`, `?stats=1`). Canon (4/4) is
 * the tight case: two bars are 8 of the default 10 look-ahead beats.
 */

/** UI that can show over the playfield; full pages (`data-full-page`) are checked apart. */
const OVERLAYS = [
  '[data-testid="toast"]',
  '[role="dialog"]:not([data-full-page])',
  '[data-reka-popper-content-wrapper] > *',
  '.hud-menu-button .name',
  '.hud-toggle .hint',
  '[data-testid="perf-overlay"]',
].join(', ')

interface Shown {
  readonly what: string
  readonly box: { left: number; top: number; right: number; bottom: number }
}

/** Every overlay on screen now, once its animations have settled. */
async function shownOverlays(page: Page): Promise<Shown[]> {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  )
  return page.evaluate((selector) => {
    const opacity = (el: Element | null): number => {
      let o = 1
      for (let e = el; e !== null; e = e.parentElement) o *= Number(getComputedStyle(e).opacity)
      return o
    }
    return [...document.querySelectorAll(selector)]
      .filter((el) => getComputedStyle(el).visibility !== 'hidden' && opacity(el) > 0.05)
      .map((el) => {
        const r = el.getBoundingClientRect()
        const id = el.getAttribute('data-testid') ?? el.getAttribute('role') ?? el.className
        return {
          what: `${id}: ${(el.textContent ?? '').trim().slice(0, 40)}`,
          box: { left: r.left, top: r.top, right: r.right, bottom: r.bottom },
        }
      })
      .filter((s) => s.box.right > s.box.left && s.box.bottom > s.box.top)
  }, OVERLAYS)
}

/** What crosses the zone now, named, for the failure message. */
async function intruders(page: Page, step: string): Promise<string[]> {
  const shown = await shownOverlays(page)
  const zone = await page.evaluate(
    () =>
      (window as { pianomeisterZone?: () => ProtectedZone | null }).pianomeisterZone?.() ?? null,
  )
  expect(zone, 'the engine reports the zone').not.toBeNull()
  return shown
    .filter((s) => boxMeetsZone(s.box, zone as ProtectedZone))
    .map((s) => `${step} → ${s.what} ${JSON.stringify(s.box)}`)
}

async function openCanon(page: Page): Promise<void> {
  await page.goto('./#/?stats=1')
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
  await page.getByTestId('open-picker').click()
  await page.getByTestId('song-picker').getByText('Canon in D', { exact: true }).click()
  await page.getByRole('button', { name: 'Load full song' }).click()
  await expect(page.getByTestId('hud-title')).toHaveText('Canon in D')
  await expect(page.getByTestId('sample-status')).toHaveClass(/visually-hidden/)
}

/** Playing, or played a moment and paused: both are practising (design rule 1). */
async function practise(page: Page, state: 'playing' | 'paused'): Promise<void> {
  await page.keyboard.press('Space')
  await expect(page.getByTestId('transport-state')).toHaveText('playing')
  if (state === 'playing') return
  await page.keyboard.press('Space')
  await expect(page.getByTestId('transport-state')).not.toHaveText('playing')
}

/** Opens every overlay the player has, one at a time, and collects what crosses the zone. */
async function everyOverlay(page: Page): Promise<string[]> {
  const found: string[] = []
  const check = async (step: string) => found.push(...(await intruders(page, step)))

  // A toast: Save as bookmark (B) shows one with Undo.
  await page.keyboard.press('b')
  await expect(page.getByTestId('toast').first()).toBeVisible()
  await check('toast')
  await page.getByTestId('toast').first().getByRole('button', { name: 'Dismiss' }).click()
  await expect(page.getByTestId('toast')).toHaveCount(0)

  // Every hint and tooltip of the HUD's columns.
  const hovered = page.locator(
    '[data-testid="app-menu"] button, [data-testid="player-controls"] button',
  )
  for (let i = 0; i < (await hovered.count()); i++) {
    const button = hovered.nth(i)
    if (!(await button.isVisible())) continue
    await button.hover()
    const label = (await button.getAttribute('aria-label')) ?? String(i)
    // Tooltips open after the provider's delay (500 ms), hints at once. A button with a tooltip
    // is its trigger, and says when it's open.
    if ((await button.getAttribute('data-state')) !== null) {
      await expect(button).toHaveAttribute('data-state', /open/)
      await expect(page.locator('[data-reka-popper-content-wrapper]').first()).toBeVisible()
    }
    await check(`hover ${label}`)
    await page.mouse.move(0, 0)
  }

  // Playback options (tempo, loop, pre-roll, metronome), docked at the right edge.
  await page.getByTestId('open-playback').click()
  await expect(page.getByTestId('playback-panel')).toBeVisible()
  await check('playback options')
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('playback-panel')).toBeHidden()

  // The playfield panel's menus: the look menu and a drop-down list.
  await page.getByTestId('toggle-sidebar').click()
  await expect(page.getByTestId('playfield-sidebar')).toBeVisible()
  await page.getByTestId('look-menu').click()
  await expect(page.getByTestId('look-import')).toBeVisible()
  await check('look menu')
  await page.keyboard.press('Escape')
  await page.getByTestId('look-select').click()
  await expect(page.getByRole('listbox')).toBeVisible()
  await check('look list')
  await page.keyboard.press('Escape')
  await page.getByTestId('toggle-sidebar').click()
  await expect(page.getByTestId('playfield-sidebar')).toBeHidden()

  // The perf overlay (Ctrl+Alt+P).
  await page.keyboard.press('Control+Alt+KeyP')
  await expect(page.getByTestId('perf-overlay')).toBeVisible()
  await check('perf overlay')
  await page.keyboard.press('Control+Alt+KeyP')
  return found
}

for (const [width, height] of [
  [1440, 900],
  [1024, 768],
] as const) {
  for (const state of ['paused', 'playing'] as const) {
    test(`@player nothing crosses the protected zone at ${width} × ${height}, ${state}`, async ({
      page,
    }) => {
      test.setTimeout(90_000)
      const errors = watchErrors(page)
      await page.setViewportSize({ width, height })
      // Controls that hid themselves meanwhile couldn't be hovered.
      await page.addInitScript(() => {
        const stored = JSON.parse(localStorage.getItem('pianomeister.settings') ?? '{}')
        const { appearance } = stored.settings ?? {}
        stored.settings = { ...stored.settings, appearance: { ...appearance, hideControls: false } }
        localStorage.setItem('pianomeister.settings', JSON.stringify(stored))
      })
      await openCanon(page)
      await practise(page, state)
      expect(await everyOverlay(page)).toEqual([])
      expect(errors).toEqual([])
    })
  }
}

test('@player Settings, the song picker and the shortcuts sheet are full pages over a still scene', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 })
  await page.goto('./#/?stats=1')
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
  for (const [open, page_] of [
    ['menu-settings', 'settings-window'],
    ['open-picker', 'song-picker'],
    ['menu-shortcuts', 'shortcuts-sheet'],
  ] as const) {
    await page.getByTestId(open).click()
    const shown = page.getByTestId(page_)
    await expect(shown).toBeVisible()
    await expect(shown).toHaveAttribute('data-full-page', '')
    // Once it has risen in.
    await shown.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
    expect(await shown.boundingBox()).toEqual({ x: 0, y: 0, width: 1024, height: 768 })
    await page.keyboard.press('Escape')
    await expect(shown).toBeHidden()
  }
})
