# Milestone 14: Two-pass sample loading — report

Branch `feat/m14-two-pass-samples`. Spec: `docs/milestones/m14.md`.

## Round 1 — measure and plan (2026-12-14)

No app code changed. The branch has the spec, the roadmap's update (milestone 14 started, two-pass sample loading moved from the planned list into it) and this report.

### Summary

- **On the desktop, almost all of the time is decoding plus contention with start-up**, not downloading and not the 48 instruments. Making the 48 instruments takes 10–20 ms (about 60 ms at CPU 4×). So that isn't the first fix.
- **Decoding everything at once floods the main thread when it is slow.** At CPU 4× the page drew 6 frames in 0.76 s while all 226 files decoded, the longest 108 ms. Two or four at a time kept every frame on time.
- **The decoded piano is 535 MB** (226 stereo samples, 1,461 s of audio, at 48 kHz). That is today's cost, on a 4 GB tablet too. The swap adds nothing to it (question 4).
- **Proposed first pass:** one layer (the Mf group, velocity 85–100), one sample about every 3 semitones: **29 files, 2.9 MB (ogg) / 3.5 MB (m4a), 82 MB decoded**. It decodes in 0.06–0.13 s on the desktop, about a third of the full set's time, and plays every key, each at most 2 semitones from its sample.
- **The swap re-points the 48 instruments in place** (smplr's `loadInstrument` with the buffers already decoded). No new instruments, nothing disposed, nothing faded: sounding notes keep their own buffer and finish on it.
- **Not measured yet: the Tab S4.** It isn't connected to this PC. The measuring page is ready for Matt to run; the steps are below. The plan holds whatever the tablet shows, but its numbers set the decode concurrency and say whether the 3 s target is met.

### How it was measured

Two tools, both outside the repo (scratchpad, `C:\Users\Matt\AppData\Local\Temp\claude\s\946440224533\scratchpad\m14\`). They make no sound: no note is ever started, and Chrome runs muted.

- **The measuring page** (`server.mjs`, `index.html`, `measure.js`, `candidates.json`): smplr 1.2 and the app's own sample files, loaded in parts.
  - Today's load as `SmplrOutput` does it: one loader, the first instrument loads every sample, then 47 more read its cache.
  - Download only, all 226 files at once.
  - Decode only: all at once, then 1, 2 and 4 at a time.
  - The 48 instruments made from buffers already decoded.
  - Each first-pass candidate: its download, then its decode, all at once and 2 at a time.
  - The second pass (the 197 files left after the proposed first pass), decoded all at once, 2 at a time and 1 at a time.
  - A canvas animates every frame throughout, as a stand-in for the renderer, and frame gaps and long tasks are recorded per phase.
  - Every fetch skips the cache, so downloads are cold.
  - **Why silent:** every instrument's output goes to a gain connected to nothing, and connecting any node to the speakers throws.
- **The app itself** (`inapp.mjs`): the production build (`scripts/benchServer.mjs`), Chrome with the GPU, a fresh profile per run, the player opening its song as on a first visit. It reads `pm-song`, `pm-first-frame`, `pm-samples` and the samples' resource timings. Nothing is played, and Chrome runs with Playwright's `--mute-audio`.
- **Desktop:** 20 cores, RTX 4090, Chrome 158, an `AudioContext` at 48 kHz. Chrome picks .ogg.
- **CPU 4×** throttles only the page's main thread. Chrome decodes on other threads, which aren't slowed, so 4× is a stand-in for a slow main thread only, not for the tablet.

### 1. Where the time goes

#### Desktop, the measuring page (all 226 files, 19.0 MB ogg)

| Part                                            | CPU 1× (2 runs)                             | CPU 4×                                     |
| ----------------------------------------------- | ------------------------------------------- | ------------------------------------------ |
| Today's load, start to all 48 ready             | 0.59–0.60 s                                 | 1.24–1.32 s                                |
| – downloads finished                            | 0.10–0.11 s                                 | 0.16–0.18 s                                |
| – first instrument ready (all fetched, decoded) | 0.52–0.53 s                                 | 1.12–1.19 s                                |
| – the other 47 instruments, from the cache      | 19–22 ms                                    | 68–71 ms                                   |
| Download only, all at once                      | 0.17–0.18 s                                 | 0.42 s                                     |
| Decode only, all at once                        | 0.37 s                                      | 0.76 s, **6 frames drawn, longest 108 ms** |
| Decode only, 4 at a time                        | 0.89 s                                      | 1.05 s, frames on time (longest 17 ms)     |
| Decode only, 2 at a time                        | 1.46–1.75 s                                 | 1.98 s, frames on time                     |
| Decode only, 1 at a time                        | 3.0–3.3 s (13 ms/file median, 32–38 ms max) | 3.4 s                                      |
| The 48 instruments, from decoded buffers        | 10–13 ms                                    | 58 ms                                      |

- **Chrome decodes in parallel.** One at a time the decodes add up to 3.0–3.3 s; all at once they finish in 0.37 s.
- **At CPU 4× the decoding itself barely slows down; the main thread is what suffers.** Each finished decode is handed back to it, and 226 at once leave no room for frames.

#### Desktop, the app (production build, 3 runs each)

| Mark (ms from navigation)                | CPU 1×      | CPU 4×      |
| ---------------------------------------- | ----------- | ----------- |
| Song opened (`pm-song`)                  | 930–959     | 2,383–2,602 |
| First sample requested                   | 904–932     | 2,074–2,323 |
| Last sample downloaded                   | 1,438–1,580 | 2,452–2,703 |
| First frame (`pm-first-frame`)           | 1,805–1,884 | 3,368–3,564 |
| Samples ready (`pm-samples`)             | 2,291–2,531 | 4,967–5,329 |
| **Loading time** (request → ready)       | 1.39–1.62 s | 2.64–3.26 s |
| **After the song opened** (song → ready) | 1.36–1.59 s | 2.39–2.95 s |

- **The app takes 2.5 times as long as the page** (1.4–1.6 s against 0.6 s). It loads while the player builds its first frame, and both need the main thread.
- **Downloads end 0.5–0.67 s after the first request in the app, against 0.1 s on the page.** They queue behind the app's own chunks and the song.
- **The "177 files (14.9 MB)" in milestone 11's report was a short count.** Chrome's resource-timing buffer holds 250 entries by default, and the app's own files fill it first. With the buffer enlarged, the app fetches all **226 files, 19.0 MB** (ogg). Safari fetches the .m4a files, 22.7 MB.

#### The Tab S4: what is known, and what isn't yet

- **From `bench-tablet-2026-12-10-1938.json`:**
  - The song opened at 5.2 s.
  - The samples are requested only once the song has been read (the player attaches its session then, `PlayerView.vue`, `attachSession`). So they took about **18.2 s**, from 5.2 s to 23.4 s.
  - The first frame came at 11.1 s, in the middle of those 18.2 s, so both competed for the main thread.
- **Not known yet:** how the 18.2 s splits into download, decode, the 48 instruments and contention. The tablet isn't connected to this PC, so the measuring page needs Matt's run (steps below). It records the same table as the desktop's, and saves the result on the PC.
- **What the desktop suggests:** the instruments are cheap, the main thread is the bottleneck, and the tablet's main thread is several times slower than this PC's. If the tablet confirms it, most of the 18.2 s is decoding all at once competing with the first frame. A small first pass and a second pass with a limit on concurrent decodes address that directly.

#### The tablet run (for Matt)

1. On the PC: `node C:\Users\Matt\AppData\Local\Temp\claude\s\946440224533\scratchpad\m14\server.mjs`. It serves on port 4180.
2. Plug in the Tab S4. Open `chrome://inspect/#devices` on the PC → Port forwarding → `4180` to `localhost:4180` → Enable.
3. On the tablet, in Chrome, open `http://localhost:4180/`. Set the label to `tab-s4` and tap Run. Leave it alone until it says "done": about a minute, probably more.
4. The result saves itself on the PC, in `scratchpad\m14\results\`. Tell me when it's there; I'll fold it into this report.
5. Optional, for a second sample: tap Run again.
6. The page makes no sound: nothing in it can reach the speakers.

The scratchpad can be cleared by a reboot. If it's gone, I'll write the page again.

### 2. How smplr 1.2 loads, matches and caches (from its source, `node_modules/smplr/dist/index.mjs`)

**The loader (`SampleLoader`)**

- **Format:** the first of `ogg`, `m4a` the browser can play; Safari skips ogg, so it gets m4a.
- **Concurrency: none.** It starts every file's fetch and decode at once (`Promise.all` over every sample name).
- **Cache:** a `Map` from URL to the decoded `AudioBuffer`, shared by every instrument on the same loader. It's filled only after a decode finishes.
- **No in-flight dedupe:** two instruments loading at the same time would both fetch and decode every file. That's why `SmplrOutput` loads one instrument first, then the other 47.
- **Pre-decoded buffers:** `load(preset, { buffers })` skips any name found in `buffers`. So we can decode the files ourselves, with our own limit and order, and hand smplr the result.
- **Storage:** plain `fetch` by default. A CacheStorage option exists; it belongs to the offline milestone.

**Regions (`pianoToPreset`)**

- **Five velocity groups:**

  | Velocity | Samples                           |
  | -------- | --------------------------------- |
  | 1–40     | PP, with a 1 kHz low-pass         |
  | 41–67    | PP                                |
  | 68–84    | Mp, plus 3 PP                     |
  | 85–100   | Mf, plus 24 MF and 1 PP: 62 files |
  | 101–127  | FF, plus 13 Mf                    |

- **226 sample names** in all.
- **Key ranges:** each sample is spread over its neighbours (`spreadKeyRanges`, midpoints between sample pitches) and played at its own `pitch`, stretched by resampling.
- **`notesToLoad` filters samples and spreads the rest again.** But its velocity filter drops whole groups. A note in a dropped velocity range then matches nothing and stays silent: the "nearest" fallback looks for other keys, not other velocities.
- **So a one-layer first pass needs its own preset:** one group over velocity 1–127, built from the chosen layer's samples. That's easy, and it is what the plan does.

**When a note picks its sample**

- **At dispatch, not at `start()`:**
  - A note due within 200 ms is matched at once.
  - A later one waits in the instrument's own scheduler (a 50 ms `setInterval` on the main thread) and is matched when it's dispatched.
- **Effect on the swap:** a note queued before the swap but due after it plays once, on whichever set is current when it's dispatched.

**Swapping an instrument's preset in place: possible**

- **`loadInstrument(preset, { buffers })` on an existing instrument** replaces its matcher, defaults and buffers together, once its load resolves.
- **When several loads overlap,** only the latest is committed (a load token).
- **Voices already sounding are untouched:**
  - each holds its own `AudioBufferSourceNode`;
  - `stop` by `stopId` still finds them (the voice manager isn't replaced);
  - the instrument's output channel isn't touched.
- **So a region can be re-pointed, and a whole second preset swapped in,** without a new instrument.

**Per instrument**

- Each of the 48 instruments has its own output channel (gain nodes) and its own scheduler.
- Making them from buffers already decoded costs 10–13 ms in all (58 ms at CPU 4×).

### 3. First-pass options

- **Sizes** are from the files on disk; decoded size is at 48 kHz.
- **Decode times** are desktop, the measuring page, with frames on time unless noted. Tablet numbers come with Matt's run.
- **Stretch** is how far any key is from its sample's pitch, in semitones.

| Option                                        | Files | MB ogg / m4a | Decoded | Decode all at once (1× / 4×)           | 2 at a time (1× / 4×) | Stretch, at most |
| --------------------------------------------- | ----- | ------------ | ------- | -------------------------------------- | --------------------- | ---------------- |
| Today: the full set                           | 226   | 19.0 / 22.7  | 535 MB  | 0.37 s / 0.76 s, frames stall          | 1.5–1.7 s / 2.0 s     | —                |
| 1 layer, every sample (Mf, velocity 85–100)   | 62    | 5.5 / 6.6    | 155 MB  | 0.11 s / 0.21 s, some 50–75 ms frames  | 0.47 s / 0.49 s       | 2                |
| 1 layer, every sample (Mp, velocity 68–84)    | 62    | 5.0 / 6.1    | 144 MB  | 0.11 s / 0.22 s, some 50–108 ms frames | 0.40–0.45 s / 0.49 s  | 2                |
| **1 layer, every 3 semitones (Mf), proposed** | 29    | 2.9 / 3.5    | 82 MB   | 0.08–0.13 s / 0.17 s                   | 0.25–0.26 s / 0.31 s  | 2                |
| 1 layer, every 3 semitones (Mp)               | 29    | 2.6 / 3.3    | 77 MB   | 0.06 s / 0.12 s                        | 0.21–0.24 s / 0.22 s  | 2                |
| 1 layer, every 4 semitones (Mf)               | 22    | 2.1 / 2.6    | 62 MB   | 0.05 s / 0.10 s                        | 0.18–0.20 s / 0.24 s  | 3                |
| 1 layer, every 6 semitones (Mf)               | 16    | 1.6 / 1.9    | 45 MB   | 0.04 s / 0.07 s                        | 0.15 s / 0.17 s       | 3                |
| 2 layers, every 4 semitones (PP + Mf)         | 43    | 3.6 / 4.5    | 105 MB  | 0.07 s / 0.15 s                        | 0.32 s / 0.29 s       | 3                |
| 2 layers, every 6 semitones (PP + Mf)         | 31    | 2.7 / 3.3    | 79 MB   | 0.06 s / 0.12 s                        | 0.25 s / 0.28 s       | 3                |

**Downloads:** 10–50 ms on the page for every candidate, 50–175 ms at CPU 4×. Locally they're never the cost.

**Why the proposal: one layer, every 3 semitones, from the Mf group**

- **Every key plays,** none more than 2 semitones from its sample, most within 1.
  - Up to about 2 semitones, a stretched piano sample keeps its character.
  - From 3, its tone and decay change audibly, a little duller below and brighter above.
  - The 4- and 6-semitone options reach 3. They save only 7 and 13 files over the proposal.
- **The Mf group is the middle of the piano's dynamics.** It also covers the most-used velocity band in the 45 bundled songs:

  | Velocity | Share of the 44,437 notes |
  | -------- | ------------------------- |
  | 1–40     | 20 %                      |
  | 41–67    | 23 %                      |
  | 68–84    | 13 %                      |
  | 85–100   | 32 %                      |
  | 101–127  | 13 %                      |
  - smplr already scales each note's gain by velocity, so soft notes are quieter on one layer too. They're only brighter than the PP layer would make them.
  - **Optional, no extra files:** give velocities 1–40 the same 1 kHz low-pass as today's softest group, so soft passages are darker. Matt decides by ear.

- **Two layers** sound closer to today across dynamics, but at 3-semitone stretches they cost more files. At 6-semitone stretches they lose the pitch accuracy. Worth hearing; not my first pick.
- **The whole keyboard, not only the song's range.** The proposal is 29 files: the song's own range would save a third at most, the median song spanning 49 of 88 keys. And a first pass that doesn't depend on the song can start before the song is read (question 2).
- **Matt compares by ear, never a test.** Round 2 adds a way to stay on the first pass: a `?samples=first` address flag, and one to pick each candidate in this table. Matt can then play the same song on each, against the full piano.

### 4. The swap design

**Load**

1. **First pass:** `SmplrOutput` fetches and decodes the 29 first-pass files itself.
   - Order: the song's keys first when the song is known.
   - Decoded all at once, or with a limit, if the tablet shows its frames stalling.
   - Then all 48 instruments are made from those buffers with the first-pass preset: one group, velocity 1–127, regions spread over the 29 samples.
   - **`firstPass` resolves.** Play is allowed.
2. **Second pass:** the other 197 files, fetched and decoded with a limit on how many run at once, into the same buffer map.
   - Order: every layer of the keys inside the song's range, nearest the middle of the range first, then outward.
   - Nothing is decoded twice: the map already holds the first pass's buffers.
3. **The swap**, once the map is complete: each of the 48 instruments gets `loadInstrument(fullPreset, { buffers: map })`, today's preset with every buffer already in hand.
   - All 48 run in one task. Each commits a few microtasks later, before the audio scheduler's next tick can run.
   - **`full` resolves.**

**Why no click, gap or doubled note**

- **No click:** no node is disconnected, no gain moves, and no voice is stopped.
- **No gap:** nothing waits. Every buffer is in memory before the swap.
- **No doubled note:**
  - a note already sounding plays its first-pass buffer to its natural end or its `stop`;
  - a note queued but not yet dispatched is matched once, at dispatch, on the full set;
  - nothing is started twice.

**Mid-loop, mid-crossfade, `releaseAll`**

- **Mid-loop:** a loop's wrap uses `releaseAll`, which fades the current generation's bus and moves to the next generation. The swap re-points all three generations, so whichever is current plays the full set from then on.
- **Mid-crossfade in listening:** the crossfade moves the deck gains, which are our own nodes and aren't touched.
- **A `releaseAll` in the same moment as the swap:** it fades the old generation's voices, whichever buffer they play. No conflict.

**Why not a new generation**

- **The generation mechanism exists to fade out:** `releaseAll` silences one set while the next starts.
- **A swap must not fade or cut anything.** As generations, it would mean:
  - 48 more instruments;
  - three generations kept consistent;
  - disposing the old ones only once every voice on them had ended (`dispose` stops all voices).
- **Re-pointing in place** does the same with less, and uses no memory beyond the buffers.

**Failures, stopping, repeats**

- **A second-pass file fails:** retry it once. If it still fails, stay on the first pass: the status line keeps saying "basic piano" and the error goes to the console. Proposed; it isn't in the spec.
- **Dispose during the second pass** (a new session, leaving the page): stop starting new fetches and decodes, and don't swap.
- **A second `SmplrOutput` in the same page** (the player replaces its context at times): the decoded buffers belong to one `AudioContext`, so a new context loads again. That is as today.

**Tests (round 2, all silent)**

- **Unit tests** with a fake instrument and loader:
  - the order of the loads;
  - that `firstPass` resolves before any second-pass file;
  - the limit on concurrent decodes;
  - that the swap happens once, after the last buffer;
  - that a note started before the swap is never started again, and its stop still reaches it;
  - the order of the swap against `releaseAll` and a deck crossfade.
- **E2e** with the silent `AudioContext` stand-in (`e2e/stubAudio.ts` and the muted CI output):
  - the status line's three states;
  - Play allowed at the first pass;
  - the bench's new marks.

### 5. The four plan questions

**1. Which first pass?** One layer, the Mf group, about every 3 semitones: 29 files, 2.9 MB ogg / 3.5 MB m4a, 82 MB decoded. It decodes in 0.06–0.13 s on the desktop (0.17 s with the main thread at 4×), against 0.37 s for the full set. Files, MB and decode times for each option are in the table above. The tablet's decode times follow Matt's run.

**2. Is the song always known when loading starts?** Not always, so the first pass doesn't depend on the song:

| Where                          | Song known when loading starts?                                                                                             |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| The player (and Home's Resume) | Yes: the session is attached once the song is read, and Home's Resume returns to the player that already has its song open. |
| Listening                      | No: the session is attached before the playlist's first song is resolved.                                                   |
| The debug view                 | No: it makes its session on opening, before any song is chosen.                                                             |
| The bench                      | Yes: its own song.                                                                                                          |

- **The song only orders the downloads,** where it's known.
- **Proposed for round 2:** start the first pass at app start rather than after the song is read.
  - Today's late start was chosen because loading all 226 files delayed reading the song by about a second at CPU 4× (milestone 11 Phase 1c). With 29 files that cost should be small.
  - Round 2 measures `pm-song` both ways and keeps the faster.

**3. Does anything need the full set before playing?**

| Waiter                                                      | Proposed         | Why                                                                                                                                                                                                                                                                                                                                                                                                              |
| ----------------------------------------------------------- | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The player's Play, and Play pressed early (`waitingToPlay`) | First pass       |                                                                                                                                                                                                                                                                                                                                                                                                                  |
| The debug view's Play                                       | First pass       |                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Listening                                                   | First pass       | Found while measuring: **listening doesn't wait for the samples today.** `ListeningController.playFresh` calls `session.play()` directly, and notes due before the samples are ready are dropped (`SmplrOutput.playNote` returns while there are no instruments). A playlist started during loading plays silently at first. Round 2 makes it wait for the first pass: it's what this milestone's goal is about. |
| Review hands                                                | Nothing          | It plays no sound.                                                                                                                                                                                                                                                                                                                                                                                               |
| The bench                                                   | **The full set** | Its frame times must not include the second pass's decoding, and its runs must compare with earlier ones. Its audio checks (the clock probes, the "no voices" cell) don't depend on which samples play, but they run inside the same cells. It also gains a measurement of its own while the second pass loads: frame times with it against without it, the spec's no-regression target.                         |

- **Bench marks:**
  - `pm-samples-first` and `pm-samples-full`, as `samplesFirst` and `samplesFull` in the run's `startUp`;
  - `pm-samples` and `samplesLoaded` keep meaning the full set, so earlier runs still compare like for like.

**4. Memory during the swap: does it matter on the tablet?**

- **The swap itself adds almost nothing:**
  - the 48 instruments are re-pointed, not doubled;
  - every instrument shares the same buffers;
  - the first pass's buffers are part of the full set, so they're held once.
  - The only extra is the compressed files while they decode, at most a few MB at a time with the limit.
- **What does matter is the full set itself:** 535 MB of decoded audio at 48 kHz (492 MB at 44.1 kHz).
  - That's today's cost, and on a 4 GB tablet it's a large share of what Chrome gets. It may be part of why the tablet is slow (memory pressure).
  - The tablet run shows whether its decoding slows down as the set fills.
  - Shrinking it would change the piano (shorter tails, a lower rate, mono), which is out of scope. So it goes to the roadmap as an idea; it's added there in this round.

### Targets against what is measured

| Target                                                      | Measured or expected                                                                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Tab S4:** first pass ready within 3 s of the song opening | **Not measured yet.** Expected to be met if the tablet decodes 29 files in under 2 s while its first frame is being built: they're 13 % of today's files and 15 % of its decoded audio. Matt's run answers it. If not, a smaller first pass (the 16-file option) or starting at app start, before the song opens.                                                                                                       |
| **Tab S4:** full set no later than 23.4 s                   | **Not measured yet.** Expected to be met. The second pass runs while playing, so its limit is set by frame times rather than speed. If 2 at a time is too slow there, it rises while frames stay on time.                                                                                                                                                                                                               |
| **Desktop:** first pass ready in under 0.5 s                | **Expected to be met:** 29 files download and decode in 0.1–0.15 s on the page. In the app, with start-up contention about 2.5×, that's roughly 0.25–0.4 s after the song opens. Round 2 measures it in the app.                                                                                                                                                                                                        |
| **Desktop:** full set no slower than today                  | **At risk with 2 at a time:** the second pass takes 1.2–1.5 s that way, against today's 1.4–1.6 s for everything in the app. **Proposal:** the limit follows the device, about a quarter of `hardwareConcurrency`, between 2 and 6. Desktop 4–6 at a time then takes 0.6–0.9 s, frames on time at CPU 4×. Round 2 measures it. If it's still a little slower than today, I'll report it with the frame times it bought. |
| No frame-time regression while the second pass loads        | **On the page, desktop:** 1, 2 or 4 at a time, every frame on time at CPU 1× and 4×. All at once at CPU 4×, frames stall (up to 108 ms). Round 3 checks it in the bench with the renderer, both machines.                                                                                                                                                                                                               |

### Decisions I made that aren't in the instructions

- **The measuring tools live in the scratchpad,** so this stays a docs-only PR. Round 2's bench marks replace them for the app. The page stays useful for decoding questions on a device.
- **Re-pointing in place instead of a new generation** (section 4).
- **A song-independent first pass, started at app start if round 2 shows it doesn't delay the song.**
- **The bench waits for the full set,** with a separate measurement of the second pass.
- **Listening waits for the first pass:** a fix found here that is part of the goal.
- **A roadmap idea, "Piano memory":** 535 MB decoded.

### Proposed brief decision (for round 2, after approval)

> **Decision 141 — Two-pass piano loading (milestone 14).**
>
> - **The first pass:** one velocity layer, about every 3 semitones over the whole keyboard (29 files). Once it is ready the piano plays and every waiter is released, except the bench.
> - **The second pass:** loads the rest in the background, the song's range first, with a limit on how many files decode at once.
> - **The swap:** once all are decoded, the 48 instruments are re-pointed to the full set in place. Notes already sounding finish on the first-pass samples, and new notes use the full set.
> - **The status line:** says "loading", then "basic piano", then disappears.

### Known issues and open questions

- **The tablet run** is the one open item: it gives the breakdown of the 18.2 s and the decode times on the tablet.
- **The first pass's sound** is Matt's call, by ear: the layer, the spacing, and whether soft notes get the low-pass.
- **Desktop full set against today:** the decode limit decides it (targets table).
- **iPad (m4a, Safari) isn't measured.** Safari decodes AAC differently; the page runs there too, if an iPad is at hand.

### Checks

- `npm run check`: not needed; no code changed.
- No e2e and no bench runs: the PR is docs only. The measurements above ran outside the repo, silent.

### Manual review checklist

- [ ] The first-pass proposal: 29 files, one layer (Mf), every 3 semitones. Or pick another row.
- [ ] Soft notes on the first pass: with the 1 kHz low-pass under velocity 41, or without.
- [ ] Re-pointing in place, instead of a new generation.
- [ ] The bench waits for the full set; Play, listening and the debug view wait for the first pass.
- [ ] Listening waiting for the first pass (it doesn't wait at all today).
- [ ] The decode limit following the device (2–6), and the desktop's full-set target.
- [ ] Starting the first pass at app start, if round 2 shows it costs the song nothing.
- [ ] The tablet run (steps above), whenever the tablet is at hand.
- [ ] Decision 141's wording.

## Round 2 — build (2026-12-14)

Built as approved in round 1's review: the two passes, the swap in place, the gating, the status line, the bench marks and a bench suite, the address flags for the listening check, the tests, and the measuring page moved into the repo.

### Summary

- **Playable sooner:** the first pass is ready about 1.7 s from navigation at CPU 1×, against 2.3–2.5 s for the full piano before. At 4× it's 3.5 s, against 5.0–5.3 s.
- **Desktop target, first pass within 0.5 s of the song opening: not met with the late start the rule keeps.** The first pass is ready 0.9 s after the song (0.7–1.0 s). The first frame's shader build holds up the main thread exactly then, and the first pass can't finish until it's done.
  - **Started at app start instead, it's ready 30 ms after the song.**
  - **But the song then opens later:** about 0.07 s at 1× (inside the noise) and 0.04–0.19 s at 4×.
  - The rule says late start unless the song isn't delayed, so the late start ships. Both are measured below, for you to decide.
- **Desktop target, full set no slower than today:**
  - **At CPU 1×: about equal.** 1.76 s after the song (median, 1.42–2.29 s), against today's 1.36–1.59 s.
  - **At CPU 4×: twice as slow.** 5.3 s against 2.4–2.95 s.
  - **The cause is the decode limit** (5 at a time on this PC). All at once, the full set is back to 1.23 s and 2.8 s.
  - **Proposed:** the limit only while a song plays, all at once otherwise (as today).
- **Frames while the second pass loads (the bench):** no change at CPU 1×. At 4×:
  - High: p95 from 8–17 ms to 17–25 ms, dropped frames up to 3.6 %;
  - Lite: p95 from 33.5 ms to 42–50 ms.
  - The tablet (its limit is 2) is round 3's measurement.
- **No note started twice** across the swap, mid-song, mid-loop and mid-crossfade (e2e, counted per note).
- **The Tab S4 isn't measured yet.** The page is in the repo now, for whenever it's connected.

### What changed

**New in `src/audio/`**

| File                                                        | What it does                                                                                                                                                                                                                                                                 |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TwoPassPiano.ts`                                           | The two passes. The first pass all at once, then every instrument made from it. The second pass a few at a time, after a song opens. The swap re-points every instrument once the last buffer is in. A failure keeps the first pass on. Also the bench's `reloadSecondPass`. |
| `SampleQueue.ts`                                            | Loads with a limit. The lowest rank goes next, read at each pick, and each file is retried once.                                                                                                                                                                             |
| `firstPassPreset.ts`                                        | The first-pass preset from the full one: one group per layer, the soft low-pass split. Also `presetSamples`, and `keepSamples` (re-spreads the samples over a file that failed).                                                                                             |
| `spreadRegions.ts`                                          | Key ranges as smplr spreads them; a test checks it against smplr's own.                                                                                                                                                                                                      |
| `FIRST_PASS_CANDIDATES.ts`, `FirstPassCandidate.ts`         | Round 1's table.                                                                                                                                                                                                                                                             |
| `sampleRank.ts`                                             | The song's keys first, from the middle out.                                                                                                                                                                                                                                  |
| `decodeLimit.ts`                                            | A quarter of the cores, 2–6.                                                                                                                                                                                                                                                 |
| `sampleFormat.ts`                                           | Smplr's choice of format.                                                                                                                                                                                                                                                    |
| `selfHostedPianoPreset.ts`                                  | Moved out of `SmplrOutput`.                                                                                                                                                                                                                                                  |
| `PianoInstrument.ts`, `SampleStage.ts`, `SampleProgress.ts` | Types.                                                                                                                                                                                                                                                                       |

**Changed**

- **`SmplrOutput.ts`:**
  - fetches and decodes the samples itself (smplr's loader is gone from it);
  - makes the 48 instruments from buffers, each with a `repoint` (smplr's `loadInstrument` with the buffers given);
  - `ready` is now the first pass;
  - new: `full`, `stage`, `setRange`, `startSecondPass`, `reloadSecondPass`, and `starts` (each note's start counted, with `?stats=1` only).
- **`PlaybackSession.ts`:**
  - `ready` is the first pass, `full` the full set;
  - `load` and `loadTimeline` give the song's key range and let the second pass start;
  - the address flags come in through `sampleOptions.ts` (new).
- **`ListeningController.ts`:** `playFresh` waits for `session.ready` before playing.
- **`PlayerView.vue`:**
  - `samplesReady` means the first pass, and gates Play and the wait-to-play;
  - `samplesFull` gates the bench;
  - marks `pm-samples-first`, `pm-samples-full` and `pm-samples` (still the full set);
  - the status line;
  - a `pianomeisterSamples` hook (`?stats=1`).
- **`DebugView.vue`:** the progress shape; it starts the second pass itself, having no song to wait for.

**The bench**

- `BenchCell.ts`, `buildSuite.ts`, `SECOND_PASS_PROBE.ts`: the `samples` suite.
- `BenchResult.ts`: `startUp.samplesFirst` and `startUp.samplesFull`, and a cell's `secondPass` (how long it took, and whether the full piano came back).
- `BenchRunner.ts`: records them, and reloads the second pass in the probe cells.
- `BenchView.vue` lists the suite; `bench-render.mjs` names it in its help.

**Measuring tools:** `scripts/sample-measure/`

- the page, `index.html` and `measure.js`, as in round 1;
- `server.mjs`, which saves results to `test-results/sample-measure/`;
- `candidates.mjs`, which builds the candidate list;
- `run.mjs`, the desktop runner;
- `app.mjs`, the production app's marks.

`CLAUDE.md` gains a line on running them on a device.

**Docs:** brief decision 141, as drafted.

**The status line, in today's style** (the same quiet line under the transport):

| Stage                                       | Text                                     |
| ------------------------------------------- | ---------------------------------------- |
| First pass loading                          | "Piano samples loading 12/29"            |
| Second pass loading, or the first pass kept | "Basic piano"                            |
| Full set                                    | Hidden; the test id still reads "loaded" |

The line carries `data-stage`. Every existing e2e test that waits for "loaded" now waits for the full piano, as before.

### Decisions I made that weren't in the instructions

- **The second pass starts once a song is open,** not as soon as the first pass is in.
  - Listening attaches its session before resolving the playlist's first song, so otherwise the rest of the piano would load while it reads that song.
  - In the player the song is already open, so nothing changes there. The debug view starts it at once.
- **The bench needs the full set.** If the full set never comes (`?samples=first`, or a file that fails twice), the bench stays on "Loading the piano…".
- **Two-layer candidates split at velocity 85:** PP plays 1–84, Mf 85–127.
- **The soft notes' low-pass is on by default** (velocities 1–40 at 1 kHz, as today's softest group). `?softlpf=off` turns it off. Matt decides.
- **A first-pass file that fails twice:** the first pass plays without it, its neighbours spread over its keys. If none loads, the samples fail as before ("Samples failed to load").
- **Each note's start is counted only with `?stats=1`,** so a long listening session doesn't grow a set.
- **The measuring page's candidates are built in plain JS** (`candidates.mjs`): node can't import the app's TypeScript. Its spec holds the app's file counts to round 1's table.

### Desktop in the app, against the targets

**How:** `scripts/sample-measure/app.mjs`.

- The production build, Chrome with the GPU, a fresh profile per run.
- Interleaved A/B runs, in ms from navigation, medians with ranges in brackets.
- One early-start run at 1× stalled at 9 s before the song and is left out.

**Today** (round 1, old code), 3 runs per CPU rate:

| CPU | Song opens  | Full set ready | Full set after the song |
| --- | ----------- | -------------- | ----------------------- |
| 1×  | 930–959     | 2,291–2,531    | 1.36–1.59 s             |
| 4×  | 2,383–2,602 | 4,967–5,329    | 2.39–2.95 s             |

**Round 2's code:**

| Variant, CPU                                             | Runs | Song opens          | First pass ready | First pass after the song | Full set after the song |
| -------------------------------------------------------- | ---- | ------------------- | ---------------- | ------------------------- | ----------------------- |
| **Shipped: late start, limit 5**, 1×                     | 15   | 848 (593–1,029)     | 1,728            | **0.89 s** (0.71–1.05)    | **1.76 s** (1.42–2.29)  |
| **Shipped: late start, limit 5**, 4×                     | 15   | 2,298 (1,986–2,519) | 3,549            | **1.22 s** (1.13–1.42)    | **5.31 s** (4.87–5.95)  |
| Early start (app start), 1×                              | 9    | 922 (713–1,025)     | 947              | 0.03 s (0.02–0.04)        | 1.75 s (1.46–1.81)      |
| Early start, 4×                                          | 10   | 2,486 (2,275–3,581) | 2,698            | 0.15 s (0.09–0.22)        | 5.05 s (4.68–5.54)      |
| Early start, instruments made after the song is read, 1× | 5    | 925 (827–993)       | 967              | 0.04 s                    | 1.70 s                  |
| Early start, instruments after the song, 4×              | 5    | 2,338 (2,229–2,379) | 2,551            | 0.22 s                    | 4.80 s                  |
| Late start, all at once, 1×                              | 5    | 668 (611–961)       | 1,480            | 0.81 s                    | **1.23 s** (1.15–1.40)  |
| Late start, all at once, 4×                              | 5    | 2,124 (1,834–2,256) | 3,317            | 1.19 s                    | **2.81 s** (2.70–3.04)  |

**Reading it**

- **Early vs late start:** measured as round 1's review asked (both reported).
  - **The song opens later with the early start,** run beside the late start in the same rounds:
    - 1×: by 0.05–0.07 s (inside the 0.6–1.0 s spread);
    - 4×: by 0.04–0.19 s, depending on the set.
  - **What it buys:** the piano playable at 0.95 s instead of 1.73 s at 1×, and at 2.6–2.7 s instead of 3.55 s at 4×.
  - **The gentlest version:** decode early, but make the instruments only once the song is read. It cut the 4× delay to about 0.1 s.
  - **Not shipped,** because of the rule. It's a few lines (start the shared session from `main.ts` after mounting, and hold the instruments until a song loads), ready if you want it.
- **Why the late start can't make 0.5 s on the desktop:**
  - the player builds its first frame right after the song opens: 0.85–0.9 s of main-thread work, mostly shader compiles;
  - the first pass's decodes finish meanwhile, but resolving them and making the instruments waits behind that.
  - Shortening the first frame is out of this milestone's scope (the spec's "not in scope"). It is the same 11.1 s item on the tablet.
- **The decode limit:**
  - limited, each file waits for the main thread to start the next, so a busy main thread starves the queue;
  - all at once, the decodes run on regardless.
  - **Proposal:** the limit while a song plays (that's when frames matter), all at once while it doesn't, which is how start-up always is. Not built, as the limit was approved as it stands.

**The targets on the desktop**

| Target                                               | Shipped                                                            | Met?                                                                                       |
| ---------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| First pass under 0.5 s                               | 0.89 s at 1×, 1.22 s at 4×                                         | **No.** The early start meets it, at 0.03 s and 0.15 s.                                    |
| Full set no slower than today                        | 1.76 s at 1× (today 1.36–1.59 s), 5.31 s at 4× (today 2.39–2.95 s) | **About equal at 1×, no at 4×.** All at once while stopped meets it, at 1.23 s and 2.81 s. |
| No frame-time regression while the second pass loads | See the bench below                                                | **Yes at 1×; no at 4×.** The tablet decides.                                               |

### Frames while the second pass loads (the bench's `samples` suite)

**How:**

- `npm run bench:render -- --suite=samples --gpu --muted [--throttle=4]`;
- the dense stretch, Study, two rounds per level;
- "with" reloads the second pass (back to the first pass, then all 197 files again) while the cell plays;
- Chrome muted.
- **Files:** `test-results/bench/bench-m14-samples-cpu1.json`, `-cpu4.json`, `-cpu4-8cores.json`.

| CPU, level        | p95 without → with (ms) | p99 without → with  | Dropped without → with | Second pass took |
| ----------------- | ----------------------- | ------------------- | ---------------------- | ---------------- |
| 1×, High          | 8.4 → 8.4–8.5           | 8.5–16.7 → 8.5–16.7 | 0 → 0                  | 0.81–0.85 s      |
| 1×, Lite (30 fps) | 33.4 → 33.4–33.5        | 33.5 → 33.5–33.6    | 0 → 0                  | 0.60–0.71 s      |
| 4×, High          | 16.6–16.7 → 25          | 16.7–24.9 → 33.4    | 0–0.4 % → 3.1–3.6 %    | 2.96–3.04 s      |
| 4×, Lite          | 33.5 → 41.7–49.9        | 33.5–50 → 50–67     | 0–0.7 % → 1.4–3.6 %    | 2.56–2.79 s      |

- **At 4× the second pass costs frames while a song plays.** Five decodes at a time on a slow main thread is too many.
- **The tablet's limit is 2** (8 cores). This PC can't stand in for that: limited to 8 cores, Chrome still reports 20, so the 8-core run kept the limit at 5.
- **Round 3's tablet bench measures it.**
  - If the tablet loses frames too, the limit while playing drops: 2 for every device, or 1.
  - Together with the proposal above, the second pass would then decode all at once while stopped and one or two at a time while playing.

### Matt's listening check

**Setup:** `npm run build`, then `npm run preview`. Open each address in Chrome, then reload it; the flags are read when the piano loads.

- **Each address stays on the first pass,** shown as "Basic piano", so the same song can be played on each.
- **The full piano, for reference:** the first address, played after the status line has gone.
- **The song:** the one last opened. Pick it once in the picker, then reload each address.
- `&softlpf=off` drops the soft notes' low-pass; the default has it on.

| Candidate                                 | Low-pass on                                                                   | Low-pass off                                                                              |
| ----------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Full piano (reference)                    | `http://localhost:4173/pianomeister-online/#/`                                | —                                                                                         |
| **mf3** (proposed): Mf, every 3 semitones | `http://localhost:4173/pianomeister-online/#/?samples=first`                  | `http://localhost:4173/pianomeister-online/#/?samples=first&softlpf=off`                  |
| mf4: Mf, every 4                          | `http://localhost:4173/pianomeister-online/#/?samples=first&firstpass=mf4`    | `http://localhost:4173/pianomeister-online/#/?samples=first&firstpass=mf4&softlpf=off`    |
| mf6: Mf, every 6                          | `http://localhost:4173/pianomeister-online/#/?samples=first&firstpass=mf6`    | `http://localhost:4173/pianomeister-online/#/?samples=first&firstpass=mf6&softlpf=off`    |
| mp3: Mp, every 3                          | `http://localhost:4173/pianomeister-online/#/?samples=first&firstpass=mp3`    | `http://localhost:4173/pianomeister-online/#/?samples=first&firstpass=mp3&softlpf=off`    |
| mf-all: Mf, every sample (62)             | `http://localhost:4173/pianomeister-online/#/?samples=first&firstpass=mf-all` | `http://localhost:4173/pianomeister-online/#/?samples=first&firstpass=mf-all&softlpf=off` |
| mp-all: Mp, every sample (62)             | `http://localhost:4173/pianomeister-online/#/?samples=first&firstpass=mp-all` | `http://localhost:4173/pianomeister-online/#/?samples=first&firstpass=mp-all&softlpf=off` |
| pp-mf4: PP + Mf, every 4                  | `http://localhost:4173/pianomeister-online/#/?samples=first&firstpass=pp-mf4` | `http://localhost:4173/pianomeister-online/#/?samples=first&firstpass=pp-mf4&softlpf=off` |
| pp-mf6: PP + Mf, every 6                  | `http://localhost:4173/pianomeister-online/#/?samples=first&firstpass=pp-mf6` | `http://localhost:4173/pianomeister-online/#/?samples=first&firstpass=pp-mf6&softlpf=off` |

**To hear the swap itself:** `http://localhost:4173/pianomeister-online/#/?firstpass=mf3` with "Disable cache" on in DevTools → Network, and the throttling at "Fast 4G". The second pass then takes a few seconds while a song plays. No test ever plays sound; this is by ear only.

### Tests (all silent)

**Unit**

- `TwoPassPiano.spec.ts`, 9 tests:
  - the first pass all at once, and `firstPass` before any second-pass file;
  - at most 3 at once with limit 3, and nothing decoded twice;
  - the swap once, after the last buffer, every one of the 48 re-pointed in place (the same objects), so a stop captured before the swap still reaches its instrument;
  - a second-pass file failing twice leaves the first pass on;
  - a first-pass file failing: its neighbours cover its keys;
  - the second pass waits for its start;
  - `?samples=first`;
  - stopped mid-second-pass, no swap;
  - the bench's reload;
  - the song's range ordering the second pass.
- `SampleQueue.spec.ts`, 3 tests: the limit, rank read at each pick, retry once, stop.
- `firstPassPreset.spec.ts`, 12 tests:
  - every candidate's round 1 file count, every key at every velocity matched once, low-pass on and off;
  - mf3 within 2 semitones;
  - the soft split, two layers, and `keepSamples`.
- `spreadRegions.spec.ts`: it matches smplr's own spread.
- `sampleRank.spec.ts`, `decodeLimit.spec.ts`, `sampleOptions.spec.ts`.
- `ListeningController.spec.ts`: a playlist started while the piano loads plays once the first pass is in.
- `bench.spec.ts`: the samples suite.

**E2e (`e2e/samples.spec.ts`, Playwright's Chrome muted):** the first 29 sample requests are let through and the rest held.

1. **`@player`:**
   - "Basic piano" is shown, with `data-stage` basic;
   - Play works on the first pass;
   - the full piano takes over two bars into the Minuet;
   - it plays on, with notes still starting after the swap and none started twice.
2. **`@player @loop`:**
   - a one-bar loop, the swap released inside it;
   - two more wraps, none started twice.
3. **`@playlists`:**
   - every sample held, then a playlist started: listening shows but doesn't play;
   - the first pass let in: it plays by itself on the basic piano;
   - all but one second-pass file let in, then a seek near the seam;
   - the last file released once both songs sound, so the swap lands inside the crossfade;
   - into the next song, still playing, none started twice.
4. **`@player ?samples=first`:** "Basic piano", playing, exactly 29 sample requests.

**Also:** `bench.spec.ts` checks `samplesFirst` > 0, `samplesFull` ≥ `samplesFirst`, and `samplesLoaded` = `samplesFull`. The new spec ran 3 times over: 12 of 12 passed.

### Checks

- `npm run check`: passes. 1,633 unit tests in 211 files; 0 lint errors, 17 warnings, the same as before.
- `npm run build`: passes.
- `npm run test:e2e:affected` (smoke plus `@player`, `@loop`, `@playlists`, `@bench`, `@stats`, `@touch` and the others the changed files map to; chromium): **200 of 201 passed.** The one failure:
  - **The test:** `touch.spec.ts:410`, "narrow landscape 700 × 340, 4/4, look-ahead 32: the top band holds".
  - **What failed:** the stop button was measured at y 229 instead of within 76. That case loads Canon at a desktop size and then shrinks the window back to the phone's, and 229 is where the desktop layout puts it.
  - **On its own:** it passed, then 24 of 24 for the narrow landscape tests three times over.
  - **Flakes:** a one-off, listed below; it would be fixed if it flakes again.
- `e2e/samples.spec.ts`: 12 of 12 over three repeats.
- The bench's `samples` suite at CPU 1×, 4×, and 4× limited to 8 cores, Chrome muted (above).

**Flakes this round**

| Test                                                               | Where              | Times |
| ------------------------------------------------------------------ | ------------------ | ----- |
| `touch.spec.ts:410` narrow landscape 700 × 340, 4/4, look-ahead 32 | local affected run | 1     |

### Known issues and open questions

- **Early start:** ship it? It meets the 0.5 s target and makes the piano playable about 0.8 s sooner. The song opens up to about 0.2 s later at 4× (the measurements above).
- **The decode limit while stopped:** all at once (proposed), so the full-set target is met.
- **The limit while playing at 4×** costs frames. The tablet bench decides whether it drops to 1 or 2 everywhere.
- **The Tab S4 measurement:** whenever it's connected (`CLAUDE.md`, the sample measuring page).
- **The bench and a full set that never comes** (`?samples=first`, or a file failing twice): it waits on "Loading the piano…". Fine for a benchmark, I think.
- **The iPad (m4a)** is untested: the e2e runs on Chromium only.

### Manual review checklist

- [ ] Listening check: the addresses above, each candidate, low-pass on and off. Pick the first pass.
- [ ] The swap by ear: the throttled address above, mid-song, in a loop, and in a playlist's crossfade.
- [ ] The status line: "Piano samples loading 12/29", then "Basic piano", then nothing, in the player's usual spot.
- [ ] A playlist started straight after opening the app plays from its first note.
- [ ] Decide: the early start (and its 0.05–0.2 s cost to the song).
- [ ] Decide: all at once while stopped, the limit only while playing.
- [ ] The bench: the `samples` suite in the list (`#/bench`), and `samplesFirst` and `samplesFull` in a run's file.

## Round 3, part 1 — the early start and two decode limits (2026-12-14)

Round 2's review decided both:

1. **The first pass starts at app start.** The goal is time to playable.
2. **Two decode limits:**
   - while a song plays, a quarter of `hardwareConcurrency` (2–6);
   - otherwise, one per core, up to 12.

The spec (scope item 2 and item 4) and brief decision 141 now say so. The tablet run and the final first pass come later in this round: Matt connects the Tab S4, and the first pass follows his listening check. The address flags stay until he has chosen.

### What changed

- **`src/main.ts`:** makes the shared playback session right after mounting, so the first pass loads from the start. The second pass still waits for a song to open.
- **`decodeLimit(cores, playing)`:**
  - playing: 2–6, as before;
  - otherwise: `min(cores, 12)`, at least 2.
- **`SampleQueue`:** reads its limit each time a slot frees, and `poke()` starts more when the limit rises. When Play is pressed, the loads in flight finish, and the next ones start at the lower limit.
- **`SmplrOutput.setPlaying`**, driven by the transport's `stateChange` in `PlaybackSession`.
- **The marks move from the player to `PlaybackSession`:**
  - `pm-samples-first` is when the first pass is actually in;
  - `pm-samples-full` and `pm-samples` are the full set, as before.
  - With the early start, the player attaches after the first pass is ready, so its own mark would only have shown the attach time.
- **The bench's second-pass cells, now their worst case:**
  1. the transport paused;
  2. the reload started, so a full batch at the idle limit is in flight;
  3. then Play pressed.

### Desktop in the app

**How:**

- `scripts/sample-measure/app.mjs`: the production build, Chrome with the GPU, a fresh profile per run;
- 5 interleaved rounds per variant;
- ms from navigation, medians with ranges in brackets.

**Definitions:**

- **Playable:** the later of the song opening and the first pass ready.
- **Late start:** round 2's code path, with today's two limits.
- **Idle limit 8 and 20:** tried beside the 12 that ships.

**Today** (round 1, old code), 3 runs per CPU rate:

| CPU | Song opens  | Playable (the full piano in) | Full piano after the song |
| --- | ----------- | ---------------------------- | ------------------------- |
| 1×  | 930–959     | 2,291–2,531                  | 1.36–1.59 s               |
| 4×  | 2,383–2,602 | 4,967–5,329                  | 2.39–2.95 s               |

**Round 3's code:**

| CPU, variant                           | Song opens          | **Piano playable from opening the page** | First pass, from the song opening | Full piano after the song |
| -------------------------------------- | ------------------- | ---------------------------------------- | --------------------------------- | ------------------------- |
| 1×, late start                         | 987 (650–1,057)     | 1,900 (1,588–2,010)                      | +0.94 s                           | 1.54 s (1.47–1.57)        |
| **1×, early start, idle 12 (shipped)** | 962 (948–984)       | **962** (948–984)                        | −0.08 s (before it)               | **1.45 s** (1.39–1.48)    |
| 1×, early start, idle 8                | 971 (952–1,039)     | 971                                      | −0.09 s                           | 1.51 s (1.45–1.63)        |
| 1×, early start, idle 20               | 1,000 (974–1,040)   | 1,000                                    | −0.09 s                           | 1.40 s (1.35–1.45)        |
| 4×, late start                         | 2,418 (1,797–2,548) | 3,755 (2,947–3,863)                      | +1.22 s                           | 4.63 s (3.75–4.94)        |
| **4×, early start, idle 12 (shipped)** | 2,418 (2,164–3,441) | **2,418** (2,164–3,441)                  | −0.37 s (before it)               | **3.55 s** (3.47–4.57)    |
| 4×, early start, idle 8                | 2,521 (2,060–3,442) | 2,521                                    | −0.34 s                           | 4.05 s (3.89–5.02)        |
| 4×, early start, idle 20               | 2,313 (2,038–3,367) | 2,313                                    | −0.33 s                           | 3.46 s (3.11–4.12)        |

**Reading it**

- **Piano playable from opening the page, both ways:**

  | CPU | Late start | Early start | Today     |
  | --- | ---------- | ----------- | --------- |
  | 1×  | 1.90 s     | **0.96 s**  | 2.3–2.5 s |
  | 4×  | 3.76 s     | **2.42 s**  | 5.0–5.3 s |

  With the early start the first pass is in before the song opens, so "playable" is simply the song opening.

- **The song opening, early against late:** inside the noise in this set (962 against 987 at 1×, 2,418 at both at 4×). Round 2 measured 0.05–0.2 s.
- **The full piano after the song:**
  - **at 1×: met**, 1.45 s against today's 1.36–1.59 s;
  - **at 4×: not met**, 3.55 s against 2.39–2.95 s.
  - **Why at 4×:** right after the song opens, the first frame's build holds the main thread for about a second. With a limit, the loads in flight finish meanwhile, but no new ones start until it's done. Today's all-at-once had every decode running already.
  - **What the idle limit changes:** 20 instead of 12 gains 0.1 s; 8 loses 0.5 s. The limit is no longer the main cost there.
- **The idle limit:** 12 ships, as decided.

### Frames while a song plays during the second pass (the bench's `samples` suite)

**How:**

- `npm run bench:render -- --suite=samples --gpu --muted [--throttle=4]`;
- the dense stretch, Study, two rounds;
- "with" is the worst case above: 12 in flight when Play is pressed, then 5 at a time on this PC.
- **Files:** `test-results/bench/bench-m14-r3-samples-cpu1.json` and `-cpu4.json`.

| CPU, level        | p95 without → with (ms) | Longest frame without → with | Dropped without → with | Second pass took |
| ----------------- | ----------------------- | ---------------------------- | ---------------------- | ---------------- |
| 1×, High          | 8.4 → 8.4               | 8.6 → 16.8                   | 0 → 0                  | 0.85–0.86 s      |
| 1×, Lite (30 fps) | 33.4 → 33.4             | 33.5 → 33.5                  | 0 → 0                  | 0.69–0.77 s      |
| 4×, High          | 8.4–16.7 → 16.8–25      | 24.8–49.9 → 41.7–58.3        | 0–0.2 % → 1.2–3.1 %    | 2.44–3.03 s      |
| 4×, Lite          | 33.4 → 41.8             | 33.4–50.1 → 74.9–91.6        | 0–0.7 % → 3.5 %        | 1.97–2.59 s      |

- **At 1× nothing changes.**
- **At 4× the second pass costs frames while a song plays,** about as in round 2. So the idle batch in flight at Play adds little to what the playing limit (5 here) costs.
- **The tablet's playing limit is 2.** Its bench run decides whether that's low enough.

### Checks

- `npm run check`: passes. 1,635 unit tests; 0 lint errors, 17 warnings, the same as before.
- `npm run build`: passes.
- `npm run test:e2e:affected` (chromium): **201 of 201 passed.** Round 2's one-off flake (`touch.spec.ts:410`) didn't come back.
- **New unit tests:**
  - `SampleQueue`: the limit read as each slot frees. Lowered, the loads in flight finish; raised, `poke` starts more.
  - `decodeLimit`: both limits.

### CI on the pushed commits

**`c1002e8` (round 3, part 1): the three swap tests failed on CI.** They passed locally, at CPU 8× too.

- **What happened:**
  - on CI's 4-core runners (headless, software WebGL, two workers), the second pass at the playing limit of 2 hadn't finished 30 s after its files were released;
  - in the listening test the second song didn't start within 20 s of the swap.
- **Why this PC passed:** 20 cores give a playing limit of 5. Emulating 4 cores at 8× still passed here, so the software WebGL on 4 shared cores makes the difference.
- **The fix (`a5b13b7`):** the tests no longer depend on how fast loading is.
  - Each test lets all but the last file in while stopped (in listening, while paused), at the idle limit.
  - Then it releases the last file mid-song, inside the loop, or in the crossfade.
  - What they check is unchanged: no note started twice, and playing on across the swap.
- **CI on `a5b13b7`:** every job passes, with no flaky tests.
- **What it says about the product:** on a weak device the second pass while a song plays may take a long time at 2 at a time. The Tab S4 run measures it, both the full piano's time and the frames, and decides whether the playing limit stays.

### The second pass while a song plays: the worst case (added for the tablet run)

**The risk** (from CI, raised in the review): with 2 decodes at a time and a busy main thread, the second pass may take most of a session while a song plays, and a weak device stays on the basic piano.

**The bench's `samples` suite now has three cells per level and round:**

| Cell                        | What it measures                                                                                                                                     |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Without                     | The dense stretch, no second pass                                                                                                                    |
| `second pass loading`       | Started paused, then Play pressed with a batch at the idle limit in flight                                                                           |
| `second pass while playing` | **The worst case:** reloaded while the song plays, so it loads at the playing limit throughout, as when a song plays from the moment the piano opens |

- **Both probe cells** measure frames until the second pass is done, for 90 s at most.
- **If it isn't done by then,** the cell records `secondPass.unfinished: true` with the time it was given. The bench then waits, outside the measurement, for it to finish, so the next cell doesn't load it.
- **The suite has 12 cells now** (two rounds of High and Lite).

**On this PC** (`test-results/bench/bench-m14-r3b-samples-cpu4.json`, `-floor.json`):

| Setup, level                     | Without: p95 / dropped          | After Play: p95 / dropped / took | While playing: p95 / dropped / took |
| -------------------------------- | ------------------------------- | -------------------------------- | ----------------------------------- |
| GPU, CPU 4×, High                | 8.5–16.7 ms / 0.4–0.9 %         | 25 ms / 1.5–8.0 % / 2.6–3.4 s    | 16.7–25 ms / 0.2–6.0 % / 2.5–3.0 s  |
| GPU, CPU 4×, Lite                | 33.4 ms / 0 %                   | 42 ms / 0.7–1.4 % / 1.8–2.9 s    | 42 ms / 0–0.7 % / 1.8–2.6 s         |
| The Floor (no GPU, CPU 4×), High | 383–1,008 ms (every frame late) | 367–383 ms / 45.7–45.9 s         | 375–383 ms / **45.8–46.1 s**        |
| The Floor, Lite                  | 183–233 ms                      | 200–217 ms / 27.2–28.9 s         | 192 ms / **28.4–28.6 s**            |

**Reading it**

- **The second pass's speed follows the frame rate.** Each finished decode is handed back to the main thread between frames, and with 2 at a time only about two can finish per frame.
  - At the Floor's 200–400 ms frames that's 28–46 s.
  - With the GPU at 4×, 2–3 s.
- **It finished in every cell; nothing stayed on the basic piano.** But at the Floor it takes the length of a short piece.
- **The Tab S4 decides,** with these cells:
  - the full piano's time while playing from the start;
  - its frames meanwhile.
- **If the tablet takes more than about 30 s while playing,** I propose one of these before building it:
  - **(a) an adaptive limit,** rising while frames stay on time and falling when they don't;
  - **(b) decoding mostly in natural pauses:** stopped, at a loop's wrap, between playlist songs.

**For the tablet run:** run the bench with `?suite=samples` (`#/bench`, What to run: "Piano second pass"), and the `standard` suite for the targets. Also run the measuring page (`CLAUDE.md`).

### Still to do in round 3

- **If the Tab S4's second pass while playing takes over about 30 s:** first find out why finished decodes are tied to frames, before (a) or (b). Propose before building.
  - **Already true:** the queue starts the next file in the callback that finishes one.
  - **The suspect:** each file takes three main-thread hops (the fetch's response, its bytes, the decode's result), each waiting for a free moment between frames.
  - **The candidate fix:** fetch ahead and limit only the decodes, so a freed slot decodes bytes already in memory. Measure it at the Floor first.

- **The Tab S4:** the bench (`standard`, `samples`) and the measuring page, against the targets, once Matt connects it.
- **The first pass from Matt's listening check:** the candidate, and the soft low-pass on or off. The flags stay until then.
- **Close-out:** the roadmap history row, and the PR's title and description (rule 6). I ask before the merge.

### The Tab S4 run goes over Wi-Fi, not USB (2026-12-14)

USB debugging on the Tab S4 wouldn't authorise (it stayed on "Pending authentication"), so the tablet loads the app and the measuring page from the PC over the local Wi-Fi.

**How it's served**

- The production build of 82bde48, `npm run preview -- --host --port 4173`, and `node scripts/sample-measure/server.mjs 4180`. Both listen on every interface. The PC is at 192.168.2.30.
- The bench is at `http://192.168.2.30:4173/pianomeister-online/#/bench`, and the measuring page at `http://192.168.2.30:4180/`.
- **The app needs a secure context**, and `http://` from a LAN address isn't one. Without it, `crypto.subtle` is missing (song hashing when a song is opened), and so are `crypto.randomUUID` (new ids), the AudioWorklet (smplr's reverb), the clipboard and persistent storage. On the tablet, `chrome://flags/#unsafely-treat-insecure-origin-as-secure` lists `http://192.168.2.30:4173,http://192.168.2.30:4180`. The measuring page itself needs none of these; it's listed so both pages run the same way.
- **The firewall:** inbound rules already allow `C:\Program Files\nodejs\node.exe`, so Windows didn't prompt. The Wi-Fi network is set to Public on this PC, and node is allowed there as well as on Private networks.

**What it changes in the numbers**

- **Downloads include the Wi-Fi.** Download times, and every time that includes them (first pass, full piano, playable from opening the page), aren't comparable with the desktop's localhost numbers, or with the December 10 tablet run, which was served over USB.
- **Decode times and frames compare as before.** Decode-only phases on the measuring page start from bytes already in memory.
- **The bench's second-pass cells pay one network round trip per file.** Each cell fetches the 197 files again. The preview server sends `Cache-Control: no-cache` with an ETag, so each file is revalidated over Wi-Fi and comes back as a 304 with no body, then decodes from the browser's cache. On localhost that round trip is close to nothing; on Wi-Fi it is a few milliseconds per file, spread over the limit's slots.
- **A slow network can stretch the second pass while playing.** Each file has to download before it decodes, so where the second pass is slow I'll check each file's resource timing (download against decode) before blaming decoding.

**Silent on the tablet**

- **The bench** mutes the player itself on every device: `PlayerView` sets the output's master gain to 0 for the whole run (`session.setMuted(true)`). The `--muted` flag only applies to the desktop runner. The only audible cells are the `clock` suite's second half, and that suite isn't part of this run (only `standard` and `samples`).
- **The measuring page** never starts a note. Every instrument plays into a gain connected to nothing, and connecting anything to the speakers throws.

### The measuring page ran out of memory on the Tab S4 (2026-12-14)

The tab died part-way through the measuring page: most likely out of memory. The page kept one phase's decoded piano (about 535 MB) while the next phase decoded another, on a 4 GB tablet.

**What changed** (`scripts/sample-measure/`):

- **No phase keeps another's buffers.** Each phase fetches and decodes what it needs in an untimed setup, and drops every buffer and instrument when it ends. The page then waits 3 s for the garbage collector. Two phases used to borrow buffers from earlier ones:
  - The 48 instruments' phase now decodes its own buffers, 4 at a time and untimed.
  - The decoded size and each file's length now come from the "4 at a time" phase.
- **Tablet mode** (the "Run on a tablet" button):
  - **One phase per page load.** The page reloads itself between phases, so nothing outlives a phase. The results so far are kept in localStorage.
  - **Results after every phase.** The page sends them to the PC each time, and the server keeps one file per run, overwritten each time.
  - **A phase that kills the tab** is recorded as `crashed` on the next load, and the run moves on to the next phase.
- **Decoding the full set all at once can be skipped.** It is the phase most likely to run out of memory. It's ticked by default when the device reports 4 GB or less, and a skipped phase is recorded as `skipped`, with the reason.
- **Memory is recorded:**
  - at the start, the Device Memory hint and `performance.memory`;
  - for each phase, `performance.memory` before, after, and once settled;
  - which phase the run reached.
  - `performance.memory` covers the JS heap only. Decoded audio isn't in it, so it shows leaks of our own objects, not the piano's size.
- **Checked on the desktop, muted:**
  - In tablet mode, I killed the page during "decode all, 1 at a time". On the next load the phase was recorded as crashed, and the run went on to the end.
  - Run in one page, every phase's time matched round 1's: all at once 0.36 s, 4 at a time 0.95 s, 1 at a time 3.0 s.

### The Tab S4 on the measuring page (2026-12-14)

**The run:**

- Tablet mode, one phase per page load, over Wi-Fi from the PC. Saved as `test-results/sample-measure/tab-s4-2026-12-14T18-32-47-806Z.json`. It was labelled "desktop" on the page by mistake and relabelled on the PC.
- The tablet: Android 10, Chrome 158, 8 cores, Device Memory 4 GB, 48 kHz, ogg.
- Every phase finished, none crashed. "Decode all, all at once" was skipped for memory.
- `performance.memory` stayed at 9.5 MB throughout: Chrome on Android rounds it, so it tells nothing here.
- Frames are a small canvas animating with the main thread otherwise idle, not the renderer.

| Phase                                                         | Tab S4                                                                         | Desktop, round 1 (1×)   |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------ | ----------------------- |
| Today's load, start to all 48 ready (2 runs)                  | 3.37–4.03 s                                                                    | 0.59–0.60 s             |
| – downloads finished (Wi-Fi)                                  | 1.11–1.28 s                                                                    | 0.10–0.11 s (localhost) |
| – the other 47 instruments                                    | 102–105 ms                                                                     | 19–22 ms                |
| – frames                                                      | p95 50 ms, 9–11 over 34 ms, longest task 104–111 ms                            | —                       |
| Download only, all at once (19.0 MB, Wi-Fi)                   | 0.93 s                                                                         | 0.17–0.18 s             |
| Decode only, all at once                                      | skipped (memory)                                                               | 0.37 s                  |
| Decode only, 4 at a time                                      | 3.02 s, frames on time                                                         | 0.89 s                  |
| Decode only, 2 at a time                                      | 5.05 s, frames on time                                                         | 1.46–1.75 s             |
| Decode only, 1 at a time                                      | 11.1 s (42 ms/file median, 646 ms max)                                         | 3.0–3.3 s               |
| The 48 instruments, from decoded buffers                      | 0.20 s (183 ms of it in one go)                                                | 10–13 ms                |
| **First pass, the proposal (29 files, Mf every 3 semitones)** | download 0.20 s, decode all at once 0.38 s, 2 at a time 0.76 s; frames on time | 0.08–0.13 s all at once |
| **Second pass (197 files), all at once**                      | 1.93 s, frames on time (longest 33 ms)                                         | —                       |
| **Second pass, 2 at a time** (the playing limit on 8 cores)   | 4.85 s, frames on time                                                         | —                       |
| Second pass, 1 at a time                                      | 9.12 s, frames on time                                                         | —                       |

The other candidates, as download / decode all at once / decode 2 at a time:

| Candidate                 | Files | Times                |
| ------------------------- | ----- | -------------------- |
| Mf every 4 semitones      | 22    | 0.19 / 0.26 / 0.86 s |
| Mf every 6 semitones      | 16    | 0.15 / 0.20 / 0.45 s |
| Mp every 3 semitones      | 29    | 0.16 / 0.33 / 0.70 s |
| Mf every sample           | 62    | 0.34 / 0.67 / 1.45 s |
| Mp every sample           | 62    | 0.34 / 0.65 / 1.34 s |
| PP + Mf every 4 semitones | 43    | 0.27 / 0.46 / 0.94 s |
| PP + Mf every 6 semitones | 31    | 0.19 / 0.34 / 0.77 s |

**What it says about the 23.4 s:**

- **Loading alone takes about 4 s on the tablet.** On December 10, the app took 18.2 s from opening the song to the samples being ready. So about 14 s of that was the load competing with the rest of start-up (the first frame at 11.1 s), not the load itself. This is the round 1 conclusion, now measured on the tablet.
- **Decoding is about 3.4 times the desktop's speed** at every limit. Chrome on the tablet decodes in parallel too: 4 at a time takes 3.0 s, against 11.1 s one at a time.
- **The 48 instruments take 0.2 s.** That isn't the cost.
- **Download over Wi-Fi is about 1 s for the full set**, and 0.2 s for the first pass.

**Against the tablet targets** (the targets are measured with the bench in the app; these are the page's parts):

- **First pass within 3 s of the song opening:** on the page, the first pass takes 0.6 s (download 0.2 s, decode 0.4 s). The app starts it at app start, so it runs alongside start-up; the bench's `pm-samples-first` gives the real number.
- **Full set no later than today's 23.4 s:** the whole load takes 4 s on the page. In the app, the second pass runs after the first pass, at idle 8 (one per core) or playing 2, so 2–5 s of decoding plus contention.
- **The second pass while playing** (the 30 s question): on an idle page it takes 4.85 s at 2 at a time, with every frame on time. In the app, finished decodes need the main thread between frames. The Floor showed the pace following the frame rate (about 2 decodes per frame). At the tablet's frame rate, 197 files would need about 100 frames, which is well under 30 s. The bench's `whilePlaying` cells measure it for real.
- **Next:** the bench on 4173. `standard` first, then download and reload; then `samples` on its own.

## Round 3, close-out — the Tab S4 bench, the first pass, the roadmap (2026-12-14)

### The Tab S4 bench, against the targets

**The runs:**

- The production build of 994a73b, served over Wi-Fi from the PC. The tablet: Galaxy Tab S4, Adreno 540, 8 cores, 4 GB.
- `test-results/bench/bench-tablet-2026-12-14-1825.json` is the standard suite, from a cold first load.
- `test-results/bench/bench-tablet-2026-12-14-1838.json` is the samples suite, run on its own after a reload: its files were revalidated from the browser's cache.
- Because of the Wi-Fi, download times aren't counted the same way as on 10 December, which was over USB (localhost). Decode, frames and the second pass compare as before.

**Start-up** (s from opening the page):

| Mark                                               | 10 December (before) | Standard               | Samples                |
| -------------------------------------------------- | -------------------- | ---------------------- | ---------------------- |
| Song opened                                        | 5.2                  | 3.94                   | 2.12                   |
| First frame                                        | 11.1                 | 5.05                   | 2.76                   |
| First pass ready                                   | —                    | 3.89 (before the song) | 1.92 (before the song) |
| **Playable** (the song open and the first pass in) | **23.4**             | **3.94**               | **2.12**               |
| Full piano                                         | 23.4                 | 12.67                  | 6.05                   |

**The second pass, in the samples suite:** every run finished with the full piano.

|                                                     | Round 1 | Round 2 |
| --------------------------------------------------- | ------- | ------- |
| Paused, then Play ("second pass loading"), High     | 10.1 s  | 8.8 s   |
| Paused, then Play, Lite                             | 10.3 s  | 10.7 s  |
| **While playing throughout (the worst case), High** | 11.3 s  | 8.9 s   |
| **While playing throughout, Lite**                  | 8.9 s   | 11.0 s  |

**Frames in the samples suite** (dense Study):

| Cell                      | p95, rounds 1 / 2 | Dropped, rounds 1 / 2 |
| ------------------------- | ----------------- | --------------------- |
| High, no second pass      | 82.7 / 66.3 ms    | 98.9 / 94.8 %         |
| High, second pass loading | 82.8 / 66.2 ms    | 97.2 / 97.5 %         |
| High, while playing       | 66.3 / 66.3 ms    | 97.6 / 97.5 %         |
| Lite, no second pass      | 33.2 / 33.2 ms    | 0.8 / 0.8 %           |
| Lite, second pass loading | 49.8 / 49.7 ms    | 3.9 / 2.9 %           |
| Lite, while playing       | 33.2 / 49.7 ms    | 1.2 / 2.5 %           |

At High the tablet already runs well below 30 fps, so the second pass changes nothing there.

**Against the targets:**

| Target                                                                                     | Measured                                                                                      |                 |
| ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- | --------------- |
| Tablet: first pass within 3 s of the song opening                                          | ready 0.05–0.2 s before the song opens                                                        | met             |
| Tablet: full piano no later than 23.4 s                                                    | 12.67 s (standard), 6.05 s (samples)                                                          | met             |
| Desktop: first pass under 0.5 s; playable sooner; full piano at most about 1 s later at 4× | round 3, part 1 (as amended)                                                                  | met             |
| No frame-time regression while the second pass loads                                       | High unchanged. **Lite: p95 33 → 50 ms, 1–4 % dropped, for the 9–11 s the second pass takes** | not met at Lite |

- **The 30 s question:** the second pass while playing takes 8.9–11.3 s, well under 30 s. So no adaptive limit and no loading in pauses. The playing limit stays at 2 (Matt's decision in this review), with the Lite cost above.

### The crash, and the second pass's buffers

- **The samples suite crashed the tab** ("Aw, Snap!") on its first try. It finished after Matt closed his other Chrome tabs and reloaded. The measuring page had crashed the same way before its fix (above). It looks like memory pressure on a 4 GB tablet.
- **Checked on the desktop: `reloadSecondPass` lets go of every old buffer.**
  - **How:** the bench's samples suite ran in headless, muted Chrome. Every 2 s, the script counted the live AudioBuffers with CDP's `Runtime.queryObjects`, which runs a full GC first, so only buffers something still holds count. The script is in `C:\Users\Matt\AppData\Local\Temp\claude\s\946440224533\scratchpad\buffers-held.mjs`.
  - **What it showed:** 226 with the full piano. Then, after each of the 8 reloads, 34–56 (the first pass's 29, plus notes still sounding and files in flight), climbing back to 226. It never went above 226.
  - **From the code:**
    - the second-pass entries are deleted from the buffer map;
    - every instrument is re-pointed at the first pass before anything decodes;
    - smplr keeps no cache of buffers handed to it;
    - the queue's own map dies with its run.
  - **So no fix is needed.** The tablet's peak is garbage waiting to be collected while the next 197 decode, and it is bench-only: the app decodes the piano once.
- **Raised on the roadmap:** "Piano memory" moves from the ideas into the planned list, with this crash as evidence.

### Found along the way: Study's dense-passage stall (not this milestone, rule 1)

- **What happens:** in every dense Study cell on the tablet, one `Worker.onmessage` task blocks the main thread for 0.7–1.2 s, and 10–50 notes are dropped.
- **Where it shows:** in both files, with and without the second pass. The other looks' dense cells don't show it.
- **10 December's file doesn't show it in this form:** its `Worker.onmessage` tasks peak at 392 ms, and in dense Study at 64–381 ms.
- **On the roadmap:** the next planned item after milestone 14, with the evidence.

### The first pass, final: Mf every 3 semitones, with the soft notes' low-pass

Matt's listening check chose the proposal: `mf3`, with velocities up to 40 through the 1 kHz low-pass. The listening flags are gone.

- **Removed:**
  - `?samples=first`, `?firstpass=` and `?softlpf=off`;
  - the candidate table (`FIRST_PASS_CANDIDATES.ts`, `FirstPassCandidate.ts`);
  - the stay-on-first path in `TwoPassPiano` and `SmplrOutput`.
- **`firstPassPreset(full)`** now builds the one first pass:
  - 29 files, 2 semitones of stretch at most;
  - velocities 1–40 through the 1 kHz low-pass, 41–127 open.
- **`?stats=1` stays:** it is the e2e tests' hook, counting note starts.
- **The measuring page keeps its own list of candidates** (`scripts/sample-measure/candidates.mjs`), for measuring again.
- **Tests:**
  - The `?samples=first` e2e test became "the first pass is 29 files". With every sample held, the page asks for exactly 29. Once they're in, it says "Basic piano" and plays.
  - The unit tests for the other candidates and for the stay-on-first path are gone.
  - `sampleOptions`' spec checks that the old flags change nothing.
- **Brief decision 141** now names the soft low-pass.

### Roadmap

- **History:** milestone 14 (#63, 2026-12-14). The date is today's, as the merge is expected today.
- **The plan:** milestone 14 is done.
- **The planned list:**
  1. Study's dense-passage stall (new);
  2. Piano memory (raised);
  3. then Offline, MIDI input and the rest, as before.

### Checks

- **`npm run check`:** pass. 1,626 unit tests (9 fewer: the other candidates' and the stay-on-first path's), 0 errors, 17 warnings (as before).
- **`npm run test:e2e:affected`:** 200 of 201 passed. The one failure was the rewritten first-pass test: it opened `./`, which lands on Home, so there was no Play button. It now opens `./#/?stats=1`, as the file's other tests do. The whole of `samples.spec.ts` with `--repeat-each=3`: 12 passed.

### Manual review checklist

- Play a song from a cold load: "Piano samples loading", then "Basic piano" with the piano playing, then the status gone once the full piano is in.
- Soft passages before the swap sound dark (the low-pass), as in your listening check.
- The old flags (`?samples=first`, `?firstpass=`, `?softlpf=off`) no longer change anything.
- The roadmap's order: the Study stall, then Piano memory, then Offline.
