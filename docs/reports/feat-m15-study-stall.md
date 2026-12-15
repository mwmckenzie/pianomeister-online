# Milestone 15: Study's dense-passage stall — report

Branch `feat/m15-study-stall`. Spec: `docs/milestones/m15.md`.

## Round 1 — find the cause (2026-12-14)

### Summary

- **The stall is the rolling hand cages arriving.** Study is the only look the bench runs that draws rolling cages. A song's cage plan is computed in a worker of its own (`RollingCagePlanner`, milestone 11.5). When the plan comes back, the main thread turns it into cage quads (`rollingCageQuads`, mostly its `touchCuts`) and puts them on the highway (`showRolling`). All of it runs in one task, in the promise continuations of the worker's reply. That's why Chrome names the task `Worker.onmessage`.
- **It's built twice.** The watch that re-plans the cages (`PlayerView`, on show, style, the planner settings and the loop) returns a new array each time. So Vue counts any re-run as a change, even when every value is the same. Opening a song, applying a look, or setting the same loop again plans twice. The second plan comes from the cache, but each continuation builds every quad again, in the same task: **the task does the work twice**.
- **Nothing made it longer since 10 December; it moved.** The plan, the quads and the code are the same on both commits (timed below). On 10 December the task already ran, in every dense Study cell, but inside the cell's warm-up, which the bench doesn't count. After the start-up work that followed that run, the warm-up has much less else in it, so it now ends on time. The worker's plan takes as long as before, so its reply now lands after the window has opened.
- **The odd Minimal cell is a gap in the bench's measurement.** The same task started just before the window opened and ran on past it. The bench counts nowhere a stall that starts before the window but ends inside it, yet the notes it held up were dropped in the window.
- **Not garbage collection, and not the piano in memory.** GC was 30 ms of the 1.1 s task in the desktop trace, and the work is the same with no piano at all (timed in Node).
- **It isn't only the bench.** In everyday use the same task runs whenever Study (or Blueprint) shows a song's rolling cages:
  - a song opened and played within the plan's few seconds;
  - a loop set or changed while playing (a loop is planned as its own passage);
  - a change of the cage planner's settings;
  - a playlist's next song queued while the current one plays. Its quads are built "between frames", but one hand at a time, and on the tablet each hand is hundreds of ms.
- **Proposed fix** (below): build the quads once, in the worker, and send them back packed for the engine, so the main thread only places them. Plus the two small fixes: plan and build once, and close the bench's gap.

### How it was found

#### 1. The desktop trace

`npm run bench:render -- --suite=standard --cells="study high dense r1, study minimal dense r1, classic high dense r1" --gpu --muted --throttle=6 --trace-run` (unminified build, CPU 6×, muted).

Two tasks of 1,100.6 ms and 1,083.5 ms, both `HandlePostMessage` → `worker.onmessage`, one per Study cell:

| Function (self time)                             | First task | Second task |
| ------------------------------------------------ | ---------- | ----------- |
| `touchCuts` (in `rollingCageQuads`)              | 547.7 ms   | 538.7 ms    |
| `rollingCageQuads`                               | 129.2 ms   | 173.4 ms    |
| `firstPast` (its binary search)                  | 52.1 ms    | 57.0 ms     |
| an anonymous function in `touchCuts`             | 50.9 ms    | 40.3 ms     |
| `xAt`                                            | 42.5 ms    | 30.9 ms     |
| `worker.onmessage` (the reply's deserialization) | 36.8 ms    | 35.4 ms     |
| garbage collection                               | 30.6 ms    | —           |
| `setRollingCages`                                | —          | 28.3 ms     |

Classic's dense cell had nothing like it: no task over 70 ms.

#### 2. The instrumentation (new; the bench and `?stats=1` only)

- **The probe** (`src/core/probe/`): every worker message is timed with its worker, its type, the handler's own time and its size, plus the worker's own time on it. The worker measures the size and its time on its side, so the main thread doesn't pay for them. Spans time the scheduler's tick (`tick: transport`, `tick: schedule`) and the cage work (`cages: quads right/left`, `cages: show`, `cages: prepare <hand>`). The JS heap is read before and after each event (Chrome only).
- **Off by default.** It's on during the bench and with `?stats=1` (`pianomeisterProbe.take()` reads it). Off, each call is one check.
- **The bench** records the probe from each cell's setup on, so the song's setup and the warm-up are covered, not only the window. Each cell's result gains:
  - `probe`: events with times from the window's start (negative before it), and every message summed per worker, type and side of the window;
  - `beforeWindow`: the long animation frames before the window, with their scripts (invoker, function, file) and whether they ran on into the window.
- **The workers named:** `ticker` (`WorkerTicker`), `hands` (the library's hand detection) and `cages` (the rolling cage planner, a `HandsWorkerClient` of its own).

The same three cells at CPU 6× (`bench-m15-probe-6x.json`), the plan's reply:

| Cell                   | The `cages` reply                                                 | The work after it, in the same task                                                  | Notes                                                       |
| ---------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------- |
| Study High dense r1    | at +143 ms (in the window); handler 0 ms; worker 1,149 ms; 659 KB | quads 221 + 612 ms, show 70 ms, **then quads again** 90 + 404 ms, show 37 ms: 1.43 s | **70 dropped, 10 late**; the window's longest task 1,496 ms |
| Study Minimal dense r1 | at −1,310 ms (before the window); worker 1,059 ms; 659 KB         | quads 176 + 409 ms, show 44 ms, quads again 80 + 348 ms, show 76 ms                  | none dropped: it all ended 157 ms before the window         |
| Classic High dense r1  | none (no rolling cages)                                           | —                                                                                    | none dropped                                                |

- **The double build is in every reply:** the quads for both hands, twice over, with two `showRolling` calls.
- **The message handler itself takes 0–0.3 ms.** The reply resolves a promise, and the build runs in its continuations, inside the same task. So a handler's own time doesn't show the cost; the spans and the long-frame script attribution do.
- **This run reproduced the tablet's drops on the desktop:** in High, the reply landed in the window. The previous run's replies landed in the warm-ups. Where it lands depends on the worker's planning time (1.06–1.15 s here) against the setup and the 1.5 s warm-up.

#### 3. 10 December against today

**The same work.** The plan and the quads for the dense cells' song (`long-demo.mid`, the bench's hands, Study's planner settings), in Node, unthrottled, median of 7:

| Commit                               | Notes  | Outlines | Positions | Quads | Plan (worker) | Quads (main thread) |
| ------------------------------------ | ------ | -------- | --------- | ----- | ------------- | ------------------- |
| 5195982 (10 December's tablet build) | 12,688 | 160      | 1,905     | 7,271 | 2,537 ms      | 88.5 ms             |
| b07e956 (today's `main`)             | 12,688 | 160      | 1,905     | 7,271 | 2,463 ms      | 88.8 ms             |

- `rollingCageQuads.ts` hasn't changed since 10 December.
- The plan's input gained one optional field (`barOneStartTick`).
- Study used rolling cages on both dates.
- The dense cells play `long-demo.mid` on both.

**Where it landed.** The tablet files, dense cells (`warmUpLongest`: the longest frame in the warm-up):

|                                  | 10 December | 14 December, standard        |
| -------------------------------- | ----------- | ---------------------------- |
| Study, warm-up's longest frame   | 0.86–2.39 s | 0.12–0.76 s                  |
| Study, window's longest task     | 93–238 ms   | 838–1,169 ms (9 of 10 cells) |
| Classic, warm-up's longest frame | 0.60–1.57 s | 0.05–0.75 s                  |

- **On 10 December** the cage task sat in every Study warm-up, on top of 0.6–1.6 s of other start-up stalls (Classic's warm-ups show those alone). The window saw only smaller `Worker.onmessage` tasks.
- **Milestone 11's later phases** (3b and 4, the shader programs kept and the songs built ahead) removed most of those stalls. The warm-up now ends close to its 1.5 s, while the worker's plan still takes seconds on the tablet, so its reply lands in the window.
- **So the 2–3× was never the task growing:** the window simply didn't see it before.

#### 4. The odd Minimal cell (round 1, standard: 50 dropped, no long task)

Three rules in `CellRecorder` combine to hide a stall that starts just before the window opens:

1. The warm-up's "longest" is the longest gap between frames before `start()`, and `start()` resets the frame clock, so the gap spanning the start is counted in neither.
2. Long-frame entries are dropped while not recording, and the window keeps only those that start at or after `start()`.
3. Dropped notes are counted from `start()`. After a stall, the ticker's next tick drops the notes that went stale, and that tick runs right after the warm-up's timer, so inside the window.

So the cage task began in the warm-up's last moments, the window opened as it ended, and its 50 dropped notes were counted with no task to show for them. The tablet file gives a 116 ms warm-up longest and nothing in the window, as this predicts. The new `beforeWindow` list keeps such a frame and flags it `endsInWindow: true`, so the tablet run will show it directly. Counting it in the window's numbers is part of the round 2 fix.

#### 5. Garbage collection and memory

- **GC:** 30.6 ms inside the 1,100.6 ms task (desktop trace).
- **The work without the piano:** the plan and quads take the same time in Node, with no piano and nothing else in memory.
- **What's left to check on the tablet:** the probe now reads the heap before and after each event. Android Chrome rounds `performance.memory` (milestone 14 saw it stuck at 9.5 MB), so the tablet's figures may say little.
- **Not available:** `performance.measureUserAgentSpecificMemory()` needs a cross-origin-isolated page, and the app isn't one.

### Proposed fix (round 2), for your approval

1. **Build the quads in the worker** (the main change):
   - The `cages` request returns the plan and both hands' quads.
   - The quads are packed into typed arrays and transferred, not cloned, so the reply costs the main thread almost nothing.
   - `rollingCageQuads` and what it uses (`keyLayout`, `KEYBOARD`, the cage rules) are pure functions; they move to `core/` or are imported by the worker as they are.
   - The beat function comes from the song's bar map, which the worker can build from the input it already gets.
   - The playlist's queued song (`prepareTimelineCages`) and a loop's own plan get their quads the same way.
   - What remains on the main thread is `showRolling`: 37–76 ms at CPU 6×, about the tablet's speed. That's still over the 50 ms budget, so the worker also lays out the cage layer's per-instance arrays, and the main thread hands them to the GPU.
2. **Plan and build once:**
   - The watch compares a key, not a new array.
   - The engine keeps each plan's quads (as `prepareRolling` already does), so showing the same plan again builds nothing.
3. **The bench sees it:**
   - A long frame that starts before the window and ends in it counts in the window's long tasks and frames, since its dropped notes already count there.
   - Each cell's result names its longest task's worker, type and work (spec item 5), from the probe and the long-frame scripts together. A handler's own time misses the continuations that run in its task, so it can't do this alone.
4. **Tests:**
   - unit tests for the packed quads (the same as today's, both hands, round trip);
   - a test that showing the same plan twice builds once;
   - the bench's e2e test checks the attribution.

**Not proposed:**

- **Making `touchCuts` faster.** It scans every other-hand outline for each outline, and every rest for each slice, so it could be several times faster. But even 5× faster leaves a few hundred ms on the tablet, on the main thread. In the worker its speed matters much less; worth doing later.
- **An AudioWorklet scheduler.** The scheduler isn't the problem: the longest tick was 54 ms at CPU 6×, right after the stall, catching up.

### Checks

- **`npm run check`:** pass. 1,636 unit tests, 9 of them new (the probe, the probe's summary), 0 errors, 17 warnings (as on `main`).
- **`npm run test:e2e:affected`** (`@smoke @bench @player @looks @hands @library @stats`): 167 passed. New checks:
  - the bench's cells carry the probe, and the Study dense cell has the cage spans;
  - `?stats=1` turns the probe on, and its ticks and tick spans are read from the page.
- **No sound anywhere:** the desktop runs used `--muted`, and Playwright's Chrome is muted.

### Against the targets (round 1: nothing fixed yet)

| Target                                                               | Today                                                                                     |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Dense Study cells on the Tab S4: no task over 50 ms, 0 dropped notes | not met: 0.7–1.2 s, 10–50 dropped (milestone 14's files); this round's tablet run pending |
| The other looks no worse                                             | unchanged: no app code changed beyond the probe, off outside the bench and `?stats=1`     |
| Desktop unchanged or better                                          | unchanged, same reason                                                                    |

### The tablet run (for Matt)

As in milestone 14, over Wi-Fi.

- **The build:** the production build of this branch, served at `http://192.168.2.30:4173/pianomeister-online/#/bench`.
- **Chrome's flag:** "Insecure origins treated as secure" still lists that address from milestone 14.
- **The suites:** `standard`, then `samples`. Close the other tabs, and download each result before starting the next.

### Known issues and open questions

- **The worker's planning time on the tablet is a guess:** a few seconds, from the cells' timing. The tablet run's probe gives it (`workerMs` on the `cages` message).
- **The double plan also re-runs the plan's continuations for loops,** which a loop change triggers during playback. The fix covers it.
- **Blueprint draws rolling cages too.** The bench doesn't run it, but the fix is the same for it.

### The tablet's baseline (2026-12-15, round 1's build)

Matt ran it on the Tab S4 over Wi-Fi with the other tabs closed, on 2b0a6c5:

- `test-results/bench/bench-tablet-2026-12-15-0607.json`: the standard suite;
- `test-results/bench/bench-tablet-2026-12-15-0613.json`: the samples suite.

**The cage plan in the worker** (`workerMs` on the `cages` message):

| Study cells (standard)              | Plan in the worker | Reply, from the window's start | Main thread after it (quads ×2 + show ×2) | Longest task | Dropped / late |
| ----------------------------------- | ------------------ | ------------------------------ | ----------------------------------------- | ------------ | -------------- |
| dense (long demo), 10 cells         | 4,156–4,837 ms     | +2,648 to +3,318 ms            | 810–1,058 ms                              | 841–1,119 ms | 20–40 / 0–10   |
| normal (Canon), 10                  | 806–1,193 ms       | −706 to −331 ms                | 77–141 ms                                 | 0–105 ms     | 0 / 0          |
| light (Invention), 5                | 212–333 ms         | −1,341 to −1,150 ms            | 7–33 ms                                   | 0–75 ms      | 0 / 0          |
| loop, pause/resume, idle, crossfade | 205–1,002 ms       | all before the window          | 40–144 ms                                 | 0–98 ms      | 0 / 0          |

- **The stall's parts on the tablet:**
  - each "cages: quads" span is 55–136 ms for the right hand and 311–454 ms for the left;
  - each "cages: show" is 30–38 ms;
  - all of it twice, as on the desktop.
- **The light passages are clean only because they plan in time:** their plans land 0.3–1.3 s before the window, in the warm-up. Their main-thread cost (77–141 ms for Canon) is over 50 ms too; it just isn't measured.
- **The other looks' dense cells are clean:** 30 cells of Classic, Inferno and Crystal, longest task 0–114 ms, 0 dropped.
- **The samples suite** (the second pass of samples loading during the plan):
  - the worker takes 4,350–7,225 ms, longer because the decoding competes for the CPU;
  - 11 of 12 dense Study cells got a reply in the window;
  - one reply came after its window ended: 0 dropped.
  - One cell asked twice: a reply at −481 ms (8,102 ms in the worker) was for the previous cell's song object, dropped unused, and the same plan was computed again. Round 2's cache removes that.

**The Minimal-type case on the tablet:**

- **Not the cages:** no cage stall started before a window. The worker needs 4.2–4.8 s, longer than the setup and warm-up, so the reply always lands inside.
- **Other straddling frames:** frames that began before the window and ended in it appeared in 14 cells. All were 50–114 ms (standard) and up to 214 ms (samples, Study Lite dense r1). They were the bench's own start-of-cell timer (120 ms in the 214 ms one) and the first frames, not a worker. They are counted from round 2 on.
- **A second gap, found in the samples file** (Study Lite dense r1, the plain cell):
  - the reply came at +4,365 ms, so its ~1 s stall ran past the window's end (5,379 ms);
  - the window recorded a longest task of only 88 ms, but 30 dropped notes;
  - `stop()` ran just after the stall, before the browser had delivered its long-frame entry. Round 2 flushes the entries at `stop()`.

## Round 2: the fix (2026-12-15)

Approved as proposed in round 1, with four additions: the fix covers any look that shows cages; the plan is cached by song and hands; the cages fade in when they arrive; and the placing is measured, batched if over 50 ms.

### What changed

**The cages worker builds everything** (new `RollingCageBuilder`, request `cageBuild`):

- In the worker:
  - the song's plan, plus a loop's own plan spliced in;
  - both hands' quads (`rollingCageQuads`, unchanged);
  - the quads packed into the cage layer's own instance buffer (`packCageQuads`, layout `CAGE_PACKING`: 23 floats an instance), plus a Float64 copy of each instance's ticks for culling.
- The reply transfers the four arrays (`postMessage` with `transfer`), so nothing is cloned. Only the pedal holds are cloned, a few hundred small objects.
- The worker keeps the last 4 song plans, so a loop on a song already planned plans only the loop.
- **The main thread only places** (`Engine.setRollingCages(build)`):
  - wraps the arrays in a geometry (`CageLayer.setPacked`; By bar's quads are packed once per song the same way);
  - finds the culling spans from the ticks (`NoteSpans` now takes packed ticks);
  - sizes the window buffers, and sets the pedal's tails.
- **The playlist's timeline** uses the same builds: `placePackedCages` copies each song's instances onto the timeline (ticks moved, deck set).
- **Any look:** the fix is in the rolling cages' path, which every look showing Rolling cages takes; nothing is specific to Study. Blueprint and custom looks with cages get it too.
- **Removed:**
  - the main thread's `prepareRolling` and `prepareRollingHand`;
  - `spliceLoopPlan`'s call in the player (it runs in the worker);
  - the `cages` request, now `cageBuild`.

**Planned and built once:**

- **The cache** (`RollingCagePlanner`) holds up to 8 builds, oldest out first. A build is about 0.9 MB for the long demo. Its key is the song's file (`Song.id`, the SHA-256 of its bytes), each note's hand, the meter override, the planner settings and the loop.
  - Not in the key: the look, the quality, the position, the loaded-song object. A cell, a look change or a seek on the same song and hands never plans again.
  - A new hand assignment, another file or other planner settings plan again.
  - A failed build isn't kept.
- **The watch** compares one joined string, so it runs only when one of its values changes. The array it returned before was new each time, so every settings write planned and placed again.
- **The engine** ignores a build it has already placed.

**While the plan computes, and when it arrives:**

- **Meanwhile, the highway shows no hand cages at all,** as today. Everything else draws: notes, keyboard, pedal cage, lines, effects. Rolling never shows By bar's cages in the meantime (milestone 11.5's rule: never a visible swap of styles).
- **Decision: a 250 ms fade-in** (ease-out) when the cages arrive where none were. It's a uniform (`uAppear`) on the hand cage layers, shared by their glow twins, so it costs nothing per frame.
- **When the fade is skipped:**
  - in reduced motion, on a pinned animation clock (tests, captures) and on frozen frames: the cages appear at once;
  - when a new build replaces cages already shown (a loop, other planner settings): no fade.
- **The time until cages appear** is now the worker's build time. The tablet run reports it per cell (`cages.placedAfterMs`, from the song being set).

**The bench:**

- A long frame that began before the window and ran into it now counts in the window's long tasks, its whole length. `longTasks.straddling` says how many did.
- The long-frame entries still pending are flushed at `stop()` (`takeRecords`). This is the second gap, from the samples file.
- `longTasks.longest` names the longest frame's cause:
  - its 3 longest scripts;
  - the worker messages inside it (worker, type, the handler's and the worker's time);
  - its 5 longest probe spans.
- `cages` per cell:
  - `placedAfterMs`: from the song being set to the cages placed;
  - `placeMs`: the placing itself;
  - `firstFrameMs`: the CPU time of the first frame that draws them, when their window buffers are filled and uploaded.

### Placing on the main thread: measured, no batching needed

The standard suite's dense cells on the desktop at CPU 6× (`test-results/bench/bench-m15-r2-6x-a.json`). Round 1's comparisons put the tablet at about desktop 3×, so 6× is the harsher case.

| Cell                   | Longest task    | Dropped / late | Placing | First frame with them | Placed after the song was set | Built in the worker                 |
| ---------------------- | --------------- | -------------- | ------- | --------------------- | ----------------------------- | ----------------------------------- |
| Study Ultra dense r1   | none over 50 ms | 0 / 0          | 26.6 ms | 14.1 ms               | 2,098 ms                      | 1,145 ms (once, 880 KB transferred) |
| Study High dense r1    | none            | 0 / 0          | 14.0 ms | 25.7 ms               | 309 ms (cached)               | —                                   |
| Study Minimal dense r1 | none            | 0 / 0          | 15.6 ms | 14.7 ms               | 304 ms (cached)               | —                                   |
| Study High dense r2    | none            | 0 / 0          | 23.8 ms | 15.4 ms               | 444 ms (cached)               | —                                   |
| Classic High dense r1  | none            | 0 / 0          | —       | —                     | —                             | —                                   |

- Round 1 at the same settings: a 1,496 ms task, 70 dropped (Study High r1).
- **The cached cells** place right after the song is set. Most of those 300–440 ms is setting the song itself at 6×.
- **Placing and its first frame stay under 30 ms** at 6×, under the 50 ms limit with room to spare, so I haven't batched them. If the tablet's `placeMs` or `firstFrameMs` comes out over 50 ms, round 3 batches them.

### Decisions not in the instructions

- **The fade:** 250 ms, ease-out, skipped as above.
- **The cache's size:** 8 builds in the player (about 7 MB at most for dense songs), 4 song plans in the worker.
- **The cache key uses the file hash, not the song's library id,** so the same file in two places shares a plan.
- **Straddling frames count their whole length** in the window's long tasks, not only their part inside it: the notes they held up are counted there. That changes `longestMs` against older runs only in cells that had one.

### Checks

- **`npm run check`:** pass. 1,654 unit tests (18 new), 0 errors, 17 warnings (as on `main`). The new tests:
  - packing: every attribute where the layer reads it, the open and closed ends, the stable sort, the unrounded ticks;
  - the timeline's placement;
  - the builder: the same arrays as the engine built before, the loop spliced with the song planned once, the plan cache's key;
  - the planner's cache: by file and hands, not by object; a loop under the song's plan key; the oldest dropped; a failure not kept;
  - culling from packed ticks against culling from the notes;
  - the longest task's attribution.
- **`npm run test:e2e:affected`** (`@smoke @bench @player @looks @cages @hands @library @stats @loop @playlists @touch`): 276 passed (chromium and polish). The bench's test now checks, per cell:
  - the cages placed;
  - the straddling count;
  - at most 2 builds over 3 cells (two songs): built once per song.
- **The new fade test** (`@cages Rolling: its cages fade in when the plan arrives`) samples every frame of a fresh load:
  - some frame part of the way in, the last fully shown;
  - passed 3 of 3 with `--repeat-each=3`;
  - **shown to fail** with the fade disabled (`Expected: true, Received: false`), then restored.
- **The counters project:** passed. Instances per position are unchanged, so the packed build draws exactly what the main thread drew.
- **Viewed:** Minuet with Rolling, screenshots during the fade and after: the cages come in faint, then fully drawn.
- **No sound:** the desktop bench ran with `--muted`, and Playwright's Chrome is muted.

### Against the targets

| Target                                                         | Round 2                                                                                                                                            |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dense Study cells on the Tab S4: no task over 50 ms, 0 dropped | met on the desktop at CPU 6×; the tablet run is next                                                                                               |
| The other looks no worse                                       | Classic High dense at 6×: no long task, 0 dropped. Their path changed only in packing By bar's quads once per song instead of at each style switch |
| Desktop unchanged or better                                    | the main thread no longer builds quads; the counters (instances per position) are unchanged, see the checks                                        |

### The tablet run (for Matt)

As before, over Wi-Fi:

- **The build:** this branch's head, at `http://192.168.2.30:4173/pianomeister-online/#/bench`.
- **The suites:** `standard`, then `samples`. Close the other tabs, and download each before the next.
- **What to look at per dense Study cell:**
  - `longTasks.longestMs` and `longest` (what it was);
  - `audio.dropped`;
  - `cages.placeMs` and `cages.firstFrameMs` (batching if over 50 ms);
  - `cages.placedAfterMs` (the time until cages appear: about 4.5 s expected in the first dense cell, near 0 afterwards from the cache).

### Known issues and open questions

- **Only a song's first showing waits for its plan:** about 4.5 s on the tablet for the long demo, cages-less in the meantime. A faster `touchCuts` would shorten that (not in this milestone).
- **The bench measures the cold plan only in its first dense Study cell:** the cache serves the others. That's what a player sees, but cold-plan cells are now one per song per run.

### Manual review checklist (round 2)

- [ ] Study with the long demo: no cages for a few seconds, then they fade in over a quarter-second.
- [ ] A loop on it, and changing the planner settings: the cages change without a fade, and without a hitch.
- [ ] Changing look or quality, or seeking: the cages stay, with no new plan.
- [ ] A playlist with Rolling cages through a crossfade: the next song's cages are there at the seam.
- [ ] The tablet run against the targets.

### Manual review checklist

- [ ] The cause and its evidence: the trace's functions, the probe's spans, the double build.
- [ ] The 10 December comparison: same work, a different place in the cell.
- [ ] The Minimal cell's explanation.
- [ ] The proposed fix: the quads and the cage layer's arrays built in the worker, built once, and the bench's gap closed.
- [ ] The tablet run: the standard and samples suites, with the other tabs closed.

## Round 3: the close-out (2026-12-15)

### The tablet run of round 2

Matt ran it on the Tab S4 over Wi-Fi, on 008182c (`test-results/bench/bench-tablet-2026-12-15-0658.json`): the standard suite only.

- **0 dropped and 0 late notes in all 105 cells.**
- **Dense Study's longest task:** 66–94 ms, from about 1,100 ms. The Lite and Minimal cells had none over 50 ms.
- **The remaining 50–118 ms frames** carry little or no app script time: 5–8 ms of `FrameRequestCallback · loop`, and no worker message or probe span inside them. They show up equally in the Classic, Inferno and Crystal dense cells (0–118 ms). That's the device's frame overhead, not ours.
- **The cache:** the worker built 3 times in 105 cells, once per song: Canon in 1,272 ms, the long demo in 5,661 ms, the Invention in 364 ms.
- **The time until cages appear:** 5.9 s in the first, uncached dense cell (Ultra r1). In the cached cells it's 206–330 ms after the song is set, mostly the song's own setup.
- **The place step:** 1–13 ms in every cell; the uncached cell's was 13.3 ms.
- **The first frame drawing the cages** (`firstFrameMs`):
  - 5.1 ms where the cages arrived on their own, during play (Ultra r1, uncached);
  - 22–355 ms in the cached cells. There the cages are placed while the song is still being set up, so that frame is the new song's first frame too, before the window opens. It isn't the cages' cost.
- **The samples suite crashed the tab three times in a row** (4 GB of device memory), so it has no run. This is recorded as a known device limit (brief decision 137). "Piano memory" stays on the roadmap.

### Decisions (Matt's)

- **The Tab S4 is no longer a performance target,** only a "loads and plays" floor. Decision 137 is revised to say so: the budget counts app-attributed tasks. CLAUDE.md's budget line now says the same.
- **Milestone 15's targets are met** as "no app-attributed task over 50 ms and 0 dropped notes".
- **No batching:** the place step is 1–13 ms on the tablet.
- **Device validation** moves to a current mid-range phone. It's a line in the roadmap's entry, with a final "loads and plays" check on the Tab S4.

### What changed this round

- `docs/brief.md`: decision 137.
- `CLAUDE.md`: the playback budget line.
- `docs/roadmap.md`:
  - history rows for #64 (the licence, standalone) and #65 (milestone 15);
  - milestone 15 done in the plan, the planned list and its section;
  - the Device validation line.
- This report.
- The PR's title and description, for the squash merge.
- The LAN preview server is stopped.

### Against the targets (final)

| Target                                         | Result                                                                                      |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Dense Study, no app-attributed task over 50 ms | met: the longest frames (66–94 ms) carry 5–8 ms of app script, the same as the other looks' |
| Dense Study, 0 dropped notes                   | met: 0 dropped and 0 late in all 105 standard cells                                         |
| The other looks no worse                       | met: their dense cells 0–118 ms, 0 dropped, as before                                       |
| Desktop unchanged or better                    | met: no long task in dense cells at CPU 6×; the counters are unchanged                      |

### Manual review checklist (round 3)

- [ ] Decision 137's revision and the Tab S4's last numbers.
- [ ] The roadmap: the history rows, milestone 15 done, the Device validation line.
- [ ] The PR's title and description, before the squash merge.
