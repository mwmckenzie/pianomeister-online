// CI's first job (.github/workflows/ci.yml, e2e.yml): did anything outside the docs change?
// Prints `code=true|false` and `docs=true|false` for $GITHUB_OUTPUT, and with --markdown the
// changed Markdown files that still exist, one per line (the docs job checks them).
//
//   node scripts/ci-changes.mjs <base> [head]         head defaults to HEAD
//   node scripts/ci-changes.mjs --markdown <base> [head]
//
// No base (a run by hand, a push): code=true, so everything runs.

import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

/** Where code lives: a Markdown file in one of these still counts as code. */
const CODE_DIRS = ['public/', 'src/', 'e2e/', 'scripts/', 'test-fixtures/', '.github/']

/** Docs: anything under docs/, any Markdown file, the licence; never inside a code folder. */
export function isDocs(path) {
  if (CODE_DIRS.some((dir) => path.startsWith(dir))) return false
  return path.startsWith('docs/') || path.endsWith('.md') || /^LICENSE(\.|$)/.test(path)
}

// Run as a script (imported, it only lends isDocs).
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main()

function main() {
  const args = process.argv.slice(2)
  const markdown = args[0] === '--markdown'
  const [base, head = 'HEAD'] = markdown ? args.slice(1) : args

  if (!base) {
    if (!markdown) console.log('code=true\ndocs=false')
    return
  }

  const files = execFileSync('git', ['diff', '--name-only', base, head], { encoding: 'utf8' })
    .split('\n')
    .filter((f) => f !== '')

  if (markdown) {
    for (const f of files) if (f.endsWith('.md') && isDocs(f) && existsSync(f)) console.log(f)
  } else {
    const code = files.some((f) => !isDocs(f))
    console.log(`code=${code}\ndocs=${!code && files.length > 0}`)
    console.error(`${files.length} changed: ${code ? 'code' : 'docs only'}`)
  }
}
