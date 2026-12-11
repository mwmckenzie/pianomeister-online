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
