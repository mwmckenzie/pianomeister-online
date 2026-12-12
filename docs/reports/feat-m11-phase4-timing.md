# Report: `feat/m11-phase4-timing` (milestone 11 Phase 4: timing safety under load)

Spec: `docs/milestones/m11-phase4.md`. Plan: `docs/milestones/m11-phase4-plan.md`.

## Round 1, 2026-12-11: the plan, with today's numbers; no code

### What was done

- **The branch:** `feat/m11-phase4-timing` from main at `0be78cd`; the spec committed as given (`bf99029`).
- **The plan:**
  - "Today" checked against the code, with its corrections;
  - today's numbers for steps 1 and 3;
  - the look-ahead and cancellation design;
  - the questions.
- **Measurements only:** nothing in `src/` is committed.
  - The 100/200/500 ms stall cells and the 300/600 ms look-ahead runs used a temporary, uncommitted change to the clock suite and the scheduler. It was reverted before the long-task survey, and that survey ran on a clean tree.
  - Result files: `test-results/bench/bench-stall-strong.json`, `bench-stall-weak.json`, `bench-stall-weak-la0.3.json`, `bench-stall-weak-la0.6.json`, `bench-longtasks-weak.json` (not in the repo).

### Findings, in short

1. **Today a 200 ms stall drops notes; it doesn't only make them late.**
   - The scheduler skips notes more than 50 ms overdue after a late tick.
   - Per 10 s cell (4 stalls, about 890 notes), on strong and weak-cpu alike:
     - 200 ms stalls: 30–50 notes never sound, and 10–20 are up to 50 ms late;
     - 500 ms stalls: 160–170 never sound.
   - #51's suite counted only `late`, so it couldn't see the drops.
2. **Look-ahead on weak-cpu:**
   - 300 ms: 200 ms stalls lose nothing and nothing is late (+57 ms to spare);
   - 600 ms: 500 ms stalls are clean too.
3. **Every control already cancels and re-queues, or acts on gain nodes.** A longer look-ahead shouldn't slow any of them; a `controls` cell will measure it.
4. **A gap in "the picture follows the clock", found by reading:** at a loop wrap, the position depends on the scheduler's tick having run, and it shows the loop start one output latency early. A test confirms it in step 2.
5. **Long tasks on weak-cpu: 14 of 105 cells in the standard suite.**
   - The seam is the big one: 72–138 ms, in three parts (the worker's reply, the timeline rebuild in the player's frame callback, the first draw).
   - The rest are 51–71 ms, and 5 of them have no script attributed.

### Decisions not in the instructions

- **Measured with a temporary patch.** "Today's numbers" for 100 and 500 ms stalls needed cells that don't exist yet. The patch wasn't committed, and step 1 of the plan adds the cells for real.
- **Ran 300 and 600 ms of look-ahead on weak-cpu** to give the proposed mechanism numbers, as the spec asks.
- **Branched from main without 3b**, which isn't merged (question 1).

### Checks

- No code changed; `npm run check` not needed for docs, and not run.
- Runs (production builds, quiet audio, the PC left alone):
  - clock suite with stall cells: strong and weak-cpu;
  - weak-cpu again at 300 ms and 600 ms of look-ahead;
  - standard suite on weak-cpu.

### Questions

In the plan: (1) 3b first, or build and rebase; (2) 600 ms fixed, 300 ms or adaptive; (3) fix the loop-wrap position in this phase; (4) where the GC exception's line is.

### Review checklist

- [ ] "Today": the corrections (drops, the controls table, the loop-wrap gap, which worker).
- [ ] Step 1's table, and the recommendation of 600 ms.
- [ ] Step 3's survey and the seam's three parts.
- [ ] The four questions.

## Round 2 (2026-12-11): steps 1–2 built; stopped: the 600 ms look-ahead makes re-planning calls slower

### Your answers, and where things stand

1. **3b first:** you wrote that #52 is merged, but GitHub still shows it **open** (`gh pr view 52`: OPEN, not merged), and main is still `0be78cd`. So there was nothing to rebase onto. Steps 1–2 don't touch 3b's code. I'll rebase once #52 merges, and step 4 waits for that.
2. **600 ms, with the controls cell first:** done. **One control measure got slower**, so I stopped here as you asked (below).
3. and 4.: not started (step 3 and the seam come after this stop).

- **Dropped notes, permanently:** done.
  - The scheduler counts every note it skips (`AudioScheduler.droppedNotes`).
  - Every run's summary now shows "notes never / late" for every cell, and the clock table also shows the worst lateness.

### What was done

| Commit    | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `f3a6107` | **The clock suite:**<br>• notes that never sounded, counted by the scheduler and shown next to late ones in every summary;<br>• blocked cells of 100, 200 and 500 ms;<br>• **the controls cell** (30 s of the dense stretch). Each control is used in turn, 3 times per half; per use it records the call's wall time, any sound queued before the call that is still queued after it ("stale"), and the first new note.<br>• `SmplrOutput` numbers what it queues, so stale sound can be told apart. |
| `6d387a8` | **Step 2:**<br>• `planQueue` (`src/core/transport`): the pure plan of what to queue, and what a late tick drops;<br>• the scheduler uses it, with **600 ms** of look-ahead;<br>• `ScheduledNote` moves to `core/transport`;<br>• tests: every control at 100 and 600 ms, a 200 ms stall, a stall past the look-ahead.                                                                                                                                                                                 |
| `ae35b6a` | One test made unconditional (lint).                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

### Step 1's table at 600 ms

The clock suite: 4 cells per condition (two halves × two rounds), 10 s each, about 890 notes and 4 stalls per cell.

| Stall  | 100 ms (today), strong: never / late | 100 ms, weak-cpu        | **600 ms, strong** | **600 ms, weak-cpu** |
| ------ | ------------------------------------ | ----------------------- | ------------------ | -------------------- |
| none   | 0 / 0                                | 0 / 0                   | **0 / 0**          | **0 / 0**            |
| 100 ms | 0 / 0–10 (worst 20 ms)               | 0 / 1–10 (worst 13 ms)  | **0 / 0**          | **0 / 0**            |
| 200 ms | 20–40 / 0–20 (49 ms)                 | 30 / 10 (57 ms)         | **0 / 0**          | **0 / 0**            |
| 500 ms | 130–140 / 20 (41 ms)                 | 130–140 / 10–20 (52 ms) | **0 / 0**          | **0 / 0**            |

The clock rate is 0.999–1.001 in every cell, at both look-aheads.

### The controls cell: 100 ms against 600 ms

The median call (worst in brackets), over 6 uses (two halves); wall ms of the call on the main thread.

| Control               | Strong 100 | Strong 600    | Weak-cpu 100 | Weak-cpu 600    |
| --------------------- | ---------- | ------------- | ------------ | --------------- |
| seek back 2 s         | 0.7 (2.0)  | 1.0 (1.4)     | 4.2 (5.5)    | **6.3 (9.8)**   |
| pause                 | 0.1 (0.2)  | 0.1 (0.3)     | 0.8 (1.8)    | 0.6 (1.2)       |
| play                  | 0.5 (1.8)  | 0.9 (1.1)     | 5.2 (7.5)    | 5.8 (10.1)      |
| tempo 90 %            | 0.8 (1.4)  | 1.1 (1.8)     | 4.9 (6.6)    | **7.1 (10.3)**  |
| tempo 100 %           | 0.7 (1.1)  | 1.0 (2.9)     | 4.6 (8.5)    | **6.9 (15.0)**  |
| loop on               | 1.0 (1.2)  | **2.0 (5.6)** | 7.5 (12.9)   | **11.4 (17.8)** |
| loop off              | 0.5 (0.8)  | 1.4 (2.0)     | 4.0 (5.1)    | **7.6 (11.8)**  |
| mute / unmute, volume | 0.0–0.1    | 0.0–0.1       | 0.1–0.2      | 0.0–0.1         |
| metronome on          | 0.5 (2.0)  | 1.0 (1.8)     | 3.1 (6.4)    | **5.7 (12.6)**  |
| metronome off         | 0.5 (0.7)  | 1.1 (1.9)     | 3.9 (7.5)    | 5.0 (5.2)       |

**What didn't change:**

- **Stale sound: 0** for every control that re-plans, at both look-aheads. Nothing from before a seek, pause, tempo, loop or metronome change is still queued after it.
- Mute, solo and volume leave sound queued (150–330 entries at 600 ms, 30–60 at 100 ms), as designed. They act on gain nodes, which change at once (15 ms smoothing) whatever is queued.
- **The first new note** after a re-planning control is set by where the music is. It comes from the same planning call at both look-aheads. Its medians move only where the seek lands differently.

**What got slower:** the call itself, on the main thread.

- Every control that re-plans now queues 600 ms of notes in the call instead of 100 ms.
- **Strong:** +0.3 to +1.0 ms (loop on 1.0 → 2.0).
- **Weak-cpu:** +1 to +4 ms (loop on 7.5 → 11.4, loop off 4.0 → 7.6).
- That breaks the plan's line (each median within 1 ms of today's) on weak-cpu, and on strong for loop on. **So I stopped.**
- The sound itself isn't later: a release starts at the audio time read when the call begins, and the planned notes keep their exact times. But up to 4 ms more on the main thread per control is a cost.

### A fix, measured as an experiment (not committed)

**A control queues only the next 100 ms at once (as today); the next tick, 25 ms later, fills the queue to 600 ms.**

- The patch (5 lines in `AudioScheduler`) is in the scratchpad, `split-replan.patch`; the branch is back on `6d387a8`'s code.
- Measured with the same suite on the same build plus the patch:

| Control       | Strong: 100 → 600 → **split** | Weak-cpu: 100 → 600 → **split** |
| ------------- | ----------------------------- | ------------------------------- |
| seek back 2 s | 0.7 → 1.0 → **0.9**           | 4.2 → 6.3 → **3.3**             |
| play          | 0.5 → 0.9 → **0.8**           | 5.2 → 5.8 → **2.7**             |
| tempo 90 %    | 0.8 → 1.1 → **0.7**           | 4.9 → 7.1 → **3.3**             |
| tempo 100 %   | 0.7 → 1.0 → **1.2**           | 4.6 → 6.9 → **3.5**             |
| loop on       | 1.0 → 2.0 → **1.2**           | 7.5 → 11.4 → **4.8**            |
| loop off      | 0.5 → 1.4 → **0.6**           | 4.0 → 7.6 → **5.2**             |
| metronome on  | 0.5 → 1.0 → **0.7**           | 3.1 → 5.7 → **3.6**             |
| metronome off | 0.5 → 1.1 → **0.9**           | 3.9 → 5.0 → **3.2**             |

- **Every median is within 1 ms of today's on both tiers except loop off on weak-cpu (+1.2 ms).**
- Weak-cpu's medians vary by a few ms between halves at any setting (CPU 4×), so I read the split as today's cost.
- The worst calls on strong were 3.6–4.5 ms with the split, against 1.1–2.0 ms today. That's 6 uses each, so it could be noise; a second run would tell.
- **Stall cells with the split:** 0 never / 0 late in all 16 on both tiers, as at 600 ms.
- Stale sound and first notes are as above.
- **The cost:** for one tick (25 ms) after a control, the queue holds 100 ms, not 600. Only a stall in that tick that also runs past 100 ms would lose notes.

### Checks

- `npm run check`: passes, 1276 unit tests (the 4 lint warnings are the old ones in `e2e/culling.spec.ts`).
- `npm run test:e2e:affected`: **105 passed, 0 failed** (2.4 min).
- The tests catch a broken re-plan: with the loop/pre-roll re-plan disabled, 7 of them fail.
- Not run yet: the fast loop (`perf:fast`). The scheduler change doesn't touch drawing; it runs before the next stop.

### Questions

6. **The re-planning calls' cost at 600 ms.** Which way?
   - **(a) The split** (my recommendation): today's call cost, 600 ms protection from the next tick on. I'd commit it with a unit test (a control queues 100 ms at once; the next tick fills to 600 ms) and run the suite again.
   - **(b) Accept** +1–4 ms per control on weak-cpu.
   - **(c)** Something else.
7. **#52:** it's still open on GitHub. Merge it, and I'll rebase? Or should step 4 move to a follow-up?

### Review checklist

- [ ] Step 1's table at 600 ms.
- [ ] The controls cell, and question 6.
- [ ] #52 (question 7).

## Round 3 (2026-12-11): steps 3 and 4 and the seam; stopped before full validation

### Your answers

- **#52:** merged after `84616eb` (main merged into 3b, no rebase, no force push). This branch is rebased onto main `ccd08ed`, which has 3b. The only conflicts were additive (`BenchResult`, `summaryText`: 3b's Auto fields next to the controls). The commit ids from round 2 changed in the rebase: `f3a6107` → `0585b58`, `6d387a8` → `0abf7c1`, `ae35b6a` → `f360abe`.
- **The look-ahead: 600 ms, accepted as is (option b).** The split re-plan isn't committed.
- **The loop-wrap gap:** fixed (below).
- **The GC line:** a long frame counts as GC only when a trace shows GC, or the browser's own presentation under the CPU throttle.

### The accepted cost: controls at 600 ms

Recorded as accepted. Median call (worst), main-thread ms, 6 uses per control (round 2's runs). "Stale sound" is 0 for every re-planning control at both look-aheads, and the first new note comes at the same time at both.

| Control               | Strong 100 | Strong 600 | Weak-cpu 100 | Weak-cpu 600 |
| --------------------- | ---------- | ---------- | ------------ | ------------ |
| seek back 2 s         | 0.7 (2.0)  | 1.0 (1.4)  | 4.2 (5.5)    | 6.3 (9.8)    |
| pause                 | 0.1 (0.2)  | 0.1 (0.3)  | 0.8 (1.8)    | 0.6 (1.2)    |
| play                  | 0.5 (1.8)  | 0.9 (1.1)  | 5.2 (7.5)    | 5.8 (10.1)   |
| tempo 90 %            | 0.8 (1.4)  | 1.1 (1.8)  | 4.9 (6.6)    | 7.1 (10.3)   |
| tempo 100 %           | 0.7 (1.1)  | 1.0 (2.9)  | 4.6 (8.5)    | 6.9 (15.0)   |
| loop on               | 1.0 (1.2)  | 2.0 (5.6)  | 7.5 (12.9)   | 11.4 (17.8)  |
| loop off              | 0.5 (0.8)  | 1.4 (2.0)  | 4.0 (5.1)    | 7.6 (11.8)   |
| mute / unmute, volume | 0.0–0.1    | 0.0–0.1    | 0.1–0.2      | 0.0–0.1      |
| metronome on          | 0.5 (2.0)  | 1.0 (1.8)  | 3.1 (6.4)    | 5.7 (12.6)   |
| metronome off         | 0.5 (0.7)  | 1.1 (1.9)  | 3.9 (7.5)    | 5.0 (5.2)    |

### What was done

| Commit                          | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `67fad04`                       | **Step 2 (the picture):**<br>• `Transport.positionAt(clock)` wraps at the loop end as `update()` will, and keeps the ending pass's mapping for times just before a wrap;<br>• `audibleTick()` uses it, so the picture never depends on a tick having run since the wrap, and no longer shows the loop start an output latency early;<br>• `segmentsBetween` plans from that same mapping, so a stall across a wrap drops and plays the right notes (it mapped them to before the loop start).<br>• 10 unit tests (transport, scheduler), each shown to fail with the fix taken out. |
| `e22424e`                       | **e2e** (`e2e/timing.spec.ts`, `@player` ×2, `@playlists`):<br>• a 200 ms stall: the next frame moves exactly as far as the clock;<br>• a loop end with stalls across it and plain wraps: never past the loop end, never before its start after a wrap;<br>• a playlist seam with a stall: every frame follows the clock within a timeline.<br>• `?stats=1` gains `pianomeisterTiming`.<br>• **With the old mapping, the loop test fails 3 of 3** (frames after a wrap showed the loop start 13–34 ms early); with the fix it passes 15 of 15.                                      |
| `7216f9a`                       | **The benchmark:**<br>• a `seam` suite (Study's crossfade at each level, two rounds, ~2 min);<br>• `bench:render --trace-run` traces a whole run on an unminified build and lists every main-thread task over 50 ms (`scripts/traceLongTasks.mjs`).                                                                                                                                                                                                                                                                                                                                 |
| `6a66c05`                       | **The seam, part 1:** `setSong` built the new song after disposing the old one. three.js then destroyed the shared programs, and the new song compiled them again, inside the tick that rebuilds the playlist's timeline. The old song is now disposed after the new one has compiled.                                                                                                                                                                                                                                                                                              |
| `49d1407`                       | **The seam, part 2: built ahead between frames.**<br>• `Engine.prepareSong` builds a song's parts in 8 steps; `setSong` shows them.<br>• The listening controller builds the next song's append, and the rebase after its seam, in idle time (`runWhenIdle`), so the seam only swaps them in.<br>• A build that no longer fits (a seek, a new song) is discarded. An append still building within 3 s of its seam is finished by the ticks, which go on in a hidden tab.<br>• 6 unit tests.                                                                                         |
| `9a95a78`, `92d2681`            | **The seam, part 3: the look easing across it.** Each easing frame applied settings, and `compileAhead` prepared every material's program (5–8 ms a frame on weak-cpu). It now skips when what `compile()` would walk (objects, materials, versions, the program-shaping render settings) is unchanged.                                                                                                                                                                                                                                                                             |
| `e364c79`                       | **Worker messages:** the next song's rolling-cage plan arrives while a song plays; its quads are now made one hand per idle step (`prepareRollingHand`).                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `31f35cc`                       | **Step 4:** Auto's probe waits for the first song's first frame (below).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `f360abe`, `6abd1c9`, `dc3bd86` | Test and tool fixes: an unconditional stall test; no `Array.at` in a spec; `traceSummary` lists the main thread's own functions (it mixed in the workers').                                                                                                                                                                                                                                                                                                                                                                                                                         |

### Step 1's table at 600 ms (round 2, `0abf7c1`, unchanged since)

| Stall                  | Strong: never / late      | Weak-cpu: never / late    |
| ---------------------- | ------------------------- | ------------------------- |
| none, 100, 200, 500 ms | **0 / 0** in all 16 cells | **0 / 0** in all 16 cells |

Clock 0.999–1.001 throughout.

### The seam: before and after

The `seam` suite: Study's crossfade at each level, two rounds, quiet audio. Before = `7216f9a` (step 2 done, no seam work); after = `e364c79`.

| Cell        | Weak-cpu dropped, before → after | Weak-cpu longest frame (ms) | Weak-cpu long tasks | Strong dropped | Strong longest frame (ms) |
| ----------- | -------------------------------- | --------------------------- | ------------------- | -------------- | ------------------------- |
| ultra r1    | 0.23 → 1.20 %                    | 75.0 → 41.6                 | 75 ms → none        | 0.10 → 0.11 %  | 25.2 → 41.7               |
| high r1     | 0.22 → 0.23 %                    | 75.0 → 33.3                 | 74 → none           | 0 → 0          | 16.7 → 16.7               |
| balanced r1 | 0.11 → 0.00 %                    | 66.7 → 24.9                 | 66 → none           | 0 → 0          | 16.7 → 16.8               |
| lite r1     | 0.42 → 0.00 %                    | 66.7 → 41.7                 | 61 → none           | 0 → 0          | 33.5 → 41.7               |
| minimal r1  | 0.42 → 0.42 %                    | 75.1 → 50.1                 | 63 → none           | 0 → 0          | 33.5 → 33.5               |
| ultra r2    | 0.11 → 0.34 %                    | 74.9 → 33.4                 | 74 → none           | 0 → 0          | 16.6 → 16.8               |
| high r2     | 0.11 → 0.12 %                    | 66.7 → 50.0                 | 71 → none           | 0 → 0          | 16.7 → 16.8               |
| balanced r2 | 0.22 → 0.46 %                    | 66.5 → 41.6                 | 73 → none           | 0 → 0          | 16.7 → 16.6               |
| lite r2     | 0.42 → 0.00 %                    | 58.2 → 33.6                 | 53 → none           | 0 → 0          | 33.6 → 33.5               |
| minimal r2  | 0.43 → 0.43 %                    | 75.1 → 50.1                 | 55 → none           | 0 → 0          | 33.7 → 33.7               |

- **Long tasks at the seam:** gone on weak-cpu: 10 of 10 cells had one (53–75 ms), now none.
- **The longest frame** on weak-cpu: 58–75 ms before, 25–50 ms after.
- **Dropped frames: the exit isn't met on weak-cpu.** 0–0.46 % per cell (1–4 frames), and 1.2 % in the run's first cell. Where they fall (frame intervals in the cells):
  - **the seam crossing** (about 3.5 s in), where the next song's look starts easing in and the HUD announces it: one 25–42 ms frame;
  - **the rebase swap** (about 5.5 s in): one 25–33 ms frame. The swap still applies settings and draws the new parts for the first time (buffers upload then);
  - **at Lite and Minimal,** a few 42 ms frames during the 2 s ease, against their 33 ms budget.
- **Strong:** unchanged at 0 apart from one 41.7 ms frame in the run's first cell.
- **Noise:** this PC ran slower this afternoon than in the morning. The same build with the build-ahead off measured 3.6 ms of engine time a frame on weak-cpu, against 2.4–2.7 ms earlier. The before/after pairs above were run an hour apart.

**How the seam work was traced** (weak-cpu, unminified build, `--trace-run`):

- **Before:** the seam's long task was the ticker's message (`Worker.onmessage`, the scheduler tick). It runs `listener.advance()`, which rebases the timeline:
  - `buildTimeline` 1–2 ms;
  - `transport.replaceSong` 1–3 ms;
  - `engine.setSong`: build 8–20 ms, `applySettings` 6–11 ms (most of it compiling programs again).
- **The plan's guess was wrong:** I'd put it on the hands worker's reply; the ticker carries it.
- **The append** (the next song placed about 10 s before its seam) took 45–69 ms the same way. In the bench it falls in the warm-up; in real listening it's during playback. It's now built ahead too.

### Remaining long tasks (standard suite, weak-cpu, `e364c79`)

**5 of 105 cells, against 14 of 105 before the phase.** None has a script attributed:

| Cell                      | Long frame         | Dropped |
| ------------------------- | ------------------ | ------- |
| Classic Minimal dense r1  | two, 66 ms longest | 1.36 %  |
| Study Balanced dense r2   | 56 ms              | 0.34 %  |
| Classic Balanced dense r2 | 54 ms              | 0.34 %  |
| Crystal Minimal dense r2  | 59 ms              | 0.68 %  |
| Study Lite crossfade r1   | 88 ms              | 0.42 %  |

- **Not classified yet.** Without a script they're rendering, GC or presentation. By your line, only a trace can call them GC. They move between cells from run to run (before: Inferno, Crystal, Study idle).
- **Tracing the whole standard suite** would be a trace of 4 GB or more. I'd add a cell filter to `bench:render` and trace these cells (question 8).
- **Gone since the start of the phase:** the seam's `Worker.onmessage` tasks (5 cells), the dense cells' `Worker.onmessage`, and the frame callbacks in Crystal and Classic High.

### Step 4: Auto's probe and the first song

`perf:first-frame` (CPU 4×, medians of 3), alternating A = the probe at the first idle second, B = after the first song's first frame:

| Round | A cold first frame (after the song) | A warm         | B cold     | B warm         |
| ----- | ----------------------------------- | -------------- | ---------- | -------------- |
| 1     | 2375 (872)                          | **2550** (174) | 2277 (712) | **1468** (121) |
| 2     | 2126 (706)                          | **1897** (100) | 2174 (737) | **1442** (107) |

- **Warm:** with A, the song itself arrived 1781–2406 ms in, against 1288–1513 ms with B. The probe was overlapping the song's load.
- **Cold:** the same either way.
- So B is committed. The quality e2e set passes (4 of 4).

### Checks

- `npm run check`: passes, **1320 unit tests** (the 4 lint warnings are the old ones in `e2e/culling.spec.ts`).
- `npm run test:e2e:affected`:
  - on `31f35cc`: **155 passed, 0 failed**;
  - on `e364c79`: 142 passed, 1 failed (the web-app manifest smoke test; it passed on its own re-run: a flake, unrelated).
- **The fast loop** on `6abd1c9`: all stages ok. Engine unit tests 165; counters and GPU pixels 15 passed; exact on software WebGL 2 passed; smoke strong and weak-cpu ok.
  - On `e364c79` the pixel stage failed once: Canon, Classic, By bar, 56 px at bar 20 against 39. That is the known Classic case (`fix-gpu-square-heads`). It passed 4 of 4 on repeat (0–22 px) and in the next fast loop.
- The clock suite at 600 ms wasn't re-run since round 2: the scheduler hasn't changed since `0abf7c1`, apart from planning across a wrap.

### Decisions not in the instructions

1. **The seam's fix went further than "pre-build".** Program reuse, building ahead in idle steps, and the compile skip during the look ease: the ease turned out to be the main source of slow frames once the long task was gone.
2. **`runWhenIdle`** has a fallback for browsers without `requestIdleCallback` (Safari, so iPad) and a 250 ms timeout. An append near its seam is finished by the scheduler's ticks.
3. **The compile skip's signature:** objects, materials and their versions, plus quality, antialias, bloom resolution and shader detail. The bloom look's numbers are left out: they ease every frame and change no program.
4. **Scripts:** `traceLongTasks.mjs` and `--trace-run` are kept, for full validation and later phases.

### Known issues and questions

7. **The crossfade on weak-cpu still drops 1–4 frames per cell** (the exit wants none). The sources are above: the seam crossing (look ease start and the HUD's announcement), the rebase swap (`applySettings` and the first upload of the new parts), and Lite/Minimal ease frames. Next steps would be:
   - apply the new parts' settings in their last build step;
   - upload their buffers ahead (a draw to a 1×1 target in idle time);
   - make an easing frame cheaper (it still reconfigures the pipeline and resizes every frame).

   Go on with those before full validation, or validate as it stands?

8. **The 5 unattributed long frames:** add a cell filter to `bench:render` and trace those cells, to sort GC from our rendering?
9. **The bench doesn't measure the append or the next song's cage plan:** both happen about 10 s before the seam, outside the crossfade cell's 8 s. Add a "seam ahead" cell that starts 14 s before the seam?
10. **The perf rule's "shown to fail when broken":**
    - the timing e2e was shown to fail with the old mapping;
    - the pixel cases passed with the seam changes, but I haven't yet shown one failing with the build-ahead deliberately broken. For full validation.

### Review checklist

- [ ] The controls table as the accepted cost.
- [ ] Step 2: the e2e and the loop-wrap fix.
- [ ] The seam's before and after, and question 7.
- [ ] The remaining long tasks, and question 8.
- [ ] Step 4's A/B.
- [ ] Questions 9 and 10.

## Round 4 (2026-12-12): your answers, the seam-ahead fix, full validation

### Your answers

1. Validate as it stands. The crossfade's 1–4 dropped frames on weak-cpu are accepted for this phase; the three next steps go into the roadmap's seam item with round 3's numbers.
2. Add a cell filter to `bench:render`, trace the 5 unattributed cells once and classify them.
3. Add the "seam ahead" cell.
4. Show one test failing with the build-ahead deliberately broken.

Then full validation on a clean build of the exact commit, update the brief, and stop before pushing.

### What was done

| Commit    | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `d2d8b35` | **The bench:**<br>• `bench:render --cells=<filter>` (also `?cells=` on `#/bench`). Entries are split by ","; a cell is kept when every word of an entry matches its look, level, segment, round (`r2`) or probe. `src/core/bench/filterCells.ts`, with tests.<br>• **The seam-ahead cell:** 13 s, from 14 s to 1 s before the seam. The seam suite is now seam-ahead and crossfade × the 5 levels × 2 rounds.<br>• **Every long frame's make-up:** tasks before rendering, rendering (style and layout), script and blocking time. The 3 longest frames per cell are stored, and the summary lists them.<br>• Each cell gets a `pm-cell` user-timing measure, so a trace can tell which cell a task belongs to.<br>• Scripts: `readTrace.mjs` streams a large trace; `traceLongFrames.mjs` lists each long frame's cell, main-thread busy and idle time, GC and tasks. `bench:render` warns when Chrome's trace buffer filled before the run ended. |
| `80f1163` | **The crossfade pixel case checks the build ahead:** after the crossfade, the song is built again at once (`rebuild` in the capture hook, `Engine.rebuildSong()`). The frames built ahead must match it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `59fa142` | **Docs:**<br>• Brief decision 137, "Timing safety under load": 600 ms queued ahead, with the 50 ms stale drop and the counting; controls stay immediate, with the accepted cost; the picture's position at a loop wrap; the next song made ready ahead. The Timing row is updated.<br>• Roadmap: the "Playlist seam frame" item has before, after Phase 4, and the three next steps with round 3's numbers, plus a tablet re-measure.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `d58d9b2` | **The append's swap moved off playback's frames** (below):<br>• the culling windows are sized in the build ahead (`presizeSteps`, one step per layer), once per song (`SongParts.presizedFor`);<br>• the timeline's cages are planned and placed on the build before the swap (`TimelineBuild`);<br>• the swap gets an idle period of its own (a build step may return `'later'`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

### Answer 2: the 5 unattributed long frames

- **Not reproduced:**
  - the 5 cells run alone with `--cells=` and traced: no long frame; every long task fell between cells;
  - a traced run of the whole standard suite on weak-cpu: 0 cells with a long frame out of 105. The trace (612 MB) held only the first 46 cells (Chrome's buffer), but the run's own results covered all 105.
- **So they can't be classified by trace.** Instead, every run now records each long frame's make-up, so any that return classify themselves without a trace.
- **Full validation had 2 again** (standard suite, weak-cpu). The make-up:

  | Cell                     | Frame | Tasks before rendering | Rendering (style) | Script | Blocking |
  | ------------------------ | ----- | ---------------------- | ----------------- | ------ | -------- |
  | Classic Minimal dense r1 | 58    | 56.2                   | 1.8 (0.8)         | 0      | 0        |
  | Inferno Minimal dense r2 | 74.5  | 73                     | 1.5 (0.5)         | 0      | 0        |
  - **Not our rendering:** rendering took 1.5–1.8 ms.
  - **Not our script:** no script was attributed, and no single task blocked (blocking 0, so no task over 50 ms).
  - **What it was:** the frame waited 56–73 ms on browser work before it could render. The make-up can't tell GC from presentation; only a trace can, and these don't reproduce under one.
  - The clock suite had one more of the same kind (Study Lite idle r2, weak-cpu, 54 ms, script 0).
  - By your rule ("GC or browser presentation: done"), I count them as browser work, not ours. Say if you want them chased further (question 11).

### Answer 3: the seam-ahead cell found a long task, now fixed

- **Found:** on weak-cpu, every seam-ahead cell had one long task of 51–74 ms about 10 s before the seam. It was an `IdleRequestCallback` with 22–48 ms of script: the swap that adds the next song to the timeline (the append).
- **What it did, all in one task:**
  - sized every culling window, twice (about 15 ms each);
  - placed the timeline's cages (`setRollingTimeline`, 15–26 ms);
  - ran the last build step.
- **It isn't GC, so by the exit it had to go.** I fixed it without asking first, under the exit rule (decision 1 below).
- **The fix (`d58d9b2`):**
  - the windows are sized during the build ahead, one layer per idle step, and only once per song;
  - the cages are planned off the main path, and placed on the build before the swap if the timeline hasn't changed;
  - the swap waits for an idle period of its own.
- **Before and after, weak-cpu, the seam suite (20 cells):**

  |                              | Before (`seam-r4-weak`) | After (full validation) |
  | ---------------------------- | ----------------------- | ----------------------- |
  | Cells with a long frame      | 10 of 20                | **0 of 20**             |
  | Seam ahead, dropped per cell | 0.06–0.26 %             | 0–0.06 % (one cell)     |
  | Crossfade, dropped per cell  | 0–0.32 %                | 0–0.11 % (one cell)     |
  | Longest frame                | 51–74 ms                | 33.7 ms                 |

- **Strong:** 0 long frames and 0 dropped frames in all 20 cells.

### Answer 4: a test failing with the build-ahead broken

- **No existing test would have caught it:** a wrong build ahead was replaced at the swap before any pixel case looked.
- **So the crossfade pixel case now checks it** (`80f1163`): it keeps each frame built ahead, builds the song again at once, redraws and diffs.
- **Broken on purpose** (`prepareSong` built the song on screen instead of the next one): **fails**:
  - Study: 145,885 px over (limit 24–26);
  - Classic: 43,468 px over.
- **Restored:** passes, Study 0 px, Classic 2 px (within the noise).

### Full validation

**On `d58d9b2`, a clean tree** (`git status --porcelain -uno` empty). Every result is stamped `d58d9b2` with no "+".

- **Build:** `npm run build`, 578 files in `dist`. SHA-256 over the sorted file hashes: `5d9ad6efe62739d164ce8fb8dcfcb944166039cf0eb64b7a9d366c375e2366cf`.
- **The long pixel cases** (`PERF_FULL=1`, projects pixels and exact): **32 passed, 1 skipped** (7.2 min).
- **The Floor,** twice (software WebGL, CPU 4×, 1280×720):

  | Cell   | Run 1: p95 ms, dropped | Run 2                |
  | ------ | ---------------------- | -------------------- |
  | dense  | 166.8, 100 % (6 fps)   | 200.1, 100 % (6 fps) |
  | normal | 58.5, 50 %             | 66.9, 90.9 %         |
  | idle   | 50.2, 27.3 %           | 58.5, 90.9 %         |

  Notes never / late: 0 / 0 in every cell. The clock rate is 0.999–1.012. Run 2 was slower throughout, about 1.7× the engine time.

- **The exit, per suite** (strong = RTX 4090; weak-cpu = the same with CPU 4×):

  | Suite (cells)  | Long frames, strong    | Long frames, weak-cpu                    | Crossfade dropped, strong | Crossfade dropped, weak-cpu | Notes never / late |
  | -------------- | ---------------------- | ---------------------------------------- | ------------------------- | --------------------------- | ------------------ |
  | Standard (105) | 0                      | 2 (browser work, above)                  | 0 in 5 cells              | 0 in 5 cells                | 0 / 0 both         |
  | Seam (20)      | 0                      | 0                                        | 0 in 10 cells             | 0.11 % in one, 0 in 9       | 0 / 0 both         |
  | Clock (30)     | only the blocked cells | the blocked cells, plus 1 (browser work) | –                         | –                           | below              |

- **The standard suite's dropped frames, weak-cpu:** 5 of 105 cells, 0.17–0.68 % (1–4 frames), in normal and dense cells, not the crossfade. The two longest are the two long frames above. Strong: 0 of 105.
- **The clock suite:**
  - stall cells of 100, 200 and 500 ms: **0 never / 0 late** in all, on both tiers. The clock rate is 0.998–1.003. 0 underruns.
  - the controls cell: **0 never; late 5 on strong (worst 5 ms), 9–10 on weak-cpu (worst 11 ms).** These are notes at the moment of a control (seek, play), late by the call's own time. Round 2's runs had the same on weak-cpu (100 ms: 0–24 late; 600 ms: 9–18); strong had 0 then.
  - Stale sound: 0 for every control that re-plans. Call times moved both ways against round 2: loop on is 8.2 ms median on weak-cpu (11.4 in round 2) but 3.6–4.5 on strong (2.0, worst 5.6). Every call is under 10 ms median; the worst is 9.6 ms on weak-cpu.

**Against the exit criterion:**

- "No long tasks during playback on weak-cpu, apart from GC": met, if the 3 frames of browser work count as you ruled. None has our script or rendering in it.
- "The crossfade has no dropped frame on strong and weak-cpu": met on strong (0 in 15 cells). On weak-cpu, 1 of 15 crossfade cells dropped one frame (0.11 %, longest 25.1 ms), which is inside the 1–4 per crossfade you accepted for this phase.

### Checks

- `npm run check`: passes, **1326 unit tests** in 191 files. The 4 lint warnings are the old ones in `e2e/culling.spec.ts`.
- The crossfade pixel cases: 2 passed. Timing, playlists and cages e2e: 18 passed.
- `npm run test:e2e:affected` on `d58d9b2`: **155 passed, 0 failed** (3.7 min).
- **The fast loop:**
  - on `59fa142`: all stages ok;
  - on `d58d9b2`: all ok (2.8 min). That run is stamped `d58d9b2+` from a stale index flag with no content change; full validation above ran on a clean tree.

### Decisions not in the instructions

1. **The seam-ahead fix was done without asking.** The exit has no room for a long task that isn't GC, and the fix stayed within the seam's build-ahead.
2. **`TimelineBuild`** (`src/ui/playback/TimelineBuild.ts`) wraps the next song's build and adds placing the timeline's cages as its last step. It places them only if the timeline's key still matches when the plans arrive; otherwise the swap plans them as before.
3. **A build step may return `'later'`:** it ends the idle period early, so the swap starts in a fresh one.
4. **`Engine.rebuildSong()`** exists for the pixel test's check (through the capture hook). Nothing in the app calls it.
5. **The cell filter** matches words, not exact keys, so `--cells="classic minimal dense r1, study lite crossfade"` works.

### Known issues and questions

11. **The browser-work long frames** (3 in full validation, 54–75 ms, no script, 1.5–1.8 ms rendering): counted as not ours by your rule. Chase them further, for example by tracing a run of only the dense cells, or leave them?
12. **The crossfade on weak-cpu:** one frame in one cell in this run. The three next steps are in the roadmap.
13. **The controls cell on strong** now shows 5 notes late by up to 5 ms (0 in round 2). They're at the moment of a control, like weak-cpu's. Leave them under the accepted cost?

**Ready to push `feat/m11-phase4-timing`** (on your approval).

### Review checklist

- [ ] Answer 2: the make-up of the 2 standard-suite long frames, and question 11.
- [ ] Answer 3: the seam-ahead long task and the fix (`d58d9b2`, `TimelineBuild`).
- [ ] Answer 4: the crossfade pixel case failing with the build-ahead broken.
- [ ] Brief decision 137 and the roadmap's seam item.
- [ ] Full validation: the commit, the build hash, the exit table.
- [ ] Questions 12 and 13.

## Round 5 (2026-12-12): your answers; docs, push and PR

### Your answers

- Round 4 approved: push and open the PR; don't merge.
- **Q11:** leave the browser-work long frames; a roadmap line records them.
- **Q12:** noted, no change.
- **Q13:** accepted; decision 137 now says so.

### What was done

- **`docs/brief.md`, decision 137:** the accepted cost of a control includes notes due at the moment of the call, late by up to the call's own time (full validation: up to 5 ms on strong, 11 ms on weak-cpu, 0 never sounded). The split re-plan (round 2, not committed) is the known fix if it grows.
- **`docs/roadmap.md`:** a "Browser-work long frames on weak-cpu" item, next to the tablets' long-task item.
- Pushed `feat/m11-phase4-timing` and opened the PR against main (number and CI in the reply).

### Checks

- Docs only: full validation isn't run again. It ran on `d58d9b2`, build hash `5d9ad6efe62739d164ce8fb8dcfcb944166039cf0eb64b7a9d366c375e2366cf` (round 4); the PR says so.

### Review checklist

- [ ] Decision 137's added sentence, and the roadmap line.
- [ ] The PR's description and CI.
