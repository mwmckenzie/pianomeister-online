# Milestone 11 Phase 4: timing safety under load, plan

Spec: `docs/milestones/m11-phase4.md`. Branch `feat/m11-phase4-timing`, from main at `0be78cd`. **3b (#52) isn't merged yet**, so this branch doesn't have Auto's probe; see question 1.

## Today, checked against the code

What the spec says, and what the code does. Corrections are in **bold**.

- **The scheduler** (`src/audio/AudioScheduler.ts`): a worker posts a tick every 25 ms (`WorkerTicker`, `tickerWorker.ts`). The tick is handled on the main thread: `transport.update()` (note and beat events, loop wraps, the song end), then everything due up to `now + 0.1 s` (`DEFAULT_LOOKAHEAD_SEC`) goes to the sampler at exact audio-clock times. Correct as the spec says, with one correction:
  - **A stall longer than the look-ahead doesn't only make notes late: it drops them.**
    - After a late tick, the scheduler starts from `max(scheduledUntil, now − 50 ms)` (`STALE_SEC`).
    - Notes due more than 50 ms before the late tick are skipped, never played. Notes due within those 50 ms play at once, up to 50 ms late.
    - So a 200 ms stall with 100 ms of look-ahead loses the notes of about 50 ms and plays the next 50 ms late.
  - **The clock suite's `late` count couldn't see the drops.** It counts notes handed over after their time. A dropped note is never handed over, so it shows only as `missing` (expected − handed). That's why #51 read "notes on time" from the blocked cell. The numbers below count both.
- **How each control reaches the sound today** (relevant to a longer look-ahead):

  | Control                                                                        | Path                                                                                                                         | Heard                                     |
  | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
  | Pause, stop, seek (bar, ←/→, timeline), Next/Previous song                     | `timelineChange` 'pause' / 'stop' / 'seek': `releaseAll()` (30 ms fade, everything pending cancelled), then re-plan from now | at once; doesn't depend on the look-ahead |
  | Tempo                                                                          | 'tempo': the same                                                                                                            | at once                                   |
  | A hand's split, roles or flip                                                  | the song is loaded again (`showSong` → `session.load` → `setSong`): 'song', the transport stops                              | at once (it stops)                        |
  | Loop set, changed or cleared; pre-roll                                         | 'loop' / 'preRoll': `cancelPending(now)`, re-plan from now; the loop jump itself is a seek                                   | at once                                   |
  | Volume, a hand's mute/solo, pre-roll level, metronome volume, listening's mute | gain nodes (`setGains`, 15 ms smoothing)                                                                                     | at once; doesn't depend on the look-ahead |
  | Metronome mode                                                                 | `replanPending()`                                                                                                            | at once                                   |
  | Loop wrap (the loop comes round)                                               | predicted: `segmentsBetween` plans across the wrap                                                                           | on time                                   |

  So every control already cancels and re-queues, or acts after the queue. A longer look-ahead leaves only one thing to check: whether cancelling more queued voices costs anything (step 1).

- **The picture follows the audio clock: correct, with one gap.**
  - Each frame takes its position from `session.audibleTick()`: `transport.songTimeAt(visualClock.now())`, the audio clock minus the output latency.
  - `dt` (from `requestAnimationFrame` times) drives only animation: the shader time, effect decay, key fades and name layout. Nothing accumulates into the position.
  - Onsets crossed in a long frame restrike at most `MAX_SPARK_JUMP_QUARTERS`' worth.
  - **The gap, found by reading (step 2 tests it):** `songTimeAt` uses the anchors that `transport.update()` moves, and `update()` runs only on a scheduler tick. Two cases:
    - **A frame after a stall at the loop end.** If the frame runs before the tick that wraps the loop, it shows the song past the loop end for a frame, then jumps back.
    - **At every loop wrap.** Just after a wrap, the visual clock is still the output latency behind the new anchor. So the picture shows the loop start that much early (on the PC, 10–40 ms; on the tablet more).
- **The clock suite** (#51): its blocked cell is 200 ms of busy loop every 2 s, and the clock held 1.000 on the PC. Confirmed again today (below), at 100, 200 and 500 ms.
- **Known long tasks during playback:** step 3's survey is below.
  - **The seam frame:** confirmed.
  - **`Worker.onmessage` on the PC: correction.** The worker here is the hands worker (`HandsWorkerClient`). During playback, the rolling-cage planner uses one of its own; the library's background detection (after a `DETECTOR_VERSION` bump) uses another and could also answer while a song plays. It posts back the plan (structured clone, no transfer). Its promise continuation runs in the same task: on a playlist, `engine.prepareRolling` (the next song's cage quads).
  - **Background compiling:** see the survey.

## Today's numbers

### Step 1: late and missing notes with the main thread stalled

**Setup:**

- the `clock` suite's cells (Study at Lite, the dense stretch, 10 s, quiet audio), with a temporary, uncommitted change: blocked cells of 100, 200 and 500 ms every 2 s, plus a dense control;
- the muted and audible halves, two rounds each, so 4 cells per condition;
- `bf99029` (main `0be78cd` plus the spec), production build;
- strong = Chrome with the GPU, 120 Hz; weak-cpu = the same with CPU 4×.

The patch is in the scratchpad, not the repo; step 1 makes these cells permanent.

**Per cell (about 890 notes in 10 s, 4 stalls):**

| Look-ahead     | Stall  | Strong: missing | Strong: late (worst) | Weak-cpu: missing | Weak-cpu: late (worst)    |
| -------------- | ------ | --------------- | -------------------- | ----------------- | ------------------------- |
| 100 ms (today) | none   | 0               | 0                    | 0                 | 0                         |
| 100 ms         | 100 ms | 0               | 0–20 (30 ms)         | 0                 | 0–10 (26 ms)              |
| 100 ms         | 200 ms | **30–50**       | 10–20 (49 ms)        | **30–40**         | 0–20 (50 ms)              |
| 100 ms         | 500 ms | **160–170**     | 20 (45 ms)           | **160–170**       | 10–26 (47 ms)             |
| 300 ms         | 100 ms |                 |                      | 0                 | 0 (min margin +65 ms)     |
| 300 ms         | 200 ms |                 |                      | **0**             | **0** (min margin +57 ms) |
| 300 ms         | 500 ms |                 |                      | 70–80             | 10–30 (52 ms)             |
| 600 ms         | 100 ms |                 |                      | 0                 | 0 (min margin +33 ms)     |
| 600 ms         | 200 ms |                 |                      | **0**             | **0** (min margin +83 ms) |
| 600 ms         | 500 ms |                 |                      | **0**             | **0** (min margin +52 ms) |

- Notes come in tens: the dense stretch is 10-note chords. "Late" means handed over more than 5 ms (`LATE_SEC`) after its time; the margin is how long before its time a note was handed over.
- **The clock:** 0.999–1.001 in every cell, drift within ±10 ms.
- **The picture:** the motion error's p95 stayed 6.7–6.8 ms (one cell 12.0), the same as the control. The stalls drop 1.4–2.5 % of frames, which are the stalls themselves.
- **What this says:**
  - Today, a 200 ms stall loses notes. The exit's "no note late by more than 10 ms" fails by dropped notes, not only by late ones.
  - 300 ms of look-ahead meets the exit at 200 ms with ~60 ms to spare. 600 ms also covers 500 ms stalls.
  - The tablet's `Worker.onmessage` tasks were 200–390 ms: 300 ms would leave little or no margin there.
  - Strong wasn't run at 300 and 600: weak-cpu is the harder tier, and step 1's runs cover both.

### Step 3: long tasks during playback on weak-cpu

**Setup:**

- the standard suite (105 cells: 4 looks × normal and dense × 5 levels × 2 rounds, plus Study's light, loop, crossfade, pause/resume and idle at each level) on weak-cpu (Chrome with the GPU, CPU 4×, 120 Hz);
- a clean build of `bf99029` (main `0be78cd` plus the spec), quiet audio;
- long tasks = long animation frames over 50 ms in the measured part of each cell, attributed by script (`CellRecorder`).

**14 of 105 cells have one or two.** By source:

| Source                                                                                                                                                                                                                                                            | Where                                                                    | Size                                               | Cells |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | -------------------------------------------------- | ----- |
| **The playlist seam:** `Worker.onmessage` (44–97 ms), then the player's frame callback (`sn`, `PlayerView`'s own frame: `listener.frame()`, which rebuilds the timeline; 6–53 ms), then the engine's draw (`loop`, the first frame of the new timeline; 18–45 ms) | all 5 crossfade cells (Study, every level)                               | one long frame of **72–138 ms** (frames 92–142 ms) | 5     |
| `Worker.onmessage`, 7–8 ms of script inside a long frame                                                                                                                                                                                                          | Study dense, Lite and Balanced                                           | 58–71 ms                                           | 2     |
| The engine's draw and the player's frame callback, no seam (`loop` 6–7 ms, `sn` 53 ms)                                                                                                                                                                            | Crystal High normal, Classic High normal                                 | 60–65 ms, two each                                 | 2     |
| **No script attributed:** rendering, GC or the GPU process; a trace tells                                                                                                                                                                                         | Inferno Lite normal ×2 and dense, Crystal Minimal dense, Study Lite idle | 51–71 ms, one each                                 | 5     |

- **The crossfade** has the only large ones. Its long frame is 72–138 ms here; 3b's round 3 measured the seam frame at 75–83 ms.
- **`Worker.onmessage`, by reading:** the rolling-cage planner's reply (Study has rolling cages). The promise continuation runs in the same task: `engine.prepareRolling` for the next song, or `setRollingTimeline`. The worker reply is a structured clone, with no transfer list. A trace on the named build (`--trace`, unminified) confirms what runs in it before step 3 changes anything.
- **Background compiling:** nothing compile-shaped is attributed in any cell. But the suite may never compile while a song plays. The crossfade is the likeliest place (a playlist can ease into the next song's look), so I'll confirm it there in the trace and, if it never compiles, with a look change while playing.
- **GC:** the 5 unattributed frames could be GC, rendering or presentation under the CPU throttle. The trace sorts them before I call any of them GC.

## The design

### 1. The look-ahead and cancellation

- **A fixed look-ahead of 600 ms while playing** (my recommendation; question 2), replacing 100 ms. `STALE_SEC` stays: after a stall longer than the look-ahead, a note more than 50 ms overdue is still dropped rather than played in a heap.
- **Cancellation:** no new mechanism. Every path in the table above already releases or re-plans. The work is to prove it, and to guard it:
  - **A pure planner.** The choice of what to queue between `from` and `to` moves into `src/core/transport` as a pure function: segments, notes and clicks in, a list of `{ time, note }` out. Unit tests run it over a fake clock.
  - **Unit tests, each at 100 ms and 600 ms of look-ahead, over a recording output:** pause, seek, loop set/clear, the loop jump, a loop wrap, tempo, mute/solo, volume and metronome mode. For each:
    - nothing queued for after the action survives it (or, for gains, the gain changes at once);
    - no note is queued twice across a re-plan;
    - no note is dropped across a re-plan, apart from those `STALE_SEC` drops on purpose;
    - the first note after the action is queued in the same call.
  - **A fake stall in the unit tests:** a tick missed for 200 ms finds its notes queued; one missed for 700 ms drops only the overdue ones.
- **"No later than today", measured.**
  - **Benchmark:** a new `controls` cell in the clock suite. While the dense stretch plays, it seeks, pauses and plays, changes tempo, sets a loop and mutes a hand, 3 times each. Per action, the time from the call to the output's change:
    - for releases and cancels, the time `releaseAll` / `cancelPending` takes and the time of the first new note;
    - for gains, the time of the gain change.
  - Run at 100 ms and 600 ms on strong and weak-cpu. The exit is met if every action's median is within 1 ms of 100 ms's and no action's worst is worse by more than a frame.
  - **The one real cost to watch:** `cancelPending` stops up to 6× more queued voices (at most a few hundred in a dense passage). Its time is in the cell.
- **Adaptive (100 ms normally, more after a long task): not proposed.** Only if the controls cell shows a cost at 600 ms; then I'd come back with the numbers.
- **Out of scope, as in the spec:** moving the scheduler into the worker or an AudioWorklet.

### 2. The picture follows the audio clock

- **`Transport.songTimeAt` becomes wrap-aware** (a pure function, `core`):
  - for a clock time past the next loop end, it maps through the predicted wrap, as `segmentsBetween` does;
  - for a clock time before the current anchor, just after a wrap, it uses the mapping from before the wrap.

  The transport keeps the previous anchor for that. `audibleTick()` reads it, so the picture no longer depends on whether a tick has run since the wrap.

- **Unit tests (fake clock):**
  - after a 200 ms stall the position is the clock's;
  - across a loop end with no `update()` the position wraps;
  - just after a wrap, with 40 ms of latency, the position is the loop's last 40 ms, not before the loop start;
  - at a crossfade seam's `replaceSong` the position carries on.
- **e2e (`@player`, quiet audio):**
  - a 200 ms stall while playing: the next frame's `uTick` equals the transport's audible position (the test seam under `?stats=1`), never behind;
  - the same across a loop end and at a crossfade seam (`@playlists`).

### 3. No long tasks while playing

- **The seam:** the seam's three parts are separate pieces of work, and each moves out of the seam frame:
  - **the worker reply and what follows it** (above);
  - **the rebuild** (`buildTimeline`, `transport.replaceSong`'s sort, `showTimeline`): built when the next song is prepared, about `PREPARE_AHEAD_SEC` before the seam, kept ready, and swapped in at the seam (a reference swap);
  - **the first draw:** the new timeline's buffers uploaded and programs compiled in the frames before the seam (`renderer.initTexture`, and `renderer.compile` with `KHR_parallel_shader_compile` as 3a's background compiling does), so the seam frame draws only.

  Each part is measured on its own (the crossfade cells, strong and weak-cpu) before and after its change. **The goal:** the crossfade has no dropped frame on either tier.

- **Worker messages:** the plan reply is transferred, not copied: its arrays become typed arrays in a transfer list. Work that still blocks a frame (`prepareRolling`'s quads) is split into steps between frames, a song's worth over several frames before the seam.
- **Song preparation** (`PlaybackSession.prepare`, `buildTimeline`, `computeHandCages`): moved off the main thread only if the survey shows it during playback or opening a song blocks for more than 100 ms on weak-cpu. Not measured yet: the survey doesn't show it during playback outside the seam. Step 3 times opening a song on weak-cpu (`pm-song` marks) before deciding.
- **The benchmark:** `CellRecorder` already attributes long animation frames by script. It gains the frame's own render time and the slowest script's function name, so each long task in a cell has a source.

### 4. Auto's probe and the first song

Waits for 3b. After #52 merges, I rebase onto main and run `perf:first-frame` cold and warm, alternating main-before-3b and the branch, on weak-cpu (CPU 4×). If the probe is the cause, it starts after the first song's first frame.

## Order of work

1. The clock suite's 100/200/500 ms blocked cells and the `controls` cell, with `missing` shown next to `late` in the text summary. Benchmark code only.
2. The pure planner and its tests; then the look-ahead at 600 ms. Clock suite and controls cell before and after, strong and weak-cpu.
3. The wrap-aware position, its unit tests and e2e.
4. The seam and worker messages, the survey again after each change.
5. Step 4, once 3b is in.
6. The fast loop throughout; full validation once before the PR, on a clean build of the exact commit.

## Tests

As the spec lists:

- **Unit:** the planner and the wrap-aware position.
- **e2e:** the stall cells' notes; controls at once; the position after a stall, a loop end and a seam.
- **Benchmark:** the clock suite (with the new cells), the standard suite's crossfade cells, long tasks per cell.
- **Pixels:** only if the seam work changes drawing.

## Questions

1. **3b first?** The spec says to branch from main with 3b merged, but #52 is still open. I've branched from `0be78cd`, which has no probe. Steps 1–3 don't touch 3b's code, so I'd **build them now and rebase once #52 merges**, then do step 4. Or wait for #52?
2. **The look-ahead: 600 ms fixed (my recommendation), 300 ms, or adaptive?**
   - 300 ms meets the exit on the PC.
   - 600 ms also covers 500 ms stalls, and the tablet's 200–390 ms `Worker.onmessage` tasks with margin.
   - Every control already cancels or acts after the queue, so the longer value should cost nothing audible. The controls cell checks that before it ships.
3. **The picture at a loop wrap** (the "gap" above): fix it in this phase as part of step 2? The fix is `core`-only and small. The visible change: the loop's last 10–40 ms show to the end instead of the loop start showing that much early.
4. **The unattributed long frames** (51–71 ms, 5 cells, one in idle): if the trace shows GC, or the GPU process's presentation under the CPU throttle, I'd report them and count them as the exit's GC exception. If it shows our rendering, I'd fix it in this phase. Is that the line you want?
