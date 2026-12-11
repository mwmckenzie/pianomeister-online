# Report: `feat/m11-phase3b-auto` (milestone 11 Phase 3b: Auto)

Plan: `docs/milestones/m11-phase3b-plan.md` (approved, with answers 1–5). Spec: `docs/milestones/m11-phase3.md`, "Auto (3b)". Mockup: `QGQuality`, the Auto states.

## Round 1, 2026-12-11: built in the plan's order; stopped before full validation

**Branch base:** #51 (the clock) was still open when I started: `gh pr view 51` showed it OPEN, not merged. So this branch sits on `feat/m11-phase4-clock`, and I'll rebase it onto main once #51 merges. Nothing is pushed.

### What was done

| Commit               | What                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cb638c8`            | **Core** (`src/core/quality`, unit-tested) and **settings v15**:<br>• **Core:** the probe's start rules and verdict, the probe record, the budget, `autoRender` (a step moves only the details the probed level set), the label and line under Quality, and the governor.<br>• **Settings:** Quality gains Auto (the desktop default; tablets keep Lite) and `render.autoStepDown`; v15 moves a stored High with untouched details to Auto.  |
| `e220732`            | **Engine:**<br>• `onInterval` (frames for the governor);<br>• `compiled()` (programs built in the background);<br>• `timedStep()` (a capture frame that waits for the GPU);<br>• `dispose(true)` (gives the WebGL context back).                                                                                                                                                                                                             |
| `c49569c`            | **The player** (`useAutoQuality`, `qualityStore`, `runProbe`):<br>• the engine draws at Auto's current level;<br>• the governor hears the engine's frames and the transport's safe points;<br>• the probe runs at the first stopped, idle second, in an engine of its own on an off-screen canvas, and stops when playback starts;<br>• the note shows at the first step down of a session;<br>• the stored details follow the probed level. |
| `48c7c64`            | **The Device tab:**<br>• Auto in the select, with "Auto · Balanced on this device", or "Lite for now" in the warning colour with its reason line;<br>• the switch after Frame rate, only with Auto;<br>• Run the check again;<br>• "changed" and reset read the details against the probed level.<br>Test seams under `?stats=1`; e2e.                                                                                                       |
| `ec2b010`, `989cb58` | **The `auto` benchmark suite** (`--suite=auto`, "Auto (probe and governor)" on the page):<br>• the probe as the app runs it, with the player at rest;<br>• then about 90 s at Auto: dense, Canon, a loop, a pause, a crossfade seam, dense again;<br>• per cell, the level before and after, the changes, and the frames against the budget.                                                                                                 |
| `9d2447d`            | The Device tab next to the mockup (three images).                                                                                                                                                                                                                                                                                                                                                                                            |
| this commit          | Brief 110 and 136; the plan's answers; this report.                                                                                                                                                                                                                                                                                                                                                                                          |

### Decisions not in the plan

1. **The governor's rules, made exact by the tests.**
   - **Stutter time:** a burst shorter than the 3 s window keeps the window's p90 up for up to 2.7 s after it ends, so a 0.6 s burst would have stepped down. So only the time of frames that missed counts towards the 3 s, and only while the window is over budget.
   - **One change per play:**
     - a step down at most once per play;
     - a step up only between plays (stopped, ended, another song), never at a pause, and never after a play that stepped down;
     - a pause is a safe point for stepping down only.

     Without these, a noisy series stepped down mid-song and up at the next pause, two changes in one song. 20 seeded noisy runs now show at most one change per song.
2. **Under Auto, "changed" and reset read the details against the probed level.**
   - Before, every DETAIL row showed its reset icon as changed: their defaults are High's, the stored values the probed level's.
   - Now, resetting a detail gives the probed level's value.
3. **The note** uses the toast with an action ("Device settings"), shown for 6 s, as long as an Undo toast.
4. **"Run the check again" while playing** waits for the next stopped, idle second.
5. **A probe never overwrites a result set while it ran** (another check, a test seam). Found when the visual project's real GPU probe overwrote the seam's level.
6. **The benchmark file version stays 1:** `auto` (the run) and `auto` (a cell) are optional.

### The Device tab next to the mockup

`docs/design/m11-phase3/auto-on-this-device-vs-mockup.png`, `auto-for-now-vs-mockup.png` and `auto-menu-vs-mockup.png`:

- the mockup's three panels, cut from `QGQuality.dc.html` at their own 421 × 960 (web fonts blocked, so system fonts);
- the build's sidebar at its own 380 × 1050;
- each pair in the same state.

Every difference I see:

1. **The switch row:** the build's label runs full width and the checkbox sits on the line under it (the app's row for a long label). In the mockup the label wraps beside the checkbox (question 2).
2. **The reason line** after a step down uses the level's own line: "soft glow instead of bloom, simpler fills and heads, 30 fps". The mockup says "soft glow instead of bloom, simple fills, 30 fps" (question 3).
3. **Reset icons** next to every row are the app's standard; the mockup has none on Quality, Frame rate or the switch.
4. **No divider lines** under the links or between DETAIL and RESOLUTION; the mockup has them. As in 3a.
5. **DETAIL and RESOLUTION** keep all their rows and the render readout; the mockup shows three rows. As in 3a.
6. **Accent:** the app's blue against the mockup's purple. As in 3a.
7. **The open list** is as wide as the select, not the panel. As in 3a, difference 3.
8. **"Balanced on this device"** is in the app's secondary text colour (`--text-2`); the mockup's is #C9D2E8, very close.

Same in both: the select's text and states, the line under it, Frame rate, the switch's text, and where "Motion settings…" and "Run the check again" sit.

### The `auto` suite on strong and weak-cpu

All runs at 120 Hz, with the quiet audio default, on builds of `ec2b010` + the probe-order fix (committed as `989cb58`). These are review runs: full validation follows on a clean build.

| Run        | Probe: pick, p90 / budget, time | Changes | Cells (6): fps, p95, p99, dropped                                                                                    |
| ---------- | ------------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------- |
| strong 1   | **High**, 7.1 / 16.7 ms, 1.9 s  | 0       | 117–120 fps; p95 8.4–8.5; p99 8.5–16.7; crossfade 0.21 % dropped (one 52 ms long task, the seam frame), the rest 0 % |
| strong 2   | **High**, 5.6 / 16.7 ms, 1.6 s  | 0       | 119.5–120 fps; p95 8.4; p99 8.5; 0 %                                                                                 |
| weak-cpu 1 | **High**, 15.0 / 16.7 ms, 3.3 s | 0       | 110–120 fps; p95 8.4–16.6; p99 8.5–16.7; crossfade 0.23 %, dense 0.04 %                                              |
| weak-cpu 2 | **High**, 14.9 / 16.7 ms, 3.4 s | 0       | 109–120 fps; p95 8.4–16.7; p99 8.5–16.8; crossfade 0.23 %                                                            |

- **The targets:**
  - **strong** (60 fps, p99 < 20 ms): met in every cell.
  - **weak** (30 fps or better, p95 < 34 ms, < 1 % dropped): met in every cell.
- **Stability:** no changes, so no flapping.
- **The crossfade cell** is the worst on both tiers: the known seam frame (roadmap).

**The governor in the real app**, outside the benchmark: the probe's result was set to High with the seam, then the player ran at CPU 30× (frames of 145–190 ms).

- It held High while playing, without stepping mid-phrase.
- At the pause it stepped down once, to Balanced, and the note showed once.
- At CPU 10× nothing stepped: the real frames stayed within budget.

**The auto suite at CPU 10×** (not a tier, a stress check):

- **The probe:** tried High at 27.3 and Balanced at 23.8 against 16.7, and picked Lite at 20.3 against 33.3, in 10 s.
- **Playing:** Lite held 30 fps (p90 33.4) with no changes.

**Something to know about the probe:**

- **It's conservative.** Each timed frame waits for the GPU (a one-pixel read), so CPU and GPU time add, where real frames overlap them.
- **Near the budget, that shows.** A one-off run at CPU 4× outside the suite picked Lite (Balanced 16.9 against 16.67), while both suite runs picked High (14.9–15.0).
- **Question 1** asks whether to keep it.

Files: `test-results/bench/bench-auto-strong-1/2.json`, `bench-auto-weak-cpu-1/2.json`, `bench-auto-stress-cpu10.json`.

### Checks

- `npm run check`: passes, 1269 unit tests (1235 at 3a's end).
- `npm run test:e2e:affected` (chromium 135, polish 22): **157 passed, 0 failed**, 3.8 min.
- **The fast loop** (`perf:fast`):
  - engine unit tests: 165;
  - counters and GPU pixels: 15 passed;
  - exact on software WebGL: 2 passed;
  - smoke benchmark: strong and weak-cpu at 120 fps, the audio clock at 1.000.
- **e2e for Auto** (`e2e/quality.spec.ts`):
  - the select's states;
  - the details at the probed level;
  - the switch and Run the check again, only with Auto;
  - a step down drawn by the engine: the readout loses its bloom;
  - the note once per session;
  - its action opening the Device tab.
- **Shown to fail with the bug back in:** with the watch that hands a step to the engine removed, the test fails ("bloom 225 × 180" still drawn). An edit of mine had dropped that watch from one commit; the failing check caught it, and the commit was amended before going on.

### Questions

1. **The probe's measure:**
   - **As it is:** every frame waits for the GPU, which is conservative.
   - **Or time groups of 4 frames:** one GPU wait per group, so CPU and GPU overlap as in real playing.

   I'd **keep it as approved for now**. The tiers land well, and a cautious pick only costs bloom; the governor never steps up above it. But tell me if you want the pipelined measure.

2. **The switch row:** keep the app's layout (checkbox under a long label), or let a long label wrap beside its checkbox as in the mockup? The second changes every long-label switch row in the app.
3. **The reason line:** keep the level's own words ("simpler fills and heads"), or the mockup's shorter "simple fills"?

### Next (after your review)

Full validation once, on a clean build of the exact commit, recorded:

- the long pixel cases;
- the Floor twice;
- the standard suite on strong and weak-cpu;
- the `auto` suite on strong, weak-cpu and the Floor, twice each;
- cold start.

Then I stop for your approval before pushing.

### Review checklist

- [ ] The three Device-tab comparisons and differences 1–8.
- [ ] The `auto` suite on strong and weak-cpu.
- [ ] The governor's exact rules (decision 1).
- [ ] Questions 1–3.

## Round 2 (2026-12-11): the probe in groups of 4

### Your answers

1. **The probe's measure:** groups of 4 frames, one GPU wait per group. Done.
2. **The switch row:** the app's layout stays.
3. **The reason line:** the level's own words stay.

### What changed

- `Engine.timedSteps(ticks, dt)` (it replaces `timedStep`):
  - draws the frames back to back, then waits for the GPU once (the one-pixel read);
  - returns the mean time per frame.
- `runProbe`:
  - the 5 warm-up frames are one group of their own;
  - then groups of 4, up to the same cap of 150 frames or 2 s (the last group is cut to fit);
  - the p90 is over the groups' mean frame times (about 37 groups).
- `docs/brief.md` decision 110: the probe's line says how it times.

### The `auto` suite: the grouped measure

The same settings as round 1: 120 Hz, quiet audio, a production build of the working tree.

| Run                                   | Probe: pick, p90 / budget        | Cells: fps, dropped                                                                     |
| ------------------------------------- | -------------------------------- | --------------------------------------------------------------------------------------- |
| strong 1                              | **High**, 9.9 / 16.7             | 106–119 fps; crossfade 0.22 %, the rest 0 %                                             |
| strong 2                              | **High**, 8.7 / 16.7             | 117–119 fps; crossfade 0.21 %, the rest 0 %                                             |
| weak-cpu 1                            | **High**, 14.5 / 16.7            | 80–104 fps; **crossfade 4.40 %**; dense 0.33 / 0.55 %; the rest ≤ 0.10 %                |
| weak-cpu 2                            | **High**, 14.5 / 16.7            | 83–104 fps; **crossfade 4.82 %**; dense 0.59 / 0.70 %; the rest ≤ 0.11 %                |
| weak-cpu, **control** (round 1's measure, `052cfcd`) | **Balanced** (High 16.7 > 16.67; Balanced 13.8) | 94–120 fps; crossfade 0.70 %; dense 0.04 / 0.27 %; the rest 0 % |

(A third weak-cpu run, 12.3 / 16.7, also picked High; its cells were overwritten by run 2's.)

What it shows:

- **The PC is slower today than in round 1.** Round 1's measure gave High 15.0 then and 16.7 now, so the weak-cpu tier sits right at the budget.
- **On strong, nothing changes:** High either way.
- **On weak-cpu, the grouped measure picks High where round 1's picks Balanced.**
  - At High, weak-cpu **misses the weak target in the crossfade cell**: 4.4–4.8 % dropped against < 1 %. Dense comes close (0.33–0.70 %).
  - At Balanced (the control), every cell meets it.
- **The governor doesn't step down there.** The playing p90 stays near 16.7 ms, under its 1.25 × budget line (20.8 ms), so the drops stay.

So the grouped measure does what it was meant to (it reads lower, by about 1–4 ms on these runs), and at the edge that is enough to pick a level that misses the weak target.

### Checks

- `npm run check`: passes, 1269 unit tests. The 4 lint warnings are in `e2e/culling.spec.ts` and were already there.
- e2e and the fast loop: not run this round. They come after the question below.

### Question

4. **The probe at the edge:**
   - **(a) Back to a wait per frame** (round 1's measure): the conservative pick, and every weak-cpu cell meets the target.
   - **(b) Groups of 4 with a margin:** keep a level only if its p90 is under, say, 85 % of the budget. On today's runs (p90 14.5, 14.5 and 12.3 against a line of 14.2) that would be Balanced on 2 of 3 weak-cpu runs and High on the third, so it still flips at the edge, only at a different line.
   - **(c) Groups of 4 as they are:** accept the crossfade drops at High on weak-cpu. The crossfade seam is a known issue on the roadmap.

   I recommend **(a)**: at the edge it picks the level that meets the target, and the cost is bloom.

### Review checklist

- [ ] The weak-cpu runs against the control.
- [ ] Question 4.

## Round 3 (2026-12-11): a wait per frame again; full validation

### Your answer to question 4

**(a):** back to a GPU wait after every frame.

- `1c1bc7f` reverts `a2a1c82`: the code and decision 110's wording are as at `052cfcd`.
- `045127b` adds the roadmap item "Governor: step down on sustained dropped frames, then the grouped probe", with round 2's numbers (Other ideas).

### Checks

- `npm run check`: passes, 1269 unit tests. The 4 lint warnings are the ones already in `e2e/culling.spec.ts`.
- `npm run test:e2e:affected` (chromium + polish): **157 passed, 0 failed**, 4.0 min.
- **The fast loop** (`perf:fast`):
  - engine unit tests: 165 passed;
  - exact on software WebGL: 2 passed;
  - smoke strong: ok, 112–120 fps;
  - smoke weak-cpu: ok, 99–120 fps, the audio clock at 0.998–1.000;
  - counters and GPU pixels: **14 passed, 1 failed**.
    - The failing test's name and numbers are lost: the next stage's run overwrote Playwright's last-failed list.
    - Run again at once, the project gave **15 passed**, and the long cases below passed too.
    - The code is the same as `052cfcd`'s, which passed this stage in round 1, so I read it as GPU pixel noise. Name it if it shows up again.

### Full validation, on a clean build of `045127b`

- **The build:** `npm run build` on a clean tree at **`045127b`**: 578 files, and the SHA-256 of the sorted file hashes is `cac96241…a017`.
  - The benchmark scripts build their own copy from the same clean tree, and every result file records `045127b`.
  - Later commits are this report only.

| Run | Result |
| --- | --- |
| Long pixel cases (`PERF_FULL=1`, pixels + exact) | **32 passed, 1 skipped** (8.1 min). The skipped one is the known Classic GPU case (`fixme`). Every software-WebGL case was 0 px. |
| Floor (`--preset=floor`, Lite, median ms, two runs) | idle 58.4, 58.2; normal 50.0, 66.6; dense **166.7, 175.0**. 3a's were 58.3 / 58.4, 66.6 / 58.4 and 183.4 / 183.3. |
| Standard suite, strong (120 Hz) | **102 of 105** cells without a dropped frame. The 3 are Study's crossfade at Ultra, High and Balanced, 0.1–0.2 % each, longest 33–42 ms (the seam frame). |
| Standard suite, weak-cpu (CPU 4×, 120 Hz) | **97 of 105**, 3a's was 92. The 8, each 0.1–0.7 % of frames:<br>• Study's crossfade at all 5 levels (the seam frame, 75–83 ms);<br>• Study Lite normal (0.7 %, longest 50 ms);<br>• Crystal Balanced dense and Classic High normal (0.2–0.3 %, 33 ms). |
| `auto`, strong ×2 | Probe **High** both times (p90 11.5 and 13.7 / 16.7 ms, 2.8–2.9 s). 118–120 fps; crossfade 0.21 %, dense ≤ 0.04 %, the rest 0 %. No changes. **The target is met.** |
| `auto`, weak-cpu ×2, + a third | Run 1: High 18.9, then **Balanced** 11.5 (6.4 s). Run 2: High 23.5, Balanced 20.4, then **Lite** 11.1 / 33.3 (9.4 s). Run 3: High 24.5, then **Balanced** 11.3. Cells and changes are below the table. |
| `auto`, the Floor ×2 | **Minimal without probing** (software renderer), both runs. Medians 33.3–58.3 ms; 17–28 fps, except dense at 7–8 fps on its first cell (p95 0.8–0.9 s). No changes: Minimal is the floor. |
| Cold start (`perf:first-frame`, CPU 4×, medians of 3) | Cold first frame **3082 ms** (910 ms after the song); warm 2588 ms (168 ms after). 3a's was 2399 / 848 and 1649 / 122. See below. |

**The `auto` suite on weak-cpu:**

- **The probe flips between Balanced and Lite.** High read 18.9–24.5 ms in these runs, against 14.9–16.7 earlier today and in round 1. So the PC was slower during this part. That is the conservative measure doing its job.
- **At Lite** (run 2), 28.8–30 fps, dropped ≤ 0.87 %. Every cell meets the weak target, except crossfade's p95 of 41.7 ms against < 34.
- **At Balanced** (runs 1 and 3), 94–118 fps. Every cell is under 1 % dropped except **crossfade: 2.27 % and 1.99 %**. Each has one long task of 113–127 ms (`Worker.onmessage`, then the frame: the seam) and more missed frames around it.
- **For comparison:** the standard suite's Study Balanced crossfade on weak-cpu was 0.2 %, run just before, and round 2's control was 0.70 %.
- **What I read from this:** the crossfade cell is the seam on the roadmap, made worse on a busier PC. It isn't Auto's pick: at Balanced and High alike, the other cells meet the target.
- **The governor made no changes in any run.** The 3 s window's p90 never passed 1.25 × the budget. The roadmap item from round 2 covers this case.

**Cold start: today's machine, and perhaps a little of the branch.** All four runs below are on fresh builds, alternating:

| Build | Cold first frame (after the song) | Warm first frame (after the song) |
| --- | --- | --- |
| main `c20832f` | 3234 (936) | 2166 (188) |
| branch `045127b` | 3546 (995) | 2315 (183) |
| main `c20832f` | 3430 (959) | 2223 (182) |
| branch `045127b` | 3413 (934) | 2481 (173) |

- **Main is just as far above 3a's numbers today**, so most of the rise is the machine.
- **Cold, the branch is 20 ms earlier to 310 ms later than main; warm, 90–260 ms later.** That is within today's spread, but warm is on the slow side every time.
- **The time after the song is the same,** so it isn't drawing. It's the time to the song, where the probe could be starting during the player's first idle second on a fresh profile.
- **Question 5** asks whether to look at this before the PR.

Files: `test-results/bench/bench-fv-*.json`; the pixel and cold-start logs from the run were kept outside the repo.

### Questions

5. **Cold start:** look at whether the probe overlaps the first song's load before the PR, for example by delaying it until a song has drawn its first frame? Or record it as a roadmap item and push as it is? I'd **push as it is** and measure it once more with the tablet runs: the difference is within today's noise.

### Review checklist

- [ ] Full validation on `045127b`, the table above.
- [ ] The `auto` weak-cpu runs: the probe flips under load, and crossfade's 2 %.
- [ ] Cold start and question 5.
- [ ] Then approval to push.

## Round 4 (2026-12-11): push

### Question 5

Taken as the recommendation (**push as it is**): the roadmap's "Other ideas" gains "Auto's probe and the first song's load", with round 3's alternating cold-start numbers, to measure again with the tablet runs. No code changes since `045127b`, so the full validation above still stands for this push (later commits are docs only).

### Review checklist

- [ ] The roadmap item for question 5.
- [ ] The PR and its `check` job.
