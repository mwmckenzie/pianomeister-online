// The audio clock across a pause in the real player (milestone 11 Phase 4, the audio clock):
// play 10 s, pause 15 s (the engine rests, nothing sounds), play 15 s, reading the audio clock
// against the wall clock every 100 ms. Chrome with the GPU, a production build, a real audio
// output at about -90 dB (scripts/quietAudio.mjs); --muted keeps Chrome's --mute-audio instead.
//   node scripts/clock-pause.mjs [--runs=2] [--muted]
import { chromium } from '@playwright/test'

import { benchServer } from './benchServer.mjs'
import { QUIET_GAIN, QUIET_LAUNCH, quietAudio } from './quietAudio.mjs'

const option = (name, fallback) =>
  process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? fallback
const runs = Number(option('runs', '2'))
const muted = process.argv.includes('--muted')
const PHASES = [
  ['playing', 10],
  ['paused', 15],
  ['resumed', 15],
]

const server = await benchServer({ port: 4182 })
const browser = await chromium.launch({
  ...(muted ? {} : QUIET_LAUNCH),
  channel: 'chrome',
  headless: false,
  args: ['--autoplay-policy=no-user-gesture-required'],
})

/** Audio seconds per wall second over readings, and the speaker's, from getOutputTimestamp. */
function rates(readings) {
  const a = readings[0]
  const b = readings[readings.length - 1]
  if (a === undefined || b === undefined || b.wall === a.wall) return null
  const out = readings.filter((r) => r.outWall > 0)
  const oa = out[0]
  const ob = out[out.length - 1]
  return {
    rate: ((b.audio - a.audio) * 1000) / (b.wall - a.wall),
    speaker:
      oa !== undefined && ob !== undefined && ob.outWall > oa.outWall
        ? ((ob.outAudio - oa.outAudio) * 1000) / (ob.outWall - oa.outWall)
        : null,
    state: b.state,
  }
}

try {
  for (let run = 1; run <= runs; run++) {
    const context = await browser.newContext({
      viewport: { width: 1600, height: 900 },
      serviceWorkers: 'block',
    })
    await context.addInitScript(() => {
      if (localStorage.getItem('pianomeister.settings') !== null) return
      const settings = { appearance: { homeOnNewSession: false, hideControls: false } }
      localStorage.setItem('pianomeister.settings', JSON.stringify({ version: 6, settings }))
    })
    await context.addInitScript(quietAudio, QUIET_GAIN)
    const page = await context.newPage()
    await page.goto(server.url)
    await page
      .getByTestId('sample-status')
      .filter({ hasText: 'loaded' })
      .waitFor({ state: 'attached', timeout: 120_000 })
    // A first visit opens on Welcome: Enter starts its suggested song.
    if (page.url().includes('welcome')) {
      await page.keyboard.press('Enter')
      await page.getByTestId('hud-title').waitFor({ state: 'attached' })
    }
    const state = page.getByTestId('transport-state')
    await state.filter({ hasText: /stopped|paused|playing/ }).waitFor({ state: 'attached' })
    if ((await state.textContent()) === 'playing') {
      await page.keyboard.press('Space')
      await state.filter({ hasText: 'paused' }).waitFor({ state: 'attached' })
    }
    const result = {}
    for (const [phase, seconds] of PHASES) {
      // Space plays and pauses (the controls may be hidden over the playfield).
      await page.keyboard.press('Space')
      await page
        .getByTestId('transport-state')
        .filter({ hasText: phase === 'paused' ? 'paused' : 'playing' })
        .waitFor({ state: 'attached' })
      const readings = await page.evaluate(async (ms) => {
        const audio = window.pianomeisterAudio
        if (audio === undefined) throw new Error('no audio context reached the speakers')
        const { context: ctx } = audio
        const read = () => {
          const stamp = ctx.getOutputTimestamp?.() ?? {}
          return {
            wall: performance.now(),
            audio: ctx.currentTime,
            outAudio: stamp.contextTime ?? 0,
            outWall: stamp.performanceTime ?? 0,
            state: ctx.state,
          }
        }
        const out = [read()]
        await new Promise((resolve) => {
          const timer = setInterval(() => out.push(read()), 100)
          setTimeout(() => {
            clearInterval(timer)
            resolve()
          }, ms)
        })
        out.push(read())
        return out
      }, seconds * 1000)
      result[phase] = rates(readings)
      // Per-second rates after resuming: when (if) the clock changes.
      if (phase === 'resumed') {
        const steps = []
        for (let i = 10; i < readings.length; i += 10) {
          steps.push(rates(readings.slice(i - 10, i + 1))?.rate.toFixed(3))
        }
        result.resumedBySecond = steps.join(' ')
      }
    }
    const guard = await page.evaluate(() => ({
      peak: window.pianomeisterAudio?.peak ?? null,
      stopped: window.pianomeisterAudio?.stopped ?? null,
    }))
    const f = (r) =>
      r === null
        ? 'n/a'
        : `${r.rate.toFixed(3)} (speaker ${r.speaker === null ? 'n/a' : r.speaker.toFixed(3)}, ${r.state})`
    console.log(
      `run ${run}${muted ? ' muted' : ' quiet'}: playing ${f(result.playing)}; paused ${f(result.paused)}; ` +
        `resumed ${f(result.resumed)}; resumed per second ${result.resumedBySecond}; ` +
        `guard peak ${guard.peak?.toExponential(1)}${guard.stopped ? ' STOPPED' : ''}`,
    )
    await context.close()
  }
} finally {
  await browser.close()
  await server.close()
}
