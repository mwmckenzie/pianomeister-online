# Report: `fix/m12-song-test-timeouts`

## Round 1 (2026-12-13): the deploy of #60 failed on two test timeouts

### What happened

- **The deploy failed:** #60 (milestone 12) merged as `95caa60`, and its GitHub Pages deploy failed in the build's unit tests, so the site still runs the version before milestone 12.
- **The two tests:** each looped over every bundled song and fixture inside one test with a 30 s limit:
  - `planRollingCages.spec.ts` (the simplified cages' invariants);
  - `rollingCageQuads.spec.ts` (the cage quads' faults).
- **With milestone 12's 45 songs:** the first took about 16 s on this PC, and the deploy runner timed both out.
- **#60's own `check` job passed** with the same tests, so they were close to the limit there too.

### The fix

- **Each test runs once per file** (`it.each`, 56 files), each with its own 30 s limit. The longest single song takes about 2.5 s here.
- **"Finds every bundled song and fixture"** keeps the old guard that the folders aren't empty.
- **The assertions are unchanged.** The tests count 1,577 now, up from 1,465, since each file is a test of its own.
- **Milestone:** `fix(m12)`, since milestone 12's songs made the loops too long (rule 3). The roadmap isn't touched (rule 5).

### Checks

- `npm run check`: passes, 1,577 unit tests in 200 files. The 4 lint warnings are the older ones in `e2e/culling.spec.ts`.
- **CI on this PR, then the deploy after merge:** to be confirmed on the PR.

### Review checklist

- [ ] The deploy of the merge commit goes green, and the site shows the 45 songs.
