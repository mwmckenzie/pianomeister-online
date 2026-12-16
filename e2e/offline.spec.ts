import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, type Page, test } from '@playwright/test'
import { build } from 'vite'

import { precacheList, writeServiceWorker } from '../build/serviceWorkerPlugin'
import { OFFLINE_CACHES } from '../src/core/offline/OFFLINE_CACHES'
import { SILENT_WAV } from './fixtures'
import { OfflineServer } from './offlineServer'
import { watchErrors } from './support'

/**
 * Milestone 16: offline. The production build on a server of its own, with the service worker
 * allowed (every other test blocks it): after one visit online, the app works offline; an
 * update installs while a song plays and waits for Reload; a sample that fails is never kept.
 * Samples are a silent stand-in and Chrome runs muted: nothing is heard.
 */

const root = fileURLToPath(new URL('..', import.meta.url))
const BASE = '/pianomeister-online/'
const WORK = join(root, 'test-results/offline')
const BUILD_A = join(WORK, 'a')
const PEDAL_DEMO = join(root, 'test-fixtures/midi/pedal-demo.mid')
const SAMPLES = OFFLINE_CACHES.samplesPrefix + OFFLINE_CACHES.sampleSet

test.use({ serviceWorkers: 'allow' })
test.describe.configure({ mode: 'serial' })

let server: OfflineServer

/** The e2e run's own build (dist/), without its samples: the server stands in for them. */
function copyBuild(to: string): void {
  rmSync(to, { recursive: true, force: true })
  cpSync(join(root, 'dist'), to, {
    recursive: true,
    filter: (path) => !path.replace(/\\/g, '/').includes('/samples/'),
  })
}

test.beforeAll(async () => {
  mkdirSync(WORK, { recursive: true })
  copyBuild(BUILD_A)
  server = new OfflineServer(BUILD_A, SILENT_WAV)
  await server.start()
})

test.afterAll(async () => {
  await server.stop()
})

interface OfflineState {
  updateReady: boolean
  failedInstalls: number
  status: {
    build: string | null
    precached: boolean
    samples: { cached: number; total: number }
  } | null
  ready: boolean
}

/** The app's offline state, asked afresh (?stats=1). */
const offline = (page: Page) =>
  page.evaluate(async () => {
    const hook = (
      window as unknown as {
        pianomeisterOffline?: { refresh: () => Promise<void>; state: () => OfflineState }
      }
    ).pianomeisterOffline
    if (hook === undefined) return null
    await hook.refresh()
    return hook.state()
  })

/** A first visit as a player would make it: the player, not Home, and no tour. */
async function firstVisit(page: Page, hash = '#/'): Promise<void> {
  await page.addInitScript(() => {
    if (location.protocol === 'about:') return
    if (localStorage.getItem('pianomeister.settings') !== null) return
    const settings = { appearance: { homeOnNewSession: false, hideControls: false } }
    localStorage.setItem('pianomeister.settings', JSON.stringify({ version: 6, settings }))
  })
  await page.goto(`${server.url}?stats=1${hash}`)
}

/**
 * A new page load of the app at `hash`: going to the same URL with only another hash would stay
 * in the page (a hash change), and prove nothing about offline.
 */
async function load(page: Page, hash: string): Promise<void> {
  await page.goto('about:blank')
  await page.goto(`${server.url}?stats=1${hash}`)
}

/** The settings window, from the playfield panel. */
async function openSettings(page: Page): Promise<void> {
  const sidebar = page.getByTestId('playfield-sidebar')
  if (!(await sidebar.isVisible())) await page.getByTestId('toggle-sidebar').click()
  await page.getByTestId('open-all-settings').click()
}

/** Until the app says Ready offline: its files, the songs and every sample cached. */
async function readyOffline(page: Page): Promise<void> {
  await expect.poll(async () => (await offline(page))?.ready, { timeout: 120_000 }).toBe(true)
}

const cacheKeys = (page: Page) => page.evaluate(() => caches.keys())
const sampleCount = (page: Page) =>
  page.evaluate(async (name) => (await (await caches.open(name)).keys()).length, SAMPLES)

/** Chrome logs a failed fetch offline as a console error: those are expected here. */
const realErrors = (errors: readonly string[]) =>
  errors.filter((e) => !/ERR_INTERNET_DISCONNECTED|Failed to fetch|Failed to load resource/.test(e))

test('@offline after one visit online, it opens, lists the library and plays offline', async ({
  page,
  context,
}) => {
  test.setTimeout(240_000)
  const errors = watchErrors(page)
  await firstVisit(page)
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
  // An upload, stored in the browser: it plays offline too.
  await page.goto(`${server.url}?stats=1#/library`)
  await page.getByTestId('upload-input').setInputFiles(PEDAL_DEMO)
  await expect(page.getByTestId('upload-summary')).toHaveText('1 added')
  await readyOffline(page)
  const bundled = (
    JSON.parse(readFileSync(join(BUILD_A, 'songs/manifest.json'), 'utf8')) as { songs: unknown[] }
  ).songs.length

  await context.setOffline(true)
  // A deep link, offline: the library with every bundled song and the upload.
  await load(page, '#/library')
  await expect(page.getByTestId('song-row')).toHaveCount(bundled + 1)
  await page.getByTestId('song-row').filter({ hasText: 'Pedal demo' }).click()
  await page.getByTestId('details-play').click()
  await expect(page.getByTestId('hud-title')).toHaveText('Pedal demo')
  await expect(page.getByTestId('sample-status')).toHaveAttribute('data-stage', 'full', {
    timeout: 60_000,
  })
  await page.getByTestId('play-pause').click()
  await expect(page.getByTestId('transport-state')).toHaveText('playing')
  await page.getByTestId('play-pause').click()

  // The root, offline: the bundled song plays, the full piano from the cache.
  await load(page, '#/')
  await page
    .getByTestId('song-row')
    .first()
    .waitFor({ state: 'detached' })
    .catch(() => {})
  await expect(page.getByTestId('hud-title')).not.toHaveText('')
  await expect(page.getByTestId('sample-status')).toHaveAttribute('data-stage', 'full', {
    timeout: 60_000,
  })
  await page.getByTestId('play-pause').click()
  await expect(page.getByTestId('transport-state')).toHaveText('playing')
  const sources = await page.evaluate(
    () =>
      (
        window as unknown as {
          pianomeisterOffline: { state: () => { sources: { cache: number; network: number } } }
        }
      ).pianomeisterOffline.state().sources,
  )
  expect(sources.network).toBe(0)
  expect(sources.cache).toBeGreaterThan(0)
  await page.getByTestId('play-pause').click()

  // Every settings tab opens offline (their chunks were never loaded online).
  await openSettings(page)
  // Its chunk comes from the precache: offline, it opens all the same.
  await expect(page.getByTestId('tab-about')).toBeVisible()
  const tabs = page.getByTestId('settings-window').locator('[data-testid^="tab-"]')
  const count = await tabs.count()
  expect(count).toBeGreaterThan(5)
  for (let i = 0; i < count; i++) await tabs.nth(i).click()
  await page.getByTestId('tab-about').click()
  await expect(page.getByTestId('about-offline')).toContainText('Ready offline')
  expect(realErrors(errors)).toEqual([])
})

/** A second build: another version string, so its chunks and index.html differ, and one song changed. */
async function buildB(): Promise<{ dir: string; song: string }> {
  const dir = join(WORK, 'b')
  rmSync(dir, { recursive: true, force: true })
  await build({
    root,
    logLevel: 'error',
    define: { __APP_VERSION__: JSON.stringify('0.0.0-offline-b') },
    build: { outDir: dir, emptyOutDir: true, copyPublicDir: true },
  })
  rmSync(join(dir, 'samples'), { recursive: true, force: true })
  // One bundled song changed, as a replaced file is: an extra chunk the reader skips, its id
  // (its bytes' hash) changed with it in the manifest.
  const manifestPath = join(dir, 'songs/manifest.json')
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
    songs: { id: string; fileName: string }[]
  }
  const entry = manifest.songs.find((s) => !s.fileName.includes('minuet')) as {
    id: string
    fileName: string
  }
  const songPath = join(dir, 'songs', entry.fileName)
  const extra = Buffer.from([0x58, 0x50, 0x4d, 0x54, 0, 0, 0, 4, 1, 2, 3, 4])
  const bytes = Buffer.concat([readFileSync(songPath), extra])
  writeFileSync(songPath, bytes)
  entry.id = createHash('sha256').update(bytes).digest('hex')
  writeFileSync(manifestPath, JSON.stringify(manifest))
  await writeServiceWorker(dir, BASE)
  return { dir, song: `${BASE}songs/${entry.fileName}` }
}

test('@offline an update installs while a song plays, waits for Reload, then replaces the old files', async ({
  page,
}) => {
  test.setTimeout(300_000)
  const b = await buildB()
  server.root = BUILD_A
  await firstVisit(page)
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
  await readyOffline(page)
  const before = await offline(page)
  const samplesBefore = await sampleCount(page)
  expect(samplesBefore).toBe(before?.status?.samples.total)

  // Playing when the deploy lands.
  await page.getByTestId('play-pause').click()
  await expect(page.getByTestId('transport-state')).toHaveText('playing')
  await page.evaluate(() => Object.assign(window, { beforeUpdate: true }))
  const mark = server.log.length

  // The CDN still serves the old copy of the changed song: the install fails, all of it.
  server.root = b.dir
  server.stale.set(b.song, BUILD_A)
  await page.evaluate(() =>
    (
      window as unknown as { pianomeisterOffline: { checkForUpdate: () => Promise<void> } }
    ).pianomeisterOffline.checkForUpdate(),
  )
  await expect
    .poll(async () => (await offline(page))?.failedInstalls, { timeout: 60_000 })
    .toBeGreaterThan(0)
  expect((await offline(page))?.updateReady).toBe(false)
  // No half-filled precache left: only the running build's.
  expect(
    (await cacheKeys(page)).filter((k) => k.startsWith(OFFLINE_CACHES.precachePrefix)),
  ).toEqual([OFFLINE_CACHES.precachePrefix + before?.status?.build])

  // The CDN catches up: the next look installs it, and it waits.
  server.stale.clear()
  await page.evaluate(() =>
    (
      window as unknown as { pianomeisterOffline: { checkForUpdate: () => Promise<void> } }
    ).pianomeisterOffline.checkForUpdate(),
  )
  await expect.poll(async () => (await offline(page))?.updateReady, { timeout: 60_000 }).toBe(true)
  // Playback went on: the same page, still playing, and the old build still serves it.
  expect(await page.evaluate(() => (window as { beforeUpdate?: boolean }).beforeUpdate)).toBe(true)
  await expect(page.getByTestId('transport-state')).toHaveText('playing')
  expect((await offline(page))?.status?.build).toBe(before?.status?.build)

  // What the update fetched: the changed files only, never a sample or an unchanged file.
  const asked = server.since(mark)
  expect(asked.filter((p) => p.includes('/samples/'))).toEqual([])
  const listA = new Map((await precacheList(BUILD_A, BASE)).map((e) => [e.url, e.hash]))
  const unchanged = (await precacheList(b.dir, BASE))
    .filter((e) => listA.get(e.url) === e.hash)
    .map((e) => e.url)
  expect(asked.filter((p) => unchanged.includes(p))).toEqual([])
  expect(asked).toContain(b.song)
  expect(asked).toContain(`${BASE}index.html`)
  const songs = asked.filter((p) => p.includes('/songs/'))
  expect(new Set(songs)).toEqual(new Set([b.song, `${BASE}songs/manifest.json`]))

  // The line on Welcome and in About; Reload takes the new version.
  await page.getByTestId('play-pause').click()
  await page.evaluate(() => (location.hash = '#/welcome'))
  await expect(page.getByTestId('update-card')).toBeVisible()
  await openSettings(page)
  await page.getByTestId('tab-about').click()
  await expect(page.getByTestId('about-update')).toContainText('A new version is ready.')
  await page.keyboard.press('Escape')
  await page.evaluate(() => (location.hash = '#/welcome'))
  await expect(page.getByTestId('update-card')).toBeVisible()
  await Promise.all([page.waitForEvent('load'), page.getByTestId('update-reload').click()])
  await expect
    .poll(async () => (await offline(page))?.status?.build)
    .not.toBe(before?.status?.build)
  expect(
    await page.evaluate(() => (window as { beforeUpdate?: boolean }).beforeUpdate),
  ).toBeUndefined()
  const after = await offline(page)
  expect(after?.updateReady).toBe(false)
  // The old precache is gone; the samples' cache is untouched and nothing was fetched again.
  const keys = await cacheKeys(page)
  expect(keys.filter((k) => k.startsWith(OFFLINE_CACHES.precachePrefix))).toEqual([
    OFFLINE_CACHES.precachePrefix + after?.status?.build,
  ])
  expect(keys).toContain(SAMPLES)
  expect(await sampleCount(page)).toBe(samplesBefore)
  expect(server.since(mark).filter((p) => p.includes('/samples/'))).toEqual([])
  await openSettings(page)
  await page.getByTestId('tab-about').click()
  await expect(page.getByTestId('settings-window')).toContainText('version 0.0.0-offline-b')
})

test('@offline a sample that fails or is cut off is never kept, and is fetched again next time', async ({
  page,
}) => {
  test.setTimeout(240_000)
  server.root = BUILD_A
  const soft = readdirSync(join(root, 'public/samples/splendid-grand-piano'))
    .filter((f) => f.startsWith('PP_') && f.endsWith('.ogg'))
    .slice(0, 2)
    .map((f) => `${BASE}samples/splendid-grand-piano/${f}`)
  const [failing, cut] = soft as [string, string]
  server.faults.set(failing, 500)
  server.faults.set(cut, 'cut')
  try {
    await firstVisit(page)
    await expect
      .poll(async () => (await offline(page))?.status?.precached, { timeout: 60_000 })
      .toBe(true)
    // Served by the worker from the start: every sample goes through it.
    await page.reload()
    await expect
      .poll(
        async () => {
          const s = (await offline(page))?.status?.samples
          return s === undefined ? null : s.total - s.cached
        },
        { timeout: 120_000 },
      )
      .toBe(2)
    const kept = await page.evaluate(
      async ({ name, urls }) => {
        const cache = await caches.open(name)
        return Promise.all(urls.map(async (u) => (await cache.match(u)) !== undefined))
      },
      { name: SAMPLES, urls: [failing, cut] },
    )
    expect(kept).toEqual([false, false])
    await expect(page.getByTestId('hud-title')).toBeVisible()
  } finally {
    server.faults.clear()
  }
  // Next time they come whole: ready offline.
  await page.reload()
  await readyOffline(page)
})

test.describe('as Safari', () => {
  // Chrome decodes AAC: with Safari's user agent it takes the app's .m4a path (sampleFormat).
  test.use({
    userAgent:
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
  })

  test('@offline only this browser’s format is cached: every .m4a, no .ogg', async ({ page }) => {
    test.setTimeout(180_000)
    server.root = BUILD_A
    await firstVisit(page)
    await readyOffline(page)
    const urls = await page.evaluate(
      async (name) => (await (await caches.open(name)).keys()).map((r) => r.url),
      SAMPLES,
    )
    expect(urls.filter((u) => u.endsWith('.m4a'))).toHaveLength(urls.length)
    expect(urls).toHaveLength((await offline(page))?.status?.samples.total ?? -1)
  })
})
