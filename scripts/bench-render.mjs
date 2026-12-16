// npm run bench:render -- [options]: the benchmark in a browser of its own, on a production build.
//   --suite=smoke|standard|full|clock|auto|seam|samples   (smoke)   --label=<name>   --notes=<text>
//   --cells=<filter> only the suite's cells it names, e.g. "classic minimal dense r1, lite crossfade":
//                    each entry's words are a cell's look, level, segment, round (r2) or probe
//   --quality=ultra|high|balanced|lite|minimal (smoke's level; lite)
//   --gpu            headed Chrome with the real GPU (else headless: software WebGL)
//   --no-gpu         headed Chrome with --disable-gpu
//   --throttle=4     CPU throttle of the page's main thread (not of the GPU process)
//   --cores=2        this many processor cores for the browser
//   --size=1600x900  window
//   --preset=floor        the Floor, for comparisons: --no-gpu --throttle=4 --size=1280x720, no core limit
//   --preset=floor-2core  --no-gpu --cores=2 --size=1280x720: not for comparisons (on a hybrid CPU the
//                         two cores may be efficiency cores; 4-5x slower than the Floor, 2026-12-06)
//   --compare=<file> prints the difference   --out=<file>
//   --midi           a fake MIDI keyboard plays a dense passage all along, silently, with key effects
//                    from both and the optional effects on (milestone 17; scripts/benchMidi.mjs)
//   --idle           main-thread and process time: playing, paused, Home
//   --muted          Chrome's muted audio output (--mute-audio) instead of the default, a real
//                    output at about -90 dB (scripts/quietAudio.mjs): the muted path runs the audio
//                    clock slow after silence, so driftMs and the clock fields mean nothing there
//   --trace          a 10 s Chrome trace of Canon playing (unminified build), summed up
//   --sw             let the service worker run (milestone 16): samples then come from its cache
//                    after the first cell; by default it's blocked, so a run measures the network
//   --trace-run      the whole suite traced (unminified build; use a short one, e.g. --suite=seam),
//                    with each long task on the main thread listed, and each long frame's make-up
// Results are written to test-results/bench/. They compare commits on one machine.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { runnerImport } from 'vite'

import { benchMidi } from './benchMidi.mjs'
import { benchServer } from './benchServer.mjs'
import { QUIET_GAIN, QUIET_LAUNCH, quietAudio } from './quietAudio.mjs'
import { readTrace } from './readTrace.mjs'
import { traceLongFrames } from './traceLongFrames.mjs'
import { traceLongTasks } from './traceLongTasks.mjs'
import { traceSummary } from './traceSummary.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
/**
 * Named settings, so a run can't drift from the one it's compared with. Phases 1a-1d's Floor was
 * the `floor` preset; a 2-core run on 2026-12-06 came out 4-5x slower on the same build.
 */
const PRESETS = {
  floor: { args: ['--no-gpu', '--throttle=4', '--size=1280x720'], says: 'no core limit' },
  'floor-2core': {
    args: ['--no-gpu', '--cores=2', '--size=1280x720'],
    says: '2 cores, not for comparisons',
  },
}
const given = process.argv.slice(2)
const presetName = given.find((a) => a.startsWith('--preset='))?.slice(9)
const preset = presetName === undefined ? null : PRESETS[presetName]
if (presetName !== undefined && preset === undefined) {
  throw new Error(`No preset ${presetName}: ${Object.keys(PRESETS).join(', ')}`)
}
const presetKeys = new Set(preset?.args.map((a) => a.replace(/=.*/, '')) ?? [])
if (presetName === 'floor' && given.some((a) => a.startsWith('--cores='))) {
  throw new Error('The floor preset has no core limit: use --preset=floor-2core')
}
const clashing = given.filter((a) => presetKeys.has(a.replace(/=.*/, '')))
if (clashing.length > 0) throw new Error(`--preset=${presetName} sets ${clashing.join(', ')}`)
const args = [...given, ...(preset?.args ?? [])]
const option = (name, fallback) =>
  args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback
const flag = (name) => args.includes(`--${name}`)
const load = async (path) =>
  (await runnerImport(path, { configFile: false, root, logLevel: 'error' })).module

/** What a trace records: the main thread's tasks, script and its CPU profile. */
const TRACE_CATEGORIES = [
  '-*',
  'devtools.timeline',
  'v8.execute',
  'disabled-by-default-devtools.timeline',
  'disabled-by-default-v8.cpu_profiler',
  'toplevel',
  'blink.user_timing',
]

const suite = option('suite', 'smoke')
const throttle = Number(option('throttle', '1'))
const cores = Number(option('cores', '0'))
const [width, height] = option('size', '1600x900').split('x').map(Number)
const headed = flag('gpu') || flag('no-gpu')
const label = option('label', presetName ?? (headed ? 'local' : 'headless'))
const out = `${root}test-results/bench`
mkdirSync(out, { recursive: true })

const mask = 2 ** cores - 1
const powershell = (command) =>
  execFileSync('powershell', ['-NoProfile', '-Command', command], { encoding: 'utf8' }).trim()

/** Limits a process to `cores` cores, or reads its limit. The browser inherits this process's. */
function affinity(pid, set) {
  if (process.platform === 'win32') {
    const of = `(Get-Process -Id ${pid})`
    return Number(
      powershell(
        `${set ? `${of}.ProcessorAffinity = ${mask}; ` : ''}[int64]${of}.ProcessorAffinity`,
      ),
    )
  }
  if (set) execFileSync('taskset', ['-a', '-p', mask.toString(16), String(pid)])
  const out = execFileSync('taskset', ['-p', String(pid)], { encoding: 'utf8' })
  return Number.parseInt(out.split(':').pop(), 16)
}

/** Every process of the browser, checked: Chrome's GPU process lifts the limit for itself. */
async function limitBrowser(set) {
  const cdp = await browser.newBrowserCDPSession()
  const { processInfo } = await cdp.send('SystemInfo.getProcessInfo')
  await cdp.detach()
  for (const p of processInfo) {
    if (affinity(p.id, set) !== mask) throw new Error(`${p.type} isn't limited to ${cores} cores`)
  }
}

if (preset !== null) console.log(`Preset ${presetName}: ${preset.args.join(' ')}, ${preset.says}`)
const server = await benchServer({ named: flag('trace') || flag('trace-run') })
if (cores > 0) affinity(process.pid, true)
// The audio clock is measured on a real output, inaudible (milestone 11 Phase 4).
const quiet = !flag('muted')
const browser = await chromium.launch({
  ...(quiet ? QUIET_LAUNCH : {}),
  headless: !headed,
  ...(headed ? { channel: 'chrome' } : {}),
  args: [
    '--autoplay-policy=no-user-gesture-required',
    ...(flag('no-gpu') ? ['--disable-gpu'] : []),
  ],
})
let failed = false
try {
  const context = await browser.newContext({
    viewport: { width, height },
    // Milestone 16: the service worker only with --sw; a baseline measures the network.
    serviceWorkers: flag('sw') ? 'allow' : 'block',
  })
  // As the first visit, without Home opening over it.
  await context.addInitScript((withMidi) => {
    if (location.protocol === 'about:') return
    if (localStorage.getItem('pianomeister.settings') !== null) return
    const settings = {
      appearance: { homeOnNewSession: false, hideControls: false },
      ...(withMidi ? { midi: { keyEffects: 'both', rightNotes: true, wrongKeys: true } } : {}),
    }
    localStorage.setItem('pianomeister.settings', JSON.stringify({ version: 6, settings }))
  }, flag('midi'))
  if (flag('midi')) await context.addInitScript(benchMidi)
  if (quiet) await context.addInitScript(quietAudio, QUIET_GAIN)
  // Software WebGL can take seconds a frame.
  context.setDefaultTimeout(180_000)
  const page = await context.newPage()
  page.on('pageerror', (e) => console.error('page error:', e.message))
  const cdp = await context.newCDPSession(page)
  if (cores > 0) {
    await page.goto(server.url)
    await page.getByTestId('stage').waitFor()
    await limitBrowser(true)
  }
  const slow = () => cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle })
  if (flag('idle')) await idle(page, cdp, slow)
  else if (flag('trace')) await trace(page, slow)
  else await bench(page, slow)
  if (cores > 0) await limitBrowser(false)
} catch (e) {
  console.error(e)
  failed = true
} finally {
  await browser.close()
  await server.close()
}
process.exit(failed ? 1 : 0)

async function bench(page, slow) {
  const query = new URLSearchParams({ auto: '1', suite, label, quality: option('quality', 'lite') })
  const only = option('cells', '')
  if (only !== '') query.set('cells', only)
  if (throttle > 1) await slow()
  const traceFile = `${out}/trace-run-${label}.json`
  // Without the browser's own task plumbing ('toplevel'): the main thread's tasks are in the
  // timeline's categories, and a whole suite stays a few GB.
  const runCategories = TRACE_CATEGORIES.filter((c) => c !== 'toplevel')
  if (flag('trace-run'))
    await browser.startTracing(page, { path: traceFile, categories: runCategories })
  await page.goto(`${server.url}#/bench?${query}`)
  const result = await page.waitForFunction(
    () => {
      const b = window.pianomeisterBench
      if (b?.error) return { error: b.error }
      return b?.state === 'done' ? { run: b.run } : null
    },
    null,
    { timeout: 60 * 60_000, polling: 1000 },
  )
  const { run, error } = await result.jsonValue()
  if (flag('trace-run')) {
    await browser.stopTracing()
    // Past a few hundred MB, only the long frames and tasks are read (and no summary of the run).
    const whole = statSync(traceFile).size < 400 * 2 ** 20
    const traced = whole ? JSON.parse(readFileSync(traceFile, 'utf8')) : await readTrace(traceFile)
    if (whole) console.log(traceSummary(traced), '\n')
    const tracedCells = traced.traceEvents.filter(
      (e) => e.ph === 'b' && e.name?.startsWith('pm-cell '),
    ).length
    if (run && tracedCells < run.cells.length) {
      console.log(
        `! The trace holds ${tracedCells} of ${run.cells.length} cells (Chrome's trace buffer filled): trace fewer with --cells.\n`,
      )
    }
    console.log(traceLongTasks(traced), '\n')
    console.log(traceLongFrames(traced), `\n\n${traceFile}\n`)
  }
  if (error) throw new Error(error)
  const midiSent = await page.evaluate(() => window.benchMidi?.sent ?? null)
  if (flag('midi') && !midiSent) throw new Error("--midi: the app didn't listen to the keyboard")
  const limits = [
    midiSent !== null && `${midiSent} MIDI messages played in`,
    preset !== null && `preset ${presetName} (${preset.says})`,
    option('cells', '') !== '' && `only cells "${option('cells', '')}"`,
    throttle > 1 && `CPU ${throttle}×`,
    cores > 0 && `${cores} cores`,
    flag('no-gpu') && '--disable-gpu',
    !headed && 'headless',
  ]
  if (!quiet) limits.push('muted audio (driftMs and the clock not meaningful)')
  else {
    const audio = await page.evaluate(() => {
      const a = window.pianomeisterAudio
      return a === undefined ? null : { peak: a.peak, stopped: a.stopped, contexts: a.contexts }
    })
    if (audio === null) throw new Error('quiet audio: no audio reached the quiet output')
    if (audio.stopped)
      throw new Error(`quiet audio: the guard stopped the audio (peak ${audio.peak})`)
    limits.push(
      `quiet audio (${QUIET_GAIN} gain), peak ${audio.peak.toExponential(1)}, ${audio.contexts} contexts`,
    )
  }
  run.notes = [option('notes', ''), ...limits].filter(Boolean).join(' · ')
  const file = option('out', `${out}/bench-${label}.json`)
  writeFileSync(file, JSON.stringify(run))
  const { summaryText } = await load('/src/core/bench/summaryText.ts')
  console.log(summaryText(run))
  console.log(`\n${file}`)
  const other = option('compare', null)
  if (other !== null) {
    const { compareRuns } = await load('/src/core/bench/compareRuns.ts')
    const { readBenchRun } = await load('/src/core/bench/readBenchRun.ts')
    const before = readBenchRun(JSON.parse(readFileSync(other, 'utf8')))
    if (typeof before === 'string') throw new Error(`${other}: ${before}`)
    const { warnings, shared, changes } = compareRuns(before, run)
    console.log(`\nAgainst ${other}: ${shared} cells in common, ${changes.length} changes`)
    for (const w of warnings) console.log(`! ${w}`)
    for (const c of changes) {
      console.log(
        `${c.key} ${c.metric}: ${c.before.toFixed(1)} → ${c.after.toFixed(1)} (${(c.change * 100).toFixed(0)} %)`,
      )
    }
  }
}

/** Canon, opened and (its samples loaded) ready to play. */
async function openCanon(page) {
  await page.goto(`${server.url}#/library`)
  await page.getByTestId('song-row').filter({ hasText: 'Canon in D' }).click()
  await page.getByTestId('details-play').click()
  await page.getByTestId('hud-title').filter({ hasText: 'Canon in D' }).waitFor()
  await page
    .getByTestId('sample-status')
    .filter({ hasText: 'loaded' })
    .waitFor({ state: 'attached', timeout: 120_000 })
}

function pause(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function state(page, wanted) {
  await page
    .getByTestId('transport-state')
    .filter({ hasText: wanted })
    .waitFor({ state: 'attached', timeout: 60_000 })
}

/** Core-seconds each of the browser's processes has used, by kind. */
async function processTimes() {
  const cdp = await browser.newBrowserCDPSession()
  const { processInfo } = await cdp.send('SystemInfo.getProcessInfo')
  const by = {}
  for (const p of processInfo) by[p.type] = (by[p.type] ?? 0) + p.cpuTime
  await cdp.detach()
  return by
}

async function idle(page, cdp, slow) {
  await openCanon(page)
  if (throttle > 1) await slow()
  await cdp.send('Performance.enable')
  const task = async () =>
    (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'TaskDuration').value
  const measure = async (name) => {
    await pause(3000)
    const [t0, p0, at0] = [await task(), await processTimes(), Date.now()]
    await pause(15_000)
    const [t1, p1, at1] = [await task(), await processTimes(), Date.now()]
    const sec = (at1 - at0) / 1000
    const row = { state: name, mainThreadMsPerSec: Math.round(((t1 - t0) * 1000) / sec) }
    for (const type of Object.keys(p1)) {
      row[`${type} core %`] = Number((((p1[type] - (p0[type] ?? 0)) / sec) * 100).toFixed(1))
    }
    return row
  }
  const rows = []
  await page.getByTestId('play-pause').click()
  await state(page, 'playing')
  rows.push(await measure('playing'))
  await page.getByTestId('play-pause').click()
  await state(page, 'paused')
  rows.push(await measure('paused'))
  await page.getByTestId('menu-home').click()
  await page.getByTestId('welcome').waitFor()
  rows.push(await measure('home (frozen)'))
  await page.goto('about:blank')
  rows.push(await measure('blank page'))
  console.table(rows)
  writeFileSync(`${out}/idle-${label}.json`, JSON.stringify(rows, null, 2))
}

async function trace(page, slow) {
  await openCanon(page)
  await page.getByTestId('play-pause').click()
  await state(page, 'playing')
  await pause(3000)
  if (throttle > 1) await slow()
  const file = `${out}/trace-${label}.json`
  await browser.startTracing(page, { path: file, categories: TRACE_CATEGORIES })
  await pause(10_000)
  await browser.stopTracing()
  console.log(traceSummary(JSON.parse(readFileSync(file, 'utf8'))))
  console.log(`\n${file}`)
}
