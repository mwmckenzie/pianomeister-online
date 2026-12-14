// Times the piano's loading in parts: download, decode, and the 48 instruments (milestone 14,
// round 1). Silent: no note is ever started, every instrument's output goes to a gain that is
// connected to nothing, and connecting anything to the speakers throws.
import { Instrument, pianoToPreset, SampleLoader } from '/smplr.mjs'

const toSpeakers = AudioNode.prototype.connect
AudioNode.prototype.connect = function (dest, ...rest) {
  if (dest instanceof AudioDestinationNode)
    throw new Error('silent page: no output to the speakers')
  return toSpeakers.call(this, dest, ...rest)
}

const out = document.getElementById('out')
const state = document.getElementById('state')
const log = (s) => (out.textContent += s + '\n')
const file = (s) => s.replace(/#/g, 's').replace(/ /g, '_')
const ms = (t) => Math.round(t)
const sleep = (t) => new Promise((r) => setTimeout(r, t))

// --- Frames: a small canvas animates every frame, as a stand-in for the renderer's loop. ---
const frames = []
const ctx2d = document.getElementById('c').getContext('2d')
let x = 0
;(function loop(t) {
  frames.push(t)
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

async function phase(name, fn) {
  state.textContent = name
  await sleep(400)
  const t0 = performance.now()
  const detail = await fn()
  const t1 = performance.now()
  const r = {
    phase: name,
    ms: ms(t1 - t0),
    ...detail,
    frames: frameStats(t0, t1),
  }
  log(JSON.stringify(r))
  return r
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

async function run() {
  out.textContent = ''
  const label = document.getElementById('label').value
  const context = new AudioContext()
  const sink = context.createGain() // connected to nothing
  sink.gain.value = 0
  const cands = await (await fetch('/candidates.json')).json()
  const preset0 = pianoToPreset({
    baseUrl: '/samples',
    decayTime: 0.5,
    detune: 0,
  })
  const names = [...new Set(preset0.groups.flatMap((g) => g.regions.map((r) => r.sample)))]
  const audio = document.createElement('audio')
  const safari = /Safari/.test(navigator.userAgent) && !/Chrome|Chromium/.test(navigator.userAgent)
  const ext = !safari && audio.canPlayType('audio/ogg') ? 'ogg' : 'm4a'
  const env = {
    label,
    at: new Date().toISOString(),
    userAgent: navigator.userAgent,
    cores: navigator.hardwareConcurrency,
    memoryGb: navigator.deviceMemory ?? null,
    sampleRate: context.sampleRate,
    contextState: context.state,
    ext,
    samples: names.length,
  }
  log(JSON.stringify(env))
  const results = []
  let bust = 0
  const busted = () => {
    const tag = `r${Date.now()}-${++bust}`
    return { fetch: (url) => fetch(`${url}?${tag}`, { cache: 'no-store' }) }
  }

  // 1. Today's load, as SmplrOutput does it: one loader, the first instrument loads every sample,
  //    then 47 more read the loader's cache. Network cold (cache-busted).
  for (let round = 1; round <= 2; round++) {
    results.push(
      await phase(`today r${round}`, async () => {
        const storage = busted()
        const loader = SampleLoader(context, { storage })
        const preset = {
          ...preset0,
          samples: {
            ...preset0.samples,
            map: Object.fromEntries(names.map((n) => [n, file(n)])),
          },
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
        const first = Piano(context, { loader, destination: sink })
        await first.ready
        const tFirst = performance.now()
        const made0 = performance.now()
        const rest = Array.from({ length: 47 }, () => Piano(context, { loader, destination: sink }))
        const madeSync = performance.now() - made0
        await Promise.all(rest.map((p) => p.ready))
        const tAll = performance.now()
        await sleep(50)
        obs.disconnect()
        for (const p of [first, ...rest]) p.dispose()
        return {
          downloadsDone: lastResponse ? ms(lastResponse - t0) : null,
          firstInstrumentReady: ms(tFirst - t0),
          rest47Ms: ms(tAll - tFirst),
          rest47CreateSyncMs: ms(madeSync),
        }
      }),
    )
  }

  // 2. Download only, all at once, kept as bytes.
  let bytes
  results.push(
    await phase('download all', async () => {
      const storage = busted()
      bytes = new Map()
      let total = 0
      await Promise.all(
        names.map(async (n) => {
          const b = await (await storage.fetch(`/samples/${file(n)}.${ext}`)).arrayBuffer()
          total += b.byteLength
          bytes.set(n, b)
        }),
      )
      return { MB: +(total / 1048576).toFixed(2) }
    }),
  )

  // 3. Decode only, at several concurrencies (copies: decodeAudioData detaches its input).
  let decoded
  const decodeSet = async (list, limit) => {
    const each = []
    const map = new Map()
    await pool(list, limit, async (n) => {
      const t = performance.now()
      map.set(n, await context.decodeAudioData(bytes.get(n).slice(0)))
      each.push(performance.now() - t)
    })
    return { map, each }
  }
  for (const limit of [Infinity, 1, 2, 4]) {
    results.push(
      await phase(
        `decode all, ${limit === Infinity ? 'all at once' : `${limit} at a time`}`,
        async () => {
          const { map, each } = await decodeSet(names, limit)
          decoded = map
          return limit === 1
            ? {
                sumMs: ms(each.reduce((a, b) => a + b, 0)),
                perFileMedian: +each.sort((a, b) => a - b)[each.length >> 1].toFixed(1),
                perFileMax: ms(each.at(-1)),
              }
            : {}
        },
      ),
    )
  }
  let seconds = 0
  let channels = 0
  for (const b of decoded.values()) {
    seconds += b.duration
    channels = b.numberOfChannels
  }
  const decodedMB = +((seconds * context.sampleRate * channels * 4) / 1048576).toFixed(1)
  log(
    JSON.stringify({
      decodedSeconds: Math.round(seconds),
      channels,
      decodedMB,
    }),
  )

  // 4. The 48 instruments alone, from buffers already decoded.
  results.push(
    await phase('48 instruments from decoded buffers', async () => {
      const Piano = Instrument((_c, _o, smplr) =>
        smplr.loadInstrument(preset0, { buffers: decoded }),
      )
      const t0 = performance.now()
      const all = Array.from({ length: 48 }, () => Piano(context, { destination: sink }))
      const sync = performance.now() - t0
      await Promise.all(all.map((p) => p.ready))
      const done = performance.now() - t0
      all.forEach((p) => p.dispose())
      return { createSyncMs: ms(sync), readyMs: ms(done) }
    }),
  )

  // 5. Each first-pass candidate: download its files, decode them all at once and 2 at a time.
  for (const c of cands.filter((c) => c.id !== 'full')) {
    results.push(
      await phase(`candidate: ${c.name}`, async () => {
        const storage = busted()
        const t0 = performance.now()
        await Promise.all(
          c.samples.map(async (n) =>
            (await storage.fetch(`/samples/${file(n)}.${ext}`)).arrayBuffer(),
          ),
        )
        const dl = performance.now() - t0
        const t1 = performance.now()
        await decodeSet(c.samples, Infinity)
        const dec = performance.now() - t1
        const t2 = performance.now()
        await decodeSet(c.samples, 2)
        const dec2 = performance.now() - t2
        return {
          files: c.files,
          MB: ext === 'ogg' ? c.oggMB : c.m4aMB,
          downloadMs: ms(dl),
          decodeAllAtOnceMs: ms(dec),
          decode2AtATimeMs: ms(dec2),
        }
      }),
    )
  }

  // 6. Frames while the rest decodes 2 at a time vs all at once (the second pass's cost).
  const restNames = names.filter((n) => !cands.find((c) => c.id === 'mf3').samples.includes(n))
  for (const limit of [Infinity, 2, 1]) {
    results.push(
      await phase(
        `second pass (rest of ${restNames.length}), ${limit === Infinity ? 'all at once' : `${limit} at a time`}`,
        async () => (await decodeSet(restNames, limit), {}),
      ),
    )
  }

  const durations = Object.fromEntries([...decoded].map(([n, b]) => [n, +b.duration.toFixed(3)]))
  const report = {
    durations,
    env,
    decoded: { seconds: Math.round(seconds), channels, MB: decodedMB },
    results,
  }
  state.textContent = 'done'
  await fetch(`/result?label=${encodeURIComponent(label)}`, {
    method: 'POST',
    body: JSON.stringify(report),
  }).catch(() => undefined)
  await context.close()
  window.measureResult = report
}

document.getElementById('run').onclick = () => void run().catch((e) => log('error: ' + e))
if (new URLSearchParams(location.search).has('auto')) {
  document.getElementById('label').value =
    new URLSearchParams(location.search).get('label') ?? 'auto'
  void run().catch((e) => log('error: ' + e))
}
