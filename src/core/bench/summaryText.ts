import type { AudioStats, BenchRun } from './BenchResult'
import { cellKey } from './cellKey'
import { groupCells, isNoisy } from './groupCells'
import { percentile } from './stats'
import { summarizeControls } from './summarizeControls'

const ms = (x: number | null) => (x === null ? 'n/a' : x.toFixed(1))

/** A run as short plain text (Copy summary, the command line), worst cells first. */
export function summaryText(run: BenchRun): string {
  const { device, app } = run
  const lines = [
    `${run.label} · ${run.suite} · ${run.at}`,
    `${app.version} ${app.commit}${app.dev ? ' (dev build)' : ''}`,
    `${device.gpu ?? 'GPU hidden'} (${device.gpuClass}) · ${device.viewport.join('×')} @ ${device.pixelRatio} · screen ${(1000 / device.refreshMs).toFixed(0)} Hz`,
    ...(run.notes === '' ? [] : [run.notes]),
    ...(run.flags.length === 0 ? [] : [`Flags: ${run.flags.join(', ')}`]),
    '',
    // Notes: never sounded / late, over the rounds (milestone 11 Phase 4); worst first.
    'p95 ms | median | dropped | fps | engine | HUD | GPU | calls | notes never / late | cell',
  ]
  for (const g of [...groupCells(run.cells)].sort((a, b) => b.p95 - a.p95)) {
    lines.push(
      [
        ms(g.p95),
        ms(g.median),
        `${(g.dropped * 100).toFixed(1)} %`,
        g.fps.toFixed(0),
        g.cpu.toFixed(2),
        g.hud.toFixed(2),
        ms(g.gpuMs),
        g.drawCalls.toFixed(0),
        `${g.neverSounded ?? 'n/a'} / ${g.late}`,
        g.key + (isNoisy(g) ? ' (noisy)' : ''),
      ].join(' | '),
    )
  }
  // Auto (milestone 11 Phase 3b): the probe's pick, then each cell's levels and changes.
  if (run.auto !== undefined || run.cells.some((c) => c.auto !== undefined)) {
    const probe = run.auto
    const tried = (probe?.measured ?? []).map(
      (m) => `${m.level} ${m.p90.toFixed(1)}/${m.budgetMs.toFixed(1)}`,
    )
    lines.push(
      '',
      probe === undefined
        ? 'Auto: no probe result'
        : `Auto: probed ${probe.level} (${probe.rule}) in ${probe.ms} ms${tried.length > 0 ? ` · p90/budget ${tried.join(', ')}` : ''}`,
      'level | changes | median | p90 | budget | cell',
    )
    for (const c of run.cells) {
      if (c.auto === undefined) continue
      const { levelStart, levelEnd, changes, budgetMs } = c.auto
      lines.push(
        [
          levelStart === levelEnd ? levelEnd : `${levelStart} → ${levelEnd}`,
          changes.length === 0
            ? '0'
            : `${changes.length} (${changes.map((x) => `${x.to}, ${x.reason}`).join('; ')})`,
          ms(c.frames.median),
          ms(percentile(c.intervals ?? [], 90)),
          budgetMs.toFixed(1),
          `${cellKey(c.cell)} · round ${c.cell.round}`,
        ].join(' | '),
      )
    }
  }
  const clocked = run.cells.filter((c) => c.audio.clock != null)
  if (clocked.length > 0) {
    // The audio clock (milestone 11 Phase 4): rate 1 is right; wall time lost in stalls or evenly.
    lines.push(
      '',
      'clock rate | stalls (ms, longest) | even loss ms | catch-ups | speaker rate | lag ms | underruns | notes never / late (worst ms) | cell',
    )
    for (const c of clocked) {
      const k = c.audio.clock
      if (k == null) continue
      lines.push(
        [
          k.rate.toFixed(3),
          `${k.stalls} (${k.stalledMs.toFixed(0)}, ${k.longestStallMs.toFixed(0)})`,
          k.evenLossMs.toFixed(0),
          String(k.catchUps),
          k.outputRate === null ? 'n/a' : k.outputRate.toFixed(3),
          ms(k.outputLagMs),
          k.underruns === null ? 'n/a' : `${k.underruns} (${(k.underrunMs ?? 0).toFixed(0)} ms)`,
          notesLine(c.audio),
          `${cellKey(c.cell)} · round ${c.cell.round}`,
        ].join(' | '),
      )
    }
  }
  const controlled = run.cells.filter((c) => c.controls !== undefined && c.controls.length > 0)
  for (const c of controlled) {
    lines.push(
      '',
      `Controls (${cellKey(c.cell)}): call ms median, worst | stale sound | first new note ms median, worst`,
    )
    for (const s of summarizeControls(c.controls ?? [])) {
      lines.push(
        [
          `${s.action} ×${s.count}`,
          `${s.callMedianMs.toFixed(2)}, ${s.callWorstMs.toFixed(2)}`,
          String(s.stale),
          s.firstNoteMedianMs === null
            ? 'none'
            : `${s.firstNoteMedianMs.toFixed(1)}, ${(s.firstNoteWorstMs ?? 0).toFixed(1)}`,
        ].join(' | '),
      )
    }
  }
  // Each long frame's make-up (milestone 11 Phase 4): the page's tasks, or its rendering step.
  const long = run.cells.flatMap((c) =>
    (c.longTasks?.frames ?? []).map((f) => ({
      key: `${cellKey(c.cell)} · round ${c.cell.round}`,
      f,
    })),
  )
  if (long.length > 0) {
    lines.push(
      '',
      'Long frames, ms: frame | tasks before rendering | rendering (style on) | script | blocking | cell',
    )
    for (const { key, f } of long) {
      lines.push(
        [f.ms, f.tasksMs, `${f.renderMs} (${f.styleMs})`, f.scriptMs, f.blockingMs, key].join(
          ' | ',
        ),
      )
    }
  }
  return lines.join('\n')
}

/** Never sounded / late, and how late the worst handover was. */
function notesLine(audio: AudioStats): string {
  const worst = audio.marginMin !== null && audio.marginMin < 0 ? -audio.marginMin * 1000 : 0
  return `${audio.dropped ?? 'n/a'} / ${audio.late} (${worst.toFixed(0)})`
}
