// Each long animation frame the benchmark saw (milestone 11 Phase 4), in a trace of its run:
// the cell it fell in, and what the page's main thread did in it: its tasks by kind (script, GC,
// style and layout, paint), and how long it sat idle (the frame then waited on the browser's
// own presentation, not on the page). The bench marks frames and cells as user-timing measures.

const KINDS = [
  ['garbage collection', /^(MinorGC|MajorGC|V8\.GC|BlinkGC|GCEvent|ScavengeTask|BlinkGC\.)/],
  [
    'script',
    /^(FunctionCall|EvaluateScript|FireAnimationFrame|TimerFire|EventDispatch|RunMicrotasks|v8\.|V8\.|HandlePostMessage)/,
  ],
  ['style and layout', /^(UpdateLayoutTree|Layout|RecalculateStyles|HitTest)/],
  ['paint and compositing', /^(PrePaint|Paint|Layerize|Commit|UpdateLayer|CompositeLayers)/],
]
const kindOf = (name) => KINDS.find(([, pattern]) => pattern.test(name))?.[0] ?? null

/** The user-timing measures that start with `prefix`: { name, from, to } in trace µs. */
function measures(events, prefix) {
  const open = new Map()
  const out = []
  for (const e of events) {
    if (!e.cat?.includes('blink.user_timing') || !e.name?.startsWith(prefix)) continue
    const key = `${e.name}|${e.id2?.local ?? e.id ?? ''}`
    if (e.ph === 'b') open.set(key, e.ts)
    else if (e.ph === 'e' && open.has(key)) {
      out.push({ name: e.name, from: open.get(key), to: e.ts })
      open.delete(key)
    }
  }
  return out.sort((a, b) => a.from - b.from)
}

export function traceLongFrames(trace) {
  const events = Array.isArray(trace) ? trace : trace.traceEvents
  const main = events.find(
    (e) => e.ph === 'M' && e.name === 'thread_name' && e.args?.name === 'CrRendererMain',
  )
  if (main === undefined) return 'No main thread in the trace.'
  const cells = measures(events, 'pm-cell ')
  const frames = measures(events, 'pm-long-frame ')
  const mine = events
    .filter((e) => e.pid === main.pid && e.tid === main.tid && e.ph === 'X' && e.dur > 0)
    .sort((a, b) => a.ts - b.ts || b.dur - a.dur)
  const lines = [`${frames.length} long frames in ${cells.length} cells`]
  for (const frame of frames) {
    const cell = cells.find((c) => c.from <= frame.from && frame.from <= c.to)
    const inside = mine.filter((e) => e.ts < frame.to && e.ts + e.dur > frame.from)
    // Top-level tasks, clipped to the frame; their time by kind, outermost events only.
    let busy = 0
    let until = -Infinity
    const tasks = []
    for (const e of inside) {
      if (e.ts < until) continue
      until = e.ts + e.dur
      tasks.push(e)
      busy += Math.min(until, frame.to) - Math.max(e.ts, frame.from)
    }
    const kinds = new Map()
    let kindUntil = -Infinity
    for (const e of inside) {
      const kind = kindOf(e.name)
      if (kind === null || e.ts < kindUntil) continue
      kindUntil = e.ts + e.dur
      const us = Math.min(kindUntil, frame.to) - Math.max(e.ts, frame.from)
      kinds.set(kind, (kinds.get(kind) ?? 0) + us)
    }
    // GC on any of the renderer's threads (V8's helpers collect off the main thread).
    const gc = events
      .filter(
        (e) =>
          e.pid === main.pid &&
          e.ph === 'X' &&
          e.ts < frame.to &&
          e.ts + e.dur > frame.from &&
          kindOf(e.name) === 'garbage collection',
      )
      .reduce((sum, e) => sum + e.dur, 0)
    const ms = (us) => (us / 1000).toFixed(1)
    const span = frame.to - frame.from
    lines.push(
      '',
      `${frame.name.slice('pm-long-frame '.length)} · ${cell?.name.slice('pm-cell '.length) ?? 'no cell'}`,
      `  main thread busy ${ms(busy)} ms, idle ${ms(span - busy)} ms · ` +
        ([...kinds]
          .sort((a, b) => b[1] - a[1])
          .map(([kind, us]) => `${kind} ${ms(us)}`)
          .join(' · ') || 'no kinds') +
        ` · GC on any renderer thread ${ms(gc)} ms`,
      '  tasks: ' +
        tasks
          .filter((t) => t.dur >= 1000)
          .map((t) => `${t.name} ${ms(t.dur)}`)
          .join(', '),
    )
  }
  return lines.join('\n')
}

// node scripts/traceLongFrames.mjs <trace.json>
if (import.meta.url === `file:///${process.argv[1]?.replaceAll('\\', '/')}`) {
  const { readFileSync } = await import('node:fs')
  console.log(traceLongFrames(JSON.parse(readFileSync(process.argv[2], 'utf8'))))
}
