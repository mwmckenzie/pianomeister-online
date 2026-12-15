// Milestone 16, round 1: every request the app makes in a full session, and its size.
// A production build, a fresh profile per browser, muted (Playwright's Chromium runs with
// --mute-audio; WebKit plays nothing: the piano loads, no song is played there).
//   node scripts/offline-inventory.mjs [--browsers=chromium,webkit]
// Writes test-results/offline/inventory.json and prints a summary. Not part of `npm run check`.
import { mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

import { chromium, webkit } from '@playwright/test'

import { benchServer } from './benchServer.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const option = (name, fallback) =>
  process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? fallback
const browsers = option('browsers', 'chromium,webkit').split(',')
const PORT = 4183

const server = await benchServer({ port: PORT })
const origin = `http://localhost:${PORT}`

/** What kind of file a URL is, for the caching strategy. */
function kindOf(path) {
  if (path.includes('/samples/')) return 'sample'
  if (path.includes('/songs/')) return 'song'
  if (path.includes('/assets/')) return /\.(js|css)$/.test(path) ? 'chunk' : 'asset'
  if (path.includes('/icons/') || path.endsWith('.ico') || path.endsWith('.webmanifest')) {
    return 'icon/manifest'
  }
  return 'shell'
}

async function session(name) {
  const type = { chromium, webkit }[name]
  const browser = await type.launch()
  // The network as the app uses it: no service worker in between (milestone 16).
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    serviceWorkers: 'block',
  })
  const page = await context.newPage()
  const requests = []
  page.on('requestfinished', async (request) => {
    const response = await request.response()
    const url = new URL(request.url())
    let bytes = 0
    let gzip = 0
    try {
      const body = await response.body()
      bytes = body.length
      gzip =
        /\.(js|css|html|json|webmanifest|svg)$/.test(url.pathname) || url.pathname.endsWith('/')
          ? gzipSync(body).length
          : bytes
    } catch {
      // A body the browser didn't keep (a redirect, a worker's): size unknown.
    }
    requests.push({
      url: url.origin === origin ? url.pathname + url.search : request.url(),
      sameOrigin: url.origin === origin,
      kind: url.origin === origin ? kindOf(url.pathname) : 'outside',
      status: response?.status() ?? 0,
      type: request.resourceType(),
      bytes,
      gzip,
    })
  })
  page.on('requestfailed', (request) =>
    requests.push({ url: request.url(), failed: request.failure()?.errorText ?? 'failed' }),
  )
  const visit = async (hash) => {
    await page.goto(`${server.url}${hash}`)
    await page.waitForLoadState('networkidle')
  }
  await visit('#/')
  // The full piano (milestone 14's second pass) before anything else.
  // WebKit on Windows may not decode the .m4a files: the piano's state is recorded, not required.
  const fullPiano = await page
    .waitForFunction(() => performance.getEntriesByName('pm-samples-full').length > 0, null, {
      timeout: name === 'chromium' ? 300_000 : 120_000,
    })
    .then(
      () => true,
      () => false,
    )
  for (const hash of [
    '#/welcome',
    '#/library',
    '#/bookmarks',
    '#/playlists',
    '#/stats',
    '#/editor',
  ]) {
    await visit(hash)
  }
  await visit('#/')
  // Every settings tab, the song picker and the sidebar.
  const sidebar = page.getByTestId('playfield-sidebar')
  if (!(await sidebar.isVisible())) await page.getByTestId('toggle-sidebar').click()
  await page.getByTestId('open-all-settings').click()
  const tabs = page.getByTestId('settings-window').locator('[data-testid^="tab-"]')
  for (let i = 0; i < (await tabs.count()); i++) {
    await tabs.nth(i).click()
    await page.waitForLoadState('networkidle')
  }
  await page.keyboard.press('Escape')
  if (name === 'chromium') {
    // Playing (muted), so anything loaded only while playing is counted too.
    await page.keyboard.press('Space')
    await page.waitForTimeout(4000)
    await page.keyboard.press('Space')
    await page.waitForLoadState('networkidle')
  }
  const format = await page.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .find((e) => e.name.includes('/samples/'))
      ?.name.split('.')
      .pop(),
  )
  await browser.close()
  return { browser: name, format, fullPiano, requests }
}

/** Every file of the build, by kind: what a precache would hold. */
function buildFiles() {
  const dist = join(root, 'test-results/bench/dist')
  const out = []
  const walk = (dir, rel) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name)
      const r = rel === '' ? name : `${rel}/${name}`
      if (statSync(path).isDirectory()) walk(path, r)
      else out.push({ path: `/pianomeister-online/${r}`, bytes: statSync(path).size })
    }
  }
  walk(dist, '')
  return out.map((f) => ({ ...f, kind: kindOf(f.path) }))
}

try {
  const sessions = []
  for (const name of browsers) sessions.push(await session(name))
  const files = buildFiles()
  mkdirSync(join(root, 'test-results/offline'), { recursive: true })
  writeFileSync(
    join(root, 'test-results/offline/inventory.json'),
    JSON.stringify({ at: new Date().toISOString(), sessions, files }, null, 1),
  )
  const kb = (b) => `${(b / 1024).toFixed(0)} KB`
  const sum = (list, key = 'bytes') => list.reduce((s, r) => s + (r[key] ?? 0), 0)
  for (const s of sessions) {
    console.log(
      `\n${s.browser}: samples as .${s.format}, full piano ${s.fullPiano}; ${s.requests.length} requests`,
    )
    const kinds = [...new Set(s.requests.map((r) => r.kind ?? 'failed'))]
    for (const kind of kinds) {
      const list = s.requests.filter((r) => (r.kind ?? 'failed') === kind)
      console.log(
        `  ${kind.padEnd(14)} ${String(list.length).padStart(4)}  ${kb(sum(list)).padStart(9)}  gzip ${kb(sum(list, 'gzip'))}`,
      )
    }
    const outside = s.requests.filter((r) => r.sameOrigin === false || r.failed)
    console.log(
      `  outside origins / failed: ${outside.length === 0 ? 'none' : JSON.stringify(outside)}`,
    )
  }
  console.log('\nbuild files:')
  for (const kind of new Set(files.map((f) => f.kind))) {
    const list = files.filter((f) => f.kind === kind)
    console.log(
      `  ${kind.padEnd(14)} ${String(list.length).padStart(4)}  ${kb(sum(list)).padStart(9)}`,
    )
  }
} finally {
  await server.close()
}
