import { expect, type Locator, type Page } from '@playwright/test'
import { SETTINGS_LAYOUT } from '../src/core/settings/SETTINGS_LAYOUT'

/** Collects console errors and page errors for the whole test. */
export function watchErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(String(error)))
  return errors
}

/** The row of a registry setting, e.g. `setting(page, 'camera.tiltDeg')`. */
export const setting = (page: Page, key: string): Locator =>
  page.getByTestId(`setting-${key.replace('.', '-')}`)

/** A setting's slider thumb (role=slider, aria-valuenow is the stored value). */
export const thumb = (page: Page, key: string): Locator => setting(page, key).getByRole('slider')

/** The shown value of a number setting, e.g. "45°" or "12 mm". */
export const shownValue = (page: Page, key: string): Locator =>
  page.getByTestId(`setting-${key.replace('.', '-')}-value`)

export const resetButton = (page: Page, key: string): Locator =>
  page.getByTestId(`setting-${key.replace('.', '-')}-reset`)

/** Presses a key on a slider thumb `times` times (Arrow keys step, Home/End jump). */
export async function nudge(page: Page, key: string, press: string, times = 1): Promise<void> {
  const handle = thumb(page, key)
  await handle.focus()
  for (let i = 0; i < times; i++) await handle.press(press)
}

/** Picks an option in a Reka select (the trigger carries the test id). */
export async function choose(page: Page, trigger: Locator, option: string): Promise<void> {
  await trigger.click()
  await page.getByRole('option', { name: option, exact: true }).click()
  await expect(trigger).toContainText(option)
}

/** Clicks one option of a segmented setting. */
export async function segment(page: Page, key: string, label: string): Promise<void> {
  await page
    .getByTestId(`setting-${key.replace('.', '-')}-control`)
    .getByText(label, { exact: true })
    .click()
}

/** Opens the playfield sidebar and expands one of its sections. */
export async function openSidebarSection(page: Page, section: string): Promise<void> {
  if (!(await page.getByTestId('playfield-sidebar').isVisible())) {
    await page.getByTestId('toggle-sidebar').click()
  }
  // The panel's tabs (milestone 11.6): Stage and Device sections are always open; Look's fold.
  const tab = SETTINGS_LAYOUT.sidebar.find((s) => s.id === section)?.tab ?? 'look'
  await page.getByTestId(`sidebar-tab-${tab}`).click()
  if (tab !== 'look') return
  const trigger = page.getByTestId(`accordion-${section}`)
  if ((await trigger.getAttribute('data-state')) !== 'open') await trigger.click()
}

/** Bundled song ids (content hashes, from public/songs/manifest.json). */
/** Bundled songs by id (the file's hash). Milestone 12: our Minuet, and Invention No. 8 for No. 1. */
export const SONG_IDS = {
  minuet: '3e7aa35de192757a7eed2c5ad2e6bbaa7d5a78da774d87cebe92cdc4d233da9a',
  canon: 'a4988dba91c83291e4016da87d19c03bd4ecf0087a186605d8615dd2e241bbb7',
  invention: '07238719180171f76283756405ee43a0319226e869283bf29affb9e4c360e6f8',
  /** One with a long title. */
  allegretto: '48925c16bb33a6e5ace454360e106f686c1d809be76e36a95640165af87eb838',
} as const

/** Rows to write straight into IndexedDB (test-only: the app never seeds data). */
export interface PracticeSeed {
  readonly profiles?: readonly object[]
  readonly bookmarks?: readonly object[]
  readonly sessions?: readonly object[]
  readonly playRecords?: readonly object[]
  readonly appState?: readonly object[]
  readonly playlists?: readonly object[]
  /** Saved stages (milestone 11.6). */
  readonly stages?: readonly object[]
}

/**
 * Writes practice data into the app's database, then reloads so the app reads it. The page
 * must already have opened the app once (the database exists at the current version).
 *
 * A seeded last opened entry waits for the app's own: the player stores the song it opened
 * without waiting (`setLastOpened`), so on a slow runner that write could land after the seed
 * and replace it, and the reload opened the default song instead (fix(m7.6)).
 */
export async function seedPractice(page: Page, seed: PracticeSeed): Promise<void> {
  const isLastOpened = (row: object) =>
    String((row as { key?: unknown }).key).startsWith('lastOpened:')
  if (seed.appState?.some(isLastOpened) === true) {
    await expect
      .poll(async () => (await readStore<{ key: string }>(page, 'appState')).some(isLastOpened), {
        message: "the app's own last opened entry, before seeding one",
      })
      .toBe(true)
  }
  await page.evaluate(
    (data) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('pianomeister')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const db = open.result
          const stores = Object.keys(data).filter(
            (name) => (data as Record<string, unknown[]>)[name]?.length,
          )
          if (stores.length === 0) {
            db.close()
            resolve()
            return
          }
          const tx = db.transaction(stores, 'readwrite')
          for (const name of stores) {
            for (const row of (data as Record<string, unknown[]>)[name] ?? []) {
              tx.objectStore(name).put(row)
            }
          }
          tx.oncomplete = () => {
            db.close()
            resolve()
          }
          tx.onerror = () => reject(tx.error)
        }
      }),
    seed,
  )
  await page.reload()
}

/** Reads a whole object store (e.g. 'playRecords'), for checks against what the UI shows. */
export async function readStore<T>(page: Page, name: string): Promise<T[]> {
  return page.evaluate(
    (store) =>
      new Promise<T[]>((resolve, reject) => {
        const open = indexedDB.open('pianomeister')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const db = open.result
          const request = db.transaction(store, 'readonly').objectStore(store).getAll()
          request.onsuccess = () => {
            db.close()
            resolve(request.result as T[])
          }
          request.onerror = () => reject(request.error)
        }
      }),
    name,
  )
}

/** Sets the loop in the open player to bars `from`–`to` (and turns it on). */
export async function setLoopBars(page: Page, from: number, to: number): Promise<void> {
  await page.getByTestId('open-playback').click()
  await page.getByTestId('loop-from').fill(String(from))
  await page.getByTestId('loop-from').press('Enter')
  await page.getByTestId('loop-to').fill(String(to))
  await page.getByTestId('loop-to').press('Enter')
  const set = page.getByTestId('loop-set')
  if (await set.isEnabled()) await set.click()
}

/**
 * "Save as bookmark": the HUD icon (Playback options has no button for it, milestone 11 Phase
 * 1d). One click, auto-named (brief decision 69); resolves to the name the HUD then shows.
 */
export async function saveAsBookmark(page: Page): Promise<string> {
  await page.getByTestId('save-bookmark-icon').click()
  await expect(page.getByTestId('toast').filter({ hasText: /^Saved “/ })).toBeVisible()
  const name = page.getByTestId('hud-bookmark')
  await expect(name).toBeVisible()
  return (await name.textContent()) ?? ''
}

/** A stored bookmark for seedPractice: the Minuet, both hands, no pre-roll. */
export function seedBookmark(
  id: string,
  name: string,
  loop: { readonly startBar: number; readonly endBar: number },
  extra: { readonly autoName?: boolean; readonly tempoPercent?: number } = {},
): object {
  return {
    id,
    profileId: 'default',
    songId: SONG_IDS.minuet,
    name,
    autoName: extra.autoName ?? false,
    config: {
      loop,
      tempoPercent: extra.tempoPercent ?? 100,
      handAudio: { right: 'on', left: 'on' },
      preRollBeats: 0,
      preRollMode: 'muted',
      metronomeMode: 'off',
    },
    createdAt: 1,
    updatedAt: 1,
  }
}

/**
 * No stored state: for tests that seed their own stored settings (the functional project
 * otherwise starts with render quality Off, see playwright.config.ts).
 */
export const EMPTY_STORAGE = { cookies: [], origins: [] }

/**
 * Local midday `days` calendar days before `now`: a seed that a day label reads ("3 days",
 * "Yesterday") stays on its day whatever the hour the test runs.
 */
export function middayDaysAgo(days: number, now = Date.now()): number {
  const d = new Date(now)
  d.setHours(12, 0, 0, 0)
  d.setDate(d.getDate() - days)
  return d.getTime()
}

/**
 * A moment earlier today: halfway between local midnight and `now`, so "today" seeds stay today
 * even just after midnight (an hour ago can be yesterday).
 */
export function earlierToday(now = Date.now()): number {
  const midnight = new Date(now)
  midnight.setHours(0, 0, 0, 0)
  return midnight.getTime() + Math.floor((now - midnight.getTime()) / 2)
}

/** The first titles of a sorted list, in order (the library has more songs than a test seeds). */
export async function expectFirst(titles: Locator, expected: readonly RegExp[]): Promise<void> {
  for (const [i, title] of expected.entries()) await expect(titles.nth(i)).toHaveText(title)
}

/**
 * Stops the page's own clock, which page.clock.install() (before the page loads) has taken over:
 * from here its timers and animation frames run only when the test says so (page.clock.runFor).
 * The audio clock isn't the page's: a playing song goes on. A minute ahead, so that a slow machine
 * never asks for a moment already gone.
 */
export async function holdClock(page: Page): Promise<void> {
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 60_000))
}

/**
 * Waits until the scene is drawn as it will stay: no frame is coming and nothing compiles in the
 * background. Needs `?stats=1` and a stopped or paused song.
 */
export async function sceneAtRest(page: Page): Promise<void> {
  await page.waitForFunction(
    () =>
      (window as unknown as { pianomeisterAtRest?: () => boolean }).pianomeisterAtRest?.() === true,
  )
}

/** A screenshot once nothing about it changes any more: fonts in, and two in a row the same. */
export async function stillShot(locator: Locator): Promise<Buffer> {
  await locator.page().evaluate(() => document.fonts.ready.then(() => undefined))
  let last = await locator.screenshot()
  await expect
    .poll(async () => {
      const before = last
      last = await locator.screenshot()
      return last.equals(before)
    })
    .toBe(true)
  return last
}

/** A press of a mouse side button, which Playwright's mouse doesn't have. */
export async function sideButton(page: Page, button: 'back' | 'forward'): Promise<void> {
  const cdp = await page.context().newCDPSession(page)
  const buttons = button === 'back' ? 8 : 16
  const at = { x: 640, y: 300, button, clickCount: 1 }
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', buttons, ...at })
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', buttons: 0, ...at })
  await cdp.detach()
}
