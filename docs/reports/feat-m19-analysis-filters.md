# Milestone 19: analysis filters

## Round 1, 2027-01-01: plan and mockups

**Waiting for Matt's review. Nothing is committed or pushed, and no app code has changed.**

### Done

- **Spec** `docs/milestones/m19.md` and **plan** `docs/milestones/m19-plan.md`: 18 numbered decisions, how each of More comparisons follows the filter, every wording change, build order, tests.
- **Mockups** in `docs/design/m19/`, built in a throwaway copy of the app with its own analysis, from made-up playing of the built-in Minuet in G (14 sessions over 75 days, 60–80%).
- **Renumbering:** listen-back 19 → 20, the notes engine 20 → 21, in `docs/roadmap.md`, `m18.md` and `m18-plan.md`. The brief and the code don't mention the old numbers. Milestone 18's report keeps them, as history. The milestones after those two have no numbers (roadmap rule 2), so there was nothing to move up.

### Pictures

| File                   | Shows                                                                                                      |
| ---------------------- | ---------------------------------------------------------------------------------------------------------- |
| `attack-full-page.png` | The whole page on Attack, as it opens                                                                      |
| `tabs.png`             | The other six tabs, Loudness in its three views                                                            |
| `states.png`           | All earlier with more than 40 left out; "Mostly pace"; Nothing; nothing to measure; filters folded; 7 days |
| `more-comparisons.png` | More comparisons open, and the session list open                                                           |
| `phone.png`            | 390 px wide: Attack, "Mostly pace", nothing to measure, Loudness, Chords                                   |

### Compared with the reference mock-up

Compared by eye, not by pixels: the songs and the playing differ. Side-by-side pictures at the same size hold Matt's practice data, so they're outside the repo, in Matt's Downloads.

**The same:** the order of the page, two columns with the divider, the meaning line, the key with its note on a line of its own, the filter section with its rows and help line, hand-coloured middle bars, the note in front of an empty chart, the lists with their roles and dimmed rows.

**Different:**

| Mine                                                                   | The reference                  | Why                                  |
| ---------------------------------------------------------------------- | ------------------------------ | ------------------------------------ |
| Bar headers and middles from the primary session only, on every tab    | Attack adds the comparison's   | Decision 1                           |
| No figure for a comparison with 1 or 2 times through                   | A figure                       | Decision 2                           |
| Five rows, by measure, in "This session, the one before and your best" | Three rows, by session         | Decision 3                           |
| Pedal and Chords keep Attack's height                                  | They grow with the rows        | Decision 5                           |
| Chords: the most played chord                                          | Every whole chord              | Decision 9                           |
| Bar headers in the app's layout, left-aligned in two or three lines    | Bar number left, figures right | The chart stays as PMO draws it      |
| Tiles keep their keys; More comparisons is there                       | Left out                       | They stay                            |
| The times list has headings                                            | None                           | The message asks for pinned headings |
| "18 measured, 1 too short"                                             | "18 of 19 measured"            | The app's wording                    |
| "then kept to the tempo"                                               | "Kept to the tempo"            | The app's wording                    |
| The arrowhead: "too far off for this scale"                            | "off the chart"                | Approved wording (row 6)             |
| More room on a phone between figures, meaning and chart                | Less                           | Keeps the page still (decision 7)    |

### Checks

- **Positions:** for each tab and size, 4 sessions (one with nothing to measure) × 3 comparisons. The chart, its key and the filters each have one position, at 1280 and 390 px. My first run of this check proved nothing: it measured before the new session had arrived. The corrected one waits for it and checks that the page names the right session; it then found two small shifts on the phone (2 and 18 px), fixed in the mockup.
- **Time for one filter choice:** typically 130–170 ms, at most 330 ms, in the worker, with four browsers running at once.
- `npm run check`, the build and the e2e tests weren't run: only documents and pictures changed.

### Known in the mockup

- The Loudness tab's "How to read this" leaves out the sentence on loudness evenness; the build keeps it, reworded (plan, row 14).
- Not drawn: one hand practised, hands not known, practice without a loop, an empty comparison, a comparison with 1 or 2 times through. The plan gives their texts.
- 360 px wide and tablets weren't pictured.

### For Matt to check

1. The 18 decisions, above all 1 to 5.
2. The pictures, next to the reference.
3. The wording tables in the plan.

## Round 2, 2027-01-01: the build

**Approved by Matt, with one change of wording (round 3).**

### Done

- **The four missing mockups:** `four-states-desktop.png` and `four-states-phone.png` in `docs/design/m19/`: an empty comparison, one with 2 times through, one hand practised, hands not known.
- **The filter** (`src/core/analysis/applyPassageFilter.ts` and its types): which session is primary, which tempos can be picked, what's compared. The report (`reportPassage.ts`) is now made for one filter, in the worker.
- **The page:** `AnalysisView.vue` is split into `PassageFigures`, `PassageFilters`, `PassageTimes` and `PassageSessions`. The charts tell the primary session from the comparison on every tab; the views below follow the plan's table.
- **Wording:** every row of the plan's tables. `leftOut.ts` is gone: the filters show what it said.
- **Shared:** `SegmentedControl` can disable one option and take an extra button.
- **Documents:** `m19.md` (Caps, Below the chart, phone, decision 14), the outcomes in `m19-plan.md`, the brief (the analysis page, the colour exception), the roadmap item on the passage list's figure.

### The four states

The page can't avoid these states, so they're built too, strictly from what you had approved: your text for an empty comparison, decision 2, and decision 11 (that hand's colour; white where the hands aren't known). **You haven't seen these four pictures yet.** Anything you change in them, I change in the build.

### Build next to mockup

Mockup left, build right, the same size, state and made-up playing. Compared by eye, not by a pixel diff: the texts you changed move lines.

| File               | Shows                                                                                                                                                                 |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `build-attack.png` | The whole page on Attack                                                                                                                                              |
| `build-tabs.png`   | The other six tabs, Loudness in three views                                                                                                                           |
| `build-more.png`   | The session list and More comparisons open                                                                                                                            |
| `build-states.png` | The four states                                                                                                                                                       |
| `build-phone.png`  | Top: three of the four states, mockup and build. Below, build only: Attack, "Mostly pace", nothing to measure, Chords, filters folded, Tempo. It replaces `phone.png` |

Every figure, bar header and mark I compared is the same. The differences:

| Build                                                                                                                                       | Mockup                           | Why                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- | --------------------------------------- |
| "… than this session"; stacked phone columns; one-line tabs; "from all earlier sessions at 75%"                                             | The round 1 versions             | Your outcomes                           |
| Loudness, one hand or hands not known: "how alike the presses are in loudness"                                                              | "… the presses of each hand …"   | There is only one figure                |
| Loudness keeps its sentence in How to read this                                                                                             | Left out                         | Known in round 1                        |
| Nothing to measure: How to read this names only the sections below; the times list isn't dimmed                                             | Named no tempo; every row dimmed | There's no chosen tempo to differ from  |
| With Nothing: "The sections below cover this session at every tempo", nothing about faint marks                                             | The sentence with the time range | There is no time range                  |
| The fold arrow is the app's icon, slightly smaller; the chart sits 1–2 px higher on desktop, about 20 px higher on a phone (40 on Loudness) | A larger arrow                   | The app's own parts; less room reserved |

### Decisions not in the instructions

- **A comparison with 1 or 2 times through** has no middle line either (Tempo, and Typical on Loudness): a middle needs 3, like the figure. Typical then shows nothing faint.
- **"21 ms"** is the difference between the two figures as written, so the three always agree. Equal figures say "the same as this session".
- **Empty views** say what they need: "Choose a time range above to compare with.", "Shows once there are at least three earlier loops at 75% in the time range.", "Shows once the time range has another session with three measured loops at 75%.", "This session has no tempo with three measured loops." These are new texts.
- **Picking another session** goes to that session's most measured tempo and keeps the time range.
- **More comparisons** is always offered, also with one session.

### Checks

- `npm run check`: types and lint clean (no errors; 34 lint warnings, about conditionals in e2e tests where I looked; I didn't compare the count with main), **1,983 unit tests pass**. I ran its parts side by side. `npm run build` passes.
- **`@analysis` e2e: 23 of 23 pass** on the final build (chromium). Eight are new, in `e2e/analysisFilters.spec.ts`.
- The full affected e2e set hasn't run: that waits for your word.
- **Positions:** 7 tabs × 3 sessions (one with nothing to measure) × 3 comparisons at 1280, 390 and 360 px: the chart and the filters each have one position per tab.
- **Each new kind of test was shown to fail** by breaking the code in a throwaway copy: 13 breaks for the unit tests, 12 for the e2e tests. Two needed a second try: the test for "headers from the primary session only" was too weak and is now stricter, and one "better" wasn't on screen in that test, so I broke a visible one. One unit break changes nothing, as another rule already guards it (no figure from fewer than 3).
- **Time for one filter choice:** at most about 150 ms in the worker with 145 times through (213 ms in one run with six browsers busy), including the first opening. The mockup took up to 330 ms.
- Viewed at 1280, 820, 390 and 360 px.

### Known

- Between tabs the chart still moves (the Loudness switch, Release's longer key), as in the plan.
- Practice without a loop was checked in its words, not in pictures.
- Not tried with your own practice data.

### For Matt to check

1. The four states: `four-states-desktop.png` and `four-states-phone.png`.
2. The new texts for empty views, above.
3. Your own practice, in the preview: switch sessions, tempos and comparisons on a few tabs and see that nothing moves.
4. The passage list next to the page it opens: the figures can differ (decision 16).
5. On your phone: the stacked figures and the filter rows.

## Round 3, 2027-01-01: wording, and Chords with one hand

**Waiting for Matt's check on his own practice and his phone. Nothing is committed or pushed.**

- **Approved:** the four states, the new texts with the change below, and the decisions listed in round 2.
- **Wording:** the empty views say "times through" instead of "loops" (without a loop: "phrases"). The same sentence in the tile "This session, the one before and your best" changed with them: "Nothing to compare: this session has no tempo with three measured times through."
- **Chords with one hand: confirmed.** The tab shows when a chord of one hand was played whole at least once in the passage. Which hands are practised isn't part of the rule. The Minuet's right hand has no chords in the bars pictured. New tests: the left hand alone has the tab and its rows, the right hand alone doesn't.
- **Checks:** types and lint without errors, 1,984 unit tests, the build, and 25 of 25 `@analysis` e2e tests pass. The new tests fail when the rule or the wording is broken on purpose. The full affected e2e set hasn't run.

## Round 4, 2027-01-01: song selector, and one rule for every way in

**Waiting for Matt's check. Nothing is committed or pushed.**

### What changed

- **Song selector** on a song's list of passages: the same control, place and order as in Stats. Only songs with analysis, no "All songs". Picking one opens its list at `#/analysis/⟨song⟩`. A passage's own page doesn't have it.
- **One rule for every way in:** a song has analysis when at least one passage has measured loops. `src/ui/analysis/useHasAnalysis.ts` decides for the song details, Stats' button, the player's menu and the phone's app drawer. Without analysis the entry isn't there.
- **This second part fixes a milestone 18 bug:** those last three always showed, also when the page would be empty. It is fixed here because it shares the rule, and the history row says so. In Stats only the button changed.

### Pictures (made-up playing of built-in songs)

Left the analysis page, right Stats; below, both open. They are the same control; in Stats the range comes before it, so it sits further right.

![The song selector next to Stats, desktop](../design/m19/song-picker-desktop.png)

![The song selector next to Stats, phone](../design/m19/song-picker-phone.png)

Stats with a song with analysis (left) and without (right):

![Stats with and without the button, desktop](../design/m19/stats-analysis-button.png)

![Stats with and without the button, phone](../design/m19/stats-analysis-button-phone.png)

### Decisions not in the instructions

- **× after picking another song** leaves the page, back to where it was opened from. It doesn't step back through the songs picked.
- **The page opened by its address for a song without analysis** shows that song's name in the selector, but not in its list. If no song has analysis, the selector is disabled.
- **Removed songs** never have an entry or a place in the selector, as their notes are gone.
- **In the player** nothing is worked out while a song plays. After your first measured loops of a song, the entry appears once playback stops.
- **The list can fill in over a moment** the first time: songs whose practice hasn't been worked out yet join as they are done.

### Checks

- Types and lint without errors (35 warnings), 1,984 unit tests, and the build. 32 of 32 `@analysis` and Stats e2e tests and 84 of 84 `@touch` tests pass, as the player's menu and drawer changed.
- New tests: the selector's songs, order and lack of "All songs", that picking opens the song's passages, × afterwards, and each way in present for a song with analysis and absent for one without. Each was broken on purpose in a throwaway copy, and each break failed at its own check: 6 for the selector, 4 for the ways in, 1 for the songs of a profile (unit).
- The full affected e2e set hasn't run.

### Known

- On a phone, Stats' top bar gets crowded once its button shows: the range wraps onto two lines. That was so before; I left it, as Stats changes only by when the button shows.

### For Matt to check

1. The selector with your own songs, on desktop and phone.
2. Stats, the player's menu and the phone's drawer with a song you haven't practised with the keyboard: no "Practice analysis".

## Round 5, 2027-01-01: the full e2e set, and why it isn't committed yet

Rounds 1–4 are approved by Matt, checked on their own practice and phone. **Nothing is committed or pushed.**

- **Full affected e2e set, run once:** 363 of 364 passed. The new test for the ways in failed: it changed the address before the reloaded page was up, and the app ignores that (#82). The test now waits for the analysis page.
- **That test repeated, normal speed, no retries:** 20 runs, 1 failed; then 32 runs, 1 failed. Neither was at the new wait. The second failure's trace shows a click in the Library undone: the Library selects the player's song once its data has loaded, also when another song was clicked before that (`LibraryView.vue`, `onMounted`; not changed by milestone 19). The details then showed the Minuet, whose button is right. The first failed at the same line; its trace wasn't kept.
- **Under CPU slowdown (8×, four at a time):** 12 of 12 failed, at different steps, all of them out of the test's 30 seconds.
- **Not run since the test changed:** the `@analysis` and Stats tests.
- **Issues opened:** #81 (Stats' top bar on a phone), #82 (an address change right after loading is ignored).

### After Matt's go-ahead: two test changes, no app changes

- **Split in three:** Stats; every way in for a song with measured loops; none for a song without.
- **Two waits for app bugs,** each with a comment naming its issue, to remove once it's fixed: #82 (an address change right after loading is ignored) and #83 (the Library can undo a song clicked just after it opens).
- **Each of the three, 20 times, no retries, four at a time:**

| Test             | Normal speed: passed, slowest | CPU slowed 8×: passed, slowest |
| ---------------- | ----------------------------- | ------------------------------ |
| Stats            | 20 of 20, 3.9 s               | 20 of 20, 17.4 s               |
| With analysis    | 20 of 20, 6.2 s               | 20 of 20, 22.1 s               |
| Without analysis | 20 of 20, 4.9 s               | 20 of 20, 23.4 s               |

- **The limit** is still 30 s.
- **Also:** 39 of 39 `@analysis` and `@stats` tests, 1,984 unit tests, types and lint without errors. Each way in was broken on purpose again, and each break failed at its own check.
- The full affected set wasn't repeated, as only a test changed since.
