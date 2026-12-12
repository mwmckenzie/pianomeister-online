# Report: `feat/m11-phase5-ci` (milestone 11 Phase 5: CI and regression guard, scoped down)

From main at `dfb4496`. Scope: your message of 2026-12-12, after the manual E2E run on `dfb4496` (run `48949251985`: 4 shards, 259 tests, slowest shard 7.6 min, 5 failures).

## Round 1 (2026-12-12): the 5 failures, the counters, the docs; stopped before pushing

### Where this stops, and why

Step 3 (run the E2E workflow on the branch twice) needs the branch on GitHub, and you asked me to stop before pushing. So **everything local is done, and the two E2E runs and the counter job's time on the runner are not measured yet.** The branch is committed locally (5 commits), not pushed. With your go-ahead I'll push, dispatch E2E twice (and CI once, for the counters job's time), and add the numbers here as round 2.

### How the failures were reproduced

- **`CI=1` locally is already software WebGL:** headless Chromium here reports `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)`, as the runners do. So `CI=1` (headless, 2 workers, 1 retry, CI's render overrides) reproduces their renderer with no extra flags.
- **Speed:** a desktop CPU is much faster than a runner. `PW_CPU_THROTTLE=<rate>` (new, `e2e/fixtures.ts`) slows each page's main thread with DevTools' CPU throttle. Not set in CI.
- **Sound:** no run made audible sound. The functional projects run with Playwright's `--mute-audio` and get silent stand-in samples (`e2e/fixtures.ts`); nothing here opts out of either. The counters project draws stopped frames only (the capture seam), muted too.
- **First run, unchanged tests, `CI=1`:** 3 of the 5 failed as on CI (migration, quality levels, Neon test); idle and welcome passed (they need a runner's speed, below).

### The 5 failures: cause and fix

| Test                                                                              | Cause                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Test or app                            | Fix                                                                                                                                                                                                                                                                                                   |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `player.spec.ts` "settings saved by milestone 4 (v1) are migrated"                | **As you read it.** v1 stored no quality, so it migrates to today's default, Auto. Auto's details are the device's: High on a GPU (MSAA), Minimal on SwiftShader (anti-aliasing Off).                                                                                                                                                                                                                                                                                                                                                                                                       | test                                   | It checks what the migration gives, device-independently: the Quality select reads **Auto**. Auto's details are quality.spec's job (it gives the probe's result through the seam). It opts out of the seeded settings on purpose (it seeds v1), so the shared pin can't reach it.                     |
| `visualPolish.spec.ts` "quality levels set their device settings"                 | **As you read it.** The polish project had no seeded settings: Auto, so Minimal on SwiftShader (particle budget 256), High on a GPU (2048).                                                                                                                                                                                                                                                                                                                                                                                                                                                 | test                                   | The polish project is pinned to High (below). The test is unchanged.                                                                                                                                                                                                                                  |
| `visualPolish.spec.ts:203` "new playfield controls change what the highway shows" | **Your reading needs one correction.** The failing assertion was line 214, `expect(stripes).not.toEqual(neon)`: the frame after **Diagonal stripes** equalled the one after Neon (the CI frame, decoded, is 900 px wide: taken with the sidebar open). Neon draws at every level: measured on SwiftShader, Neon changes 3,700–4,100 px along the now line (rows 615–627 of 720) at Minimal, Lite and High. At Minimal, though, every fill is drawn as Solid or Gradient (decision 136, `fallbackFill`: `stripes → solid`), so Diagonal stripes looks the same as the default Solid sustain. | test (Minimal's fallback, as designed) | The polish project is pinned to High. The test is unchanged.                                                                                                                                                                                                                                          |
| `idle.spec.ts:144` "playing on after a rest…"                                     | **As you read it.** The last check (`hud-bar` still the bar from before the rest) ran after playback had resumed and after the other checks; on a slow runner the song moved on meanwhile (here at 8×: bar 1 → bar 9).                                                                                                                                                                                                                                                                                                                                                                      | test                                   | The song's position is read in the same task as the resume and its 20 frames (`pianomeisterTiming.position()`), and the check is that it moved no further than the time since the click (`played < wall + 0.05 s`). Playing the 4 s rest would add 4 s. No check depends on how long the others take. |
| `welcome.spec.ts` "the scene behind Welcome is frozen… the loop again on Resume"  | Diagnosed: **not an app bug.** Resume only routes back to the paused player. The engine is unfrozen and draws until the scene is at rest, then stops, as a paused scene should (decision 119). How many frames fit before rest depends on the speed: measured after Resume, at CPU 1× **+13** frames (then none), 4× **+9**, 8× **+5**, exactly the runner's +5. The loop does restart; "more than 5 frames while paused" was a speed assumption.                                                                                                                                           | test                                   | After Resume: at least one frame (the loop runs again), then **Play** and more than 20 frames (it draws every frame while playing), then pause. Both are about the loop, not the device's speed.                                                                                                      |

**Each fixed test shown to fail without its fix and to pass with it, under `CI=1`:**

| Test               | Without the fix                                                                                         | With it                          |
| ------------------ | ------------------------------------------------------------------------------------------------------- | -------------------------------- |
| migration (v1)     | fails (`CI=1`, run 1: anti-aliasing Off, not MSAA)                                                      | passes                           |
| quality levels     | fails (`CI=1`, run 1: 256, not 2048)                                                                    | passes                           |
| playfield controls | fails (`CI=1`, run 1: stripes frame = Neon frame)                                                       | passes                           |
| idle, after a rest | `PW_CPU_THROTTLE=8`, 3 runs: **fails 2 of 3** (bar 1 → 9)                                               | same, 3 runs: passes 3 of 3      |
| welcome, Resume    | `PW_CPU_THROTTLE=12`, 3 runs: **fails 3 of 3** (+9, +10 frames, needed > 10); at 20×: fails 3 of 3 (+8) | same, 3 runs each: passes 3 of 3 |

The old versions ran from `HEAD` copies beside the fixed ones in the same run (removed afterwards).

### The quality pin: which levels, and why

`e2e/pinnedQuality.ts`, used by the seeded settings (`playwright.config.ts`) and by every functional helper that writes stored settings of its own:

- **chromium: Lite**, exactly as before. This seed is unchanged; it's only moved into the shared file. Lite has been this project's level since milestone 9 (stored as the old Off, which v14 migrates): no bloom and a small particle pool, so parallel headless runs don't time out in software. CI also halves the pixels and turns anti-aliasing off. I kept its v6 form on purpose: moving it to the current version would change values the v6→v15 migrations add to every seeded test (for example `handCages.style: 'byBar'`).
- **polish: High** (new). It's the project that checks the looks, so it should draw them in full: every fill, bloom, shader detail. Lite and Minimal draw fallbacks, which is exactly what broke the Neon test. High is also what its tests were written against: Auto's level on a desktop GPU.
- **Seeds that replaced the pin**, now merged with it: visualPolish's `seed()` (v6, High as the old Medium) and `openWithLabels` (current version), and idle's particles look (chromium's Lite). A seed's own render keys still win (two polish tests choose Ultra and Balanced themselves).
- **Not pinned, on purpose:** the two migration tests (they seed old versions and check what they get), quality.spec's Auto tests (they choose Auto and give the probe's result), homeOnNewSession and cagesPixels (they pin Lite themselves).

### Exact counters in CI (step 5)

**The counter stage wasn't deterministic: a race in the test.**

- It counted Canon and long-demo right after the page opened, at Lite and High. Rolling cages (the default style) are planned in the hands worker. A count taken before the plan arrived lacked the cages: **Canon at High, 5,601 instances and 48 draw calls, or 6,151 and 52**.
- The GPU happened to count before the plan 3 of 3 times; software WebGL did 1 of 4 times.
- **Fix:** the test waits for the cages, as the pixel cases already did (`openWithCages`, shared with `openCanonViewed`).
- **After the fix:** 4 runs on software WebGL (`CI=1`) and 2 on the GPU gave byte-identical counter lines (16 positions). **The counts don't depend on the device.**

**So it's now a gate:**

- The test compares the counts with a stored baseline, `e2e/counters.json`, exactly (it still checks that culling at least halves the triangles).
- `UPDATE_COUNTERS=1 npx playwright test --project=counters` writes the baseline again.
- **Shown to fail:** with one draw call changed in the baseline it fails ("the counters moved…", with the diff); restored, it passes.
- **The CI job:** a new `counters` project (software WebGL: SwiftShader flags, headless, 640 × 360) and a `counters` job in `ci.yml`. It runs on every PR, blocks on failure, has no retry (a pass on a retry would hide a race like this one) and a 10-minute bound.
- **Locally:** about 25 s for the test (35 s with Playwright's start-up). On the runner it's not measured yet (round 2); I expect a minute or two with setup (npm ci, cached Chromium, build).
- The fast loop is unchanged: the same test runs in the `pixels` project on the GPU, now against the baseline too.

### Workflows

- **`e2e.yml`:** back on `pull_request` (branches: main), and `workflow_dispatch` is kept. Repository settings are unchanged: it isn't a required check.
- **`ci.yml`:**
  - the `counters` job (above);
  - `workflow_dispatch`, so a job can be timed on a branch before its pull request;
  - the bench job stays report only (`continue-on-error`), with its comment saying why.

### Docs

- **`docs/milestones/m11-performance.md`, Phase 5**, rewritten as scoped:
  - e2e on PRs, pinned levels;
  - frame-time gating dropped (software WebGL on shared runners is too noisy and doesn't measure GPU-bound cost; the fast loop on real hardware is the guard);
  - the counters gate instead;
  - the CLAUDE.md section.
- **`docs/roadmap.md`,** "Phase 5: Make CI e2e workable": before, the 2026-12-12 run, and what Phase 5 does.
- **`docs/performance.md`:** the counters must equal `e2e/counters.json`, and how to update it.
- **CLAUDE.md, "Performance work":**
  - run the benchmark before and after any renderer change;
  - every new visual feature needs a fallback at each quality level;
  - the budgets (the four tiers, plus no long task over 50 ms apart from GC and no note dropped or late under a 500 ms stall);
  - CI guards counts, not frame times.
- **CLAUDE.md, Testing:** reproduce a CI-only failure with `CI=1 PW_CPU_THROTTLE=8`.

### Decisions not in the instructions

1. **Two pinned levels, not one** (chromium Lite, polish High), for the reasons above.
2. **The migration test checks "Auto"** instead of a device-derived anti-aliasing value: the shared seed can't reach a test that seeds v1 itself.
3. **The Neon test's cause is the stripes step, not Neon.** No app change: Minimal draws stripes as Solid by design.
4. **The counters baseline** (`e2e/counters.json`) and the exact comparison: without them a CI job would only check "culling halves the triangles", which isn't "exact counters". The fast loop's test checks it too, so a deliberate count change now writes the file again.
5. **`PW_CPU_THROTTLE`** in the fixtures, to reproduce runner speed locally.
6. **`workflow_dispatch` on `ci.yml`.**
7. No change to `src/`, so no full validation (as you said).

### Checks

- `npm run check`: passes, **1326 unit tests** in 191 files; lint has 0 errors and the 4 old warnings in `e2e/culling.spec.ts`.
- The four touched specs under `CI=1` (chromium + polish projects: visualPolish, idle, welcome, player): **59 passed, 0 failed** (5.5 min).
- `npm run test:e2e:affected` (chromium + polish; tags `@smoke @player @playlists @looks @welcome`): **111 passed, 0 failed** (3.6 min). Idle and welcome again on the committed code: 14 passed.
- Counters project: passes on software WebGL (`CI=1`) and on the GPU (`pixels` project), against the same baseline.
- **Not run yet:** the two E2E workflow runs and the counters job on the runner (they need the push).

### Known issues and questions

1. **Push for the runs?** The E2E runs and the counter job's time need the branch on GitHub (above).
2. **Polish at High in software:** its tests now draw bloom and every fill on the runner. Locally under `CI=1` the slowest polish tests are the "every control in a section" ones (13–45 s, at their own Ultra seed, as before). The shard times in round 2 will show whether High costs too much there; Balanced would be the fallback.
3. **The counters baseline** makes a deliberate count change a two-step change (update and commit `e2e/counters.json`). Fine with you, or should CI check only the inequalities?

### Review checklist

- [ ] The five causes, especially the Neon test's (stripes at Minimal) and the welcome diagnosis (rest after Resume).
- [ ] The pinned levels (chromium Lite, polish High) and the seeds that now use them.
- [ ] The counters race and its fix; `e2e/counters.json`; the `counters` job.
- [ ] `e2e.yml` on pull requests; `ci.yml`'s new job and `workflow_dispatch`.
- [ ] Phase 5 in `m11-performance.md`, the roadmap item, CLAUDE.md's additions.
- [ ] Question 1 (push and run).
