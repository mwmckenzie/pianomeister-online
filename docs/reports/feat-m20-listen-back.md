# Milestone 20: listen-back

## Round 1, 2027-01-01: plan and mockups

**Waiting for Matt's review. Nothing is committed or pushed, and no app code has changed.**

### Done

- **Spec** `docs/milestones/m20.md` and **plan** `docs/milestones/m20-plan.md`: 13 numbered decisions, what every control does, build order, tests, wording for the brief.
- **Roadmap:** milestone 20's row and entry, a history row for #85, milestone 19 marked done. Ghost notes, comparing, MIDI export and the take list stay as later items.
- **Mockups** in `docs/design/m20/`, from a prototype in a throwaway copy of the app. The playing is made up (the built-in Minuet in G, bars 5–8, both hands, with wrong, early, late and missing notes). No practice data.

### Pictures

| File                        | Shows                                                                                                            |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `rows-desktop.png`          | The analysis page's list with ▶, the tooltip, both "couldn't measure" rows and dimmed rows                       |
| `rows-phone.png`            | The proposed phone rows: 390 px (top of the list, then scrolled to dimmed rows), then the same at 360 px         |
| `rows-phone-columns.png`    | The alternative with today's four columns, 390 and 360 px                                                        |
| `player-desktop.png`        | Listening back, with the line and Back                                                                           |
| `player-not-lined-up.png`   | A time through the analysis couldn't line up (Settings' label shows because the mouse was over it)               |
| `player-phone.png`          | 390 and 360 px, then the practice tools without Save as bookmark at both sizes (360 px is drawn enlarged to 390) |
| `player-phone-sideways.png` | A phone held sideways                                                                                            |

### Checked with the prototype

- **Which presses belong:** six times through of 29 notes, played 150 ms early, on time, 150 ms late and 400 ms late. All 174 presses came out once each, 29 per time through.
- **Which hand:** wrong keys made up in 45 bundled songs with two hands, 400 per song and size of slip. The nearest written note within a beat named the right hand for 99.6% (one semitone), 96.4% (two) and 86.0% (three to seven). Within two beats it was slightly worse.
- **Two mistakes found and put right in the plan:** bar lines that followed the player hid a late start (decision 4); giving unmatched presses to the nearest matched one everywhere lost half of a time through that couldn't be lined up (decision 3).

`npm run check` was not run: only documents and pictures have changed.

### Decisions I made

- The list's "Too little played to measure" rows have the ▶ too; you named only "Couldn't line this one up".
- The phone mockups show two lines per row (decision 10).

### Open

- The 13 decisions in the plan. Numbers 7, 10 and 13 matter most: practice settings kept apart, the phone rows, and a sentence of the brief that this milestone contradicts.

### For your review

1. `rows-desktop.png` and `rows-phone.png`: the ▶, the row heights, the two-line phone rows.
2. `player-desktop.png` and `player-phone.png`: the line, and where Back sits.
3. The plan's two tables.

## Round 2, 2027-01-01: the build

Listen-back is built as approved, with the three changes. Nothing is committed or pushed. The preview at <http://localhost:4173/pianomeister-online/> has this build.

### What changed

- **The time through as a song** (`src/core/listenBack/`, new): which presses belong to it, each one's hand, the pedal, the tempo and the bars. `BarMap` can now be some bars of a song that keep their numbers.
- **The analysis page:** ▶ on every row, two-line rows on phones, and everything back as it was after Back.
- **The player:** an address of its own (`#/listen/…`), the line with Back, and what belongs to the song itself switched off.
- **Practice settings:** while listening, a separate plain setup lies over yours. It reaches no bookmark and no setting, and goes when listening ends.
- **Brief:** decision 142's sentence and the new decision 143, as worded in the plan.

### Found and fixed while building

- **Playing on after Back.** ▶ waits for the sound to wake up. Going back within that moment started the recording behind the analysis page. The same start is used by the ordinary Play pressed while the piano loads, so that one is fixed too.
- **Another song picked while listening** reopened the old song.
- **Tests could make sound.** You asked for all of them to be muted. Local runs use a visible browser, which Playwright doesn't mute, and my phone tests and one-off screenshots also opened pages without the silent piano. Now every Chromium project starts with the sound off (`playwright.config.ts`), and the phone tests use the silent piano as well. Checked on the running browsers: 4 of 4 were muted. The on-demand WebKit project doesn't know that switch; it has the silent piano only. The measuring scripts in `scripts/` were not changed: some run at about -90 dB on purpose.

### Build and mockup, side by side

Mockup left, build right, same size and the same made-up playing. `build-rows-phone.png` has 390 px, then 360 px; `build-player-phone.png` the player, then the practice tools.

| File                              | Differences                                                                                                                                                        |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `build-rows-desktop.png`          | The tooltip is above its button (your change). It now covers part of the row above, or the headings for the first row                                              |
| `build-rows-phone.png`            | The headings name both lines (your change) and sit about 4 px lower                                                                                                |
| `build-player-desktop.png`        | "bar 6 of 5–8" (your change); 0:11 long, not 0:10                                                                                                                  |
| `build-player-not-lined-up.png`   | The same two; paused at another moment; the mockup's Settings label was only the mouse                                                                             |
| `build-player-phone.png`          | The same two; paused at another moment; no Overview in the practice tools and no small arrow at the top right, because on a phone both open the song's loop editor |
| `build-player-phone-sideways.png` | The same two; paused a beat apart; no small arrow at the top right                                                                                                 |

It was compared by eye, not by pixel: the two are paused at slightly different moments.

### Decisions I made

- **The empty highway at the start is whole beats, at least a second,** not exactly one second. A count-in then leads straight into the first bar. That, and notes ringing past the end, is the extra second in the length.
- **A time through cut short shows only the bars it reached,** for example "bar 5 of 5".
- **On a phone, Overview is not there while listening** (see the table). The plan said it works as usual, but on a phone it opens the loop editor, which the plan leaves out.
- **After a couldn't-line-up row, the next row can hold a few of its late presses:** such rows go by the clock alone (decision 3).

### Checks

| Check                                                                       | Result                                                        |
| --------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `npm run check`                                                             | passes, 2011 passed (unit tests)                              |
| `npm run build`                                                             | passes                                                        |
| Browser tests for analysis, player, MIDI and loop (chromium and polish)     | 188 of 188, no retries                                        |
| The new `e2e/listenBack.spec.ts` after the last edits                       | 12 of 12                                                      |
| New tests against 32 deliberately broken versions (17 unit, 15 in browsers) | 32 of 32 caught; the unbroken version passes                  |
| Time to prepare a time through (main thread, this PC, nothing playing)      | 13–24 ms for the whole Canon once; 92–113 ms in a take of ten |

- After the 188 ran, I removed one style rule that did nothing and made the tooltip test stricter. Only the new spec and the full check were run again after that.
- **Not run:** the full affected e2e set (waiting for your word that the build is ready), and a real MIDI keyboard or a real phone: both were simulated. Listening with real sound is yours to judge; no test plays any.

### For your review, on the preview

1. Open a passage you practised, press ▶ on a row: is it your playing, pedal included, and do the hands look right?
2. ▶ on a row that started late or drifted: can you see it against the bar lines?
3. ▶ on a "Couldn't line this one up" row.
4. Change the tempo, a filter and the tab on the analysis page, scroll down, press ▶, then Back (button and Esc): is everything where it was?
5. While listening, play along on your keyboard, then check Stats: nothing new.
6. Turn on Loop and change the tempo while listening, go back, open the player: is your own setup untouched?
7. On your phone: the two-line rows, and Back beside the bar counter.

## Round 3, 2027-01-01: the ring, the roadmap, approval

Tried on the preview by Matt: steps 1 to 5 of the checklist pass. Step 6, the phone, is left to the automated phone tests.

### Fixed: the ▶'s focus ring was cut

- **Why:** the ring is drawn 2 px outside the button, and a scrolling list cuts off what is outside it. It was cut on the left in every row, under the sticky headings in the top row and at the bottom in the last row (the last two only on desktop: phone rows have room of their own).
- **Now:** the list has 4 px of room on those three sides, on the left outside its column, so the rows keep their place. Moving through the rows with Tab also keeps each ring clear of the headings and the bottom edge. The ring itself is unchanged. The list is 8 px taller, so it still shows as many rows.
- **The check,** at 1280 and 390 px: Tab down through every row and back up, then the top, middle and last row hovered and focused. It fails on the list as it was, and with the room taken away on the left, top or bottom, or for the keyboard's scrolling.
- **Picture:** `docs/design/m20/build-rings.png`: top, middle and last row, desktop above, 390 px below.

### Approved by Matt

- **Muting:** every Chromium test browser is muted; WebKit relies on the silent piano; the measuring scripts at about -90 dB stay as they are.
- **Differences from the mockups:** the tooltip covering the row above, no Overview while listening on a phone, whole beats before the first note.

### Roadmap

- New section **Shelved**, with the reason: ghost notes, comparing, MIDI export, a take list and free play, moved with their notes.
- Two pointers follow them: milestone 17's "recording while the song is stopped" and this milestone's spec now say Shelved. Nothing else changed.

### Checks

- `npm run check`: passes, 2011 unit tests. The analysis tests: 43 of 43.
- **Full affected e2e set, run once, muted: 473 of 474 passed, 1 failed.** So nothing is committed.

### The failure, under the flake rule

- **Which:** `takes.spec.ts:369`, "@midi what an earlier visit left uncounted waits while a song plays". It ran into its 30 s limit. Re-run alone it passed, 4 of 4. No earlier flake of this test is in the reports, so it's its first, not yet a quarantine case.
- **Why:** the test sets a loop on bar 1 right after opening the page, without waiting for the song. If the song comes in later, no loop is set: the song plays on and the test waits for a second time through that never comes. The failure's snapshot shows that: "Full song", bar 16 of 64.
- **Not from this milestone:** with the song held back on purpose the loop is missing every time, 3 of 3 on this branch and 3 of 3 on `main` as it is. With the song in, it is set every time on both.
- **For a player:** bars typed into Playback options before the song has loaded aren't kept, in the same short moment. Nothing stored is lost.
- **Nothing was changed for it here.** Decided by Matt: the test came with #85, so it is fixed in a PR of its own, `fix/m18-late-count-test`. The lost loop bars become an issue.

## Round 4, 2027-01-01: the test fixed, ready for the PR

- The late-count test was fixed on `main` in #87 and merged into this branch. Run once here, it passes. The lost loop bars are #86, found along the way and not fixed.
- `npm run check` passes (2011 unit tests). The full affected set was not repeated: only that test has changed since its 473 of 474, and CI runs the whole suite on the PR.
- The roadmap's history has #87's row.
