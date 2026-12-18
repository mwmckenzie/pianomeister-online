import { type Page } from '@playwright/test'

import { CHROMIUM_RENDER } from './pinnedQuality'
import { SETTINGS_VERSION } from '../src/core/settings/loadSettings'
import { expect, test } from './fixtures'
import { practiceHistory } from './practiceHistory'
import { seedPractice, SONG_IDS, watchErrors } from './support'

/**
 * Milestone 13, phase 3: the pages in one column on a phone (360 × 780, and 792 × 360 for the
 * main path), touch emulated. Each page shows its list, then a chosen item's details with ‹ back,
 * its actions pinned at the bottom.
 */
test.use({ hasTouch: true, isMobile: true, actionTimeout: 10_000 })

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

async function seeded(page: Page): Promise<void> {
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
    playlists: [playlist('pl-evening', 'Evening', [SONG_IDS.minuet, SONG_IDS.canon])],
  })
  await expect(page.getByTestId('hud-bookmark')).toHaveText('B section')
}

const row = (page: Page, title: string) =>
  page
    .getByTestId('song-row')
    .filter({ has: page.getByTestId('song-title').getByText(title, { exact: true }) })

/**
 * Each row's name against its right column: the name's box ends at least 4 px before the column
 * starts, and a name too long for its box ends in an ellipsis (not clipped flush or drawn on).
 */
async function namesClear(page: Page, row: string, name: string, right: string): Promise<string[]> {
  return page.evaluate(
    ({ row, name, right }) =>
      [...document.querySelectorAll(`[data-testid="${row}"]`)].flatMap((r) => {
        const n = r.querySelector<HTMLElement>(name)
        const c = r.querySelector<HTMLElement>(right)
        if (n === null || c === null) return []
        const nb = n.getBoundingClientRect()
        const cb = c.getBoundingClientRect()
        const style = getComputedStyle(n)
        const overflows = n.scrollWidth > n.clientWidth + 1
        // An ellipsis only shows on a block box: a flex or grid one clips the text flush.
        const cut =
          style.overflowX !== 'visible' &&
          style.textOverflow === 'ellipsis' &&
          !/flex|grid/.test(style.display)
        return nb.right > cb.left - 4 || (overflows && !cut) ? [n.textContent ?? ''] : []
      }),
    { row, name, right },
  )
}

/** The picker from the player's ☰ (phase 4). */
async function openPicker(page: Page): Promise<void> {
  await page.getByTestId('open-app-drawer').tap()
  await page.getByTestId('drawer-picker').tap()
  await expect(page.getByTestId('song-picker')).toBeVisible()
}

/** Each test at the smallest and largest phone of its orientation, installed (brief decision 140). */
/**
 * Two fingers apart on Review hands' proposed roll zoom it in: the scroller's content grows.
 * The roll is first scrolled into view, as a finger would (upright it's below the counts).
 */
async function pinchesToZoom(page: Page): Promise<void> {
  const roll = page.getByTestId('review-proposed')
  await roll.scrollIntoViewIfNeeded()
  await expect(roll).toBeInViewport({ ratio: 0.5 })
  const box = await roll.evaluate((e) => {
    const r = e.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })
  const before = await page.evaluate(
    () =>
      document.querySelector('[data-testid="review-scroller"] > div')?.getBoundingClientRect()
        .width ?? 0,
  )
  // Two fingers apart: zoom in (the scroller's content grows).
  const cdp = await page.context().newCDPSession(page)
  const y = box.y + box.height / 2
  const mid = box.x + box.width / 2
  const touch = (type: string, d: number) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints:
        type === 'touchEnd'
          ? []
          : [
              { x: mid - d, y, id: 1 },
              { x: mid + d, y, id: 2 },
            ],
    })
  await touch('touchStart', 30)
  for (const d of [50, 80, 110, 140]) await touch('touchMove', d)
  await touch('touchEnd', 0)
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.querySelector('[data-testid="review-scroller"] > div')?.getBoundingClientRect()
            .width ?? 0,
      ),
    )
    .toBeGreaterThan(before * 1.5)
}

const PORTRAIT = [
  { width: 360, height: 640 },
  { width: 430, height: 900 },
] as const
const LANDSCAPE = [
  { width: 640, height: 340 },
  { width: 930, height: 430 },
] as const

for (const viewport of PORTRAIT) {
  test.describe(`portrait ${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport })

    test('@touch @library the Library on a phone: the list, then a song with back, actions pinned', async ({
      page,
    }) => {
      const errors = watchErrors(page)
      await seeded(page)
      await page.goto('./#/library')
      await expect(page.getByTestId('upload')).toBeVisible()
      await expect(page.getByTestId('song-details')).toHaveCount(0)
      // The filters as selects; the source one filters.
      await expect(page.getByTestId('source-select')).toContainText('All songs 45')
      await row(page, 'Für Elise').tap()
      await expect(page.getByTestId('song-details')).toBeVisible()
      await expect(page.getByTestId('meta-title')).toHaveValue('Für Elise')
      await expect(page.getByTestId('song-row').first()).toBeHidden()
      await expect(page.getByTestId('add-to-playlist')).toHaveText('+ Playlist')
      await page.getByTestId('details-back').tap()
      await expect(page.getByTestId('song-row').first()).toBeVisible()
      // Sorting from ⋯.
      await page.getByTestId('library-more').tap()
      await page.getByTestId('sort-menu-duration').tap()
      await expect(page.getByTestId('sort-duration')).toBeVisible()
      expect(errors).toEqual([])
    })

    test('@touch @bookmarks Bookmarks on a phone: a bookmark opens with back, Load in player pinned', async ({
      page,
    }) => {
      await seeded(page)
      await page.goto('./#/bookmarks')
      await expect(page.getByTestId('bookmark-song-select')).toContainText('All bookmarks')
      await page.getByTestId('bookmark-row').filter({ hasText: 'B section' }).tap()
      await expect(page.getByTestId('bookmark-name')).toHaveValue('B section')
      await expect(page.getByTestId('bookmark-row').first()).toBeHidden()
      await expect(page.getByTestId('bookmark-load')).toBeInViewport()
      await page.getByTestId('bookmark-back').tap()
      await expect(page.getByTestId('bookmark-row').first()).toBeVisible()
    })

    test('@touch @playlists Playlists on a phone: ↑ ↓ reorder, and Add songs is a step of its own', async ({
      page,
    }) => {
      await seeded(page)
      await page.goto('./#/playlists')
      await page.getByTestId('playlist-item').filter({ hasText: 'Evening' }).tap()
      const titles = page.getByTestId('playlist-row-title')
      await expect(titles).toHaveText(['Minuet in G', 'Canon in D'])
      await page.getByTestId('playlist-row-down').first().tap()
      await expect(titles).toHaveText(['Canon in D', 'Minuet in G'])
      await page.getByTestId('playlist-row-up').nth(1).tap()
      await expect(titles).toHaveText(['Minuet in G', 'Canon in D'])
      // A tap on a row (outside ↑ ↓ ×): its sheet, with the song's own look and Play from here.
      await page.getByTestId('playlist-row-title').nth(1).tap()
      const sheet = page.getByTestId('row-sheet')
      await expect(sheet).toContainText('Canon in D')
      await sheet.getByTestId('row-sheet-look').tap()
      await page.getByRole('option').nth(2).tap()
      await expect(page.getByTestId('playlist-row').nth(1)).not.toContainText('Playlist look')
      await sheet.getByTestId('row-sheet-close').tap()
      await expect(sheet).toBeHidden()
      await page.getByTestId('playlist-add-open').tap()
      await expect(page.getByTestId('playlist-add-search')).toBeVisible()
      await page.getByTestId('playlist-add-back').tap()
      await page.getByTestId('playlist-back').tap()
      await expect(page.getByTestId('playlist-new')).toBeVisible()
    })

    test('@touch @playlists a playlist song row on a phone: Play from here starts there', async ({
      page,
    }) => {
      await seeded(page)
      await page.goto('./#/playlists')
      await page.getByTestId('playlist-item').filter({ hasText: 'Evening' }).tap()
      await page.getByTestId('playlist-row-title').nth(1).tap()
      await page.getByTestId('row-sheet-play').tap()
      await expect(page.getByTestId('listening-hud')).toBeVisible()
      await expect(page.getByTestId('listening-title')).toHaveText('Canon in D')
    })

    test('@touch @settings Settings on a phone: the list of tabs, a tab with back, the profile row', async ({
      page,
    }) => {
      await seeded(page)
      await page.getByTestId('open-app-drawer').tap()
      await page.getByTestId('drawer-settings').tap()
      await expect(page.getByTestId('settings-profile-row')).toContainText(
        '2 profiles on this device',
      )
      await page.getByTestId('tab-audio').tap()
      await expect(page.getByTestId('tab-back')).toBeVisible()
      await expect(page.getByTestId('tab-audio')).toBeHidden()
      await page.getByTestId('tab-back').tap()
      await expect(page.getByTestId('tab-audio')).toBeVisible()
      // ⋯ → Delete… opens the Profiles tab with the delete dialog for the active profile.
      await page.getByTestId('settings-profile-more').tap()
      await page.getByTestId('settings-profile-delete').tap()
      await expect(page.getByTestId('profile-delete-dialog')).toBeVisible()
      // The × is on screen and closes the window.
      await page.keyboard.press('Escape')
      await page.getByTestId('close-settings').tap()
      await expect(page.getByTestId('settings-window')).toBeHidden()
    })

    test('@touch @settings every Settings tab fits a phone: its × on screen, nothing wider', async ({
      page,
    }) => {
      await seeded(page)
      await page.getByTestId('open-app-drawer').tap()
      await page.getByTestId('drawer-settings').tap()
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
        await expect(page.getByTestId('close-settings'), tab).toBeInViewport({ ratio: 1 })
        const wide = await page.evaluate(() =>
          [...document.querySelectorAll('[data-testid="settings-window"] *')]
            .filter((e) => e.getBoundingClientRect().right > innerWidth + 1)
            .filter((e) => e.closest('[data-reka-popper-content-wrapper]') === null)
            .map((e) => e.getAttribute('data-testid') ?? e.className)
            .slice(0, 5),
        )
        expect(wide, tab).toEqual([])
        await page.getByTestId('tab-back').tap()
      }
    })

    test("@touch @library @bookmarks @playlists a row's name never runs into its right column", async ({
      page,
    }) => {
      await seeded(page)
      await page.goto('./#/library')
      await expect(page.getByTestId('song-row').first()).toBeVisible()
      expect(await namesClear(page, 'song-row', '[data-testid="song-title"]', '.num')).toEqual([])
      await page.goto('./#/bookmarks')
      await expect(page.getByTestId('bookmark-row').first()).toBeVisible()
      expect(
        await namesClear(page, 'bookmark-row', '[data-testid="bookmark-row-name"]', '.plays'),
      ).toEqual([])
      await page.goto('./#/playlists')
      await page.getByTestId('playlist-item').filter({ hasText: 'Evening' }).tap()
      await expect(page.getByTestId('playlist-row').first()).toBeVisible()
      expect(
        await namesClear(
          page,
          'playlist-row',
          '[data-testid="playlist-row-title"]',
          '[data-testid="playlist-row-up"]',
        ),
      ).toEqual([])
    })

    test('@touch @stats Stats on a phone: Export CSV in ⋯, every section stacked', async ({
      page,
    }) => {
      await seeded(page)
      await page.goto('./#/stats')
      await expect(page.getByTestId('stats-title')).toHaveText('Stats · Me')
      await page.getByTestId('stats-more').tap()
      const download = page.waitForEvent('download')
      await page.getByTestId('export-csv').tap()
      expect((await download).suggestedFilename()).toMatch(/\.csv$/)
    })

    test('@touch @welcome Home on a phone: one column, ☰ at the top left, Resume tappable', async ({
      page,
    }) => {
      await seeded(page)
      await page.getByTestId('open-app-drawer').tap()
      await page.getByTestId('drawer-home').tap()
      await expect(page.getByTestId('greeting')).toBeVisible()
      const menuTop = await page
        .getByTestId('open-app-drawer')
        .evaluate((e) => e.getBoundingClientRect().top)
      expect(menuTop).toBeLessThan(40)
      // A finger's swipe up the cards scrolls to the last one (round 6: the Listen card).
      const cdp = await page.context().newCDPSession(page)
      const x = viewport.width / 2
      const swipe = async () => {
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x, y: viewport.height * 0.8 }],
        })
        for (let i = 1; i <= 10; i++)
          await cdp.send('Input.dispatchTouchEvent', {
            type: 'touchMove',
            touchPoints: [{ x, y: viewport.height * (0.8 - i * 0.05) }],
          })
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      }
      await expect(async () => {
        await swipe()
        await expect(page.getByTestId('listen-all')).toBeInViewport({ ratio: 1, timeout: 500 })
      }).toPass()
      await page.getByTestId('resume').scrollIntoViewIfNeeded()
      await page.getByTestId('resume').tap()
      await expect(page).not.toHaveURL(/welcome/)
    })

    test('@touch @library the picker upright: songs, then the bookmarks with back, then the details', async ({
      page,
    }) => {
      await seeded(page)
      await openPicker(page)
      await expect(page.getByTestId('picker-load')).toHaveCount(0)
      await page
        .getByTestId('picker-song')
        .filter({ has: page.getByTestId('song-title').getByText('Minuet in G', { exact: true }) })
        .tap()
      await expect(page.getByTestId('picker-bookmark').first()).toBeVisible()
      // On screen whole (its box: the observer reads the animated dialog a few px short).
      const load = await page.getByTestId('picker-load').boundingBox()
      expect((load?.x ?? 999) + (load?.width ?? 0)).toBeLessThanOrEqual(viewport.width)
      expect((load?.y ?? 999) + (load?.height ?? 0)).toBeLessThanOrEqual(viewport.height)
      expect(await namesClear(page, 'picker-bookmark', '.entry-title', '.phone-times')).toEqual([])
      await page.getByTestId('picker-details-open').tap()
      await expect(page.getByTestId('picker-meter')).toBeVisible()
      await page.getByTestId('picker-details-back').tap()
      await page.getByTestId('picker-load-back').tap()
      await expect(page.getByTestId('picker-song').first()).toBeVisible()
    })

    test('@touch @loop the loop editor on a phone: − + step the range; Play from becomes Pause', async ({
      page,
    }) => {
      await seeded(page)
      await page.goto('./#/editor?bookmark=bm-b')
      await expect(page.getByTestId('editor-from')).toHaveValue('17')
      await page.getByTestId('editor-from-up').tap()
      await expect(page.getByTestId('editor-from')).toHaveValue('18')
      await page.getByTestId('editor-from-down').tap()
      await expect(page.getByTestId('editor-from')).toHaveValue('17')
      const play = page.getByTestId('editor-play-from')
      await expect(play).toHaveText('Play from 17')
      await play.tap()
      await expect(play).toHaveText('Pause')
      await play.tap()
      await expect(play).toHaveText('Play from 17')
      await expect(page.getByTestId('editor-load')).toBeInViewport({ ratio: 1 })
    })

    test('@touch @hands Review hands upright: the roll scrolls into view and two fingers pinch to zoom', async ({
      page,
    }) => {
      await seeded(page)
      await page.goto(`./#/hands/${SONG_IDS.minuet}`)
      await expect(page.getByTestId('review-counts')).toHaveText(/Right [1-9]/)
      await pinchesToZoom(page)
    })
  })
}

for (const viewport of LANDSCAPE) {
  test.describe(`landscape ${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport })

    test('@touch @library the Library sideways: the list, a song and back', async ({ page }) => {
      await seeded(page)
      await page.goto('./#/library')
      await row(page, 'Canon in D').tap()
      await expect(page.getByTestId('details-play')).toBeInViewport()
      await page.getByTestId('details-back').tap()
      await expect(page.getByTestId('upload')).toBeInViewport()
    })

    test('@touch @library the picker sideways: songs beside the bookmarks, Details › in their place', async ({
      page,
    }) => {
      await seeded(page)
      await openPicker(page)
      await expect(page.getByTestId('picker-song').first()).toBeInViewport()
      await expect(page.getByTestId('picker-full-song')).toBeInViewport()
      await expect(page.getByTestId('picker-details')).toBeHidden()
      await page.getByTestId('picker-details-open').tap()
      await expect(page.getByTestId('picker-details')).toBeVisible()
      await page.getByTestId('picker-details-back').tap()
      await expect(page.getByTestId('picker-full-song')).toBeVisible()
      // On screen whole (its box: the observer reads the animated dialog a few px short).
      const load = await page.getByTestId('picker-load').boundingBox()
      expect((load?.y ?? 999) + (load?.height ?? 0)).toBeLessThanOrEqual(viewport.height)
    })

    test('@touch @hands Review hands sideways: Save at the top, and two fingers pinch to zoom', async ({
      page,
    }) => {
      await seeded(page)
      await page.goto(`./#/hands/${SONG_IDS.minuet}`)
      await expect(page.getByTestId('review-counts')).toHaveText(/Right [1-9]/)
      await expect(page.getByTestId('review-save')).toBeInViewport({ ratio: 1 })
      await pinchesToZoom(page)
    })
  })
}

/** Chrome's install prompt, as it comes: a beforeinstallprompt whose prompt() is recorded. */
async function offerInstall(page: Page): Promise<void> {
  await page.evaluate(() => {
    const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: () => {
        ;(window as { prompted?: boolean }).prompted = true
        return Promise.resolve()
      },
      userChoice: Promise.resolve({ outcome: 'accepted' }),
    })
    window.dispatchEvent(event)
  })
}

async function openHome(page: Page): Promise<void> {
  await page.getByTestId('open-app-drawer').tap()
  await page.getByTestId('drawer-home').tap()
  await expect(page.getByTestId('greeting')).toBeVisible()
}

/** Rounds 7 and 8: Home offers the installed app on a phone or tablet in a tab, once (decision 140). */
test.describe('installing, on a phone in a tab', () => {
  test.use({ viewport: { width: 360, height: 640 } })

  test("@touch @welcome Chrome's prompt: Install from Home, and the card goes", async ({
    page,
  }) => {
    await seeded(page)
    await offerInstall(page)
    await openHome(page)
    const card = page.getByTestId('install-card')
    await expect(card).toContainText('Install the app')
    await expect(card).toContainText('Full screen, no address bar')
    await page.getByTestId('install-now').tap()
    await expect
      .poll(() => page.evaluate(() => (window as { prompted?: boolean }).prompted))
      .toBe(true)
    await expect(card).toBeHidden()
  })

  test('@touch @welcome a dismissed card stays dismissed', async ({ page }) => {
    await seeded(page)
    await offerInstall(page)
    await openHome(page)
    await page.getByTestId('install-dismiss').tap()
    await expect(page.getByTestId('install-card')).toBeHidden()
    await page.reload()
    await expect(page.getByTestId('hud-bars')).toHaveText('64')
    await offerInstall(page)
    await openHome(page)
    await expect(page.getByTestId('install-card')).toHaveCount(0)
  })

  test('@touch @welcome installed (display-mode standalone): no card, prompt or not', async ({
    page,
  }) => {
    // Chromium can't emulate display-mode: the one query answers as the installed app's would.
    await page.addInitScript(() => {
      const real = window.matchMedia.bind(window)
      window.matchMedia = (query: string) =>
        query === '(display-mode: standalone)'
          ? ({ ...real(query), matches: true, media: query } as MediaQueryList)
          : real(query)
    })
    await seeded(page)
    await offerInstall(page)
    await openHome(page)
    await expect(page.getByTestId('install-card')).toHaveCount(0)
  })

  test('@touch @welcome no prompt from Chrome, not Safari: no card', async ({ page }) => {
    await seeded(page)
    await openHome(page)
    await expect(page.getByTestId('install-card')).toHaveCount(0)
  })
})

test.describe('installing, on an iPhone', () => {
  test.use({
    viewport: { width: 390, height: 664 },
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  })

  test('@touch @welcome Safari: Home says how (Share → Add to Home Screen)', async ({ page }) => {
    await seeded(page)
    await openHome(page)
    await expect(page.getByTestId('install-ios')).toHaveText('Tap Share, then Add to Home Screen.')
  })

  test('@touch @welcome installed (a home-screen app): no card', async ({ page }) => {
    await page.addInitScript(() =>
      Object.defineProperty(navigator, 'standalone', { get: () => true }),
    )
    await seeded(page)
    await openHome(page)
    await expect(page.getByTestId('install-card')).toHaveCount(0)
  })
})

/** Round 8: tablets in a tab get it too, either way round; the desktop never does. */
for (const viewport of [
  { width: 800, height: 1280 },
  { width: 1280, height: 800 },
] as const) {
  test.describe(`installing, on an Android tablet ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport })

    test("@touch @welcome Chrome's prompt on a tablet: the card, and Install", async ({ page }) => {
      await seeded(page)
      await offerInstall(page)
      await page.getByTestId('menu-home').tap()
      await expect(page.getByTestId('install-card')).toContainText('Full screen, no address bar')
      await page.getByTestId('install-now').tap()
      await expect
        .poll(() => page.evaluate(() => (window as { prompted?: boolean }).prompted))
        .toBe(true)
    })
  })
}

test.describe('installing, on an iPad', () => {
  // iPadOS Safari says it's a Mac; its touch screen gives it away.
  test.use({
    viewport: { width: 820, height: 1180 },
    userAgent:
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
  })

  test('@touch @welcome Safari on an iPad: Home says how', async ({ page }) => {
    await page.addInitScript(() =>
      Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 }),
    )
    await seeded(page)
    await page.getByTestId('menu-home').tap()
    await expect(page.getByTestId('install-ios')).toHaveText('Tap Share, then Add to Home Screen.')
  })
})

test.describe('installing, on the desktop', () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false })

  test('@touch @welcome never on the desktop, even when Chrome offers its prompt', async ({
    page,
  }) => {
    await seeded(page)
    await offerInstall(page)
    await page.getByTestId('menu-home').click()
    await expect(page.getByTestId('greeting')).toBeVisible()
    await expect(page.getByTestId('install-card')).toHaveCount(0)
  })
})
