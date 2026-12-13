// The touch audit's matrix (milestone 13): reads test-results/audit/<project>/*.json, written by
// e2e/touchAudit.spec.ts in the range projects, and prints one Markdown table, a row per state and
// a column per size. Usage: node scripts/touch-audit-matrix.mjs > matrix.md
//
// A cell: "✗" a step's tap failed; "N cut" controls covered or cut off with no way to scroll to
// them; "N zone" UI crossing the protected zone; "a/b small" of b reachable controls, a under the
// minimum by their own box (the sweep counts enlarged hit areas, this doesn't); "edge" something cut
// by the screen's edge; "n/a" the state doesn't exist at that size by design.
import { existsSync, readdirSync, readFileSync } from 'node:fs'

const ROOT = 'test-results/audit'
if (!existsSync(ROOT)) {
  console.error(`No ${ROOT}: run the audit first (npx playwright test --project=range-… -g audit).`)
  process.exit(1)
}
const projects = readdirSync(ROOT).sort()
const rows = new Map()
for (const project of projects) {
  for (const file of readdirSync(`${ROOT}/${project}`).filter((f) => f.endsWith('.json'))) {
    const m = JSON.parse(readFileSync(`${ROOT}/${project}/${file}`, 'utf8'))
    const state = file.replace('.json', '')
    if (!rows.has(state)) rows.set(state, {})
    if (m.notHere !== undefined) {
      rows.get(state)[project] = 'n/a'
      continue
    }
    const controls = m.controls ?? []
    const cut = controls.filter((c) => ['unreachable', 'covered', 'partly-off'].includes(c.reach))
    const ok = controls.filter((c) => c.reach === 'ok')
    const small = ok.filter((c) => c.small).length
    const zone = new Set(m.inZone ?? []).size
    const parts = [
      m.blocked ? '✗' : '',
      cut.length ? `${cut.length} cut` : '',
      zone ? `${zone} zone` : '',
      `${small}/${ok.length} small`,
      (m.offenders ?? []).length ? 'edge' : '',
    ].filter(Boolean)
    if (!rows.has(state)) rows.set(state, {})
    rows.get(state)[project] = parts.join(', ')
  }
}
console.log(`| State | ${projects.join(' | ')} |`)
console.log(`| --- |${' --- |'.repeat(projects.length)}`)
const order = (s) => (s.startsWith('s') ? 100 : 0) + Number.parseInt(s.replace(/^\D+/, ''), 10)
for (const state of [...rows.keys()].sort((a, b) => order(a) - order(b))) {
  console.log(`| ${state} | ${projects.map((p) => rows.get(state)[p] ?? '').join(' | ')} |`)
}
