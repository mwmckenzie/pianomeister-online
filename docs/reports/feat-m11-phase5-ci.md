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

## Round 2 (2026-12-12): pushed; E2E on the runners; polish moved to Balanced; milestone 11 close-out

### Your answers

- Push, dispatch E2E twice and CI once, report shard times and the counters job's time; no PR yet.
- Counters: keep the exact comparison; the failure message names the update command.
- Polish at High only if the slowest shard is under 10 min in both runs; otherwise Balanced, run once more, and say so.
- Add a milestone 11 close-out.

### What was done

| Commit                      | What                                                                                                                                                                                                                                                                                                                                  |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `0aba23b`                   | **The counters' failure message:** "The counters moved (diff below). If on purpose, write them again and commit e2e/counters.json: UPDATE_COUNTERS=1 npx playwright test --project=counters", then the diff. Shown with one draw call changed in the baseline (it fails, with that message and a one-line diff); restored, it passes. |
| `4659e6b`                   | **polish pinned to Balanced** (High's slowest shard was 11.5 min, below). The quality-levels test starts from the pinned level's particle budget.                                                                                                                                                                                     |
| `05c2ea9`                   | **Two more tests no longer depend on the runner's speed** (below): the note-label test and the saved-look test.                                                                                                                                                                                                                       |
| `4020bd0`, then this report | Docs: polish's level in Phase 5's text; this round, the close-out, the roadmap's milestone table (M11 done).                                                                                                                                                                                                                          |

**I dispatched E2E three times, not twice:** run 1 at High failed (shard 4 over 10 min, plus a failing test), so by your rule polish went to Balanced and E2E ran again. Run A at Balanced failed too, so I stopped there: run B wasn't dispatched (below).

### E2E run 1: polish at High (`0aba23b`, run `48956309403`)

| Shard | Job time     | Tests (Playwright's own time)     | Result  |
| ----- | ------------ | --------------------------------- | ------- |
| 1     | 5.7 min      | 72 passed (4.3 min)               | green   |
| 2     | 3.8 min      | 58 passed (2.3 min)               | green   |
| 3     | 6.5 min      | 69 passed (5.1 min)               | green   |
| 4     | **11.5 min** | 59 passed, **1 failed** (9.9 min) | **red** |

259 tests: 258 passed, 1 failed (on its retry too), 0 flaky. **The slowest shard is over 10 min, so polish moved to Balanced.** Shard 4 holds most of the polish project; at High its tests draw bloom at half resolution and every fill in software.

**The failure, "note labels never blink or jump while playing (Long demo)":**

- Shown labels hid and faded out on the same frame, early in the 5 s sample (frames 1, 4, 5).
- That pair is a label placed afresh: the engine places every label afresh after a jump, by design (brief decision 114). While playing, a frame step of more than two quarter notes is a jump (`MAX_PLAY_STEP_QUARTERS`, `songClock.ts`): the engine treats it as a seek. At 132 bpm that's a frame of 0.9 s.
- **Reproduced locally:** a 1.5 s main-thread stall during the sample gives the same pair (`hid` and `faded out` on one frame); a 300 ms stall gives none.
- It didn't reproduce with CPU throttling alone (4×, 8×, 20×): DevTools' throttle slows the page's main thread, not the GPU process where SwiftShader draws. So the runner, at High, had a frame over 0.9 s.
- **Not an app bug:** a stall that long on a real device would jump the picture too, and placing labels afresh then is the seek rule. The test assumed no such stall.
- **Fix (test):** the sample records the song's position with each frame. A frame where the song moved more than two quarter notes is left out of the flip check. Fewer than 3 such frames may occur, so the check can't quietly skip most of the sample.
- **Can it still fail?** I broke the app on purpose (not committed): every label hidden for one frame in five. Both label tests fail ("w12022 hid @2", …). Restored, they pass. One frame in 97 didn't fail them, because at this frame rate the 5 s sample has only about 15 engine frames.

### Moving polish to Balanced found one more race

**"looks: apply with Undo, modified, save as new, persist, delete with Undo"** failed locally at Balanced, 3 of 3: after the reload, the look select read "Custom", not "Neon night".

- The saved look is written to IndexedDB in the background (`settingsStore.setLooks`, not awaited). The picked look's id goes to localStorage at once.
- The test reloaded straight after the select showed "Neon night". The reload came before the database write committed, so the write was lost and the picked id pointed at nothing. At High the page was slower and the write won the race.
- With a 1 s wait before the reload it passes 3 of 3.
- **Fix (test):** it reloads once the look is in the database, a wait on state (`readStore`).
- **In the app** it's a real ordering gap with a window of milliseconds: closing or reloading the tab within it loses a just-saved look. A person would rarely hit it. I didn't change `src/` (that would need full validation); question 1 below.

**Polish at Balanced, locally under `CI=1`: 22 of 22 passed** (3.7 min).

### E2E at Balanced

**Run A** (`4020bd0`, run `48960006706`):

| Shard | Job time     | Tests (Playwright's own time)     | Result  |
| ----- | ------------ | --------------------------------- | ------- |
| 1     | 4.3 min      | 72 passed (3.0 min)               | green   |
| 2     | 3.9 min      | 58 passed (2.6 min)               | green   |
| 3     | 4.9 min      | 69 passed (3.9 min)               | green   |
| 4     | **10.7 min** | 59 passed, **1 failed** (9.3 min) | **red** |

259 tests: 258 passed, 1 failed (on its retry too), 0 flaky.

- **The failure:** the same label test, now on my new bound. The runner had **4 frames** in the 5 s sample where the song moved more than two quarter notes (I allowed fewer than 3). With frames that long, the test can't check much on the runner: at Balanced, Long demo still stalls past 0.9 s several times in 5 s in software.
- **Shard 4 is still over 10 min, and the level isn't why.** Shard 4's test time by file:

  | Project  | File                                                              | Tests | Test time |
  | -------- | ----------------------------------------------------------------- | ----- | --------- |
  | polish   | visualPolish.spec.ts                                              | 22    | **401 s** |
  | chromium | welcome, shortcuts, timing, stages, shortcutsLayout, stats, smoke | 38    | 214 s     |

  **Playwright shards by file** unless a file runs in parallel, so all 22 polish tests land in one shard. They also run one after another in one worker: 6.7 min on their own. At High that shard took 9.9 min of tests; at Balanced 9.3. Neither level gets the job under 10 min with room.

**Run B:** not dispatched. Your rule ended at "Balanced, run once more", and that run failed, so the next step is yours (question 1).

### The counters job on the runner (CI run `48956311733`, `0aba23b`)

| Step                                                 | Time                                      |
| ---------------------------------------------------- | ----------------------------------------- |
| npm ci                                               | 45 s                                      |
| Playwright browsers (cache hit) and system libraries | 15 s                                      |
| Build                                                | 2 s                                       |
| **The counters test**                                | **57 s** (Playwright: "1 passed (56.0s)") |
| **The whole job**                                    | **2 min 10 s**                            |

- It runs beside `check` (1 min 57 s), so a pull request waits about 13 s longer for both.
- Deterministic: the counts equal the baseline written on Windows (software and GPU), on Linux's SwiftShader.
- Under 3 min, so it's a blocking job, as you set. The same CI run: check passed, bench passed (report only).

### Checks

- `npm run check`: passes, 1326 unit tests; lint has the 4 old warnings.
- polish (`CI=1`): 22 of 22. The label tests: shown to fail with a real blink, and to pass with a 1.5 s stall.
- `src/` is unchanged on the branch; both deliberate breaks were reverted (`git diff src/` empty) and `dist/` rebuilt.

### Where this stops

Your rule for polish (High, else Balanced) is used up: Balanced also failed, and the cause is how the polish file is sharded, not its level. Step 3 (two green E2E runs, no flaky test, slowest shard under 10 min) **isn't done.** Nothing more is pushed beyond this report.

### Known issues and questions

1. **How to get shard 4 under 10 min and the label test checkable on the runner?** My proposal, both test-only:
   - **(a) Run the polish file's tests in parallel** (`test.describe.configure({ mode: 'parallel' })` in `visualPolish.spec.ts`). Playwright then spreads its 22 tests over both workers and all four shards. Shard 4 should drop to about 4–5 min, like the others. The tests are independent (each opens its own page), so nothing should depend on order; I'd check that locally first. With this, High could come back if you prefer it; Balanced also works.
   - **(b) Run the note-label tests at Lite with CI's render overrides** (half the pixels, no anti-aliasing). They write their own settings anyway (`openWithLabels`), and labels are drawn the same at every level. Frames on the runner then stay well under 0.9 s, and the jump skip stays as a guard with its bound of fewer than 3.
   - Then two E2E runs again.
   - Which level for polish after (a): Balanced (now) or High?
2. **The saved-look write race (app):**
   - the look's database write isn't awaited before the UI says it's saved, and the picked id is written first.
   - Fix options: await the write before the select changes, or flush pending writes on `pagehide`.
   - Small; add it to the roadmap, or fix it now (a `src/` change: full validation on its commit)?
3. **High in CI:** dropped for polish so far, on time. If (a) lands, High can be tried again.

## Milestone 11 close-out (2026-12-12)

The targets from `docs/milestones/m11-performance.md` ("Targets" and "Further targets"), each against the latest measurement. No new long measurements were run for this.

**The stand-ins, as the reports used them:**

- **strong:** the PC, RTX 4090, 1600 × 900 at 120 Hz.
- **weak-cpu:** the same PC with CPU 4×. The plan says it measures main-thread cost only and is not the Weak tier (`docs/milestones/m11-plan.md`). Later reports judged the Weak frame targets on it anyway; I keep them apart below.
- **the Floor:** `--preset=floor`, no GPU (SwiftShader), CPU 4×, 1280 × 720.
- **Galaxy Tab S4:** one standard-suite run (Phase 3, round 3). It's "the floor of what we support, not a typical tablet" (roadmap).
- **Never run:** the planned `mainstream` and `weak-battery` tiers (an Iris Xe laptop on mains and on battery). The Phase 0 review item for them is still open.

| Target                                                                     | Status                                                                                    | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Strong:** 60 fps, p99 < 20 ms, all effects                               | **Met**                                                                                   | Phase 4 full validation on `d58d9b2` (`feat-m11-phase4-timing.md`, round 4): standard suite 0 of 105 cells with a dropped frame, 0 long frames; Ultra, High and Balanced at the 120 Hz screen rate (8.3 ms frames), p99 ≤ 8.6 ms (bench JSON). Auto picks High on it, 118–120 fps (`feat-m11-phase3b-auto.md`).                                                                                                                                                                                                                                 |
| **Mainstream:** 60 fps at the default quality, p95 < 17 ms                 | **Not measured**                                                                          | No Iris, UHD 620 or M1 device was ever run.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **Weak:** steady 30 fps at Auto, p95 < 34 ms, < 1 % dropped                | **Met on the PC's weak-cpu stand-in only; missed on the tablet; no Weak laptop measured** | weak-cpu, standard suite on `d58d9b2`: p95 ≤ 33.5 ms at every level, dropped ≤ 0.68 %, the seam suite's longest frame 33.7 ms (`feat-m11-phase4-timing.md`, round 4). That suite runs fixed levels: the Auto suite on weak-cpu ran before the Phase 4 seam fix, with crossfade 1.99–2.27 % at Balanced and p95 41.7 ms at Lite (`feat-m11-phase3b-auto.md`). Galaxy Tab S4 (`feat-m11-phase3-quality.md`, round 3): Lite and Minimal hold 30 at the median frame, but p95 is 50 ms, Lite dense 23.5–28.8 fps. Auto has never run on the tablet. |
| **Floor:** steady 30 fps at Minimal, 1280 × 720                            | **Missed**                                                                                | Auto suite on the Floor, Minimal: medians 33.3–58.3 ms, 17–28 fps, dense 7–8 fps on its first cell (`feat-m11-phase3b-auto.md`). Phase 4's Floor runs (Lite, `d58d9b2`): dense 6 fps, normal p95 58.5–66.9 ms. Up from Phase 0's 0.8–6 s a frame, but not 30 fps.                                                                                                                                                                                                                                                                               |
| **Floor:** UI responsive, input-to-paint < 100 ms                          | **Not measured**                                                                          | Phase 0 left it unmeasured (`feat-m11-perf-measure.md`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| **Audio:** no audible glitch or drift on any tier                          | **Met on the PC tiers only (deferred to Tablet validation)**                              | Phase 4 full validation: 100/200/500 ms stalls give 0 notes never sounded and 0 late; clock rate 0.998–1.003; 0 underruns. The Floor: 0 never / 0 late, rate 0.999–1.012 (`feat-m11-phase4-timing.md`, round 4). The controls cell's notes late by up to 5 ms (strong) and 11 ms (weak-cpu) are accepted (decision 137). On the Tab S4 the audio clock ran 5–56 % slow under a muted (silent) stream (`feat-m11-phase3-quality.md`, round 3); runs A and B are parked under "Tablet validation".                                                |
| **Start-up:** Home usable < 3 s on Weak, without samples                   | **Not measured as defined**; weak-cpu proxies are under 3 s                               | Nothing marks "Home usable": `perf:first-frame` skips Home. weak-cpu: first paint 1.3 s (`bench-fv-standard-weak`, `d58d9b2`); first frame with a song 2.2 s cold, 1.4–1.5 s warm (`feat-m11-phase4-timing.md`, step 4). Tab S4: song opened at 5.2 s, first frame 11.1 s, samples 23.4 s (`feat-m11-phase3-quality.md`).                                                                                                                                                                                                                       |
| **Start-up:** open a song from the Library < 1 s on Weak, samples excepted | **Not measured as defined**; proxies over and under                                       | No timing from a Library click exists; `pm-song` counts from navigation. weak-cpu: a returning visit has the song open at 0.61–0.66 s, a first visit 1.17–1.46 s (database set-up 0.5–0.7 s) (`feat-m11-perf-hud.md`). Tab S4: 5.2 s from navigation.                                                                                                                                                                                                                                                                                           |
| **Memory:** < 400 MB JS heap + GPU memory on Weak with long-demo           | **Met on the PC tiers only (partial count; deferred to Tablet validation)**               | weak-cpu on `d58d9b2`: heap at most 112.5 MB, render targets 157.4 MB, about 270 MB without geometry buffers (bench JSON). Phase 0: 81 MB heap, 157 MB targets (`feat-m11-perf-measure.md`). The Tab S4's heap reading is a constant 23.1 MB in every cell (a coarse browser value, not usable); its render targets 54 MB at Lite, 342 MB at Ultra.                                                                                                                                                                                             |
| **Memory:** no growth over a 30-minute listening session                   | **Not measured**                                                                          | Phase 0 left it open; nothing since.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

**What the unmeasured ones would take:**

- **Mainstream, and Weak on a real laptop:**
  - the `#/bench` page on the device (`docs/performance.md`, "Another device"), or `npm run bench:render -- --gpu --suite=standard` and `--suite=auto` there;
  - about 30 min per device per suite, plugged in and on battery;
  - the Iris Xe laptop from the plan would do for both.
- **Weak at Auto after Phase 4:** the Auto suite again on weak-cpu (about 15 min) closes the PC half; the tablet half is in Tablet validation.
- **Input-to-paint on the Floor:**
  - nothing measures it today;
  - it would need an Event Timing (`PerformanceObserver`, `event` entries with `interactionId`) recorder in the benchmark, plus a cell that clicks and presses keys while playing;
  - or a manual DevTools trace ("The Floor by hand"): a few hours to build, minutes to run.
- **Home usable:** a mark when Home's first tile is interactive, recorded by `perf:first-frame` with Home on: a small change to the script and the app's marks.
- **Song open from the Library:** a mark from the row's click to `pm-song`, in a `perf:first-frame` variant that opens the Library first.
- **30-minute growth:**
  - a soak script: a listening playlist for 30 min, reading `performance.memory`/`measureUserAgentSpecificMemory` and `renderer.info` every minute, quiet audio;
  - about an hour to write, 30 min a run, on the PC first;
  - GPU memory isn't readable from WebGL, so geometry and texture counts stand in.

**Open with Tablet validation** (roadmap): clock runs A and B, the driftMs conclusion, Auto on the tablet, the seam frame and long tasks again, two-pass sample loading (milestone 12).

**The roadmap's milestone table marks milestone 11 done** in this branch, so it reads done once Phase 5 merges.

## Round 3 (2026-12-12): polish in parallel, the label tests at Lite, two green E2E runs

### Your answers

1. Run visualPolish.spec.ts in parallel (checked for order first); run the two note-label tests at Lite with CI's render overrides, keeping the "fewer than 3 jumps" bound. Polish stays at Balanced (it draws every fill; High's details are covered by the GPU pixel cases in the fast loop).
2. Saved-look race: a roadmap item, fixed in its own PR right after Phase 5 merges.
3. Close-out accepted; roadmap additions (the Floor accepted, Device validation, the unbuilt measurements).

### What was done

| Commit      | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `20dd1c5`   | **visualPolish.spec.ts in parallel** (`test.describe.configure({ mode: 'parallel' })`). **The two note-label (blink) tests at Lite** with chromium's frame rate and CI's overrides (`LABELS_RENDER` in `e2e/pinnedQuality.ts`; `openWithLabels` takes the render settings, and the seek-labels test stays at Balanced). The jump skip and its bound (fewer than 3) are unchanged.                                                                                         |
| `5a99661`   | **Roadmap:**<br>• a milestone 11 close-out: the Floor's 30 fps target missed and accepted, with the numbers; one line for each unbuilt measurement;<br>• the item "Saved look lost on reload within milliseconds of saving": the cause, the fix options, the check of other settings writes, its test;<br>• "Tablet validation" renamed "Device validation (Galaxy Tab S4, plus a Weak/Mainstream laptop if available)", with the Weak and Mainstream measurements in it. |
| this commit | This round; the parallel-mode comment corrected (below).                                                                                                                                                                                                                                                                                                                                                                                                                  |

**Order independence, checked locally before pushing (`CI=1`):**

- the polish project with 4 workers: 22 of 22 passed, in 1.1 min (3.7 min one test after another);
- each of its 16 test locations alone in its own run (the 22 tests share 16 lines through the loops): 16 of 16 passed.

**A correction to round 2's reasoning:**

- Parallel mode didn't spread the polish tests across shards: shard 4 still has the same 60 tests. Playwright shards by file unless `fullyParallel` is on.
- What parallel mode did: the file's tests now share that shard's two workers instead of running one after another. Shard 4's test time went from 9.3 to 5.4–6.9 min.
- The code comment says so now.

### The two E2E runs (`5a99661`, polish at Balanced, label tests at Lite)

**Run 1** (`48964624169`):

| Shard | Job time    | Tests (Playwright's own time) | Result |
| ----- | ----------- | ----------------------------- | ------ |
| 1     | 5.7 min     | 72 passed (4.3 min)           | green  |
| 2     | 3.4 min     | 58 passed (2.3 min)           | green  |
| 3     | 5.6 min     | 69 passed (4.3 min)           | green  |
| 4     | **6.6 min** | 60 passed (5.4 min)           | green  |

**Run 2** (`48965334279`):

| Shard | Job time    | Tests (Playwright's own time) | Result |
| ----- | ----------- | ----------------------------- | ------ |
| 1     | 5.6 min     | 72 passed (4.1 min)           | green  |
| 2     | 4.7 min     | 58 passed (3.2 min)           | green  |
| 3     | 6.0 min     | 69 passed (4.3 min)           | green  |
| 4     | **8.5 min** | 60 passed (6.9 min)           | green  |

- **Both runs: 259 passed, 0 failed, 0 flaky** (no test needed its retry: no "retry #" line in any shard's log).
- **The slowest shard: 6.6 and 8.5 min, under 10.** Shard 4 varies by about 2 min between runs on the same commit, so the margin is real but not large: a few more tests in shard 4's files would bring it back near 10. `fullyParallel` for the functional projects would spread them across shards if it does (each test file would need the same order check).
- **Done:** two green runs, no flaky test, slowest shard under 10 min.

### Checks

- `npm run check`: passes, 1326 unit tests; lint has the 4 old warnings.
- polish under `CI=1`: 22 of 22 (4 workers), and 16 of 16 locations alone.
- No change to `src/` on the branch (`git diff dfb4496 -- src` is empty).

### Known issues and questions

1. **Shard 4's margin** (above): 8.5 min in run 2.
2. **The saved-look race:** its own fix PR right after this one merges (roadmap).
3. **Making E2E a required check:** yours, in GitHub's settings, after a few green PRs.

### Review checklist

- [ ] The two E2E runs: shard times and the 0 flaky.
- [ ] Parallel mode, and the label tests at Lite (`LABELS_RENDER`).
- [ ] The roadmap: the close-out, the saved-look item, Device validation.
- [ ] The PR's description.
