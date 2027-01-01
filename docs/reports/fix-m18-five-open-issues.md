# Review report: `fix/m18-five-open-issues` (#76, #80, #81, #82, #83)

**Subject:** fix(m18): five open issues - loop nudge saves, late tempo counts, Stats on a phone, early address changes, Library clicks

## Round 1, 2027-01-01: what was found

All five were reproduced in a throwaway copy, and dated from the history.

| Issue | Introduced in                              | Cause                                                                                                        |
| ----- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| #76   | 7.5 (`074de7f`)                            | Save read the loop in effect, not the nudged one still waiting its 400 ms                                    |
| #80   | 18 (`ef8fb8b`)                             | A record is stored with 0 measured loops and counted after playback; a page closed first was never caught up |
| #81   | 18 (`ef8fb8b`), on 13's layout (`c640fc1`) | A third control in a row without room for it; the range wraps                                                |
| #82   | 4 (`6a4e110`)                              | The router follows the address only once the first page's script is in, then puts that page's address back   |
| #83   | 9.2 (`bec3ad2`)                            | The Library selects the player's song after loading, whatever was clicked meanwhile                          |

Also found: leaving the player within the 400 ms lost the nudge (#76); long titles wrapped Stats' range without the button too (#81); Home's highlights go by the same counts (#80).

**#81's mockups** (made-up playing of built-in songs):

- Round 1, not chosen, as the bar's height changed between songs: [390 px](../design/m18-five-open-issues/round-1-stats-top-bar-390.png), [360 px](../design/m18-five-open-issues/round-1-stats-top-bar-360.png)
- Round 2, **B approved** (range across the full width, phone only): [390 px](../design/m18-five-open-issues/round-2-stats-top-bar-390.png), [360 px](../design/m18-five-open-issues/round-2-stats-top-bar-360.png)

## Round 2, 2027-01-01: the build. Nothing is committed

### What changed

**#76, a command used while a nudge is waiting decides at once.** The table is in round 3, which adds to it.

**#80, practice left uncounted is counted on the next visit.** For the active profile, one song at a time, only when the browser is idle and never while a song plays. It starts once the first page is up: on the player and Home, once the song's first frame is drawn. A song whose takes were analysed and had nothing to measure isn't asked again at every start. New `useLateCounts.ts` and `countLeftOver.ts`; `statsStore.ts`, `PlayLog.ts`, `App.vue`.

**#81, mockup B.** On a phone held upright: the range across the full width, then the song with "Practice analysis" beside it. A cut title is whole in the list, in the selector's accessible name ("Song: …") and in its tooltip. `StatsView.vue`.

**#82.** Until the first page is up, address changes are followed by a listener of our own. `router.ts`.

**#83.** A song clicked or reached with the arrow keys while the Library loads stays selected. `LibraryView.vue`.

### Start-up with and without the recount (#80)

No Gram numbers: I can't run anything on that laptop. Measured on this PC instead, desktop Chrome at 4× CPU slowdown, 8 runs each in turns. Medians, ms:

| Uncounted practice      | Recount | Song opened | First frame | Playable | Full piano | Longest task |
| ----------------------- | ------- | ----------- | ----------- | -------- | ---------- | ------------ |
| None (the usual start)  | without | 1,377       | 1,627       | 1,328    | 5,307      | 654          |
|                         | with    | 1,373       | 1,618       | 1,324    | 5,286      | 656          |
| 24 takes of three songs | without | 1,464       | 1,806       | 1,401    | 5,782      | 650          |
|                         | with    | 1,358       | 1,624       | 1,311    | 5,778      | 661          |

All 24 takes were counted 5.1–8.4 s after the page was opened. Round 3 explains the slower "without" row.

### Decisions that weren't in the instructions

1. **Pause applies a waiting nudge too.** It shares Play's button, and "never kept for later" left no third choice.
2. **A take that gets a late note loses its stored analysis,** so that it's known to need counting again.
3. **Brief decision 92** now says what each command does with a waiting nudge.
4. **The tooltip is also there on a phone-sized window,** where titles are cut. On desktop it shows for every chosen song.

### Checks

- `npm run check` passes: 1,989 unit tests, no lint errors. The build passes.
- **The areas touched** (`@loop`, `@bookmarks`, `@stats`, `@library`, `@analysis`, `@midi`, `@welcome`, on chromium): 237 of 237, no retries. **The full affected e2e set hasn't run;** it waits for Matt's word.
- **The tests that had the two waits,** without them, no retries, four at a time:

| Test             | Normal speed: passed, slowest | CPU slowed 8×: passed, slowest |
| ---------------- | ----------------------------- | ------------------------------ |
| Stats            | 20 of 20, 5.3 s               | 20 of 20, 16.7 s               |
| With analysis    | 20 of 20, 6.3 s               | 20 of 20, 20.2 s               |
| Without analysis | 20 of 20, 4.1 s               | 20 of 20, 19.0 s               |

- **Each new test fails when its behaviour is broken.** 18 breaks in the app, each in a build of its own, and 6 for the unit tests; each failed at the check meant for it. The first try showed that the Play test passed without its fix, as a second call covered for it; that call is gone. It also showed one line of mine that did nothing; that's gone too.
- **#81's build against the mockup:** [390 px](../design/m18-five-open-issues/build-and-mockup-390.png), [360 px](../design/m18-five-open-issues/build-and-mockup-360.png). The top bar is pixel for pixel the same in all five cases. Below it, some pictures differ in the background's gradient and the smoothing of edges.
- **Elsewhere, against `main`:** Stats' top bar is pixel for pixel the same at 1440 × 900, on a phone held sideways (844 × 390) and on a tablet upright (800 × 1100).

## Round 3, 2027-01-01: every command and a waiting nudge. Nothing is committed

Matt checked round 2 on the preview: 1, 2, 3, 5, 6 and 7 pass. 8 couldn't be reproduced by hand, also not on the live site; its test covers it. Approved: Pause applying the nudge, brief decision 92, the tooltip, the mockups in `docs/design`.

### #76: what each command does with a waiting nudge

The timeline click is fixed, and the rest of the player was checked for the same gap by reading every path that plays, moves the playhead, or reads or sets the loop.

| Command                                                                     | The waiting nudge                                                         | In round 2    |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------- |
| Timeline or overview click, drag or timeline key, inside the loop shown     | applied, then goes to that bar                                            | **gap**       |
| The same, outside the loop shown                                            | applied, then goes to the nudged loop's start (round 4)                   | **gap**       |
| Previous / Next bar (keys and buttons)                                      | applied, then a bar from where the playhead was                           | **gap**       |
| Stop (`Home` key, button)                                                   | stops, then applied: the playhead waits at the new start                  | **gap**       |
| Play from here, in the loop editor                                          | applied, then plays from that bar                                         | **gap**       |
| Play pressed before the piano has loaded, then a nudge                      | applied when playing starts                                               | **gap**       |
| Going Home (`H`, menu)                                                      | applied; Resume starts from the new loop                                  | **gap**       |
| The loaded bookmark's bars edited in the loop editor                        | dropped                                                                   | **gap**       |
| Save as bookmark (`B`, HUD, phone, loop editor)                             | applied, then saved                                                       | fixed         |
| Play                                                                        | applied, then plays; only the new loop is recorded                        | fixed         |
| Pause                                                                       | pauses, then applied; what was played stays recorded on the old loop      | fixed         |
| Leaving the player for another page                                         | applied                                                                   | fixed         |
| Loading, or stepping to, another bookmark or song; another profile          | dropped                                                                   | fixed         |
| Loop off (`R`, button, phone)                                               | dropped. Its range is what the Loop button turns on next, as before       | right already |
| Back to bookmark                                                            | dropped                                                                   | right already |
| A loop set by From / To, or dragged in the loop editor                      | dropped: the new loop wins                                                | right already |
| Speed: Tempo down / up, 100%, the slider                                    | not touched: applies when its 400 ms are over. Tempo doesn't use the loop | no gap        |
| Metronome, pre-roll, which hands sound, You play                            | not touched, for the same reason                                          | no gap        |
| Opening Settings, the playfield panel, the overview, the picker, the editor | not touched: the player stays, and the nudge applies there                | no gap        |
| Closing or reloading the page                                               | gone with the page, like any loop not saved                               | no gap        |

- **Keyboard shortcuts and the controller:** every key goes through the same commands as above. So do mouse buttons and the wheel, and a controller that sends keys; the app has no other way in for one. The MIDI keyboard only plays notes.
- **How:** one function, `withShownLoop`, in `PlayerView.vue`; `barFrom` in `Transport.ts`.

### Start-up: the slower "without" row was chance

- **Nothing in the code explains it.** Until the song's first frame both builds do the same: the recount can't have started yet. The old code's own look at the loaded song's takes (is there an analysis to offer?) is in both builds and also comes after the first frame, 37 ms or more.
- **It wasn't only one outlier.** One of the 8 runs was (2,826 and 3,096 ms), but without it the medians are still 1,443 and 1,786. Start-up falls into a faster and a slower group of runs, and 8 runs are too few to even that out.
- **Measured again,** with the old build twice as a control, 12 runs each in turns, 24 takes, medians in ms:

| Build                  | Song opened | First frame | Playable | Full piano | Longest task |
| ---------------------- | ----------- | ----------- | -------- | ---------- | ------------ |
| Without the recount, A | 1,185       | 1,355       | 1,156    | 4,476      | 581          |
| Without the recount, B | 1,236       | 1,443       | 1,192    | 4,516      | 583          |
| With the recount       | 1,208       | 1,413       | 1,169    | 4,512      | 578          |

The same old build differs from itself by 88 ms, and the new one is between the two.

### Decision 2: late notes

- **What one is:** you hear the piano slightly after the app's clock, and a MIDI press takes a moment to arrive. So a press, a release or a pedal move from just before the end of a take can arrive just after it ended. It belongs to that take by its time.
- **When a saved take gets one:** in the moments after a pause, a Stop, or a change that starts a new take (another loop or tempo). The app waits 1 s for more, or until the next take starts or ends, and then stores the take again with it. Never later, and never on another visit.
- **Only the stored analysis is cleared,** and worked out again right after, or on the next visit if the page closes first. The take is stored with everything it had plus the late note; its practice record isn't touched. The unit test now checks exactly that.

### Checks

- `npm run check` passes: 1,990 unit tests, no lint errors. The build passes.
- **The player's tests** (`@player`, `@loop`, `@bookmarks`, `@shortcuts`, `@midi`, `@stats`, `@welcome`, on chromium): 258 passed. 13 of them are new, in `loopNudge.spec.ts`, all on the pinned clock.
- **The new tests fail without the fix:** 12 breaks in the app, each in a build of its own, and one for the unit test about late notes; each failed at the check meant for it.
- **The full affected e2e set hasn't run;** it waits for Matt's word.

## Round 4, 2027-01-01: a click outside the loop applies the nudge too. Nothing is committed

Matt checked and approved the rest of round 3: the click inside the loop, the other commands, the start-up result, and the late-note explanation and test.

- **The rule now:** a click on the timeline or the overview and Play from here always apply a waiting nudge first, then act as usual. Inside the nudged loop the playhead goes to that bar, outside it to the nudged loop's start. Only what replaces the loop or turns it off drops a nudge. The table in round 3, brief decision 92 and the PR text say so.
- **With the loop off,** a nudge turns it on, as always. So a click outside right after one also leaves the loop on, at its start.
- **Code:** the special case for "outside" is gone from `seekBar` in `PlayerView.vue`; there is nothing in its place.

### Checks

- `npm run check` passes: 1,990 unit tests, no lint errors. The build passes.
- **The player's tests** (the same areas as in round 3): 260 passed.
- **Clicks outside the loop:** the tests now expect the nudge to be applied, with the loop on and off, on the timeline and on the overview (new: inside and outside). With round 3's rule put back, the three for outside fail.
- **One test from round 3 was flaky, and is fixed:** the click while playing. It failed once in an unrelated run, with one practice record where it expects two. No data was lost: it nudged before the browser's audio had started, so everything really was played on the new loop. With the audio delayed on purpose it failed the same way each time. It now waits until the song plays. It also clicked the loop's last bar, which was over before a slow machine looked; now it clicks bar 7. 20 of 20 at normal speed, 12 of 12 with the CPU slowed 8×, no retries, and it still fails when the playhead jumps to the loop's start.
- **The full affected e2e set hasn't run;** it waits for Matt's word.

### For Matt to check

1. Nudge the loop (`W`), then at once click the timeline outside the loop: the loop has the new bar, and the playhead is at the loop's start.

## Round 5, 2027-01-01: approved, the full set, the commit

Matt checked the click outside the loop on the preview and approved the new rule, its tests and the fix to the flaky test.

- **The fixed test, CPU slowed 8×:** 20 of 20, no retries, the slowest 22.4 s.
- **The full affected e2e set,** run once (chromium): 418 of 418, no retries.
- Committed after that. Not pushed.

### Pull request text

**Title:** fix(m18): five open issues - loop nudge saves, late tempo counts, Stats on a phone, early address changes, Library clicks

> Five small fixes found together; each names the milestone that introduced it.
>
> - **#76 (milestone 7.5):** a command used within 400 ms of a loop nudge decides at once what happens to it. Save, Play, Pause, Stop, Previous / Next bar, going Home, leaving the player, Play from here and a click on the timeline or the overview apply it first; Loop off, Back to bookmark, another bookmark and editing the bookmark's bars, which replace the loop or turn it off, drop it. Brief decision 92.
> - **#80 (milestone 18):** practice whose page closed before it was counted is counted on the next visit, once the first page is up and the browser is idle, never while a song plays.
> - **#81 (milestone 18):** on a phone, Stats' top bar is always two rows: the range, then the song with "Practice analysis" beside it. Desktop unchanged.
> - **#82 (milestone 4):** an address typed, Back and Forward are followed while the first page is still loading.
> - **#83 (milestone 9.2):** a song chosen while the Library loads stays selected.
>
> Takes the two waits for #82 and #83 out of the analysis tests.
>
> Closes #76, closes #80, closes #81, closes #82, closes #83.
>
> 🤖 Generated with [Claude Code](https://claude.com/claude-code)
