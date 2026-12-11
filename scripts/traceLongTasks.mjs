// Lists a Chrome trace's long tasks on the page's main thread (milestone 11 Phase 4): when each
// ran, how long, what kind of work it was (script, GC, style, paint) and the functions that took
// its time, from the CPU profile's samples. Reads what bench:render --trace-run saves.

const KINDS = [
  ['garbage collection', /^(MinorGC|MajorGC|V8\.GC|BlinkGC|GCEvent|V8\.StackGuard)/],
  [
    'script',
    /^(FunctionCall|EvaluateScript|FireAnimationFrame|TimerFire|EventDispatch|RunMicrotasks|v8\.|V8\.|HandlePostMessage)/,
  ],
  ['style and layout', /^(UpdateLayoutTree|Layout|RecalculateStyles|HitTest)/],
  ['paint and compositing', /^(PrePaint|Paint|Layerize|Commit|UpdateLayer|CompositeLayers)/],
]
const kindOf = (name) => KINDS.find(([, pattern]) => pattern.test(name))?.[0] ?? null

/** The CPU profile's samples on one process: [time µs, function key], in time order. */
/** `tid`: the main thread only, so workers' samples on the same process aren't mixed in. */
function samples(events, pid, tid) {
  const out = []
  const profiles = new Map()
  for (const e of events) {
    if (e.pid !== pid) continue
    // A profile names the thread it samples; its chunks come from the profiler's own thread.
    if (e.name === 'Profile') {
      if (e.tid !== tid) continue
      profiles.set(e.id, { time: e.args?.data?.startTime ?? e.ts, nodes: new Map() })
      continue
    }
    if (e.name !== 'ProfileChunk') continue
    const p = profiles.get(e.id)
    if (p === undefined) continue
    const data = e.args?.data
    for (const n of data?.cpuProfile?.nodes ?? []) p.nodes.set(n.id, n.callFrame)
    const ids = data?.cpuProfile?.samples ?? []
    ids.forEach((id, i) => {
      p.time += data.timeDeltas?.[i] ?? 0
      const frame = p.nodes.get(id)
      if (frame === undefined) return
      const name = frame.functionName || '(anonymous)'
      if (['(idle)', '(root)', '(program)'].includes(name)) return
      const file = (frame.url ?? '').split('/').pop().split('?')[0]
      out.push([p.time, file === '' ? name : `${name} (${file}:${frame.lineNumber})`])
    })
  }
  return out.sort((a, b) => a[0] - b[0])
}

/** The benchmark's cells, from its user-timing measures: [name, from, to] in trace µs. */
function cellsOf(events) {
  const open = new Map()
  const out = []
  for (const e of events) {
    if (!e.cat?.includes('blink.user_timing') || !e.name?.startsWith('pm-cell ')) continue
    if (e.ph === 'b') open.set(e.name, e.ts)
    else if (e.ph === 'e' && open.has(e.name)) out.push([e.name.slice(8), open.get(e.name), e.ts])
  }
  return out
}

export function traceLongTasks(trace, minMs = 50) {
  const events = Array.isArray(trace) ? trace : trace.traceEvents
  const main = events.find(
    (e) => e.ph === 'M' && e.name === 'thread_name' && e.args?.name === 'CrRendererMain',
  )
  if (main === undefined) return 'No main thread in the trace.'
  const mine = events
    .filter((e) => e.pid === main.pid && e.tid === main.tid && e.ph === 'X' && e.dur > 0)
    .sort((a, b) => a.ts - b.ts || b.dur - a.dur)
  const origin = mine.reduce((min, e) => Math.min(min, e.ts), Infinity)
  // Top-level tasks: events not inside another.
  const tasks = []
  let until = -Infinity
  for (const e of mine) {
    if (e.ts >= until) {
      tasks.push(e)
      until = e.ts + e.dur
    }
  }
  const long = tasks.filter((t) => t.dur >= minMs * 1000)
  const sampled = samples(events, main.pid, main.tid)
  const cells = cellsOf(events)
  // A task that runs past a cell's measured end is the cell's own wrap-up (its numbers summed).
  const where = (ts, end) => {
    if (cells.length === 0) return ''
    const cell = cells.find(([, from, to]) => from <= ts && ts <= to)
    if (cell === undefined) return ' · between cells'
    return end > cell[2] ? ` · ending ${cell[0]} (after its measure)` : ` · in ${cell[0]}`
  }
  const lines = [`${long.length} tasks of ${minMs} ms or more on the main thread`]
  for (const task of long) {
    const end = task.ts + task.dur
    const inside = mine.filter((e) => e !== task && e.ts >= task.ts && e.ts + e.dur <= end)
    const kinds = new Map()
    const top = new Map()
    // Kind totals: outermost events of each kind only, so nesting isn't counted twice.
    let kindUntil = -Infinity
    for (const e of inside) {
      const kind = kindOf(e.name)
      if (kind === null || e.ts < kindUntil) continue
      kinds.set(kind, (kinds.get(kind) ?? 0) + e.dur)
      kindUntil = e.ts + e.dur
    }
    let prev = task.ts
    for (const [time, key] of sampled) {
      if (time < task.ts) continue
      if (time > end) break
      top.set(key, (top.get(key) ?? 0) + (time - prev))
      prev = time
    }
    const invoker = inside.find((e) => kindOf(e.name) === 'script')
    lines.push(
      '',
      `at ${((task.ts - origin) / 1000).toFixed(0)} ms: ${(task.dur / 1000).toFixed(1)} ms` +
        (invoker === undefined
          ? ''
          : ` (${invoker.name}${invoker.args?.data?.functionName ? ' ' + invoker.args.data.functionName : ''})`) +
        where(task.ts, task.ts + task.dur),
      '  ' +
        [...kinds]
          .filter(([, us]) => us > 0)
          .sort((a, b) => b[1] - a[1])
          .map(([kind, us]) => `${kind} ${(us / 1000).toFixed(1)}`)
          .join(' · '),
    )
    for (const [key, us] of [...top].sort((a, b) => b[1] - a[1]).slice(0, 8)) {
      lines.push(`    ${(us / 1000).toFixed(1).padStart(6)} ms  ${key}`)
    }
  }
  return lines.join('\n')
}

// node scripts/traceLongTasks.mjs <trace.json> [minMs]
if (import.meta.url === `file:///${process.argv[1]?.replaceAll('\\', '/')}`) {
  const { readFileSync } = await import('node:fs')
  const raw = readFileSync(process.argv[2], 'utf8')
  console.log(traceLongTasks(JSON.parse(raw), Number(process.argv[3] ?? 50)))
}
