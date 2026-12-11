// A Chrome trace too large to parse whole (a traced standard suite is gigabytes), read a line at
// a time (Chrome writes an event a line) in two passes (milestone 11 Phase 4). It keeps what
// traceLongTasks and traceLongFrames read: thread names, the benchmark's user timing, the CPU
// profile, and the renderer's events that overlap a long frame or a long main-thread task.
import { createReadStream } from 'node:fs'
import { createInterface } from 'node:readline'

async function eachEvent(file, visit) {
  const lines = createInterface({ input: createReadStream(file), crlfDelay: Infinity })
  for await (const line of lines) {
    if (!line.startsWith('{"')) continue
    try {
      visit(JSON.parse(line.endsWith(',') ? line.slice(0, -1) : line))
    } catch {
      // The file's own header and footer lines.
    }
  }
}

const isUserTiming = (e) => e.cat?.includes('blink.user_timing')

export async function readTrace(file, longMs = 50) {
  let main = null
  const windows = []
  const open = new Map()
  await eachEvent(file, (e) => {
    if (e.ph === 'M' && e.name === 'thread_name' && e.args?.name === 'CrRendererMain') main ??= e
    if (isUserTiming(e) && e.name?.startsWith('pm-long-frame ')) {
      const key = `${e.name}|${e.id2?.local ?? e.id ?? ''}`
      if (e.ph === 'b') open.set(key, e.ts)
      else if (e.ph === 'e' && open.has(key)) windows.push([open.get(key), e.ts])
    }
    if (main !== null && e.pid === main.pid && e.tid === main.tid && e.ph === 'X') {
      if (e.dur >= longMs * 1000) windows.push([e.ts, e.ts + e.dur])
    }
  })
  windows.sort((a, b) => a[0] - b[0])
  const overlaps = (from, to) => windows.some(([a, b]) => from < b && to > a)
  const kept = []
  await eachEvent(file, (e) => {
    const keep =
      e.ph === 'M' ||
      isUserTiming(e) ||
      e.cat?.includes('cpu_profiler') ||
      (main !== null && e.pid === main.pid && e.ph === 'X' && overlaps(e.ts, e.ts + (e.dur ?? 0)))
    if (keep) kept.push(e)
  })
  return { traceEvents: kept }
}
