# Five lost saves, the real-time test sweep, and the quarantine rule (2026-12-16)

One flaky test turned out to be an app bug, the sweep found three more, and the check of every other write found a fifth, the worst of them.

## The lost saves

| What was lost                                                           | When                                                                                                              | Since                                 |
| ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| **Practice time and the take** of the stretch being played (up to 30 s) | Every reload or close while playing, at full speed too; about half the time right after a pause                   | Milestone 7 (#16); the takes 17 (#68) |
| **A bookmark's edit**                                                   | A reload right after it, on a slow device                                                                         | Milestone 7 (#16)                     |
| **An edit to a saved look or stage,** and deleting one                  | The same                                                                                                          | Looks 9.1 (#23), stages 11.6 (#48)    |
| **Songs added to a playlist quickly:** only the last one was kept       | Any click before the one before it was written                                                                    | Milestone 9.5 (#27)                   |
| **The bar playback stopped at**                                         | Opening the app and closing it without playing; a reload right after a pause; every reload or close while playing | Milestone 7.7 (#19)                   |

- **The cause of the first three:** the database library commits a write only once the page has handled the database's reply. A page that is closing never does. The app did write as it closed; that write never finished.
- **The fix** (`src/data/writeAtOnce.ts`, `unsavedWrites.ts`), in two parts:
  - The transaction is opened, filled and committed in the same step as the action.
  - Each write is also noted in browser storage, which is immediate, until the database has answered. What is still noted at the next start is written before anything is read.
- **Why both:** my first version had only the first part. Repeating its tests under load still lost 5 of 140, as the browser drops a transaction it hasn't begun when the page goes.
- **Two tabs:** if a second tab opens within the few ms in which the first is writing, it writes the same row again. If the first tab edits that row once more in that moment, the later edit could be undone. I left that.
- **Playlists** built each change on a list that was only updated after the write. The list now changes first.
- **The stopped bar** was dropped when the player noted which song it had opened, and was written at a pause by reading first. It's now kept, written in one step like the others, and noted while playing too, when the page is closed or hidden. A playlist no longer changes it: pausing one used to note a bar of the song you were practising.

**Measured:**

|                                                      | Before        | After    |
| ---------------------------------------------------- | ------------- | -------- |
| Reload while playing, full speed                     | 8 of 8 lost   | 0 of 8   |
| Reload right after a pause, full speed               | 4 of 8 lost   | 0 of 8   |
| Reload while playing, or right after a pause, CPU 6× | 16 of 16 lost | 0 of 200 |
| A bookmark's edit, reloaded a frame later, CPU 6×    | 15 of 15 lost | 0 of 100 |

**The tests** (`e2e/savedAtOnce.spec.ts`, CPU at a sixth of its speed, reloading right after the action): nine. Without the fixes, eight fail every time (3 or 4 runs each); the bar after a pause fails 3 of 4 times, and its unit test every time. Two unit test files check the same without timing: `writeAtOnce.spec.ts` (a page that goes away before the database begins, then the next start) and `playlistStore.spec.ts`.

**Why it hid:** the bookmark test had needed its retry in six earlier CI runs, and nobody saw it.

## Every other write to the database

"Safe" means the screen changes only once the write is stored, or losing it changes nothing.

| Write                                                                             | Safe?   | Why                                                                                                        |
| --------------------------------------------------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------- |
| Profiles: new, rename, colour, delete, switch                                     | Yes     | The write is awaited, then the list is read again                                                          |
| Hand assignments: a voice's role, Review hands' Save                              | Yes     | The control is busy until it's stored, then shows what is stored                                           |
| Hand detection, song facts                                                        | Yes     | Computed again at the next start                                                                           |
| Meter overrides                                                                   | Yes     | Shown from the stored song, after the write                                                                |
| Song title, composer, tags                                                        | Yes     | The list changes after the write. Text just typed is lost if the page goes within the same few ms as Enter |
| Uploads, deleting an upload                                                       | Yes     | Awaited                                                                                                    |
| Bookmarks: new, delete, Undo                                                      | Yes     | Awaited                                                                                                    |
| Bookmarks: edit                                                                   | **Now** | Above                                                                                                      |
| Looks and stages: edit, rename, delete, Undo                                      | **Now** | Above                                                                                                      |
| Playlists: every edit, last played                                                | **Now** | Above. New, delete and import are awaited                                                                  |
| Practice time, sessions and takes                                                 | **Now** | Above                                                                                                      |
| Backup import                                                                     | Yes     | One transaction, awaited, and the summary comes after it                                                   |
| Settings, shortcuts, note colour sets, the picked look and stage                  | Yes     | Browser storage, written in the same step                                                                  |
| Song memory, open panels, the MIDI keyboard and its calibration                   | Yes     | The same                                                                                                   |
| The last opened song                                                              | Yes     | Lost, the app opens the song before it                                                                     |
| The stopping bar: at a pause, and when the page is closed or hidden while playing | **Now** | Above                                                                                                      |

## The sweep

Every test file the CI suite runs was read in full (316 tests). **81 tests converted;** they are 85 now, as four were split in two. Patterns: **A** a fixed wait or a short timer, **B** sampling something that moves, **C** two clock readings compared, **D** measured before it had settled.

| File                                                                     | Tests | Pattern    | Now                                                                                |
| ------------------------------------------------------------------------ | ----- | ---------- | ---------------------------------------------------------------------------------- |
| `idle`                                                                   | 5     | A, B, C    | Pinned clock: frames come only when the test asks                                  |
| `welcome`: frozen scene, highlights                                      | 2     | A, B       | Pinned clock                                                                       |
| `cages`: the fade-in                                                     | 1     | B          | Pinned clock, frame by frame                                                       |
| `cagesPixels`                                                            | 1     | D          | Waits for the cages' plan                                                          |
| `quality`: the frame cap                                                 | 1     | A, C       | Pinned clock: two seconds of frames on any machine                                 |
| `library`: the pulse on an upload                                        | 2     | A, B       | Pinned clock                                                                       |
| `player`: idle controls, renders per HUD change, the colon, the count-in | 4     | A, B, C, D | Pinned clock; counts against changes, not frames; fonts in; one read at one moment |
| `loopJump`, `loopBounds`                                                 | 8     | A, B       | Bars that can only be reached by the jump; a loop too long to wrap meanwhile       |
| `listKeys`                                                               | 2     | A          | The clock is held a minute ahead, not a second                                     |
| `overview`                                                               | 2     | A, D       | Pinned clock; a still picture before comparing                                     |
| `colours`: the piano roll                                                | 1     | D          | A still picture before comparing                                                   |
| `playbackOptions`: the tooltip                                           | 1     | D          | Waits until it's placed                                                            |
| `takes`                                                                  | 5     | B, C       | Presses stamped with the moment the song passed; "at least one note landed"        |
| `midi`                                                                   | 3     | A, D       | Pinned clock; waits for the song, and for a drawn frame                            |
| `picker`, `backup`, `pageShell`                                          | 4     | D          | Wait for the stored write, the new summary, the page's own content                 |
| `protectedZone`                                                          | 4     | A          | Waits for each tooltip; the controls don't hide                                    |
| `touch`                                                                  | 12    | A          | The controls hide only in the tests about hiding                                   |
| `samples`                                                                | 4     | A, B       | Moments caught in the page; longer crossfade; room for 226 files                   |
| `timing`                                                                 | 3     | A, B       | Stalls set by a timer; waits for enough frames or wraps                            |
| `playlists`                                                              | 3     | B, D       | "At least 3"; waits for the stored version and look                                |
| `hands`, `offline`                                                       | 2     | A, B       | Enough time; either of two right counts                                            |
| `visualPolish`                                                           | 10    | A, B, C, D | Scene at rest before comparing; labels on fixed steps; pinned clock                |
| `bench`                                                                  | 1     | C          | Both marks now take one clock reading in the app; a late first cell is allowed     |

- **Two of these could pass without checking anything:** the second import in `backup`, and the page frame in `pageShell`.
- **Shown to fail:** with the cages' fade removed, and with the HUD asking for a frame all the time, their tests fail.
- **New for tests:** `pianomeisterAtRest` says when the scene is drawn as it will stay. `holdClock`, `sceneAtRest` and `stillShot` are in `e2e/support.ts`.

**20 times each, in CI mode with `--retries=0`:**

| Run                                                                 | Passed         |
| ------------------------------------------------------------------- | -------------- |
| 87 tests (the converted ones, and those the app fixes settle)       | 1,719 of 1,740 |
| The offline test, alone                                             | 20 of 20       |
| The four that still failed, fixed, again                            | 80 of 80       |
| The nine save tests                                                 | 180 of 180     |
| The tooltip test in `pages`, a straggler found in the last full run | 20 of 20       |

**The first CI run on this PR, and what it showed.** One converted test failed there, the idle controls in `player`, and one needed its retry, "log sliders step through the dense low end" in `visualPolish`. Both ran out of their 30 s.

- **The idle controls** drew about a thousand frames on CI's software rendering. The test now jumps over the time and draws one frame: 20 of 20, and 10 of 10 at CPU 4×.
- **Log sliders** hadn't got slower itself: alone it takes 3 s, against 4 s on main. Three other converted tests (both note label tests and "a paused frame settles") drew hundreds of full frames without a pause and starved the test beside them. They now draw about a third as many, and are lighter than on main. Repeated 20 times: 80 of 80.
- This was its first flake: the job summary of that run lists it. It's back at 6.4 s, so it needs no `test.slow()`.
- The limit per test stays 30 s, in CI too.
- One conversion was too weak and is redone: "a seek places note labels at once" waited until the scene was at rest, when a fade would be over. It now looks at the first frame after the seek.

**CI times, in seconds,** for the tests over 20 s: before the sweep (#69), with the heavy conversions, and now (`f0a1cb2`, no retries).

| Test                                                    | Limit   | Before | Heavy | Now    |
| ------------------------------------------------------- | ------- | ------ | ----- | ------ |
| `visualPolish`: every control in "cages"                | 240     | 58     | 84    | 66     |
| ... "effects"                                           | 240     | 37     | 60    | 47     |
| ... "noteStyle"                                         | 240     | 34     | 47    | 38     |
| ... "lines"                                             | 240     | 30     | 45    | 35     |
| ... "names"                                             | 240     | 23     | 37    | 30     |
| ... "render"                                            | 240     | 17     | 28    | 21     |
| `bench`: a run gives a file                             | its own | 39     | 34    | 34     |
| `protectedZone`: 1440 × 900, playing                    | 90      | 66     | 35    | 34     |
| `protectedZone`: 1024 × 768, playing                    | 90      | 58     | 30    | 27     |
| **`player`: Play before the samples are ready**         | **30**  | 27     | 25    | **27** |
| `takes`: calibration                                    | 90      | 30     | 28    | 27     |
| `samples`: the full piano takes over during a crossfade | 150     | 17     | 26    | 26     |
| `playlists`: the next song in a hidden tab              | 90      | 23     | 25    | 25     |
| `visualPolish`: note labels never blink (Clarity demo)  | 120     | 12     | 90    | 22     |
| `visualPolish`: a paused frame settles                  | 90      | 12     | 57    | 20     |

- **The next test to watch:** "Play before the samples are ready waits for them" (`player.spec.ts:40`), 27 of its 30 s. It was as slow before the sweep. A slightly slower runner would make it fail.
- **Slower than before:** the crossfade test, as its crossfade is longer now (8 s instead of 2); the two label and pause tests at the end; and the "every control" tests by 4 to 10 s, which weren't changed and depend on what runs beside them.
- **In total** the 370 tests both runs have took 42.8 minutes before and 38.7 now. Log sliders is at 6.4 s (5.9 before).

**Left as they are:** about a dozen tests click Undo on a toast, which stays 6 s. The click comes directly after the toast, so only a stall of 6 s would miss it.

## The flake rule

In `CLAUDE.md`, Testing, rule 9. There was no earlier flake rule in the repository to replace.

- **The job summary** of every E2E run lists the tests that needed a retry, with where they are and their first failure.
- **`@quarantine`** takes a test out of the blocking jobs, into one of its own that runs it three times and never fails. With none in quarantine, the job says so and stops.
- **In quarantine now:** none. From earlier CI runs, three had flaked twice or more: the bookmark test (6 runs), the top band (4, fixed in #69) and the benchmark (2). All are fixed.

## Checks

- `npm run check`: passed, 1,751 unit tests, 30 lint warnings, no errors.
- `test:e2e:affected`: 384 of 384.

## For Matt to review

- [ ] The fifth save, practice time and takes: found by your second point, and fixed here.
- [ ] The stopping bar: kept at a pause and while playing, and no longer changed by a playlist.
- [ ] The rule's wording in `CLAUDE.md`.
