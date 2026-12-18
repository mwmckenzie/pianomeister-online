import { type Page } from '@playwright/test'

import { CHROMIUM_RENDER } from './pinnedQuality'
import { SETTINGS_VERSION } from '../src/core/settings/loadSettings'
import { expect, test } from './fixtures'
import { practiceHistory } from './practiceHistory'
import { emulateSafeAreas } from './safeAreas'
import { seedPractice, SONG_IDS } from './support'

/**
 * Milestone 13, round 6: the touch sweep. It walks the main pages and panels at one size (the
 * range projects in playwright.config.ts give each its viewport) and fails on any touch target
 * smaller than the minimum: 44 px on a phone, 48 on a tablet upright (`--target-min`).
 *
 * A target's size is its box, or its enlarged hit area (an absolutely placed ::before or ::after:
 * the touch-hit utility, the loop editor's lane chips), or for a slider's thumb the slider's row. On demand only (`@range`):
 * `npx playwright test --project=range-360x640` and the other range projects.
 *
 * Not checked here (see the round 6 report): the 8 px between neighbours, hover-only
 * information, and a long-press for right-click (the app has no right-click actions).
 */
test.use({ hasTouch: true, isMobile: true, actionTimeout: 10_000 })

const NOW = new Date('2026-11-18T15:00:00')

async function seeded(page: Page): Promise<void> {
  await emulateSafeAreas(page)
  await page.clock.setFixedTime(NOW)
  await page.addInitScript(
    (value) => localStorage.setItem('pianomeister.settings', value),
    JSON.stringify({
      version: SETTINGS_VERSION,
      settings: { render: CHROMIUM_RENDER, appearance: { homeOnNewSession: false } },
    }),
  )
  await page.goto('./#/')
  await expect(page.getByTestId('hud-bars')).toHaveText('64')
  await seedPractice(page, {
    ...practiceHistory(NOW.getTime()),
    playlists: [
      {
        id: 'pl-evening',
        profileId: 'default',
        name: 'Evening',
        lookId: null,
        entries: [SONG_IDS.minuet, SONG_IDS.canon].map((songId) => ({ songId, lookId: null })),
        shuffle: false,
        repeat: 'playlist',
        createdAt: NOW.toISOString(),
        updatedAt: NOW.toISOString(),
        lastPlayedAt: null,
      },
    ],
  })
  await expect(page.getByTestId('hud-bookmark')).toHaveText('B section')
}

/** Every visible touch target on screen now under the minimum, as "name w × h". */
async function smallTargets(page: Page): Promise<string[]> {
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  )
  return page.evaluate(() => {
    const min = Number.parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue('--target-min'),
    )
    if (!(min > 0)) return []
    const SEL =
      'button, a[href], input:not([type=hidden]):not([type=file]), select, textarea, [role=button], [role=tab], [role=slider], [role=option], [role=menuitem], [role=menuitemradio], [role=checkbox], [role=switch], [role=radio], [role=combobox]'
    const hidden = (el: Element): boolean => {
      for (let e: Element | null = el; e !== null; e = e.parentElement) {
        const s = getComputedStyle(e)
        if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < 0.05) {
          return true
        }
        if (e.getAttribute('aria-hidden') === 'true' || (e as HTMLElement).inert) return true
      }
      return false
    }
    const out: string[] = []
    const seen = new Set<Element>()
    const name = (el: Element): string => {
      const text = (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 24)
      return (
        el.getAttribute('data-testid') ??
        el.getAttribute('aria-label') ??
        (text || el.tagName.toLowerCase())
      )
    }
    // Each target's tap area (its box, or its grown pseudo-element as placed), to check that neighbours' areas don't overlap: a tap there could land on either.
    const areas: { el: Element; l: number; t: number; r: number; b: number }[] = []
    const layer = (el: Element): Element | null =>
      el.closest('[role=dialog], .phone-drawer, .side-panel, .page-frame')
    for (const el of document.querySelectorAll(SEL)) {
      if ([...seen].some((s) => s.contains(el)) || hidden(el)) continue
      // The Review roll's notes: a keyboard's stand-ins over the canvas; a tap reaches half a
      // target round a note (noteAt's touch reach), which a box can't show.
      if (el.getAttribute('data-testid') === 'hand-note') continue
      // A control inside a label is reached through the label.
      const target = el.closest('label') ?? el
      const r = target.getBoundingClientRect()
      if (r.width < 1 || r.height < 1) continue
      // On screen (a scrolled-away row is checked where it is, by its size alone).
      if (r.right < 0 || r.left > innerWidth) continue
      seen.add(el)
      let w = r.width
      let h = r.height
      // Its tap area as drawn: the box, or a grown pseudo-element's real insets.
      let tap = { left: r.left, top: r.top, right: r.right, bottom: r.bottom }
      // An enlarged hit area: an absolutely placed ::before (the touch-hit utility) or ::after.
      for (const pseudo of ['::before', '::after']) {
        const box = getComputedStyle(target, pseudo)
        if (box.content !== 'none' && box.position === 'absolute') {
          w = Math.max(w, Number.parseFloat(box.width) || 0)
          h = Math.max(h, Number.parseFloat(box.height) || 0)
          const px = (v: string) => Number.parseFloat(v) || 0
          tap = {
            left: Math.min(tap.left, r.left + px(box.left)),
            top: Math.min(tap.top, r.top + px(box.top)),
            right: Math.max(tap.right, r.right - px(box.right)),
            bottom: Math.max(tap.bottom, r.bottom - px(box.bottom)),
          }
        }
      }
      // A slider's thumb: the slider's row is the target.
      if (el.getAttribute('role') === 'slider') {
        const row = el.closest('.slider, .range-slider')
        if (row !== null) {
          const b = row.getBoundingClientRect()
          w = Math.max(w, b.width)
          h = Math.max(h, b.height)
        }
      }
      const row = el.getAttribute('role') === 'slider' ? el.closest('.slider, .range-slider') : null
      const grown = row?.getBoundingClientRect() ?? tap
      // Only what a finger can reach: clipped by every scrolling or clipping box around it.
      const area = {
        el: row ?? target,
        l: grown.left,
        t: grown.top,
        r: grown.right,
        b: grown.bottom,
      }
      for (let e = target.parentElement; e !== null; e = e.parentElement) {
        if (getComputedStyle(e).overflow === 'visible') continue
        const c = e.getBoundingClientRect()
        area.l = Math.max(area.l, c.left)
        area.t = Math.max(area.t, c.top)
        area.r = Math.min(area.r, c.right)
        area.b = Math.min(area.b, c.bottom)
      }
      // Covered (a drawer or panel over it): a finger can't reach it, so it has no neighbours.
      const cx = Math.min(Math.max((r.left + r.right) / 2, 0), innerWidth - 1)
      const cy = Math.min(Math.max((r.top + r.bottom) / 2, 0), innerHeight - 1)
      const top = document.elementFromPoint(cx, cy)
      const reachable = top !== null && (target.contains(top) || top.contains(target))
      if (reachable && area.r > area.l && area.b > area.t) areas.push(area)
      if (Math.min(w, h) + 0.5 < min) {
        const id = el.getAttribute('data-testid')
        const label = el.getAttribute('aria-label')
        const text = (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 24)
        out.push(
          `${id ?? label ?? (text || el.tagName.toLowerCase())} ${Math.round(w)}×${Math.round(h)}`,
        )
      }
    }
    for (let i = 0; i < areas.length; i++) {
      for (let j = i + 1; j < areas.length; j++) {
        const a = areas[i]
        const b = areas[j]
        if (a === undefined || b === undefined || a.el.contains(b.el) || b.el.contains(a.el))
          continue
        // In different layers (a drawer or panel over the player): the upper one covers the other.
        if (layer(a.el) !== layer(b.el)) continue
        const x = Math.min(a.r, b.r) - Math.max(a.l, b.l)
        const y = Math.min(a.b, b.b) - Math.max(a.t, b.t)
        if (x > 2 && y > 2) out.push(`overlap: ${name(a.el)} / ${name(b.el)}`)
      }
    }
    return out
  })
}

/**
 * The browser tab's floor (round 7): every control reachable, on screen or by scrolling a box
 * it's in, and not covered where it shows. Sizes and spacing aren't checked there.
 */
async function unreachable(page: Page): Promise<string[]> {
  // A dialog that scales in clips its rows until it's done.
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity),
  )
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  )
  return page.evaluate(() => {
    const SEL =
      'button, a[href], input:not([type=hidden]):not([type=file]), select, textarea, [role=button], [role=tab], [role=slider], [role=checkbox], [role=combobox]'
    const hidden = (el: Element): boolean => {
      for (let e: Element | null = el; e !== null; e = e.parentElement) {
        const st = getComputedStyle(e)
        if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) < 0.05) {
          return true
        }
        if (e.getAttribute('aria-hidden') === 'true' || (e as HTMLElement).inert) return true
      }
      return false
    }
    const scrolls = (e: Element): boolean => {
      const st = getComputedStyle(e)
      return (
        (/(auto|scroll)/.test(st.overflowY) && e.scrollHeight > e.clientHeight + 1) ||
        (/(auto|scroll)/.test(st.overflowX) && e.scrollWidth > e.clientWidth + 1)
      )
    }
    const out: string[] = []
    for (const el of document.querySelectorAll(SEL)) {
      if (hidden(el) || el.getAttribute('data-testid') === 'hand-note') continue
      const r = el.getBoundingClientRect()
      if (r.width < 1 || r.height < 1) continue
      // What shows of it: clipped by every box around it and by the screen.
      let box = { l: r.left, t: r.top, r: r.right, b: r.bottom }
      let scroller = false
      // A fixed box (a dialog, a drawer) escapes the boxes around it: the walk stops past it.
      let fixed = getComputedStyle(el).position === 'fixed'
      for (let e = el.parentElement; e !== null && !fixed; e = e.parentElement) {
        if (scrolls(e)) scroller = true
        const st = getComputedStyle(e)
        if (st.position === 'fixed') fixed = true
        // A display: contents box has no box of its own to clip by.
        if (st.overflow === 'visible' || st.display === 'contents') continue
        const c = e.getBoundingClientRect()
        box = {
          l: Math.max(box.l, c.left),
          t: Math.max(box.t, c.top),
          r: Math.min(box.r, c.right),
          b: Math.min(box.b, c.bottom),
        }
      }
      box = {
        l: Math.max(box.l, 0),
        t: Math.max(box.t, 0),
        r: Math.min(box.r, innerWidth),
        b: Math.min(box.b, innerHeight),
      }
      const shown = Math.max(0, box.r - box.l) * Math.max(0, box.b - box.t)
      const name =
        el.getAttribute('data-testid') ??
        el.getAttribute('aria-label') ??
        ((el.textContent ?? '').trim().slice(0, 24) || el.tagName.toLowerCase())
      if (shown < r.width * r.height * 0.5) {
        if (!scroller)
          out.push(
            `cut: ${name} ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}×${Math.round(r.height)}`,
          )
        continue
      }
      const top = document.elementFromPoint((box.l + box.r) / 2, (box.t + box.b) / 2)
      const label = el.closest('label')
      const ok =
        top !== null && (el.contains(top) || top.contains(el) || label?.contains(top) === true)
      // Under a drawer, a panel or its scrim (another layer) is by design: only the same layer's
      // own overlaps count.
      const layer = (e: Element | null) =>
        e?.closest('[role=dialog], .phone-drawer, .side-panel, .page-frame, .panel-scrim') ?? null
      if (!ok && layer(top) === layer(el)) {
        out.push(`covered: ${name} by ${top?.getAttribute('data-testid') ?? top?.className ?? ''}`)
      }
    }
    return out
  })
}

/** The app's places by the phone's ☰ drawer or the desktop's icon column, whichever shows. */
async function openFromMenu(page: Page, item: 'picker' | 'settings' | 'playfield'): Promise<void> {
  const drawer = page.getByTestId('open-app-drawer')
  const phoneHud = (await drawer.count()) > 0
  const ids = {
    picker: ['drawer-picker', 'open-picker'],
    settings: ['drawer-settings', 'menu-settings'],
    playfield: ['drawer-playfield', 'toggle-sidebar'],
  } as const
  if (phoneHud) await drawer.tap()
  await page.getByTestId(ids[item][phoneHud ? 0 : 1]).tap()
}

test('@range every touch target meets the minimum on the main pages and panels', async ({
  page,
}, info) => {
  test.setTimeout(300_000)
  await seeded(page)
  const found: string[] = []
  // The browser tab's floor checks only that everything can be reached (brief decision 140).
  const floor = info.project.metadata.floor === true
  const check = async (state: string) => {
    for (const t of await (floor ? unreachable(page) : smallTargets(page))) {
      found.push(`${state}: ${t}`)
    }
  }
  const esc = () => page.keyboard.press('Escape')

  await check('player')
  if ((await page.getByTestId('open-app-drawer').count()) > 0) {
    await page.getByTestId('open-app-drawer').tap()
    await check('app drawer')
    await page.getByTestId('app-drawer').getByTestId('drawer-close').tap()
    await page.getByTestId('open-tools-drawer').tap()
    await check('tools drawer')
    await page.getByTestId('tools-playback').tap()
  } else {
    await page.getByTestId('open-playback').tap()
  }
  await expect(page.getByTestId('playback-panel')).toBeVisible()
  await check('playback options')
  await page.getByTestId('docked-panel-close').tap()

  await openFromMenu(page, 'playfield')
  for (const tab of ['stage', 'look', 'device']) {
    await page.getByTestId(`sidebar-tab-${tab}`).tap()
    await check(`playfield ${tab}`)
  }
  await page.getByTestId('close-sidebar').tap()

  await openFromMenu(page, 'picker')
  await page
    .getByTestId('picker-song')
    .filter({ has: page.getByTestId('song-title').getByText('Minuet in G', { exact: true }) })
    .tap()
  await check('picker')
  await esc()

  await openFromMenu(page, 'settings')
  await check('settings')
  for (const tab of [
    'practice',
    'audio',
    'appearance',
    'shortcuts',
    'profiles',
    'library',
    'about',
  ]) {
    await page.getByTestId(`tab-${tab}`).tap()
    await check(`settings ${tab}`)
    const back = page.getByTestId('tab-back')
    if ((await back.count()) > 0) await back.tap()
  }
  await page.getByTestId('close-settings').tap()

  await page.goto('./#/library')
  await expect(page.getByTestId('song-row').first()).toBeVisible()
  await check('library')
  await page
    .getByTestId('song-row')
    .filter({ has: page.getByTestId('song-title').getByText('Für Elise', { exact: true }) })
    .tap()
  await check('library song')

  await page.goto('./#/bookmarks')
  await expect(page.getByTestId('bookmark-row').first()).toBeVisible()
  await check('bookmarks')
  await page.getByTestId('bookmark-row').filter({ hasText: 'B section' }).tap()
  await check('bookmark editing')

  await page.goto('./#/playlists')
  await expect(page.getByTestId('playlist-item').first()).toBeVisible()
  await check('playlists')
  await page.getByTestId('playlist-item').filter({ hasText: 'Evening' }).tap()
  await check('playlist')

  await page.goto('./#/stats')
  await expect(page.getByTestId('stats-title')).toBeVisible()
  await check('stats')

  await page.goto('./#/welcome')
  await expect(page.getByTestId('greeting')).toBeVisible()
  await check('home')

  await page.goto('./#/editor?bookmark=bm-b')
  await expect(page.getByTestId('editor-name')).toHaveText('B section')
  await check('loop editor')

  await page.goto(`./#/hands/${SONG_IDS.minuet}`)
  await expect(page.getByTestId('review-counts')).toHaveText(/Right [1-9]/)
  await check('review hands')

  expect(found).toEqual([])
})
