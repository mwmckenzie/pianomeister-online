# Measuring performance

Milestone 11. The benchmark is at `#/bench` (Settings → About → Benchmark). It runs the real player and changes nothing you keep. Results stay on the device until you download them.

## On this machine

| Command                                          | Does                                                                                    |
| ------------------------------------------------ | --------------------------------------------------------------------------------------- |
| `npm run bench:render`                           | Smoke, headless (software WebGL), on a production build                                 |
| `npm run bench:render -- --gpu --suite=standard` | Chrome with the real GPU                                                                |
| `npm run bench:render -- --preset=floor`         | **the Floor**: `--no-gpu --throttle=4 --size=1280x720`, no core limit (see below)       |
| `npm run bench:render -- --preset=floor-2core`   | `--no-gpu --cores=2 --size=1280x720`: not for comparisons                               |
| `npm run bench:render -- --gpu --idle`           | main thread and processes: playing, paused, Home                                        |
| `npm run bench:render -- --gpu --trace`          | a 10 s trace of Canon, summed up                                                        |
| `node scripts/bench-trace.mjs <trace.json[.gz]>` | sums up a trace saved in DevTools                                                       |
| `node scripts/bench-compare.mjs a.json b.json`   | runs side by side (`--metric=cpu`, `--strip=docs/perf`)                                 |
| `npm run perf:first-frame`                       | time to the first frame with a song, cold (fresh profile) and warm, CPU 4×              |
| `npm run bench:render -- --gpu --suite=clock`    | the audio clock per cell (Phase 4)                                                      |
| `node scripts/clock-pause.mjs`                   | the audio clock across a 15 s pause in the player (`--muted` for Chrome's muted output) |

All options are at the top of `scripts/bench-render.mjs`. `--midi` plays a dense passage on a fake MIDI keyboard all along, without sound (milestone 17). `?perf=1` or Ctrl+Alt+P shows the perf overlay.

**Notes**

- Only production builds are comparable (`npm run build`, `npm run preview`); a dev run is flagged.
- **The Floor is `--preset=floor`, always:** no GPU, CPU 4×, 1280 × 720, no core limit, as in Phases 1a–1d. The preset fixes these, refuses a clashing option, and says it in the output and the run's notes, so runs can't drift.
- **The 2-core variant (`--preset=floor-2core`) is not for comparisons.** DevTools' CPU throttle slows only the page's main thread, not the GPU process where software WebGL draws, so limiting cores looked like a better Floor. On a hybrid CPU, though, the two pinned cores may be efficiency cores. On 2026-12-06, main's smoke ran at about 300 ms a frame at idle with 2 cores at 1600 × 900, against 67 ms with the preset.
- **Audio is real but inaudible, by default** (milestone 11 Phase 4). `bench:render`, `perf:fast` (through it), `perf:first-frame` and `clock-pause.mjs` send everything through a −90 dB gain, on Chrome's real output, with a guard that suspends the audio above −60 dB (`scripts/quietAudio.mjs`). Playwright otherwise starts Chrome with `--mute-audio`, where the audio clock ran at 0.65–0.72 of real time after a silent cell (`docs/reports/feat-m11-phase4-clock.md`). `--muted` opts out; the run's notes then say that driftMs and the clock fields don't count.
- Keep the window in front and don't resize it. A disturbed cell is measured again and the run flagged.
- "Dropped" is longer than 1.5 frames of the screen's rate, judged at 60 Hz on faster screens; a capped level (Lite, Minimal: 30 fps) is judged at its cap.
- **Quality levels (milestone 11 Phase 3):** the suites run Ultra, High, Balanced, Lite and Minimal; the smoke suite runs the level in use (`--quality=` sets it; `bench:render` defaults to Lite). Runs from before Phase 3 keep their preset names (Off / Low / Medium / High) and aren't mapped: compare levels only with runs made since.

## The rule for perf work: two tiers

**The fast loop, every iteration, under 10 minutes:** `npm run perf:fast` (`-- --no-bench` without the benchmark).

- **Counters** at fixed positions of Canon and long-demo: triangles, instances and draw calls, exact numbers before and after. They must equal `e2e/counters.json`, which CI checks too (the `counters` job, software WebGL: the counts don't depend on the device). A change that moves them on purpose writes the file again with `UPDATE_COUNTERS=1 npx playwright test --project=counters` and commits it.
- **Pixels on the GPU** (`--project=pixels`): a short dense fixture and Canon at 640 × 360, a few frames at the far fade, after a seek, at a loop wrap and at a crossfade seam, at the longest look-ahead. The GPU doesn't draw one frame the same way twice, so the test redraws the same unchanged frame and takes that **noise** as its tolerance, plus a small margin.
- **Can it fail?** The same test with the change deliberately broken must be far outside the noise.
- **One exact case** (`--project=exact`): two frames of Canon on software WebGL, where not one pixel may differ.
- **The smoke benchmark**, strong and weak-cpu only, with the PC left alone.

**Full validation, once, before a pull request:** `PERF_FULL=1 npx playwright test --project=pixels --project=exact` (the long pixel cases), the Floor (`--preset=floor`, twice) and the standard suite.

Never put seconds-per-frame rendering into the fast loop. On software WebGL a benchmark cell is 10 frames, whatever they take (at most 2 minutes); its percentiles are rough.

### Full validation: one redraw on software WebGL

Decided after Phase 1a (2026-11-26), applied in Phase 1b (`SOFTWARE_REDRAWS` in `e2e/culling.spec.ts`), checked in Phase 1b's full validation:

- **Software WebGL (the `exact` project):** measure noise with 1 redraw instead of 20. It's deterministic (noise was 0 px in every Phase 1a case), so 20 redraws only cost time: they made the long cases take about 2.6 h.
- **Put the `exact` project's test limit back** from 60 to 15 minutes (`e2e/culling.spec.ts`).
- **Keep 20 redraws on the GPU** (the `pixels` project), where the noise is real.
- **Expected effect:** the software-WebGL long cases drop from hours to minutes; the whole full validation should fit in under an hour.
- **Checked (Phase 1b):** the 9 software-WebGL cases took 6.1 min, every one at 0 px.

### The refill effect (GPU pixel cases, 2026-12-07)

The culling pixel cases (`e2e/culling.spec.ts`) check each culled frame twice. Evidence: `docs/reports/fix-m11-gpu-pixels.md`.

- **Culling itself:** the culled frame drawn a second time, with the same windows, so nothing is refilled. It must match the whole song within the measured redraw noise plus the margin, as before (level at most the noise's, or 1).
- **The first draw after a refill:** on the GPU (RTX 4090, ANGLE D3D11), the first frame drawn right after a window's buffer is refilled can differ from the whole song at black-head and outline edges. It was 14–19 px at level 3 in 20 runs; drawn again, it matches. Off-screen warm-up draws, a frame's delay, static buffers and releasing old buffers later didn't remove it, so it is checked against its own cap over the run's measured redraw noise: **level at most the noise's or 5, pixels at most the noise's plus 48.** Over the noise, because the GPU's redraw noise alone reaches level 9 on some runs' first frames (Canon classic, bar 4). When the noise is low, which is when a cap matters, that is the plain 5 levels and 48 px. On software WebGL it must be 0.
- **Why 5, not 3** (milestone 11.5, 2026-12-10): the flip is on note heads, and its size depends on what lies behind them. Over a cage's fill it is 3 levels; over the dark highway, 5. Cage style doesn't matter: dense chords at bar 10 with the cages hidden gives the same 11 px at level 5 in By bar as in Rolling (`docs/reports/feat-m11-5-rolling-cages.md`, round 9). Rolling's narrower cages leave more heads over the dark highway. Only the first draw after a refill gets level 5; the second draw's culling check is unchanged.
- **Can it fail?** Capped at level 2, the dense case fails at its loop step. The near and far broken windows still have to exceed five times the culling limit.
- **No other tolerance changed.** Window buffers are sized at a song load or a look-ahead change, so none grows while playing (`Engine.presizeWindows`).

## The Floor by hand

```powershell
& "C:\Program Files\Google\Chrome\Application\chrome.exe" --disable-gpu --user-data-dir="$env:TEMP\pm-nogpu" http://localhost:4173/pianomeister-online/#/bench
# then DevTools → Performance → CPU: 4× slowdown
```

## Another device

The browser must see a secure address: over plain `http://192.168…` it withholds functions the app needs to open songs.

**On the PC:** `npm run build`, then `npm run preview -- --host`.

**Laptop:** find the PC's address (`ipconfig`) and start Chrome with that origin allowed, in a fresh profile:

```powershell
$pc = "http://192.168.1.10:4173"   # the PC's address
& "C:\Program Files\Google\Chrome\Application\chrome.exe" --unsafely-treat-insecure-origin-as-secure=$pc --user-data-dir="$env:TEMP\pm-bench" "$pc/pianomeister-online/#/bench"
```

**Android:** USB debugging on, plug in, open `chrome://inspect/#devices` on the PC → Port forwarding → `4173` to `localhost:4173` → Enable. On the device open `http://localhost:4173/pianomeister-online/#/bench`.

**The service worker** (milestone 16): on a device the app's worker registers (the LAN address counts as secure), and after the first visit the samples come from its cache, so milestone 14's sample timings would measure the cache. For network timings open the bench as `…/pianomeister-online/?sw=off#/bench`: the worker passes that page's requests through. Every run records `startUp.samplesFrom` (samples from the cache and from the network) and `startUp.serviceWorker` (`serving`, `bypassed` or `none`), and is flagged "samples from the offline cache" when any came from it; a samples-suite cell records its own `samplesFrom`. On the PC, `bench:render` blocks the worker unless given `--sw`.

**Battery drain (Windows laptop):** `scripts/measure-power.ps1`, with nothing else open.
