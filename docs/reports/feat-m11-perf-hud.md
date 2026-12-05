# Milestone 11 Phase 1c report: the HUD, opening a song, parsing MIDI once

## Round 0: plan (2026-12-05)

**Status: plan written. No app code changed.** Nothing pushed.

### Done

- **First commit (docs only):**
  - "Finer slider steps" in the roadmap is now Phase 1d. Song sliders (tempo and the others acting on timing or playback) get a minimum of exactly one step. All other sliders keep their tested minimums. Stored values below a new minimum are raised on load. The 1d plan will list the song sliders for confirmation.
  - The "Global playfield settings, Stages and Set for all Looks" item was already on `main` (merged with #38), so it wasn't added again.
- `docs/milestones/m11-phase1c-plan.md`.
- **How it was checked:**
  - Read `PlayerView`'s HUD loop and template, `Library.openSong`, `PlaybackSession` and `parseMidi`, and the Phase 0 findings.
  - Nothing was measured or prototyped, and no tests were run, since only documents changed.

### Found while reading

- The HUD builds a new object every frame, so `PlayerView`'s whole template renders every frame while playing.
- Opening a song hashes the file again (`importMidi`), although its id is known.
- Sample loading starts only after the song has opened.

### Decisions not in the instructions

- Build order: parse once, then opening a song, then the HUD.
- The timeline thumb and the overview playhead move every frame, with a CSS transform. The beat dots and the bar/beat counter change only when the beat changes (they go with the click). The text updates at 12 Hz. The plan gives the reasons.

**Review**

- [ ] Approve the plan or change it.
- [ ] Answer the three questions, or take the defaults.

## Round 1: built, full validation (2026-12-05)

**Status: all three items built; the fast loop and the full validation pass, apart from one e2e flake (passed 17 times after).** Nothing pushed; no pull request.

### Done

- **Parse MIDI once** (`parseMidi`): one `readMidiFile` pass gives notes, tempo, meter, title and pedal. The old parser is kept as test code (`src/core/testing/parseMidiReference.ts`). `parseMidi.spec` requires `toEqual` results on all 26 files: the 3 bundled songs, the 8 in `test-fixtures/midi/`, the 11 synthetic fixtures and 4 edge cases (two tempos at one tick, tempo only in a later track, no tempo with pedal in two tracks, a conductor track named twice). Breaking it (dropping every tempo after the first) fails 3 of them. `FACTS_VERSION` unchanged.
- **@tonejs/midi** is a dev dependency, its About credit is gone, `synthFixtures` says what it's for, and the manifest script's shim is removed (manifest unchanged). The app bundle is 31 KB smaller.
- **Opening a song:** no second hash of the file (`Library.openSong` uses the stored id); bookmarks are read alongside the song.
- **Play before the samples are ready:** Play is enabled. Pressed, it shows "Waiting for piano samples ·" with the progress in the status line, the button shows pause, and playback starts by itself from where the playhead is once the samples are in. Play again, Esc, a seek or another song cancel. Listening mode is as before (it starts by itself).
- **HUD:** the one `hud` object, new every frame, is split into `hudState`, `hudCount` (bar, beat, dots), `hudText` (time, bpm) and `playheadTick`, each written only when it changes. Text is worked out at most 12 times a second while playing (`hudTextDue`). The timeline and the overview strip read the playhead through getters (`Playhead`), so `PlayerView` doesn't render for it; the thumb and the played fill move by `transform`. Listening mode: the playhead is its own store value, and the clock is written only when what it shows changes.
- **Tests:** `parseMidi.spec`; `hudTextDue.spec` (11–13 times a second at 60, 120 and 144 Hz; at once when paused); `sameFields.spec`; e2e "Play before the samples are ready…" and "while playing, the player renders only when the HUD changes; the thumb moves every frame" (seam `pianomeisterPlayerRenders` under `?stats=1`). Both e2e tests were shown to fail when broken (no start once the samples are in; HUD written every frame).

### Decisions not in the instructions

- **Per frame:** the timeline thumb and fill, and the overview strip's playhead (they move visibly). **On change, checked every frame:** state, bar, beat and the beat dots (they go with the click; at 12 Hz up to 80 ms late). **At most 12 Hz:** time and bpm, written only when the shown text changes.
- **Samples still start after the song is read.** Started first (in parallel), the song came **later**: 2.3–2.7 s instead of 1.1–1.6 s at 4×, because the downloads and decoding fill the main thread and the database reads queue behind them; the samples were only 0.1–0.2 s sooner. Reverted; the reason is in a comment.
- The plan's "MIDI out starts at once" doesn't apply: there is no MIDI out yet (milestone 12).
- A 4 ms slack in the 12 Hz rule: without it a 60 Hz screen lands just short and gets 10 a second.

### Results

**HUD, trace while playing Canon, CPU 4× (10 s, before and after alternately):**

| Run    | Main thread busy | Script     | Style and layout | Paint and compositing |
| ------ | ---------------- | ---------- | ---------------- | --------------------- |
| Before | 80.0 %, 76.4 %   | 52 %, 47 % | **931, 924 ms**  | 993, 997 ms           |
| After  | 57.6 %, 66.1 %   | 39 %, 45 % | **222, 240 ms**  | 935, 1031 ms          |

- Style and layout down by three quarters (9.3 % → 2.3 % of the main thread). Paint and compositing didn't change: about 10 %, likely the WebGL canvas composited each frame rather than the HUD.
- `PlayerView` renders in 2 s of playing: **5** (was one per frame, 228 with the rule broken).
- Benchmark HUD ms per frame (median of the standard suite): strong 0.20 → 0.10, weak-cpu 0.80 → 0.40.

**Opening a song** (Chrome with the GPU, CPU 4×, first visit, ms from navigation; run 1 of each pair cold):

| Run    | Song opened (`pm-song`) | First frame           | Samples ready         |
| ------ | ----------------------- | --------------------- | --------------------- |
| Before | 1360–1601 / 1168–1285   | 2937–3173 / 1437–1548 | 4257–4296 / 2543–2628 |
| After  | 1408–1460 / 1170–1203   | 2979–3037 / 1456–1487 | 4051–4125 / 2495–2558 |

A small gain: about 0.1 s cold. Where the time goes (marks at every stage):

- **Database on a first visit:** 500–700 ms from mount to the song's bytes (profiles, bookmarks, library; a new database). A returning visit: the song is open at **0.61–0.66 s**, first frame 0.82–0.85 s.
- **Parsing:** about 5 ms (Canon). Hashing was a few ms more.
- **The audio session:** about 130 ms of main thread to create (the `AudioContext` and the instruments).
- **Shaders, cold:** three.js waits **about 1.6 s** for programs to compile before the first frame (`onFirstUse`); warm, 0.25 s. A candidate for later: compiling them in parallel (`KHR_parallel_shader_compile`, `compileAsync`).
- **Samples are mostly decoding, not download.** Locally all 177 files (14.9 MB) are downloaded in 0.15–0.2 s, but ready only **1.0–1.3 s after the last download** (returning visit: 1.3 s). The decoding runs on Chrome's worker threads (6 threads at 300–430 ms each in the trace), which the CPU throttle doesn't slow, so a really slow CPU takes longer still. On GitHub Pages the first visit adds the download (14.9 MB; about 2.4 s at 50 Mbit/s). Two-pass loading stays in milestone 12, as decided.

**Fast loop** (2.0 min): engine unit tests 139; pixels 7 of 7; exact case exact; smoke strong and weak-cpu at the screen's rate (HUD 0.11–0.14 / 0.47–0.56 ms).

**Full validation:**

| Step                                            | Result                                                                   |
| ----------------------------------------------- | ------------------------------------------------------------------------ |
| `npm run check`                                 | passes, 1013 unit tests                                                  |
| `npm run test:e2e:affected` (chromium + polish) | 187 passed, 1 failed (below), 3.8 min                                    |
| Long pixel cases, GPU                           | 15 of 15, 1.5 min                                                        |
| Long pixel cases, software WebGL                | 9 of 9, every case 0 px, 7.4 min                                         |
| Floor (mean ms, two runs)                       | Canon 62, 64; dense 242, 233; idle 58, 58 (Phase 1b: 63–64, 227–230, 58) |
| Standard suite, strong (120 Hz)                 | all 84 cells at the screen's rate; engine median 0.50 ms (1b: 0.50)      |
| Standard suite, weak-cpu                        | all 84 cells at the screen's rate; engine median 1.90 ms (1b: 2.50)      |

- Worst dropped frames, counted the same way for both (intervals over 25 ms): strong 0.1 → 0.2 %, weak-cpu 0.3 → 0.2 %.
- **E2e failure:** `@hands songs from an older version are detected in the background; own hands stay` waited 10 s for 3 detections and saw 1, under the full run's load. It then passed 5 of 5 alone and 12 of 12 with 4 workers. It doesn't touch what changed; named here, not fixed.

### Known issues

- The Floor target (33 ms) is still missed; nothing here was meant to change it.
- Cold first frame: 1.6 s of shader compiling at 4×.
- The `@hands` background-detection test above can time out under load.

**Review**

- [ ] Play before the samples are ready (throttle the network in DevTools): the wait, cancelling, the start.
- [ ] The timeline thumb while playing, and the HUD at High and Off.
- [ ] Listening mode: timeline, time and bpm.
- [ ] Whether to push and open the pull request.

## Round 2: review, pull request (2026-12-05)

**Status: reviewed by the user; pushed, pull request #39 opened.**

### Done

- **Reviewer's check:** looked right.
  - Play before the samples are ready, with Slow 4G and no cache;
  - the timeline thumb;
  - listening mode.
- **Roadmap:**
  - "Cold-start shader compile (1.6 s before first frame): compile in the background while Home shows" under milestone 11 Phase 3;
  - "Sample decoding is CPU-bound (1.0–1.3 s): consider with two-pass loading" under milestone 12;
  - the `@hands songs from an older version…` timeout under "E2e follow-ups";
  - "Parse MIDI once" marked done.
- No code changes; `docs/roadmap.md` passes Prettier.

**Review**

- [ ] CI on #39, then merge.
