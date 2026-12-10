# Report: `feat/m11-phase4-clock` (milestone 11 Phase 4, step 1: the audio clock)

Plan: `docs/milestones/m11-phase4-clock-plan.md` (approved; answers: two rounds on PC and tablet, LAN serving for run B).

## Round 1, 2026-12-10: steps 1–2 built, the PC baseline, the build ready for the tablet

Rebased onto main after 3a merged (#50). Not pushed.

### What was done

| Commit    | What                                                                                                                                                                                                                                               |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cc915a1` | **The clock trace.** `CellRecorder` reads the audio clock every 100 ms of a cell. `summarizeClock` (`src/core/bench`, 6 unit tests) sums each cell up. The text summary (the page's Copy summary and the command line) lists it per cell.          |
| `30c9fa7` | **The `clock` suite**, "Clock (audio timing)" on the page: Study at Lite, 10 s cells, two rounds, about 2 minutes. Its conditions: dense; dense with no voices; dense with no frames; idle; dense with the main thread blocked (200 ms every 2 s). |
| `cbc88e3` | The suite runs its two "no frames" cells last, apart from the others.                                                                                                                                                                              |

Each reading in the trace holds:

- `currentTime`;
- `getOutputTimestamp()`;
- `baseLatency` and `outputLatency`;
- Chrome's `playbackStats` (underruns), where it exists. It does in Chrome on Windows, and on Android we'll see.

`summarizeClock` gives, per cell:

- **rate:** audio seconds per wall second;
- **stalls:** the time lost in them, and the longest;
- **even loss:** wall time lost outside stalls;
- **catch-ups;**
- **the speaker's rate and lag** against `currentTime`;
- **underruns.**

How the conditions work:

- **No voices:** a bench-only `skipVoices` on `SmplrOutput`. Notes are still handed over and counted, but none starts.
- **No frames:** the engine frozen for the measured part.
- **Blocked:** a busy loop on a timer.

Every condition is undone after its cell.

### Decisions not in the plan

1. **`BENCH_VERSION` stays 1.** The new fields (`audio.clock`, `clockTrace`, `cell.seconds`) are optional. Bumping the version would make the reader refuse every older file, the 3a tablet file included, and the plan wanted those to keep reading.
2. **The densest stretch** for a clock cell is searched over its own 10 s; every other suite keeps 5 s.
3. **The trace is kept only in a `clock` suite run;** other suites keep only the summary.

### Checks

- `npm run check`: passes, 1243 unit tests.
- `npm run test:e2e:affected` (`@smoke`, `@player`, `@bench`): **65 passed, 0 failed**, 2.0 min (chromium 64, polish 1).

### The PC baseline: not clean, and that is a finding

Six runs: strong ×4 and weak-cpu ×2. Runs 1–2 had the original order and runs 3–6 had the frozen cells last; the conditions were the same otherwise. Rate per cell (1.000 is right):

| Run        | Order       | Cells 1–2 (dense, no voices) | From cell 3 on                                                                      |
| ---------- | ----------- | ---------------------------- | ----------------------------------------------------------------------------------- |
| strong 1   | original    | 1.000, 1.000                 | **0.66–0.78 for the rest of the run**; the switch came about 2.8 s into "no frames" |
| strong 2   | original    | 1.000, 1.000                 | **0.65–0.83**, same place                                                           |
| strong 3   | frozen last | 1.000, 1.000                 | **1.000 throughout** (all 10 cells, the frozen ones included)                       |
| strong 4   | frozen last | 1.000, 1.000                 | **0.66–0.72 from cell 3** (idle) on                                                 |
| weak-cpu 1 | frozen last | 1.000, 1.000                 | **0.66–0.78 from cell 3** on                                                        |
| weak-cpu 2 | frozen last | 1.000, 0.999                 | **0.66–0.71 from cell 3** on                                                        |

What the slow state looks like:

- **The clock runs evenly slow,** about 2/3 of real time.
- **The speaker's own timestamps** (`getOutputTimestamp`) run at exactly the same rate. So it isn't a `currentTime` reporting quirk: the output path itself runs slow.
- **No stalls, no catch-ups, zero underruns** (`playbackStats`), with the lag steady at 38–50 ms.
- **It never recovers** within the run: playing, idle, blocked and frozen cells alike.
- **It begins in the cell after "no voices"**, which is the only cell whose output is pure digital silence for its whole 10 s, in 5 of 6 runs.

This is the same shape as the tablet's drift (even loss, the song slower, nothing late), so it bears directly on the tablet result. It also means **the PC isn't a clean baseline yet.**

**What I think it is** (not proven):

- **The likely mechanism:** Chrome switches a context whose output has been silent for a while to a stand-in "fake" output driven by a timer. The fake output should switch back when sound returns, but doesn't seem to here.
- **The arithmetic fits:** a timer asked for 10 ms callbacks (`baseLatency` is 10 ms here) but getting Windows' default 15.6 ms gives a rate of 0.64. The measured rates are 0.65–0.72.
- **A PC with no active audio output** would also run Chrome on a timer-driven output from the start. I couldn't check this machine's audio devices: the command was blocked by permissions. Hence question 1.

What it means for the plan:

1. **"No voices" isn't a clean test of voice count.** Its silence may itself change the output path. A cleaner version keeps the output from being exactly zero, with an inaudible constant offset under the notes. That's proposed as question 2; it isn't built.
2. **On the tablet the same thing may be happening,** in the 3a run as well: its idle and paused cells were silent too. Run A and B will show it: the trace from the cell after "no voices" onward.
3. **In the app:** a pause of more than a few seconds is silence. If the clock then stays slow after playing resumes, playback runs slow until the page is reloaded. That would be a real bug on any device, worth testing on its own once the tablet runs are in.

Files: `test-results/bench/bench-clock-strong-1.json` … `-4.json`, `bench-clock-weak-cpu-1.json`, `-2.json`.

### The tablet runs: the build is ready

The commit is **`cbc88e3`**. Both runs use the same build; run A first, then B.

**On the PC, once:**

```
git switch feat/m11-phase4-clock
npm run build
npm run preview -- --host
```

Leave it running. It prints a **Network** address such as `http://192.168.1.23:4173/pianomeister-online/`; note it for run B. If Windows asks whether Node may use the network, allow it on private networks.

**Run A: as in 3a (USB debugging on, port forwarding, on the charger)**

1. Plug in the tablet with USB debugging on. On the PC, open `chrome://inspect/#devices` → Port forwarding → `4173` → `localhost:4173` → Enable.
2. On the tablet in Chrome, open `http://localhost:4173/pianomeister-online/#/bench`.
3. Fill in the page:
   - **What to run:** "Clock (audio timing)" (about 2½ minutes, longer while the samples load);
   - **Label:** `tablet-A`;
   - **Notes:** what you hear, cell by cell. The page shows the cell it's on: any hitching, slowdown, gaps or silence where notes should sound.
4. Start, with the volume up, screen on, and nothing else open.
5. When it's done, **Download**. Also use **Copy summary** if you like: its last block is the clock table.

**Run B: unplugged, on battery, no debugging**

1. Turn USB debugging off (Settings → Developer options), unplug, and disable port forwarding on the PC.
2. Tablet and PC must be on the same Wi-Fi network.
3. On the tablet, open `chrome://flags/#unsafely-treat-insecure-origin-as-secure` and add `http://<PC address>:4173`, using the Network address from above without the path. Set it to **Enabled**, then **Relaunch**.
4. Open `http://<PC address>:4173/pianomeister-online/#/bench`. Run the same suite, label `tablet-B`, notes as in A.
5. **Download** the file; it lands in the tablet's Downloads. Send it to me or copy it to `test-results/bench/`.

Afterwards you can set the flag back to Default.

### Questions

1. **This PC's audio output:** is a real output device active and selected (speakers or a headset, not a sleeping monitor's HDMI audio)? Did anything sound during the benchmark runs? The answer separates "Chrome on Windows with silent output" from "Chrome with no output device".
2. **"No voices":** keep it as built (pure silence, which itself seems to change the output), or make it near-silent with an inaudible DC offset, so it tests voice count alone? The tablet runs are fine either way: the trace shows when the clock changes.
3. **The app itself:** after the tablet runs, test a pause and resume in the player, and whether the clock stays slow afterwards. On the PC this needs no new code, only a Playwright check that reads the context. Shall I do it in this step?

### Review checklist

- [ ] The trace, the summary and the suite (`cc915a1`, `30c9fa7`, `cbc88e3`).
- [ ] The PC baseline and the slow state after silence.
- [ ] Questions 1–3.
- [ ] Tablet runs A and B, with your notes.

## Round 2, 2026-12-10: the PC without Chrome's mute; pause then play

Your answers to round 1:

- **Q1:** the PC's output is live: the LG TV over HDMI (48 kHz).
- **Q2:** "no voices" gets an inaudible signal after the tablet runs.
- **Q3:** test pause then play on the PC.

The tablet runs come later. Nothing audible was played: every run below was either Chrome-muted or at about −90 dB. No app code changed.

### What was done

- **The cause of round 1's slow state: Chrome's mute.** Playwright starts Chrome with `--mute-audio`, and `bench-render` didn't opt out, so every PC run went through Chrome's muted output path, the 3a validation included.
- **`scripts/quietAudio.mjs`** (harness only) gives the page a real output that nobody hears:
  - it launches Chrome with `ignoreDefaultArgs: ['--mute-audio']`;
  - an init script redirects every connection to the speakers through one gain of 3e-5 (−90.5 dB);
  - a guard reads that output every 20 ms and suspends the context if it ever reaches −60 dB;
  - each run fails if no audio reached the quiet output, or if the guard fired.
- **Checked before any unmuted run, with Chrome still muted:** an oscillator and a constant source, both at full level and connected straight to the speakers, arrived at 6e-5 combined (−84 dB), so the routing works.
- **`bench-render --quiet-audio`** uses it. The run's notes record the gain and the guard's peak.
- **`scripts/clock-pause.mjs`** plays the real player for 10 s, pauses for 15 s (the engine rests and nothing sounds), then plays for 15 s. It reads the audio clock every 100 ms and runs quiet by default, or Chrome-muted with `--muted`.
- `docs/performance.md` lists both commands, with the rule: measure the audio clock only with `--quiet-audio`.

### 1. The PC baseline, unmuted at −90 dB

The clock suite was run 4 times (strong ×2, weak-cpu ×2), 40 cells in all, every condition included:

- **Rate:** 1.000 ± 0.001 in every cell, the silent "no voices" and idle cells and the frozen cells included.
- **Speaker:** 1.000 in every cell, with a steady lag of 43–52 ms.
- **No stalls, catch-ups or underruns.**
- **The guard's highest reading:** 2.0e-5 (−94 dB); it never fired.

| Run        | Rates (10 cells) | Guard peak |
| ---------- | ---------------- | ---------- |
| strong 1   | 1.000–1.001      | 1.7e-5     |
| strong 2   | 0.999–1.001      | 2.0e-5     |
| weak-cpu 1 | 0.999–1.001      | 3.6e-6     |
| weak-cpu 2 | 0.999–1.000      | 2.7e-6     |

**So Chrome stays on the real output, at the right speed, through long silence.** Round 1's 0.65–0.72 belonged to Chrome's `--mute-audio` path, which is timer-driven, and not to this machine's output or to silence as such.

Files: `bench-clock-quiet-strong-1/2.json`, `bench-clock-quiet-weak-cpu-1/2.json`.

**The 3a numbers:** their `driftMs` on the PC came from the muted path. They were within ±12 ms only because none of those runs fell into the slow state. Frame and CPU numbers don't depend on it.

### 3. Pause then play in the player

`clock-pause.mjs` ran on Minuet in G, from Welcome's "Start with Minuet in G". The rate is audio seconds per wall second, with the speaker's in brackets:

| Run     | Playing 10 s  | Paused 15 s   | Resumed 15 s  | Resumed, second by second |
| ------- | ------------- | ------------- | ------------- | ------------------------- |
| quiet 1 | 1.000 (1.000) | 1.000 (1.000) | 1.000 (1.000) | 0.998–1.005               |
| quiet 2 | 1.000 (1.000) | 1.000 (1.000) | 1.000 (1.000) | 0.997–1.001               |
| muted 1 | 1.000 (1.000) | 1.000 (1.000) | 1.000 (1.000) | 0.997–1.001               |
| muted 2 | 1.000 (1.000) | 1.000 (1.000) | 1.000 (1.000) | 0.990–1.010               |

- **The app's pause doesn't slow the clock** on the PC, unmuted or muted. The context stays `running` while paused; the app doesn't suspend it.
- **Muted pauses stayed right here too.** In round 1 the muted path went slow only well into a benchmark run, after a silent cell. A single 15 s pause, early in a fresh page, didn't trigger it. That fits a timer-driven muted output that slips under some conditions, which the player on a real output never meets.

### What this means for the tablet

- **The tablet was never muted.** It played aloud through its own output in 3a, and you heard it. So its drift isn't round 1's artefact.
- **Its even loss is now the open question,** with the PC as a clean reference at 1.000.
- **Runs A and B as they stand will show it:**
  - whether the speaker's rate matches the clock;
  - whether there are underruns;
  - whether the debug connection matters.
- **"No voices" gets the inaudible signal (point 2) after the tablet runs,** as you asked, so it isolates voice count only.

### Checks

- `npm run check`: passes, 1243 unit tests. Only scripts and docs changed this round.

### Review checklist

- [ ] The cause: Chrome's `--mute-audio` path. The PC is clean at 1.000 unmuted.
- [ ] `quietAudio.mjs`: the redirect, the guard and the checks.
- [ ] Pause then play: no change to the clock.
- [ ] Tablet runs A and B when you're ready, then point 2.
