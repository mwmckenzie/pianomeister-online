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
