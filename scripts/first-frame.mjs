// Time to the first frame with a song (milestone 11 Phase 3, the cold-start shader compile):
// Chrome with the GPU, CPU throttled, a production build, the player opening its song as on a
// first visit. "Cold" is a fresh browser profile (no GPU program cache); "warm" reloads the same
// profile.
// Audio goes to a real output at about -90 dB (scripts/quietAudio.mjs); --muted keeps Chrome's
// --mute-audio instead.
//   npm run perf:first-frame -- [--runs=3] [--throttle=4] [--muted]
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from '@playwright/test'

import { benchServer } from './benchServer.mjs'
import { QUIET_GAIN, QUIET_LAUNCH, quietAudio } from './quietAudio.mjs'

const option = (name, fallback) =>
  process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? fallback
const runs = Number(option('runs', '3'))
const throttle = Number(option('throttle', '4'))
const quiet = !process.argv.includes('--muted')

const server = await benchServer({ port: 4181 })
const marks = ['pm-song', 'pm-first-frame']

/** Opens the player and reads its marks (ms from navigation). */
async function open(page, cdp) {
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle })
  await page.goto(server.url)
  await page.waitForFunction(
    () => performance.getEntriesByName('pm-first-frame').length > 0,
    null,
    {
      timeout: 120_000,
    },
  )
  return page.evaluate(
    (names) =>
      Object.fromEntries(
        names.map((n) => [n, Math.round(performance.getEntriesByName(n)[0]?.startTime ?? -1)]),
      ),
    marks,
  )
}

const rows = []
try {
  for (let run = 1; run <= runs; run++) {
    const context = await chromium.launchPersistentContext(
      mkdtempSync(join(tmpdir(), 'pm-first-frame-')),
      {
        // A warm start is the HTTP cache, not a service worker's (milestone 16).
        serviceWorkers: 'block',
        ...(quiet ? QUIET_LAUNCH : {}),
        channel: 'chrome',
        headless: false,
        viewport: { width: 1280, height: 720 },
        args: ['--autoplay-policy=no-user-gesture-required'],
      },
    )
    // As a first visit, without Home opening over the player.
    await context.addInitScript(() => {
      if (localStorage.getItem('pianomeister.settings') !== null) return
      const settings = { appearance: { homeOnNewSession: false, hideControls: false } }
      localStorage.setItem('pianomeister.settings', JSON.stringify({ version: 6, settings }))
    })
    if (quiet) await context.addInitScript(quietAudio, QUIET_GAIN)
    const page = context.pages()[0] ?? (await context.newPage())
    const cdp = await context.newCDPSession(page)
    const cold = await open(page, cdp)
    const warm = await open(page, cdp)
    rows.push({ run, cold, warm })
    console.log(
      `run ${run}: cold song ${cold['pm-song']} ms, first frame ${cold['pm-first-frame']} ms; ` +
        `warm song ${warm['pm-song']} ms, first frame ${warm['pm-first-frame']} ms`,
    )
    await context.close()
  }
} finally {
  await server.close()
}
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]
const gap = (r) => r['pm-first-frame'] - r['pm-song']
console.log(
  `median at CPU ${throttle}×: cold first frame ${median(rows.map((r) => r.cold['pm-first-frame']))} ms ` +
    `(${median(rows.map((r) => gap(r.cold)))} ms after the song); warm ` +
    `${median(rows.map((r) => r.warm['pm-first-frame']))} ms (${median(rows.map((r) => gap(r.warm)))} ms after)`,
)
