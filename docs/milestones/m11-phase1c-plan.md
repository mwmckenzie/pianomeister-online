# Milestone 11 Phase 1c plan: the HUD, opening a song, parsing MIDI once

Branch `feat/m11-perf-hud`, from `main` after Phase 1b (#38). Phase 0's findings: **style, layout and paint from the HUD were 20 % of the main thread at 4×** (report `docs/reports/feat-m11-perf-measure.md`, item 4), and **opening a song took 1.5 s and loading samples 4.1 s at 4×** (item 9). Both are measured from navigation start (`pm-song`, `pm-samples`).

Build order: 3, 2, 1. Parsing comes first because it is the smallest item and also speeds up opening a song.

## 1. The HUD while playing

**What happens now.** Every animation frame, `stepHud` in `PlayerView.vue` builds a new `hud` object, which holds the state, time, bar, beat, beat dots, bpm and tick. A new object counts as a change even when every value in it is the same. So everything that reads `hud` renders again every frame, and that includes `PlayerView`'s own template (about 1,950 lines), the timeline, the overview strip, the counters and the transport. Vue then patches the DOM, and the browser redoes style, layout and paint for it.

**The change.**

- **Separate values:** split `hud` into separate refs (for example state, bar and beat, dots, the bpm pair, time and the playhead), and write each one only when it changes. Something whose value hasn't changed doesn't render.
- **Text at 12 Hz:** the time (m:ss) and the current and song bpm update at most 12 times a second, and only when the shown text changes. The time text changes once a second.
- **Per frame (decision asked for):**
  - **The timeline thumb and the overview strip's playhead:** they visibly move, and at 12 Hz they step. On a short song at full width the thumb moves several pixels a frame. They read the playhead themselves, in their own components, and move it with a CSS `transform`. That needs no layout, and `PlayerView` doesn't render for it.
  - **The beat dots and the bar/beat counter:** checked every frame, but written only when the beat changes (a few times a second). They are timing cues that go with the metronome click, and at 12 Hz they would run up to 80 ms late.
- **`PlayerView` stops rendering while playing:** the HUD info column moves into a component of its own, if the split alone doesn't achieve that.
- **Listening mode** (`ListeningHud`): the same treatment where it reads the same per-frame values.

**Checks.**

- A unit test for the 12 Hz text rule. The rule sits in a small pure helper.
- **E2e, the can-fail check:** a `MutationObserver` counts DOM changes in the HUD over 2 s of playing. The limit is about 12 a second for text plus the beat changes, and the thumb's style. With the rule broken (writing every frame), it must fail.
- `npm run bench:render -- --gpu --trace` at 4×, before and after: the share of style, layout and paint, and the HUD's ms per frame (Phase 0: 0.8–1.1 ms at 4×).

## 2. Opening a song

**Where the time goes: measured first.** Marks are added at each stage:

1. app start;
2. library, manifest and bookmarks;
3. the file's bytes;
4. `importMidi`;
5. hands;
6. `showSong` (prepare, `engine.setSong`);
7. the first frame;
8. samples.

They run with the start-up bench at 4×, three times. What reading the code already shows:

- **The file is hashed again on every open.** `Library.openSong` calls `importMidi`, which runs `sha256` on the whole file, but the song's id is already known. Opening will call `parseMidi` directly, and the id stays as stored.
- **Parsing twice:** item 3.
- **Samples start late.** The `PlaybackSession` (its `AudioContext` and the sample loading) is created in `attachSession`, after `openSong` has awaited the bookmarks, the library, the file and the hands. It will start when the player starts, in parallel with opening the song. An `AudioContext` created before a gesture starts suspended. That is already the case today and the session handles it.
- Anything else the marks show, fixed if it's cheap, or listed in the report.

**Samples never block the song.**

- The song shows as soon as it's parsed; that's already true.
- **Play is enabled before the samples are ready.** Today the button is disabled and `togglePlay` returns early. Pressing Play before then shows "Waiting for piano samples…", with the progress, in the existing sample status in the HUD's column (outside the protected zone). Playback starts on its own when the samples are ready. Pressing Play again, Esc or a seek cancels the wait. Once the samples are ready, Play is immediate, as now.
- MIDI out doesn't need samples, so it starts at once.
- The listening/playlist start and the benchmark keep waiting for samples, as now.

**Checks.**

- **E2e:** sample responses are held back by routing. Then the song shows, Play is enabled, pressing it shows the wait, and playback starts when the samples arrive. A second press cancels.
- Start-up bench (`songOpened`, `samplesLoaded`) at 4×, before and after, three runs each.

## 3. Parse MIDI once

- `parseMidi` reads the file once with `readMidiFile`. From those events it takes:
  - tempo (meta 0x51) and meter (0x58), in the order @tonejs/midi gives them;
  - the title (the first track's name, same rules as now);
  - the sustain pedal;
  - "does the first track have notes".

  `readControllerEvents` and `scanChannelEvents` are then no longer needed by `parseMidi`. `readMidiHeader` stays for the header's track count, which `readMidiFile` doesn't keep.

- **Comparison:** the current parser is kept as a reference in test code (`src/core/testing/`). A spec runs both on the 3 bundled songs, the 8 files in `test-fixtures/midi/` and every synthetic fixture, and requires the results to be `toEqual`. Edge cases get small built files: duplicate tempo events at one tick, tempo in a later track, no tempo, and a meter in a format 0 file.
- **Can it fail:** a deliberate break (dropping the second tempo event) must fail the comparison.
- `FACTS_VERSION` stays: results are identical, so stored facts stay valid.

## Validation

- **While building:** `npm run perf:fast` and the related unit tests.
- **Once, before the PR:**
  - `npm run check` and `npm run test:e2e:affected`;
  - the long pixel cases (`PERF_FULL=1`);
  - the Floor and the standard suite;
  - the start-up bench and the HUD trace before and after.

## Questions (my default in bold)

1. With `parseMidi` free of it, @tonejs/midi is used only by test fixtures (`synthFixtures`). **Move it to `devDependencies`** (npm updates the lockfile), and drop its credit from About, since it no longer ships?
2. If the marks show that the 4.1 s is mostly the ~230 sample downloads: **report it and leave two-pass loading (middle octaves first) in milestone 12**, or bring it into this branch?
3. Play pressed before the samples are ready: **wait, then start, with the playhead staying put**, as you described. The alternative, starting at once and silent until the samples arrive, isn't planned.
