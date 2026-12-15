// The app's own start-up marks (milestone 14): a production build, desktop Chrome with the GPU,
// a fresh profile per run, the player opening its song as on a first visit. Nothing is played,
// and Chrome runs muted (Playwright's --mute-audio).
//   node scripts/sample-measure/app.mjs [--throttle=1] [--runs=3]
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { chromium } from '@playwright/test'

import { benchServer } from '../benchServer.mjs'

const option = (name, fallback) =>
  process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? fallback
const throttle = Number(option('throttle', '1'))
const runs = Number(option('runs', '3'))
const MARKS = ['pm-song', 'pm-first-frame', 'pm-samples-first', 'pm-samples-full']

const server = await benchServer({ port: 4182 })
const rows = []
try {
  for (let run = 1; run <= runs; run++) {
    const context = await chromium.launchPersistentContext(
      mkdtempSync(join(tmpdir(), 'pm-samples-')),
      {
        // A warm start is the HTTP cache, not a service worker's (milestone 16).
        serviceWorkers: 'block',
        channel: 'chrome',
        headless: false,
        viewport: { width: 1280, height: 720 },
      },
    )
    // Every sample counted (the buffer holds 250 entries by default; the app's files fill it).
    await context.addInitScript(() => performance.setResourceTimingBufferSize(2000))
    await context.addInitScript(() => {
      if (localStorage.getItem('pianomeister.settings') !== null) return
      const settings = { appearance: { homeOnNewSession: false, hideControls: false } }
      localStorage.setItem('pianomeister.settings', JSON.stringify({ version: 6, settings }))
    })
    const page = context.pages()[0] ?? (await context.newPage())
    const cdp = await context.newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle })
    await page.goto(server.url)
    await page.waitForFunction(
      () => performance.getEntriesByName('pm-samples-full').length > 0,
      null,
      {
        timeout: 300_000,
      },
    )
    const row = await page.evaluate((marks) => {
      const at = (n) => Math.round(performance.getEntriesByName(n)[0]?.startTime ?? -1)
      const samples = performance
        .getEntriesByType('resource')
        .filter((e) => e.name.includes('/samples/'))
      return {
        ...Object.fromEntries(marks.map((m) => [m.replace('pm-', ''), at(m)])),
        files: samples.length,
        firstRequest: Math.round(Math.min(...samples.map((e) => e.startTime))),
      }
    }, MARKS)
    rows.push(row)
    console.log(
      JSON.stringify({
        run,
        throttle,
        ...row,
        playable: Math.max(row.song, row['samples-first']),
        firstAfterSong: row['samples-first'] - row.song,
        fullAfterSong: row['samples-full'] - row.song,
      }),
    )
    await context.close()
  }
} finally {
  await server.close()
}
