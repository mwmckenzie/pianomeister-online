# Five lost saves, the real-time test sweep, and the quarantine rule (2026-12-16)

One flaky test turned out to be an app bug, the sweep found three more, and the check of every other write found a fifth, the worst of them.

## The lost saves

| What was lost                                                           | When                                                                                            | Since                                 |
| ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------- |
| **Practice time and the take** of the stretch being played (up to 30 s) | Every reload or close while playing, at full speed too; about half the time right after a pause | Milestone 7 (#16); the takes 17 (#68) |
| **A bookmark's edit**                                                   | A reload right after it, on a slow device                                                       | Milestone 7 (#16)                     |
| **An edit to a saved look or stage,** and deleting one                  | The same                                                                                        | Looks 9.1 (#23), stages 11.6 (#48)    |
| **Songs added to a playlist quickly:** only the last one was kept       | Any click before the one before it was written                                                  | Milestone 9.5 (#27)                   |
| **The bar playback stopped at**                                         | Opening the app and closing it without playing                                                  | Milestone 7.7 (#19)                   |

- **The cause of the first three:** the database library commits a write only once the page has handled the database's reply. A page that is closing never does. The app did write as it closed; that write never finished.
- **The fix** (`src/data/writeAtOnce.ts`, `unsavedWrites.ts`), in two parts:
  - The transaction is opened, filled and committed in the same step as the action.
  - Each write is also noted in browser storage, which is immediate, until the database has answered. What is still noted at the next start is written before anything is read.
- **Why both:** my first version had only the first part. Repeating its tests under load still lost 5 of 140, as the browser drops a transaction it hasn't begun when the page goes.
- **Two tabs:** if a second tab opens within the few ms in which the first is writing, it writes the same row again. If the first tab edits that row once more in that moment, the later edit could be undone. I left that.
- **Playlists** built each change on a list that was only updated after the write. The list now changes first.
- **The stopped bar** was dropped when the player noted which song it had opened. It's now kept.

**Measured:**

|                                                      | Before        | After    |
| ---------------------------------------------------- | ------------- | -------- |
| Reload while playing, full speed                     | 8 of 8 lost   | 0 of 8   |
| Reload right after a pause, full speed               | 4 of 8 lost   | 0 of 8   |
| Reload while playing, or right after a pause, CPU 6× | 16 of 16 lost | 0 of 200 |
| A bookmark's edit, reloaded a frame later, CPU 6×    | 15 of 15 lost | 0 of 100 |

**The tests** (`e2e/savedAtOnce.spec.ts`, CPU at a sixth of its speed, reloading right after the action): seven, and all seven fail on main's code, 3 of 3 times each. Two unit test files check the same without timing: `writeAtOnce.spec.ts` (a page that goes away before the database begins, then the next start) and `playlistStore.spec.ts`.

**Why it hid:** the bookmark test had needed its retry in six earlier CI runs, and nobody saw it.

## Every other write to the database

"Safe" means the screen changes only once the write is stored, or losing it changes nothing.

| Write                                                            | Safe?         | Why                                                                                                                                                                             |
| ---------------------------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Profiles: new, rename, colour, delete, switch                    | Yes           | The write is awaited, then the list is read again                                                                                                                               |
| Hand assignments: a voice's role, Review hands' Save             | Yes           | The control is busy until it's stored, then shows what is stored                                                                                                                |
| Hand detection, song facts                                       | Yes           | Computed again at the next start                                                                                                                                                |
| Meter overrides                                                  | Yes           | Shown from the stored song, after the write                                                                                                                                     |
| Song title, composer, tags                                       | Yes           | The list changes after the write. Text just typed is lost if the page goes within the same few ms as Enter                                                                      |
| Uploads, deleting an upload                                      | Yes           | Awaited                                                                                                                                                                         |
| Bookmarks: new, delete, Undo                                     | Yes           | Awaited                                                                                                                                                                         |
| Bookmarks: edit                                                  | **Now**       | Above                                                                                                                                                                           |
| Looks and stages: edit, rename, delete, Undo                     | **Now**       | Above                                                                                                                                                                           |
| Playlists: every edit, last played                               | **Now**       | Above. New, delete and import are awaited                                                                                                                                       |
| Practice time, sessions and takes                                | **Now**       | Above                                                                                                                                                                           |
| Backup import                                                    | Yes           | One transaction, awaited, and the summary comes after it                                                                                                                        |
| Settings, shortcuts, note colour sets, the picked look and stage | Yes           | Browser storage, written in the same step                                                                                                                                       |
| Song memory, open panels, the MIDI keyboard and its calibration  | Yes           | The same                                                                                                                                                                        |
| The last opened song                                             | Yes           | Lost, the app opens the song before it                                                                                                                                          |
| **The stopping bar, written at a pause**                         | **Not fully** | It reads, then writes. A reload right after a pause can keep the earlier bar. Closing the app while playing doesn't note the bar at all, though the code's comment says it does |

The last row costs at most a few bars on Resume. I left it alone; it's a small fix if wanted.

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
| The seven save tests                                                | 140 of 140     |
| The tooltip test in `pages`, a straggler found in the last full run | 20 of 20       |

**Left as they are:** about a dozen tests click Undo on a toast, which stays 6 s. The click comes directly after the toast, so only a stall of 6 s would miss it.

## The flake rule

In `CLAUDE.md`, Testing, rule 9. There was no earlier flake rule in the repository to replace.

- **The job summary** of every E2E run lists the tests that needed a retry, with where they are and their first failure.
- **`@quarantine`** takes a test out of the blocking jobs, into one of its own that runs it three times and never fails. With none in quarantine, the job says so and stops.
- **In quarantine now:** none. From earlier CI runs, three had flaked twice or more: the bookmark test (6 runs), the top band (4, fixed in #69) and the benchmark (2). All are fixed.

## Checks

- `npm run check`: passed, 1,750 unit tests, 30 lint warnings, no errors.
- `test:e2e:affected`: 382 of 382.

## For Matt to review

- [ ] The fifth save, practice time and takes: found by your second point, and fixed here.
- [ ] The stopping bar at a pause: leave it, or fix it later.
- [ ] The rule's wording in `CLAUDE.md`.
