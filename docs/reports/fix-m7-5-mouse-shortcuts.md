# Review report — `fix/m7-5-mouse-shortcuts` (fix(m7.5): mouse shortcuts and recording)

The Shortcuts tab came with milestone 7.5 (#17), so this fix carries its number. Found with a TourBox controller, which sends keys, mouse buttons and wheel events.

## 2026-12-19 — Round 1

### Before the fix

Checked in the code and in Chromium:

- Shortcuts ignored the mouse: only key presses could be recorded or run a command.
- While recording, the wheel scrolled the tab, a click elsewhere stopped the recording, and the Back button left the page.
- On the player, bound keys already won over buttons, but not over sliders, the panel's tabs or section headers.

### What was done

| Area           | Files                                                                                                                                                                                        | Change                                                                                                                                           |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Bindings       | `core/commands/`: `MouseInput`, `MouseBinding`, `mouseBindings`, `MOUSE_NAMES` (new); `Binding`, `keyBindings`, `formatBinding`, `readShortcutOverrides`, `shortcutBindings`, `reservedKeys` | A binding is now a key or a mouse input: five buttons and four wheel directions, with exact modifiers. Labels, conflicts and storage cover both. |
| Notches        | `core/commands/WheelNotches` (new)                                                                                                                                                           | One notch is one step, sent as one event or as many small ones.                                                                                  |
| Recording      | `ui/input/InputRecorder` (new), `ShortcutRow`, `ShortcutsTab`                                                                                                                                | Every input is taken until one is recorded. Cancel button; Esc still cancels.                                                                    |
| Side buttons   | `ui/input/useSideButtons` (new), `App.vue`                                                                                                                                                   | Back and Forward, on every page; bound, they never navigate.                                                                                     |
| Playfield      | `ui/input/usePlayfieldMouse` (new), `PlayerView.vue`                                                                                                                                         | The wheel and the left, middle and right buttons, on the canvas only.                                                                            |
| Key precedence | `PlayerView.vue`, `keepsOwnKeys` (new), `useIdleHide`, `PanelTabs`, `AppAccordion`                                                                                                           | On the player, a bound key is taken before the focused control sees it.                                                                          |
| Brief          | decisions 80, 83, 84                                                                                                                                                                         | As above.                                                                                                                                        |

A mouse input travels through the pages' existing key handling as a key press with a code of its own (`pressMouseInput`), so its command runs exactly where its key would.

### Decisions I made that weren't in the instructions

1. **The panel's tabs also take ↑/↓.** They only knew ←/→, which now change bar, so they couldn't have been used from the keyboard.
2. **A bound Home, Enter or ↑/↓ wins too.** With the default keys, Home on a focused slider stops playback and no longer sends the slider to its minimum; Page Down gets there (up to 20 presses on the finest log sliders).
3. **The overview strip keeps its arrow keys** while it has focus (decisions 104 and 105): ←/→ there select bars or move between bookmarks, and `B` saves the selected bars. To be confirmed.
4. **The same rule while listening** to a playlist, since it's the same page.
5. **The recorded input is held for a moment:** until it has been quiet for 0.4 s or another input arrives. Otherwise the next notches of a dial would run a command or scroll the tab.
6. **Clicks act on the press.** A click that closes an open menu does only that. A tap on a touch screen isn't a Left click; while recording, it cancels.
7. **"Over the playfield" is the canvas itself,** so the HUD's buttons, the timeline and panels keep their clicks and wheel.
8. **Long chips wrap** on a phone. Two mouse shortcuts in one row made the tab wider than the screen.

### Test and check results

- `npm run check`: passes, 1,774 unit tests.
- New unit tests: mouse bindings (labels, modifiers, conflicts, refusals, storage) and notch counting.
- New browser tests, `e2e/shortcutsMouse.spec.ts` (9): recording takes everything; Cancel and Esc; refusals; the wheel and one step per notch; side buttons; clicks; key precedence; text fields; phone width.
- `npm run test:e2e:affected`: see the next section.

### Known issues and open questions

- **The TourBox's own events aren't checked yet;** its log is needed. The counter handles one event per notch, small events, and display scaling, where the browser can report 2.5 for one notch. If the TourBox sends something else, only `WheelNotches` should need to change.
- **Shift + wheel:** some systems turn it into a sideways scroll; it would then be recorded as "Shift + Wheel tilt". The log will show this too.
- **The wheel can't start sound by itself:** browsers need a click or key press on the page first. After that, Play on the wheel works.
- **Ctrl+W, Ctrl+T and Ctrl+N** belong to the browser; a page can't take them, also while recording.
- Checked in Chromium only, not Firefox or Safari.

### Manual review checklist

- [ ] Settings → Shortcuts: record the TourBox's controls; nothing scrolls, and nothing else happens.
- [ ] Wheel on Tempo up / down: one notch is one tempo step over the playfield; the playfield panel still scrolls.
- [ ] Bind Back and Forward; they do their command and the page stays.
- [ ] Right click over the playfield, bound: no context menu. Over the panel: the usual one.
- [ ] Focus a slider in the playfield panel: ←/→ change bar, ↑/↓ move the slider. Space plays from a section header, Enter opens it.

### The affected e2e runs

1. **First run, on the first build: 267 passed, 19 failed.**
   - **Overview strip (2): a regression.** Its notes and bookmark lane had lost their arrow keys and `B`. Fixed (`data-keeps-keys`).
   - **Old keys (13):** these tests pressed ←/→, Home or Space on a focused slider or section header. They now use ↑/↓, Page Down and Enter.
   - **Protected zone (2):** I had changed the order in which Ctrl+Alt+P is handled; the old order is back. That shortcut opens the performance overlay and also toggles the playfield panel, as it did before this fix. Not changed here.
   - **The new side-button test (1):** it moved on before the first page had loaded. Fixed in the test.
   - **`playbackOptions.spec.ts`, "in the panel only the × has a tooltip" (1):** passed when re-run and in the second run. Cause not found; recorded as a first flake.
2. **Second run, all of it, with the fixes: 344 passed,** no failures (chromium and polish, 4.9 minutes). It has more tests because the overview's files add their area.

## 2026-12-20 — Round 2: the picker's focus and keys, and Next / Previous bookmark

Found with a TourBox preset that sends the app's own keys. The first two are fixes; the bookmark commands are a small addition.

### What was wrong

1. **The picker typed the keys.** It put focus in its search box on every opening (decisions 91 and 125, deliberate then), so `B` typed "b".
2. **↑/↓ never reached the bookmarks.** They always moved the songs, also with focus on the Load list, and that dropped the chosen bookmark.
3. **The player's keys were off** while the picker was open, so `B` did nothing there even without the search box.

### What was done

| Area              | Files                                                                | Change                                                                                                                    |
| ----------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Search boxes      | `SearchField`, `AppPage`                                             | No focus by itself; `/` (new command Search) or a click. First Esc leaves it, keeping the text; the next closes the page. |
| Keys in the box   | `pageListCommand`                                                    | ↑/↓ and Enter go to the list; ←/→, Home and End always stay with the text, whatever they're bound to.                     |
| Picker            | `SongPicker`                                                         | Opens on the songs; ↑/↓ move the list in use, which is marked.                                                            |
| Player keys there | `leavesToPlayer` (new), `PlayerView`                                 | Keys the picker doesn't use do their player command; one that shows something else closes it first.                       |
| Playlists         | `PlaylistsView`                                                      | "Add songs" takes ↑/↓ and Enter.                                                                                          |
| Bookmark steps    | `stepBookmark`, `useBookmarkSteps` (new), `toastStore`, `PlayerView` | `]` / `[` on the player.                                                                                                  |
| Takes             | `playLog`                                                            | See below.                                                                                                                |
| Brief             | decisions 86, 89, 90, 91, 125                                        | 91 and 125 say the focus on opening is reversed by Matt's decision.                                                       |

### Takes when a bookmark of the same song opens while playing

**It was a bug, though a take never carried on under the other loop.** The take did end at the switch, but only after the player had jumped, and through an empty record in between:

- **A note heard just before the switch that arrived just after it** (the sound is behind the clock) went into a stray take, filed under the new bookmark and its loop.
- The old take got the jump to the new loop as its last clock point, and the practice log an empty 0 ms record.
- **A second bug beside it:** such a late note was lost when the next take ended within about a second, after any pause or change of setup.

**Fixed:** a load ends the take and its record at once, before the jump, and saves them through #70's immediate write; the new take starts in the new loop. A late note is written before the next take ends. The picker still plays on, as before.

The test (`takes.spec.ts`) failed on the old build, and fails again with only the first fix taken out.

### Decisions I made that weren't in the instructions

1. **The load waits for a 400 ms pause in stepping,** as loop nudges do. The notice doesn't wait.
2. **Play, `B` or any player key right after a step loads that bookmark first,** so nothing acts on the one before it.
3. **Over Welcome the picker's player keys rest,** as they do on Welcome itself. Home, Stats and Show shortcuts work.
4. **`O` in the open picker does nothing.**
5. **Only the newest opening of a song is shown.** Two openings close together could finish in the wrong order.
6. **A key you had already given another player command keeps it** when it's `[`, `]`.

7. **The Library no longer pulls focus out of its search box.** On a slow device it did when `/` came before its songs had loaded. Found by this round's test.

### Test and check results

- New browser tests: `e2e/pickerKeys.spec.ts` (8) and `e2e/bookmarkSteps.spec.ts` (6), and one for takes. Four older tests now expect the new focus and keys.
- `npm run test:e2e:affected`: 379 passed, 1 failed, the Library bug in point 7. Fixed; that test then passed 6 of 6 at an eighth of the CPU speed (1 of 4 before).
- After the fix, the Library, shortcuts, bookmarks, playlists and MIDI areas again: 157 passed. The new bookmark and take tests twice each at an eighth of the CPU speed: 14 passed.
- `npm run check`: passes, 1,784 unit tests.
- Checked in Chromium only.

### Known issues and open questions

- From a changed setup, Next skips a bookmark that starts on the same bar as the loop (the rule as given).
- On an upright phone the notice covers part of the song title and tempo for its 2 seconds, as other messages do.
- #71 changes the same player file; a trial merge of the first round had no conflicts. This round needs the same check when #71 takes main in.
- The TourBox log is still needed before the merge (notch counting).

### Manual review checklist

- [ ] TourBox, picker open: the Bookmark key saves a bookmark; nothing is typed.
- [ ] The dial moves the songs; after `]` it moves the bookmarks; Enter opens the marked one.
- [ ] `/`, type, Esc: the text stays and the lists work; Esc again closes.
- [ ] `]` and `[` on the player: the notice follows a fast dial, and only the last bookmark loads.
- [ ] `]` while playing: it stops, loads and waits for Play; "Last bookmark" doesn't stop it.

## 2026-12-20 — Round 3: the overview strip lets go of focus when playback starts

After a click in the strip, Space started playback but the strip kept focus, so ←/→ still moved its bar cursor instead of changing bar. Now its notes and bookmark lane let go of focus when playback starts (`OverviewStrip.vue`, brief decision 105). Stopped or paused, they keep ←/→ while they have focus, as agreed.

- **A click in the strip during playback** gives it focus again, and then it keeps ←/→ until a click elsewhere or the next start. Changed in round 4.
- **The loop editor's roll** isn't affected.
- **Test:** `overview.spec.ts`, "the strip keeps ←/→ while stopped, and lets go of them when playback starts". It fails without the fix; with it, 4 of 4 at an eighth of the CPU speed.
- **Checks:** `npm run check` passes (1,784 unit tests); the smoke, loop, shortcuts and bookmarks browser tests: 131 passed.

- [ ] Click in the strip, press Play, turn the ←/→ dial: the player changes bar.

## 2026-12-20 — Round 4: a click on the strip while playing doesn't keep focus

- **A click on the notes or on a bookmark in the lane while playing** seeks or loads as before, and ←/→ stay the player's.
- **Tab** still gives the strip focus and its own arrows, playing or not.
- **My decision:** after dragging out bars while playing, the notes keep focus, because Enter, Save as bookmark (`B`) and Esc act on those bars. ←/→ then stay with the strip until the bars are used or cleared and you click, or playback next starts.
- **Tests:** two new ones in `overview.spec.ts`. The click test failed without the fix; both pass 4 of 4 at an eighth of the CPU speed.
- **Checks:** `npm run check` passes (1,784 unit tests); the smoke, loop, shortcuts and bookmarks browser tests: 133 passed. CI on round 3's commit was green, 413 browser tests without a retry.

- [ ] While playing, click in the strip, then turn the ←/→ dial: the player changes bar.

## 2026-12-20 — Round 5: the strip lets go once a selection is used or cleared

- **While playing,** Enter, Save as bookmark (`B`) or Esc on selected bars lets go of focus at once, so ←/→ are the player's without another click. This replaces the end of round 4's exception.
- **Stopped or paused,** nothing changes: the strip keeps focus.
- **After `B`** the bars stay marked, as before. A second `B` then saves what the player has loaded.
- **Not changed:** ←/→ before any of those keys still belong to the strip. They drop the selection and move its cursor, and focus stays.
- **Tests:** added to the existing click and stopped tests in `overview.spec.ts`. The click test fails without the fix; both pass 4 of 4 at an eighth of the CPU speed.
- **Checks:** `npm run check` passes (1,784 unit tests); the smoke, loop, shortcuts and bookmarks browser tests: 133 passed. CI on round 4's commit was green.

## 2026-12-20 — Round 6: ←/→ on a dragged selection, and the TourBox log

### The strip

- **While playing,** ←/→ on bars dragged out in the strip drop the selection, let go of focus and go on to the player, so that same press changes bar. This replaces round 5's "Not changed".
- Stopped, and for bars selected with Shift+←/→, nothing changes.
- Added to the same two tests; the playing one fails without the fix.

### The TourBox log (Chrome 159, Windows, display at 250 %)

| In the log                                                      | Result                                                                                                                                                                      |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 258 wheel events, 263 notches: 5 events join two                | The whole log replayed through the counter gives 263 steps, 147 down and 116 up. Events 2 ms apart are all counted; there is no throttle.                                   |
| `wheelDelta` is always a multiple of 120, also at 250 % scaling | Whole multiples are now counted directly. Before, a joined event that came **first** after loading counted as one step (the log has none).                                  |
| Right click, then `contextmenu` about 100 ms later              | It was prevented, but with two gaps: a command that had opened a page by then, and a modifier let go before the button. Both fixed, with a test that fails on the old code. |
| Middle click, left click, Space, M                              | As expected.                                                                                                                                                                |
| Button 3 (Back), three times                                    | Handled (press, release and `auxclick` are all taken).                                                                                                                      |
| Forward (button 4) and Shift + wheel                            | **Not in the log:** every event has no modifiers, and the side button is 3, not 4.                                                                                          |

- **Shift + wheel** no longer depends on what Chrome sends: up/down and sideways are both "Shift + Wheel up / down", when recording and when used. Shift with a tilting wheel is the same thing then.
- **Forward** uses the same code as Back and has a browser test with simulated presses.

### Checks

`npm run check` passes (1,787 unit tests); the smoke, loop, shortcuts and bookmarks browser tests: 134 passed. The two strip tests 4 of 4 at an eighth of the CPU speed.

- [ ] Over the playfield, hold Shift and turn the wheel with "Shift + Wheel up / down" bound.
- [ ] The mouse's Forward button, bound.
