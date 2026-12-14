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

### Manual review checklist

- [ ] The cause and its evidence: the trace's functions, the probe's spans, the double build.
- [ ] The 10 December comparison: same work, a different place in the cell.
- [ ] The Minimal cell's explanation.
- [ ] The proposed fix: the quads and the cage layer's arrays built in the worker, built once, and the bench's gap closed.
- [ ] The tablet run: the standard and samples suites, with the other tabs closed.
