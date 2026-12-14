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
