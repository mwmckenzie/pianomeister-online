# Milestone 11 Phase 4, step 1: the audio clock on Android (driftMs), plan

Phase 4 is timing safety under load (`docs/milestones/m11-performance.md`). This first step comes before 3b: Auto's probe and governor and all of the app's timing read the audio clock, so we need to know how far it can be trusted on a weak tablet.

## What we know (3a report, round 3)

- **The Galaxy Tab S4's audio clock** (`AudioContext.currentTime`) ran 5–56 % slower than real time in most benchmark cells.
- **The song really played slower.** The transport follows that clock, and the notes handed to the sampler in each cell match the drift. Picture and sound stayed together, because both follow the same clock.
- **It doesn't follow the graphics level:** Minimal drifted as much as Ultra.
- **It shows while paused** (idle cells lose 5–9 %), and it came and went during the run.
- **By ear (Matt):** slight hitching in a dense passage at Lite, no obvious slowdown. Every cell lost some time, so some loss shows at any density, but the two may not fully agree, which is itself a question for step 2.
- **The Tab S4** is treated as the floor of what we support, not a typical tablet.

## Questions to answer

1. **Is the clock slow, or does it stall?** A clock that stops in steps points to audio underruns (missed render deadlines). An evenly slow clock points to something else.
2. **What drives it:** the number of sounding voices, the main thread, the GPU load, or the device's power state? Or the USB debug connection?
3. **Does what's heard match `currentTime`?** `getOutputTimestamp()` says when a sample actually leaves the speaker.
4. **What should the app do?** For example:
   - a larger output buffer (`latencyHint`) on such devices;
   - a voice cap;
   - Auto reading the clock's health as a signal.

   This step only measures; any fix is planned separately.

## The work

### 1. A clock trace in the benchmark (bench code only; the player is unchanged)

- **`CellRecorder` samples every 100 ms:**
  - `performance.now()` and `currentTime`;
  - `getOutputTimestamp()` (`contextTime`, `performanceTime`);
  - `baseLatency`, `outputLatency`;
  - the transport position;
  - where the browser has them (Chrome's experimental `playbackStats`): underrun counts and durations.
- **A pure summary in `core/bench`, `clockSummary(samples)`, with unit tests:**
  - the clock's rate against real time;
  - stalls (no advance across a sample, or a jump), with their count and total time;
  - the output-timestamp lag;
  - how even the steps are.
- **In the result:**
  - `CellResult.audio` gains `clock` (the summary). The raw samples are kept only in a `clock` suite run.
  - `BENCH_VERSION` is bumped. Older files read as before.

### 2. A small `clock` suite (about 4 minutes)

- Study at Lite, two rounds.
- Each cell is 10 s, so the steps show.

| Cell             | What it isolates                                                                                                                                     |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| dense            | the 3a case                                                                                                                                          |
| dense, no voices | the same notes scheduled but never started in the sampler (a bench-only override), so voice count is ruled in or out. Master volume 0 still renders. |
| dense, no frames | the playfield frozen (no drawing): GPU load ruled in or out                                                                                          |
| idle             | paused, nothing sounding                                                                                                                             |
| blocked          | dense with a 200 ms busy loop every 2 s: Phase 4's own test, run early (notes on time, clock unaffected?)                                            |

### 3. Runs

- **PC, strong and weak-cpu:** the baseline should be about 0. This also checks the summary itself.
- **Tab S4, A:** as in 3a, with USB debugging on, port forwarding, and the charger.
- **Tab S4, B (the cheap check):**
  - USB debugging off, unplugged, on battery, no port forwarding;
  - the PC serves `npm run preview -- --host` on the LAN;
  - Chrome on the tablet treats `http://<PC address>:4173` as secure (`chrome://flags/#unsafely-treat-insecure-origin-as-secure`);
  - the result is downloaded on the tablet and copied over afterwards.

  If B is clean and A isn't, the debug connection is the cause, and 3a's numbers carry that caveat.

- **Matt's ear on each tablet run**, in the run's notes: any hitching, slowdown or gaps, and in which cell.

### 4. Report and decision

- **The report** (`docs/reports/<branch>.md`):
  - per cell: clock rate, stalls, output lag;
  - which question each cell answers;
  - a recommendation for the app (the options under question 4) for your decision.
- **The brief:** nothing changes unless a decision follows.

## Scope

- **In:**
  - the trace, the summary and its tests;
  - the `clock` suite and its two bench-only overrides (no voices, frozen frames);
  - the runs and the report.
- **Out:**
  - any change to the scheduler, latency hint, voices or Auto (after the findings, separately approved);
  - the rest of Phase 4.

## Branch

- **Branch:** `feat/m11-phase4-clock`, from main once 3a (PR #50) is merged. Until then, from `feat/m11-phase3-quality`, rebased after the merge: the suite uses 3a's levels.
- **The PR:** its own small one.

## Questions

1. Is 10 s cells × 5 kinds × 2 rounds the right size, or is one round enough for the tablet?
2. For run B: is serving over the LAN from the PC fine, or would you rather use the deployed GitHub Pages build of the branch (it needs a preview deploy we don't have)?
