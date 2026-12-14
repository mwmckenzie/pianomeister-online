// Times the piano's loading in parts: download, decode, and the 48 instruments (milestone 14).
// Silent: no note is ever started, every instrument's output goes to a gain that is connected
// to nothing, and connecting anything to the speakers throws.
//
// Memory: the decoded piano is about 535 MB, so no phase keeps another's buffers. Each phase
// fetches and decodes what it needs in an untimed setup, and drops everything when it ends;
// the page then waits for the garbage collector before the next phase. Tablet mode goes
// further: one phase per page load (the page reloads itself, the results so far kept in
// localStorage), so nothing from a phase can outlive it. A phase that kills the tab is
// recorded as such on the next load, and the run moves on.
import { Instrument, pianoToPreset, SampleLoader } from '/smplr.mjs'

const toSpeakers = AudioNode.prototype.connect
AudioNode.prototype.connect = function (dest, ...rest) {
  if (dest instanceof AudioDestinationNode)
    throw new Error('silent page: no output to the speakers')
  return toSpeakers.call(this, dest, ...rest)
}

const STORE = 'sample-measure-run'
const SETTLE_MS = 3000
const out = document.getElementById('out')
const state = document.getElementById('state')
const log = (s) => (out.textContent += s + '\n')
const file = (s) => s.replace(/#/g, 's').replace(/ /g, '_')
const ms = (t) => Math.round(t)
const sleep = (t) => new Promise((r) => setTimeout(r, t))
const MB = (n) => +(n / 1048576).toFixed(1)

/** Chrome's heap figures (JS heap only: decoded audio sits outside it), or null elsewhere. */
function memory() {
  const m = performance.memory
  return m
    ? {
        usedMB: MB(m.usedJSHeapSize),
        totalMB: MB(m.totalJSHeapSize),
        limitMB: MB(m.jsHeapSizeLimit),
      }
    : null
}

// --- Frames: a small canvas animates every frame, as a stand-in for the renderer's loop. ---
const frames = []
const ctx2d = document.getElementById('c').getContext('2d')
let x = 0
;(function loop(t) {
  frames.push(t)
  if (frames.length > 20000) frames.splice(0, 10000)
  ctx2d.clearRect(0, 0, 300, 40)
  ctx2d.fillStyle = '#4af'
  ctx2d.fillRect((x = (x + 3) % 300), 5, 30, 30)
  requestAnimationFrame(loop)
})(performance.now())
const longTasks = []
try {
  new PerformanceObserver((l) =>
    l.getEntries().forEach((e) => longTasks.push([e.startTime, e.duration])),
  ).observe({ type: 'longtask', buffered: true })
} catch {}
function frameStats(from, to) {
  const f = frames.filter((t) => t >= from && t <= to)
  const gaps = f
    .slice(1)
    .map((t, i) => t - f[i])
    .sort((a, b) => a - b)
  const lt = longTasks.filter(([s]) => s >= from && s <= to).map(([, d]) => d)
  if (gaps.length === 0) return null
  return {
    frames: gaps.length,
    p95: +gaps[Math.floor(gaps.length * 0.95)].toFixed(1),
    max: +gaps.at(-1).toFixed(1),
    over34: gaps.filter((g) => g > 34).length,
    longTasks: lt.length,
    longestTask: lt.length ? ms(Math.max(...lt)) : 0,
  }
}

/** Limits how many promises run at once. */
async function pool(items, limit, fn) {
  const results = Array.from({ length: items.length })
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++
        results[i] = await fn(items[i], i)
      }
    }),
  )
  return results
}

// --- What every phase shares: the sample names, the format, a context and a silent sink. ---
const preset0 = pianoToPreset({ baseUrl: '/samples', decayTime: 0.5, detune: 0 })
const names = [...new Set(preset0.groups.flatMap((g) => g.regions.map((r) => r.sample)))]
const safari = /Safari/.test(navigator.userAgent) && !/Chrome|Chromium/.test(navigator.userAgent)
const ext = !safari && document.createElement('audio').canPlayType('audio/ogg') ? 'ogg' : 'm4a'
let bust = 0
const busted = () => {
  const tag = `r${Date.now()}-${++bust}`
  return { fetch: (url) => fetch(`${url}?${tag}`, { cache: 'no-store' }) }
}
/** The encoded files (19 MB), kept for the page's life: small, and every decode phase needs them. */
const bytes = new Map()
async function encoded(list) {
  const storage = busted()
  await Promise.all(
    list
      .filter((n) => !bytes.has(n))
      .map(async (n) =>
        bytes.set(n, await (await storage.fetch(`/samples/${file(n)}.${ext}`)).arrayBuffer()),
      ),
  )
}
/** Decodes copies (decodeAudioData detaches its input); the caller owns, and drops, the map. */
async function decodeSet(context, list, limit) {
  const each = []
  const map = new Map()
  await pool(list, limit, async (n) => {
    const t = performance.now()
    map.set(n, await context.decodeAudioData(bytes.get(n).slice(0)))
    each.push(performance.now() - t)
  })
  return { map, each }
}

/**
 * The phases, in order. Each: `setup` (untimed; fetches or decodes what the phase needs) and
 * `run` (timed). Nothing is returned from either that holds a buffer or an instrument.
 */
function phases(cands) {
  const list = []
  for (const round of [1, 2]) {
    // Today's load, as SmplrOutput did it before milestone 14: one loader, the first instrument
    // loads every sample, then 47 more read the loader's cache. Network cold (cache-busted).
    list.push({
      id: `today-r${round}`,
      name: `today r${round}`,
      run: async ({ context, sink }) => {
        const storage = busted()
        let loader = SampleLoader(context, { storage })
        const preset = {
          ...preset0,
          samples: { ...preset0.samples, map: Object.fromEntries(names.map((n) => [n, file(n)])) },
        }
        const Piano = Instrument((_c, _o, smplr) => smplr.loadInstrument(preset))
        const t0 = performance.now()
        let lastResponse = 0
        const obs = new PerformanceObserver((l) =>
          l
            .getEntries()
            .forEach(
              (e) =>
                e.name.includes('/samples/') &&
                (lastResponse = Math.max(lastResponse, e.responseEnd)),
            ),
        )
        obs.observe({ type: 'resource' })
        let all = [Piano(context, { loader, destination: sink })]
        await all[0].ready
        const tFirst = performance.now()
        const made0 = performance.now()
        all.push(...Array.from({ length: 47 }, () => Piano(context, { loader, destination: sink })))
        const madeSync = performance.now() - made0
        await Promise.all(all.map((p) => p.ready))
        const tAll = performance.now()
        await sleep(50)
        obs.disconnect()
        performance.clearResourceTimings()
        for (const p of all) p.dispose()
        all = null
        loader = null
        return {
          downloadsDone: lastResponse ? ms(lastResponse - t0) : null,
          firstInstrumentReady: ms(tFirst - t0),
          rest47Ms: ms(tAll - tFirst),
          rest47CreateSyncMs: ms(madeSync),
        }
      },
    })
  }
  list.push({
    id: 'download',
    name: 'download all',
    run: async () => {
      const storage = busted()
      let total = 0
      await Promise.all(
        names.map(async (n) => {
          const b = await (await storage.fetch(`/samples/${file(n)}.${ext}`)).arrayBuffer()
          total += b.byteLength
          bytes.set(n, b)
        }),
      )
      return { MB: +(total / 1048576).toFixed(2) }
    },
  })
  for (const limit of [Infinity, 1, 2, 4]) {
    list.push({
      id: `decode-${limit === Infinity ? 'all' : limit}`,
      name: `decode all, ${limit === Infinity ? 'all at once' : `${limit} at a time`}`,
      skippable: limit === Infinity,
      setup: () => encoded(names),
      run: async ({ context, sampleRate }) => {
        let { map, each } = await decodeSet(context, names, limit)
        const extra = {}
        if (limit === 1) {
          each.sort((a, b) => a - b)
          extra.sumMs = ms(each.reduce((a, b) => a + b, 0))
          extra.perFileMedian = +each[each.length >> 1].toFixed(1)
          extra.perFileMax = ms(each.at(-1))
        }
        if (limit === 4) {
          // The decoded size, and each file's length, from this phase's buffers.
          let seconds = 0
          let channels = 0
          const durations = {}
          for (const [n, b] of map) {
            seconds += b.duration
            channels = b.numberOfChannels
            durations[n] = +b.duration.toFixed(3)
          }
          extra.decoded = {
            seconds: Math.round(seconds),
            channels,
            MB: +((seconds * sampleRate * channels * 4) / 1048576).toFixed(1),
          }
          extra.durations = durations
        }
        map = null
        return extra
      },
    })
  }
  list.push({
    id: 'instruments',
    name: '48 instruments from decoded buffers',
    // Decoded 4 at a time, untimed: the phase times only the instruments.
    setup: async ({ context }) => {
      await encoded(names)
      return { decoded: (await decodeSet(context, names, 4)).map }
    },
    run: async ({ context, sink }, held) => {
      const Piano = Instrument((_c, _o, smplr) =>
        smplr.loadInstrument(preset0, { buffers: held.decoded }),
      )
      const t0 = performance.now()
      let all = Array.from({ length: 48 }, () => Piano(context, { destination: sink }))
      const sync = performance.now() - t0
      await Promise.all(all.map((p) => p.ready))
      const done = performance.now() - t0
      all.forEach((p) => p.dispose())
      all = null
      held.decoded = null
      return { createSyncMs: ms(sync), readyMs: ms(done) }
    },
  })
  for (const c of cands.filter((c) => c.id !== 'full')) {
    list.push({
      id: `candidate-${c.id}`,
      name: `candidate: ${c.name}`,
      run: async ({ context }) => {
        const storage = busted()
        const t0 = performance.now()
        await Promise.all(
          c.samples.map(async (n) =>
            bytes.set(n, await (await storage.fetch(`/samples/${file(n)}.${ext}`)).arrayBuffer()),
          ),
        )
        const dl = performance.now() - t0
        const t1 = performance.now()
        await decodeSet(context, c.samples, Infinity)
        const dec = performance.now() - t1
        const t2 = performance.now()
        await decodeSet(context, c.samples, 2)
        const dec2 = performance.now() - t2
        return {
          files: c.files,
          MB: ext === 'ogg' ? c.oggMB : c.m4aMB,
          downloadMs: ms(dl),
          decodeAllAtOnceMs: ms(dec),
          decode2AtATimeMs: ms(dec2),
        }
      },
    })
  }
  // Frames while the rest decodes all at once, 2 at a time and 1 at a time (the second pass).
  const firstPass = cands.find((c) => c.id === 'mf3').samples
  const rest = names.filter((n) => !firstPass.includes(n))
  for (const limit of [Infinity, 2, 1]) {
    list.push({
      id: `second-${limit === Infinity ? 'all' : limit}`,
      name: `second pass (rest of ${rest.length}), ${limit === Infinity ? 'all at once' : `${limit} at a time`}`,
      setup: () => encoded(rest),
      run: async ({ context }) => (await decodeSet(context, rest, limit), {}),
    })
  }
  return list
}

// --- Running: in one page (desktop, `?auto`), or one phase per page load (tablet mode). ---

function load() {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? 'null')
  } catch {
    return null
  }
}
const save = (run) => localStorage.setItem(STORE, JSON.stringify(run))

/** Sends the run so far to the PC; the server keeps one file per run, overwritten each time. */
async function upload(run) {
  await fetch(
    `/result?label=${encodeURIComponent(run.env.label)}&id=${encodeURIComponent(run.id)}`,
    {
      method: 'POST',
      body: JSON.stringify(run),
    },
  ).catch(() => undefined)
}

function newRun(tablet) {
  const label = document.getElementById('label').value
  const skipAllAtOnce = document.getElementById('skip').checked
  return {
    id: new Date().toISOString().replace(/[:.]/g, '-'),
    tablet,
    skipAllAtOnce,
    env: {
      label,
      at: new Date().toISOString(),
      userAgent: navigator.userAgent,
      cores: navigator.hardwareConcurrency,
      deviceMemoryGb: navigator.deviceMemory ?? null,
      memoryAtStart: memory(),
      ext,
      samples: names.length,
    },
    next: 0,
    running: null,
    results: [],
    crashed: [],
    reached: null,
    done: false,
  }
}

/** Runs one phase in its own scope, then drops everything and waits for the collector. */
async function runPhase(run, p, context) {
  const sink = context.createGain() // connected to nothing
  sink.gain.value = 0
  const shared = { context, sink, sampleRate: context.sampleRate }
  run.running = p.id
  run.reached = p.name
  save(run)
  state.textContent = p.name
  const before = memory()
  let held = p.setup ? await p.setup(shared) : undefined
  await sleep(400)
  const t0 = performance.now()
  const detail = await p.run(shared, held ?? {})
  const t1 = performance.now()
  held = null
  const r = {
    phase: p.name,
    ms: ms(t1 - t0),
    ...detail,
    frames: frameStats(t0, t1),
    memoryBefore: before,
    memoryAfter: memory(),
  }
  log(JSON.stringify({ ...r, durations: r.durations ? '(kept)' : undefined }))
  run.results.push(r)
  run.running = null
  run.next++
  save(run)
  state.textContent = `${p.name}: done, letting memory settle`
  await sleep(SETTLE_MS)
  r.memorySettled = memory()
  save(run)
}

async function cands() {
  return (await fetch('/candidates.json')).json()
}

/** Runs the next phase(s) of `run`: all of them, or (tablet mode) one, then reloads. */
async function advance(run) {
  const list = phases(await cands())
  if (run.running !== null) {
    // The last page load died inside this phase (most likely out of memory).
    const p = list.find((q) => q.id === run.running)
    run.crashed.push(run.running)
    run.results.push({ phase: p?.name ?? run.running, crashed: true })
    log(`the tab died during "${p?.name ?? run.running}": recorded, moving on`)
    run.running = null
    run.next++
    save(run)
    await upload(run)
  }
  const context = new AudioContext()
  run.env.sampleRate ??= context.sampleRate
  run.env.contextState ??= context.state
  while (run.next < list.length) {
    const p = list[run.next]
    if (p.skippable && run.skipAllAtOnce) {
      run.results.push({ phase: p.name, skipped: true, reason: 'memory: skipped by choice' })
      log(`skipped "${p.name}" (memory)`)
      run.next++
      save(run)
      continue
    }
    await runPhase(run, p, context)
    await upload(run)
    if (run.tablet && run.next < list.length) {
      await context.close()
      state.textContent = `reloading for "${list[run.next].name}" (${run.next + 1} of ${list.length})`
      location.reload()
      return
    }
  }
  await context.close()
  run.done = true
  run.reached = 'done'
  save(run)
  await upload(run)
  state.textContent = 'done: saved on the PC'
  window.measureResult = run
}

function start(tablet) {
  out.textContent = ''
  const run = newRun(tablet)
  log(JSON.stringify(run.env))
  save(run)
  void advance(run).catch((e) => log('error: ' + e))
}

document.getElementById('run').onclick = () => start(false)
document.getElementById('tablet').onclick = () => start(true)
document.getElementById('reset').onclick = () => {
  localStorage.removeItem(STORE)
  out.textContent = ''
  state.textContent = 'cleared'
}
document.getElementById('skip').checked = (navigator.deviceMemory ?? 8) <= 4

const params = new URLSearchParams(location.search)
const pending = load()
if (pending && !pending.done && pending.tablet) {
  document.getElementById('label').value = pending.env.label
  out.textContent =
    pending.results.map((r) => JSON.stringify({ ...r, durations: undefined })).join('\n') + '\n'
  state.textContent = 'continuing the tablet run…'
  // A moment for the fresh page to settle before the next phase's timing starts.
  void sleep(1500).then(() => advance(pending).catch((e) => log('error: ' + e)))
} else if (params.has('auto')) {
  document.getElementById('label').value = params.get('label') ?? 'auto'
  document.getElementById('skip').checked = params.has('skip')
  start(false)
}
