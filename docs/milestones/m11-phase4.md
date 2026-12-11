# Milestone 11, Phase 4 — Timing safety under load

Added 2026-12-11. Branch: `feat/m11-phase4-timing`, from `main` (`0be78cd` or later, with 3b merged). One PR.

Starting point: the Phase 4 section of `docs/milestones/m11-performance.md`, its first step (the audio clock trace, #51), and two parked roadmap items it absorbs: **Playlist seam frame** and **Main-thread long tasks**. Where this spec differs from the brief, this spec wins. Tablet measurement stays parked in "Tablet validation (Galaxy Tab S4)"; this phase is measured and validated on the PC tiers (strong, weak-cpu, the Floor).

## Goal

A practice app's first promise is time. A slow frame may look rough, but **a note must never sound late, and the picture must never lag the sound**, whatever the renderer, the main thread or a playlist seam is doing.

## Today (check and correct in the plan)

- **The scheduler** (`AudioScheduler`) uses the "two clocks" pattern: a worker ticker wakes it about every 25 ms, and it schedules notes up to **100 ms ahead** (`DEFAULT_LOOKAHEAD_SEC`). The tick is handled on the **main thread**, so a main-thread stall longer than about 100 ms can leave notes unscheduled when they're due.
- **The picture** follows the audio clock each frame (the 3a and #51 reports say so). Confirm that nothing accumulates frame deltas.
- **The clock suite** (#51) already has a "blocked" cell (a 200 ms busy loop every 2 s) and records late notes, the clock's rate and long tasks; on the PC the clock held 1.000.
- **Known long tasks during playback:**
  - the playlist seam frame: the timeline rebuild's first draw when the next song is placed, 45–57 ms on the PC tiers, preceded by the worker's message (16–21 ms on weak-cpu);
  - `Worker.onmessage` handlers of 200–390 ms on the tablet (smaller on the PC; measure);
  - background compiling (3a) never holds a frame while playing; confirm it adds no long task either.

## The work

### 1. Notes on time when the main thread stalls

- **Measure first:** the blocked cell at 200 ms, plus new cells at 100 ms and 500 ms, on strong and weak-cpu. Report late notes (count and how late), per cell.
- **Then make stalls harmless.** The plan proposes the mechanism, with numbers. My expectation:
  - a **longer look-ahead** while playing (for example 300 ms) so that a 200 ms stall finds its notes already queued;
  - everything that changes what's queued (pause, seek, loop jump, tempo change, mute/solo, volume, a hand's split edit) **cancels and re-queues** the affected notes at once, so a longer look-ahead never makes a control feel slow. Measure that: the time from the action to the change being heard must not get worse;
  - optionally **adaptive**: 100 ms normally, more after a long task is seen. Only if a fixed value costs something measurable.
- **Moving the scheduler into the worker or an AudioWorklet** is out of scope unless the plan shows a longer look-ahead can't meet the exit criteria.

### 2. The picture follows the audio clock

- Confirm, with a test, that the visual position comes from the audio clock each frame: after a 200 ms stall the next frame shows the right position (it skips ahead, never lags).
- Same at a loop jump and at a crossfade seam.

### 3. No long tasks while playing

- **Find every long task (> 50 ms) during playback** on weak-cpu with the benchmark's long-task attribution, apart from garbage collection. Report each source, its size and where it happens.
- **The playlist seam frame:** trace the first draw after the next song is placed, and spread or pre-build its work (buffers uploaded and programs compiled before the seam), so the crossfade has no dropped frame on strong and weak-cpu.
- **Worker messages:** find what they carry during playback (plans, cages, detection results). Transfer instead of copying where possible, and split anything that still blocks a frame into steps between frames.
- **Song preparation** (`buildTimeline`, bar maps, cage computation): move it off the main thread only if it shows up during playback (for example when a playlist prepares the next song) or blocks opening a song by more than 100 ms on weak-cpu.

### 4. Auto's probe and the first song (roadmap idea from 3b)

- Measure whether the probe, starting at the player's first idle second, slows the first song's load or first frame on weak-cpu. If it does, start it after the song's first frame instead.

## Exit (from the brief, on the PC tiers)

- **Blocked main thread:** with a 200 ms stall every 2 s, no note is late by more than 10 ms on strong and weak-cpu; with 500 ms stalls, report what happens and how gracefully.
- **Controls stay instant:** pause, seek, loop jump, tempo, mute/solo and volume take effect no later than today.
- **No long tasks during playback** in the benchmark on weak-cpu, apart from GC; the crossfade has no dropped frame on strong and weak-cpu.
- **The clock** stays at 1.000 throughout (the #51 trace, quiet audio).

## Tests

- **Unit:** the scheduler's look-ahead and cancellation (pause, seek, loop jump, tempo, mute) as pure functions over a fake clock; no note scheduled twice or dropped across a re-queue.
- **e2e:** a stalled main thread doesn't move a note (the clock suite's blocked cells, quiet audio); controls during playback still take effect at once.
- **Benchmark:** the clock suite with 100/200/500 ms blocked cells; the standard suite's crossfade cells; long tasks per cell.
- **Pixels:** unchanged unless drawing changes; if the seam work changes drawing, run the pixel review.
- Fast loop while iterating; full validation once before the PR, on a clean build of the exact commit, with the commit id recorded. All PC runs stay inaudible (the quiet default).

## Process

- **Plan first** (`docs/milestones/m11-phase4-plan.md`): today's numbers for steps 1 and 3, the proposed look-ahead and cancellation design, and your questions; then stop for my review.
- Commits are fine; push only with my approval.
