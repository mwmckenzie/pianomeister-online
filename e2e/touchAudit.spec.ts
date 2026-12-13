import { mkdirSync, writeFileSync } from 'node:fs'

import { type Locator, type Page } from '@playwright/test'
import { expect, test } from './fixtures'

import { boxMeetsZone } from '../src/core/zone/boxMeetsZone'
import type { ProtectedZone } from '../src/core/zone/ProtectedZone'
import { practiceHistory } from './practiceHistory'
import { seedPractice, SONG_IDS } from './support'
import { emulateSafeAreas } from './safeAreas'

/**
 * Milestone 13 round 1's touch audit, an e2e spec since round 6 (on demand, the range projects:
 * npx playwright test --project=range-360x640 -g audit). Output: test-results/audit/<project>/.
 * The round 1 audit: every page and panel at four viewports with touch
 * emulated, muted (silent samples, --mute-audio). For each state: a clean shot, an annotated shot
 * and the measurements (reachability, covering, overflow, target sizes, text sizes, the protected
 * zone, the page shell). Steps tap, so a control that can't be tapped fails its step, and the
 * failure is recorded with the state it left.
 */

const OUT = 'test-results/audit'
const NOW = new Date('2026-11-18T15:00:00')

const playlist = (id: string, name: string, songIds: readonly string[]) => ({
  id,
  profileId: 'default',
  name,
  lookId: null,
  entries: songIds.map((songId) => ({ songId, lookId: null })),
  shuffle: false,
  repeat: 'playlist',
  createdAt: NOW.toISOString(),
  updatedAt: NOW.toISOString(),
  lastPlayedAt: null,
})
const PLAYLISTS = [
  playlist('pl-evening', 'Evening', [SONG_IDS.minuet, SONG_IDS.canon, SONG_IDS.invention]),
  playlist('pl-warm', 'Warm-up', [SONG_IDS.canon, SONG_IDS.minuet]),
]

const tap = (l: Locator) => l.tap()

/**
 * The desktop's app menu and transport toggles, or on a phone the same places through its two
 * drawers (milestone 13): the audit's steps name the desktop's controls.
 */
const PHONE_WAY: Record<
  string,
  readonly [drawer: 'open-app-drawer' | 'open-tools-drawer', item: string]
> = {
  'menu-home': ['open-app-drawer', 'drawer-home'],
  'open-picker': ['open-app-drawer', 'drawer-picker'],
  'menu-library': ['open-app-drawer', 'drawer-library'],
  'menu-stats': ['open-app-drawer', 'drawer-stats'],
  'menu-settings': ['open-app-drawer', 'drawer-settings'],
  'toggle-sidebar': ['open-app-drawer', 'drawer-playfield'],
  'menu-profile': ['open-app-drawer', 'drawer-profile'],
  'open-playback': ['open-tools-drawer', 'tools-playback'],
  'save-bookmark-icon': ['open-tools-drawer', 'tools-save'],
  'overview-toggle': ['open-tools-drawer', 'tools-overview'],
}
async function go(page: Page, id: string): Promise<void> {
  if ((await page.getByTestId('open-app-drawer').count()) === 0) return tap(page.getByTestId(id))
  const way = PHONE_WAY[id]
  if (way === undefined) throw new Error(`${id}: not on a phone`)
  await tap(page.getByTestId(way[0]))
  await tap(page.getByTestId(way[1]))
}
const byTitle = (page: Page, row: string, title: string) =>
  page
    .getByTestId(row)
    .filter({ has: page.getByTestId('song-title').getByText(title, { exact: true }) })

async function frames(page: Page, n = 20): Promise<void> {
  await page.evaluate(
    (count) =>
      new Promise<void>((resolve) => {
        let i = 0
        const tick = () => (++i >= count ? resolve() : requestAnimationFrame(tick))
        requestAnimationFrame(tick)
      }),
    n,
  )
}

async function settle(page: Page): Promise<void> {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  )
  await frames(page, 10)
}

/** The player with the seeded history (profiles, bookmarks, playlists), paused at bar 1. */
async function player(page: Page): Promise<void> {
  await page.goto('./#/?stats=1')
  await expect(page.getByTestId('hud-bars')).toHaveText('64')
  await seedPractice(page, { ...practiceHistory(NOW.getTime()), playlists: PLAYLISTS })
  await expect(page.getByTestId('hud-bookmark')).toHaveText('B section')
  await expect(page.getByTestId('sample-status')).toHaveClass(/visually-hidden/, {
    timeout: 60_000,
  })
}

interface Measured {
  readonly viewport: { width: number; height: number }
  readonly docOverflow: { x: number; y: number; scrollable: boolean }
  readonly controls: readonly Control[]
  readonly offenders: readonly { what: string; right: number; bottom: number }[]
  readonly smallText: readonly { size: number; text: string }[]
  readonly scrollers: readonly {
    what: string
    hiddenX: number
    hiddenY: number
    overflow: string
    touchAction: string
    scrolledByScript: boolean
  }[]
  readonly shell: { fullPage: boolean; close: number[] | null; title: number | null }
  readonly zoneUi: readonly { what: string; box: Box }[]
}
interface Box {
  left: number
  top: number
  right: number
  bottom: number
}
interface Control {
  readonly what: string
  readonly box: Box
  readonly visible: number
  readonly reach: 'ok' | 'scroll' | 'unreachable' | 'covered' | 'partly-off'
  readonly coveredBy?: string
  readonly small: boolean
}

/** Everything measured in the page (runs in the browser). */
function measureInPage(): Measured {
  const vw = innerWidth
  const vh = innerHeight
  const nameOf = (el: Element): string => {
    const id = el.getAttribute('data-testid')
    const label = el.getAttribute('aria-label')
    const text = (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 32)
    return [
      id && `#${id}`,
      label && `"${label}"`,
      !label && text && `'${text}'`,
      !id &&
        !label &&
        !text &&
        el.tagName.toLowerCase() +
          (el.className && typeof el.className === 'string'
            ? '.' + el.className.split(' ')[0]
            : ''),
    ]
      .filter(Boolean)
      .join(' ')
  }
  const hidden = (el: Element): boolean => {
    for (let e: Element | null = el; e !== null; e = e.parentElement) {
      const s = getComputedStyle(e)
      if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < 0.05) return true
      if (e.getAttribute('aria-hidden') === 'true' || (e as HTMLElement).inert) return true
    }
    return false
  }
  const isScroller = (e: Element): { x: boolean; y: boolean } => {
    const s = getComputedStyle(e)
    const sx = /(auto|scroll)/.test(s.overflowX) && e.scrollWidth > e.clientWidth + 1
    const sy = /(auto|scroll)/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 1
    return { x: sx, y: sy }
  }
  const clipRect = (el: Element, screen = true): Box => {
    const r = el.getBoundingClientRect()
    let box = { left: r.left, top: r.top, right: r.right, bottom: r.bottom }
    // A fixed element escapes its ancestors' clipping (no transforms here): stop there.
    let fixed = getComputedStyle(el).position === 'fixed'
    for (let e = el.parentElement; e !== null && !fixed; e = e.parentElement) {
      const s = getComputedStyle(e)
      if (s.position === 'fixed') fixed = true
      if (s.display === 'contents') continue
      if (s.overflowX !== 'visible' || s.overflowY !== 'visible') {
        const c = e.getBoundingClientRect()
        box = {
          left: Math.max(box.left, c.left),
          top: Math.max(box.top, c.top),
          right: Math.min(box.right, c.right),
          bottom: Math.min(box.bottom, c.bottom),
        }
      }
    }
    if (!screen) return box
    return {
      left: Math.max(box.left, 0),
      top: Math.max(box.top, 0),
      right: Math.min(box.right, vw),
      bottom: Math.min(box.bottom, vh),
    }
  }
  const root = document.scrollingElement ?? document.documentElement
  const rootStyle = getComputedStyle(document.body)
  const docScrolls =
    (root.scrollHeight > vh + 1 || root.scrollWidth > vw + 1) &&
    rootStyle.overflow !== 'hidden' &&
    getComputedStyle(document.documentElement).overflow !== 'hidden'
  const canScrollTo = (el: Element): boolean => {
    for (let e = el.parentElement; e !== null; e = e.parentElement) {
      const sc = isScroller(e)
      if ((sc.x || sc.y) && getComputedStyle(e).touchAction !== 'none') {
        // The scroller itself must be on screen to be swiped.
        const c = clipRect(e)
        if (c.right > c.left && c.bottom > c.top) return true
      }
    }
    return docScrolls
  }

  const SEL = [
    'button',
    'a[href]',
    'input:not([type=hidden])',
    'select',
    'textarea',
    '[role=button]',
    '[role=tab]',
    '[role=slider]',
    '[role=option]',
    '[role=menuitem]',
    '[role=menuitemradio]',
    '[role=menuitemcheckbox]',
    '[role=checkbox]',
    '[role=switch]',
    '[role=radio]',
    '[role=combobox]',
    '[contenteditable=true]',
  ].join(',')
  const controls: Control[] = []
  const seen = new Set<Element>()
  for (const el of document.querySelectorAll(SEL)) {
    // A labelled control inside another (an input in a label button) counts once, as the outer.
    if ([...seen].some((s) => s.contains(el))) continue
    if (hidden(el)) continue
    const r = el.getBoundingClientRect()
    if (r.width < 1 || r.height < 1) {
      // Visually hidden inputs (file inputs, radios behind labels) are reached through a label.
      continue
    }
    if (el instanceof HTMLInputElement && el.type === 'file') continue
    seen.add(el)
    const box = { left: r.left, top: r.top, right: r.right, bottom: r.bottom }
    const c = clipRect(el)
    const visArea = Math.max(0, c.right - c.left) * Math.max(0, c.bottom - c.top)
    const visible = visArea / (r.width * r.height)
    let reach: Control['reach'] = 'ok'
    let coveredBy: string | undefined
    if (visible < 0.01) reach = canScrollTo(el) ? 'scroll' : 'unreachable'
    else {
      const x = (c.left + c.right) / 2
      const y = (c.top + c.bottom) / 2
      const hit = document.elementFromPoint(x, y)
      if (hit !== null && hit !== el && !el.contains(hit) && !hit.contains(el)) {
        // A label or wrapper that forwards the tap is fine.
        const label = hit.closest('label')
        if (!(label !== null && label.contains(el))) {
          reach = 'covered'
          coveredBy = nameOf(hit)
        }
      }
      if (reach === 'ok' && visible < 0.6) reach = canScrollTo(el) ? 'ok' : 'partly-off'
    }
    controls.push({
      what: nameOf(el),
      box,
      visible: Math.round(visible * 100) / 100,
      reach,
      coveredBy,
      small: Math.min(r.width, r.height) < 44 - 0.5,
    })
  }

  // Elements sticking out past the viewport's right or bottom, outside any scroller: the
  // outermost of each.
  const offenders: { what: string; right: number; bottom: number }[] = []
  const all = [...document.body.querySelectorAll('*')]
  const off = new Set<Element>()
  for (const el of all) {
    if (el.closest('canvas') || hidden(el)) continue
    const r = el.getBoundingClientRect()
    if (r.width < 1 || r.height < 1) continue
    if (r.right > vw + 1 || r.bottom > vh + 1) {
      let inScroller = false
      for (let e = el.parentElement; e !== null; e = e.parentElement) {
        const sc = isScroller(e)
        if (sc.x || sc.y) {
          inScroller = true
          break
        }
      }
      if (inScroller) continue
      // Cut by the screen's edge, not by a parent that clips it on purpose.
      const c = clipRect(el, false)
      if (c.right <= vw + 1 && c.bottom <= vh + 1) continue
      if (c.right <= c.left || c.bottom <= c.top) continue
      if ([...off].some((o) => o.contains(el))) continue
      off.add(el)
      offenders.push({
        what: nameOf(el),
        right: Math.round(r.right),
        bottom: Math.round(r.bottom),
      })
    }
  }

  // Text smaller than 12 CSS px, on screen.
  const smallText = new Map<string, { size: number; text: string }>()
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let n = walker.nextNode(); n !== null; n = walker.nextNode()) {
    const text = (n.textContent ?? '').trim()
    const el = n.parentElement
    if (text === '' || el === null || hidden(el)) continue
    const size = parseFloat(getComputedStyle(el).fontSize)
    if (size >= 12) continue
    const c = clipRect(el)
    if (c.right <= c.left || c.bottom <= c.top) continue
    const key = `${size}|${text.slice(0, 24)}`
    if (!smallText.has(key)) smallText.set(key, { size, text: text.slice(0, 40) })
  }

  const scrollers: Measured['scrollers'][number][] = []
  for (const el of all) {
    if (hidden(el)) continue
    const s = getComputedStyle(el)
    const hiddenX = el.scrollWidth - el.clientWidth
    const hiddenY = el.scrollHeight - el.clientHeight
    if (hiddenX <= 1 && hiddenY <= 1) continue
    const scrolls = /(auto|scroll)/.test(s.overflowX + s.overflowY)
    const scrolledByScript = !scrolls && (el.scrollTop > 0 || el.scrollLeft > 0)
    if (!scrolls && !scrolledByScript) continue
    const r = el.getBoundingClientRect()
    if (r.width < 20 || r.height < 20) continue
    scrollers.push({
      what: nameOf(el).slice(0, 60),
      hiddenX: Math.max(0, hiddenX),
      hiddenY: Math.max(0, hiddenY),
      overflow: `${s.overflowX}/${s.overflowY}`,
      touchAction: s.touchAction,
      scrolledByScript,
    })
  }

  const fullPage = document.querySelector('[data-full-page]') !== null
  const close = document.querySelector('[data-page-close]')?.getBoundingClientRect()
  const title = document.querySelector('.page-title')?.getBoundingClientRect()

  // UI on the playfield: controls, the HUD's text and overlays (checked against the zone).
  const zoneUi: { what: string; box: Box }[] = []
  if (!fullPage) {
    const ui = document.querySelectorAll(
      `${SEL}, [data-testid="toast"], [role="dialog"], [data-reka-popper-content-wrapper] > *, .hud-toggle .hint, [data-testid="overview-strip"], [data-testid="playfield-sidebar"], [data-testid="playback-panel"]`,
    )
    const withText = [...document.body.querySelectorAll('*')].filter(
      (e) =>
        !(e instanceof HTMLCanvasElement) &&
        [...e.childNodes].some(
          (n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== '',
        ),
    )
    for (const el of [...ui, ...withText]) {
      if (hidden(el)) continue
      const r = el.getBoundingClientRect()
      if (r.width < 1 || r.height < 1) continue
      zoneUi.push({
        what: nameOf(el),
        box: { left: r.left, top: r.top, right: r.right, bottom: r.bottom },
      })
    }
  }

  return {
    viewport: { width: vw, height: vh },
    docOverflow: {
      x: Math.max(0, root.scrollWidth - vw),
      y: Math.max(0, root.scrollHeight - vh),
      scrollable: docScrolls,
    },
    controls,
    offenders: offenders.slice(0, 15),
    smallText: [...smallText.values()].slice(0, 40),
    scrollers,
    shell: {
      fullPage,
      close: close
        ? [
            Math.round(close.x),
            Math.round(close.y),
            Math.round(close.width),
            Math.round(close.height),
          ]
        : null,
      title: title ? Math.round(title.y) : null,
    },
    zoneUi,
  }
}

/** Draws the findings over the page: red = can't be reached or covered, amber = under 44 px,
 * magenta = the protected zone, cyan = UI crossing it. */
async function annotate(
  page: Page,
  m: Measured,
  zone: ProtectedZone | null,
  inZone: readonly Box[],
) {
  await page.evaluate(
    ({ controls, zone, inZone }) => {
      const layer = document.createElement('div')
      layer.id = 'audit-layer'
      layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647'
      const box = (
        b: { left: number; top: number; right: number; bottom: number },
        css: string,
      ) => {
        const d = document.createElement('div')
        d.style.cssText = `position:fixed;left:${b.left}px;top:${b.top}px;width:${b.right - b.left}px;height:${b.bottom - b.top}px;box-sizing:border-box;${css}`
        layer.appendChild(d)
      }
      if (zone !== null) {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
        svg.setAttribute('width', String(innerWidth))
        svg.setAttribute('height', String(innerHeight))
        svg.style.cssText = 'position:fixed;inset:0'
        const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polygon')
        poly.setAttribute('points', zone.highway.map((p) => `${p.x},${p.y}`).join(' '))
        poly.setAttribute(
          'style',
          'fill:rgba(255,0,200,0.10);stroke:#ff00c8;stroke-width:2;stroke-dasharray:6 4',
        )
        svg.appendChild(poly)
        const k = zone.keyboard
        const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
        rect.setAttribute('x', String(k.left))
        rect.setAttribute('y', String(k.top))
        rect.setAttribute('width', String(k.right - k.left))
        rect.setAttribute('height', String(k.bottom - k.top))
        rect.setAttribute(
          'style',
          'fill:rgba(255,0,200,0.08);stroke:#ff00c8;stroke-width:2;stroke-dasharray:6 4',
        )
        svg.appendChild(rect)
        layer.appendChild(svg)
      }
      for (const b of inZone) box(b, 'outline:2px solid #00e5ff;outline-offset:-2px')
      for (const c of controls) {
        if (c.reach === 'covered' || c.reach === 'partly-off')
          box(
            c.box,
            'outline:3px solid #ff2d2d;outline-offset:-3px;background:rgba(255,45,45,0.18)',
          )
        else if (c.small && c.reach === 'ok')
          box(c.box, 'outline:2px dashed #ffb000;outline-offset:-2px')
      }
      document.body.appendChild(layer)
    },
    { controls: m.controls, zone, inZone },
  )
}

interface State {
  readonly group: string
  readonly id: string
  readonly title: string
  /** Steps from the seeded player (or a fresh first run with `fresh`). */
  readonly run: (page: Page) => Promise<void>
  readonly fresh?: boolean
  /** A state that doesn't exist at some sizes by design: the reason, or null where it does. */
  readonly notHere?: (page: Page) => Promise<string | null>
}

const STATES: readonly State[] = [
  // Player and its panels.
  {
    group: 'player',
    id: 'player-paused',
    title: 'Player, paused after playing',
    run: async (page) => {
      await tap(page.getByTestId('play-pause'))
      await expect(page.getByTestId('transport-state')).toHaveText('playing')
      await tap(page.getByTestId('play-pause'))
      await expect(page.getByTestId('transport-state')).not.toHaveText('playing')
    },
  },
  {
    group: 'player',
    id: 'player-playing',
    title: 'Player, playing',
    run: async (page) => {
      await tap(page.getByTestId('play-pause'))
      await expect(page.getByTestId('transport-state')).toHaveText('playing')
      await frames(page, 60)
    },
  },
  {
    group: 'player',
    id: 'profile-menu',
    title: 'Profile menu',
    run: async (page) => {
      await go(page, 'menu-profile')
      await expect(page.getByTestId('profile-panel')).toBeVisible()
    },
  },
  {
    group: 'player',
    id: 'playback-options',
    title: 'Playback options (tempo, loop, pre-roll)',
    run: async (page) => {
      await go(page, 'open-playback')
      await expect(page.getByTestId('playback-panel')).toBeVisible()
    },
  },
  {
    group: 'player',
    id: 'toast',
    title: 'Save as bookmark: the toast',
    run: async (page) => {
      await go(page, 'save-bookmark-icon')
      await expect(page.getByTestId('toast').first()).toBeVisible()
    },
  },
  {
    group: 'player',
    id: 'overview-strip',
    title: 'Overview strip open',
    // Where the strip has no room (phones, a tablet upright) the button opens the loop editor.
    notHere: async (page) =>
      (await page.getByTestId('overview-toggle').getAttribute('data-room')) === 'no'
        ? 'no room for the overview strip: the loop editor instead (state 14)'
        : null,
    run: async (page) => {
      await go(page, 'overview-toggle')
      await expect(page.getByTestId('overview-toggle')).toHaveAttribute('aria-expanded', 'true')
    },
  },
  ...(['stage', 'look', 'device'] as const).map((tab): State => ({
    group: 'sidebar',
    id: `sidebar-${tab}`,
    title: `Playfield panel, ${tab} tab`,
    run: async (page) => {
      await go(page, 'toggle-sidebar')
      await expect(page.getByTestId('playfield-sidebar')).toBeVisible()
      await tap(page.getByTestId(`sidebar-tab-${tab}`))
    },
  })),
  {
    group: 'sidebar',
    id: 'sidebar-look-list',
    title: 'Playfield panel, the look list open',
    run: async (page) => {
      await go(page, 'toggle-sidebar')
      await tap(page.getByTestId('sidebar-tab-look'))
      await tap(page.getByTestId('look-select'))
      await expect(page.getByRole('listbox')).toBeVisible()
    },
  },
  {
    group: 'picker',
    id: 'picker',
    title: 'Song picker',
    run: async (page) => {
      await go(page, 'open-picker')
      await expect(page.getByTestId('song-picker')).toBeVisible()
    },
  },
  {
    group: 'picker',
    id: 'picker-song',
    title: 'Song picker, Minuet chosen (its bookmarks)',
    run: async (page) => {
      await go(page, 'open-picker')
      await tap(byTitle(page, 'picker-song', 'Minuet in G'))
      await expect(page.getByTestId('picker-bookmark').first()).toBeVisible()
    },
  },
  {
    group: 'player',
    id: 'shortcuts-sheet',
    title: 'Keyboard shortcuts sheet',
    // A phone has no keyboard button: the sheet is in Settings → Shortcuts there.
    notHere: async (page) =>
      (await page.getByTestId('open-app-drawer').count()) > 0
        ? 'no shortcuts button on a phone: Settings → Shortcuts instead (state 33)'
        : null,
    run: async (page) => {
      await go(page, 'menu-shortcuts')
      await settle(page)
    },
  },
  {
    group: 'editor',
    id: 'loop-editor',
    title: 'Loop editor (B section)',
    run: async (page) => {
      await page.goto('./#/editor?bookmark=bm-b')
      await expect(page.getByTestId('editor-name')).toHaveText('B section')
    },
  },
  // Pages.
  {
    group: 'home',
    id: 'home',
    title: 'Home (Welcome, with a history)',
    run: async (page) => {
      await go(page, 'menu-home')
      await expect(page.getByTestId('greeting')).toBeVisible()
    },
  },
  {
    group: 'home',
    id: 'welcome-first-run',
    title: 'Welcome, first run (no history)',
    fresh: true,
    run: async (page) => {
      await page.goto('./#/welcome')
      await expect(page.getByTestId('resume-empty')).toBeVisible()
    },
  },
  {
    group: 'library',
    id: 'library',
    title: 'Library',
    run: async (page) => {
      await go(page, 'menu-library')
      await expect(page.getByTestId('song-row').first()).toBeVisible()
    },
  },
  {
    group: 'library',
    id: 'library-details',
    title: 'Library, Minuet selected (details)',
    run: async (page) => {
      await go(page, 'menu-library')
      await tap(byTitle(page, 'song-row', 'Minuet in G'))
      await expect(page.getByTestId('song-details')).toBeVisible()
    },
  },
  {
    group: 'bookmarks',
    id: 'bookmarks',
    title: 'Bookmark manager',
    run: async (page) => {
      await page.goto('./#/bookmarks')
      await expect(page.getByTestId('bookmark-row').first()).toBeVisible()
    },
  },
  {
    group: 'bookmarks',
    id: 'bookmark-edit',
    title: 'Bookmark manager, B section open',
    run: async (page) => {
      await page.goto('./#/bookmarks')
      await tap(page.getByTestId('bookmark-row').filter({ hasText: 'B section' }))
      await expect(page.getByTestId('bookmark-name')).toHaveValue('B section')
    },
  },
  {
    group: 'dialogs',
    id: 'dialog-discard-duplicate',
    title: 'Dialog: discard the duplicate',
    run: async (page) => {
      await page.goto('./#/bookmarks')
      await tap(page.getByTestId('bookmark-row').filter({ hasText: 'B section' }))
      await tap(page.getByTestId('bookmark-duplicate'))
      // In one column the edit panel replaces the list: back to it first.
      if (await page.getByTestId('bookmark-back').isVisible())
        await tap(page.getByTestId('bookmark-back'))
      await tap(page.getByTestId('bookmark-row').filter({ hasText: 'Left hand alone' }))
      await expect(page.getByTestId('discard-duplicate')).toBeVisible()
    },
  },
  {
    group: 'playlists',
    id: 'playlists',
    title: 'Playlists',
    run: async (page) => {
      await page.goto('./#/playlists')
      await expect(page.getByTestId('playlists-page')).toBeVisible()
    },
  },
  {
    group: 'playlists',
    id: 'playlist-open',
    title: 'Playlists, Evening open',
    run: async (page) => {
      await page.goto('./#/playlists')
      await tap(page.getByTestId('playlist-item').filter({ hasText: 'Evening' }))
      await expect(page.getByTestId('playlist-row').first()).toBeVisible()
    },
  },
  {
    group: 'listening',
    id: 'listening',
    title: 'Listening mode (Evening)',
    run: async (page) => {
      await page.goto('./#/playlists')
      await tap(page.getByTestId('playlist-item').filter({ hasText: 'Evening' }))
      await tap(page.getByTestId('playlist-play'))
      await expect(page.getByTestId('listening-hud')).toBeVisible()
      await frames(page, 60)
    },
  },
  {
    group: 'listening',
    id: 'listening-menu',
    title: 'Listening mode, its menu',
    run: async (page) => {
      await page.goto('./#/playlists')
      await tap(page.getByTestId('playlist-item').filter({ hasText: 'Evening' }))
      await tap(page.getByTestId('playlist-play'))
      await expect(page.getByTestId('listening-hud')).toBeVisible()
      // Before the menu fades (a tap on the menu itself would land on one of its buttons).
      await expect(page.getByTestId('listening-leave')).toBeVisible()
    },
  },
  {
    group: 'hands',
    id: 'review-hands',
    title: 'Review hands (Minuet)',
    run: async (page) => {
      await page.goto(`./#/hands/${SONG_IDS.minuet}`)
      await expect(page.getByTestId('review-counts')).toHaveText(/Right [1-9]/)
    },
  },
  {
    group: 'stats',
    id: 'stats',
    title: 'Stats',
    run: async (page) => {
      await go(page, 'menu-stats')
      await expect(page.getByTestId('stats-title')).toBeVisible()
    },
  },
  {
    group: 'settings',
    id: 'settings',
    title: 'Settings',
    run: async (page) => {
      await go(page, 'menu-settings')
      await expect(page.getByTestId('tab-practice')).toBeVisible()
    },
  },
  {
    group: 'dialogs',
    id: 'dialog-profile-delete',
    title: 'Dialog: delete a profile',
    run: async (page) => {
      await go(page, 'menu-settings')
      await tap(page.getByTestId('tab-profiles'))
      await tap(
        page.getByTestId('profile-row').filter({ hasText: 'Anna' }).getByTestId('profile-delete'),
      )
      await expect(page.getByTestId('profile-delete-dialog')).toBeVisible()
    },
  },
]

/** The settings window's other tabs, each a state of its own (found at run time). */
const SETTINGS_TABS = ['audio', 'appearance', 'library', 'shortcuts', 'profiles', 'about'] as const

async function record(
  page: Page,
  project: string,
  state: State,
  index: string,
  blocked: string | null,
) {
  const dir = `${OUT}/${project}`
  mkdirSync(dir, { recursive: true })
  await settle(page).catch(() => undefined)
  const name = `${index}-${state.id}`
  await page.screenshot({ path: `${dir}/${name}.png`, scale: 'css' })
  const m = await page.evaluate(measureInPage)
  const zone = m.shell.fullPage
    ? null
    : await page.evaluate(
        () =>
          (window as { pianomeisterZone?: () => ProtectedZone | null }).pianomeisterZone?.() ??
          null,
      )
  const inZone = zone === null ? [] : m.zoneUi.filter((u) => boxMeetsZone(u.box, zone))
  await annotate(
    page,
    m,
    zone,
    inZone.map((u) => u.box),
  )
  await page.screenshot({ path: `${dir}/${name}.marked.png`, scale: 'css' })
  await page.evaluate(() => document.getElementById('audit-layer')?.remove())
  writeFileSync(
    `${dir}/${name}.json`,
    JSON.stringify(
      {
        project,
        group: state.group,
        id: state.id,
        title: state.title,
        blocked,
        url: page.url(),
        zone,
        inZone: inZone.map((u) => u.what),
        ...m,
      },
      null,
      1,
    ),
  )
}

// A step that can't happen fails in 10 s and is recorded as blocked, not left to the test's timeout.
test.use({ actionTimeout: 10_000 })

test.beforeEach(async ({ page }) => {
  await emulateSafeAreas(page)
  await page.clock.setFixedTime(NOW)
  await page.addInitScript(() => {
    localStorage.setItem(
      'pianomeister.ui',
      JSON.stringify({ sidebarOpen: false, sidebarSections: ['keyboard'] }),
    )
  })
})

STATES.forEach((state, i) => {
  test(`@range audit ${String(i + 1).padStart(2, '0')} ${state.id}`, async ({ page }, info) => {
    const index = String(i + 1).padStart(2, '0')
    if (state.fresh === true) {
      await page.goto('./#/?stats=1')
      await expect(page.getByTestId('hud-bars')).toHaveText('64')
    } else await player(page)
    const notHere = (await state.notHere?.(page)) ?? null
    if (notHere !== null) {
      // The matrix shows it as n/a, not an earlier run's result.
      mkdirSync(`${OUT}/${info.project.name}`, { recursive: true })
      writeFileSync(
        `${OUT}/${info.project.name}/${index}-${state.id}.json`,
        JSON.stringify({ notHere }),
      )
    }
    test.skip(notHere !== null, notHere ?? '')
    let blocked: string | null = null
    try {
      await state.run(page)
    } catch (e) {
      blocked = String(e instanceof Error ? e.message : e)
        .split('\n')
        .slice(0, 40)
        .join(' | ')
    }
    await record(page, info.project.name, state, index, blocked)
  })
})

SETTINGS_TABS.forEach((tab, i) => {
  const state: State = {
    group: 'settings',
    id: `settings-${tab}`,
    title: `Settings, ${tab} tab`,
    run: async () => undefined,
  }

  test(`@range audit s${i + 1} ${state.id}`, async ({ page }, info) => {
    await player(page)
    let blocked: string | null = null
    try {
      await go(page, 'menu-settings')
      await tap(page.getByTestId(`tab-${tab}`))
    } catch (e) {
      blocked = String(e instanceof Error ? e.message : e)
        .split('\n')
        .slice(0, 40)
        .join(' | ')
    }
    await record(page, info.project.name, state, `${STATES.length + i + 1}`, blocked)
  })
})
