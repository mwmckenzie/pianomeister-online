// Markdown summary of a merged Playwright JSON report (CI, .github/workflows/e2e.yml): totals,
// the duration, every failed test, and every test that needed its retry with what went wrong the
// first time (CLAUDE.md, Testing, Flakes). Usage: node <this> e2e-results.json ["heading"]

import { readFileSync } from 'node:fs'

const report = JSON.parse(readFileSync(process.argv[2] ?? 'e2e-results.json', 'utf8'))
const heading = process.argv[3] ?? 'E2E (chromium + polish)'
const failed = []
const retried = []

/** The first line of what a run failed with, without terminal colours, safe in a table cell. */
function why(results) {
  const message = results.find((r) => r.error?.message)?.error.message ?? 'no message'
  const plain = message.replace(new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g'), '')
  return (plain.split('\n')[0] ?? '').slice(0, 160).replaceAll('|', '\\|').replaceAll('`', "'")
}

function walk(suite) {
  for (const spec of suite.specs ?? []) {
    for (const test of spec.tests ?? []) {
      const row = `| ${spec.title.replaceAll('|', '\\|')} | \`${spec.file}:${spec.line}\` | ${why(test.results ?? [])} |`
      if (test.status === 'flaky') retried.push(row)
      else if (test.status === 'unexpected') failed.push(row)
    }
  }
  for (const child of suite.suites ?? []) walk(child)
}
for (const suite of report.suites ?? []) walk(suite)

const table = (rows) => ['| Test | Where | First failure |', '| --- | --- | --- |', ...rows, '']
const stats = report.stats ?? {}
const minutes = ((stats.duration ?? 0) / 60_000).toFixed(1)
const lines = [
  `## ${heading}`,
  '',
  `${stats.expected ?? 0} passed · ${stats.unexpected ?? 0} failed · ${stats.flaky ?? 0} needed a retry · ` +
    `${stats.skipped ?? 0} skipped · ${minutes} min (wall clock, all shards)`,
  '',
]
if (failed.length > 0) lines.push('### Failed', '', ...table(failed))
lines.push('### Needed a retry', '')
if (retried.length > 0) lines.push(...table(retried))
else lines.push('None.', '')
console.log(lines.join('\n'))
