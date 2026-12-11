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
