# Milestone 13, round 1: the touch audit

Every page and panel at the four target viewports with touch emulated, compared with the earlier phone and tablet mockups. **Findings only, no fixes** (the spec: the designs come next, on the canvas).

## How it was done

- **Viewports** (Chromium, `isMobile`, `hasTouch`, an Android user agent; muted: silent samples and `--mute-audio`):

  | Name                  | CSS px     | Pixel ratio | Stands for         |
  | --------------------- | ---------- | ----------- | ------------------ |
  | Phone portrait (PP)   | 412 × 915  | 3.5         | Oppo Find X9 Ultra |
  | Phone landscape (PL)  | 915 × 412  | 3.5         | the same, turned   |
  | Tablet landscape (TL) | 1280 × 800 | 2           | Galaxy Tab S4      |
  | Tablet portrait (TP)  | 800 × 1280 | 2           | the same, turned   |

- **The sizes are the whole screen.** In Chrome the address bar and the system bars take roughly 60–120 px more, so anything this audit finds at a bottom edge is worse on the real phone, and a few things that just fit here won't.
- **35 states per viewport, 140 in all:** the player (paused after playing, playing), its panels (profile menu, Playback options, toast, overview strip, the Playfield panel's three tabs and its look list), the song picker, the shortcuts sheet, the loop editor, Home with a history and Welcome on a first run, Library (list and details), the bookmark manager (list and edit), Playlists, listening mode, Review hands, Stats, the settings window's seven tabs, and two dialogs (discard a duplicate, delete a profile).
- **Data:** the visual tests' two-week practice history (profiles Me and Anna, three Minuet bookmarks), two seeded playlists, and the default render pin (Lite) of the functional tests.
- **Every step taps** (`locator.tap()`), so a control a finger can't hit fails its step; the failure and what covered the control are recorded.
- **Each state is measured in the page:**
  - every tappable control: on screen, reachable by a swipe of a scrolling panel, covered by another element, or cut off with no way to scroll to it;
  - its size against 44 CSS px;
  - elements cut by the screen's edge;
  - text under 12 px;
  - UI that crosses the protected zone (the engine's own zone, as in `protectedZone.spec.ts`);
  - the page shell's × position.
- **A code review** covered what screenshots can't show: hover-only names and information, right-click, keyboard-only features, double-click, wheel and HTML5 drag-and-drop.
- **The script** is not committed (docs-only round). It is `test-results/audit-m13/` locally: `npx playwright test -c audit.config.ts` from there, then `node sheets.cjs` and `node matrix.cjs`. It can become an e2e project when the code rounds start.

## The contact sheets

In `docs/design/m13/audit/`, one sheet per viewport and part:

|                  | Player and panels             | Pages                        | Settings and dialogs            |
| ---------------- | ----------------------------- | ---------------------------- | ------------------------------- |
| Phone portrait   | `phone-portrait-player.jpg`   | `phone-portrait-pages.jpg`   | `phone-portrait-settings.jpg`   |
| Phone landscape  | `phone-landscape-player.jpg`  | `phone-landscape-pages.jpg`  | `phone-landscape-settings.jpg`  |
| Tablet landscape | `tablet-landscape-player.jpg` | `tablet-landscape-pages.jpg` | `tablet-landscape-settings.jpg` |
| Tablet portrait  | `tablet-portrait-player.jpg`  | `tablet-portrait-pages.jpg`  | `tablet-portrait-settings.jpg`  |

- **Mockups beside today:** `mockups-phone.jpg` and `mockups-tablet.jpg`.
- **Tile names** (`17-library`) are the state names used below; "step failed" in a tile's caption means a tap in its steps couldn't be made.
- **Marks:**
  - red: a control that is covered or cut off;
  - amber dashed: a tap target under 44 px;
  - magenta dashed: the protected zone;
  - cyan: UI crossing the zone.

## Ranks

- **Unreachable (U):** a control a finger can't get to at all: off the screen with no way to scroll to it, covered, or only on a keyboard.
- **Broken (B):** the layout is wrong: overlapping, squeezed, cut, or the protected zone crossed.
- **Awkward (A):** usable, but hard by touch: small targets, names only on hover, gestures fighting each other.
- **Polish (P):** small things.

## The headline

- **Phone portrait is the bar the spec sets, and the app doesn't meet it.** Most pages keep their desktop columns at 412 px:
  - **Library and bookmark manager:** the middle column (the songs, the bookmarks) is squeezed out, so a song or bookmark can't be chosen.
  - **Picker:** its setups column is off the edge.
  - **Settings:** the window is wider than the screen, and its × is off it.
  - **Playlists:** the Play button is covered.
  - **Review hands:** Save is off the edge.
- **Phone landscape mostly fits,** but the HUD's columns run off the bottom:
  - Settings, Shortcuts, the profile menu, Metronome and Save as bookmark can't be reached.
  - Almost the whole HUD sits in the protected zone, which covers most of a 412 px screen.
- **Tablets work,** with problems in the overview strip and loop editor (portrait), picker (portrait) and Library (portrait). Touch problems run through everything at every size:
  - about 80 % of tap targets are under 44 px;
  - names show only on hover;
  - several features need a keyboard or a mouse.

## Findings by page

Each finding: rank, viewports, the tile(s), what's wrong.

### Player HUD

1. **U · PL · `01-player-paused`, `04-playback-options`:** the app menu's lower items and the transport column's lower toggles are below the bottom edge, with no scroll. Unreachable:
   - Settings, Keyboard shortcuts and the profile menu (app menu);
   - Metronome and Save as bookmark (transport toggles);
   - Playfield panel is half visible.

   Settings has no other way in from the player.

2. **U · PP · `03-profile-menu`, `04-playback-options`, `07–09-sidebar-*`:** a docked panel (Playback options, the Playfield panel, the profile menu) takes nearly the whole width.
   - The playfield and HUD are squeezed into a strip about 30 px wide.
   - Play, Stop and Previous bar are pushed off the screen, so while a panel is open you can't play or pause.
   - The panel's own × still works.
3. **B · PP, PL (TL, TP slightly) · `01-player-paused`, `05-toast`:** the HUD crosses the protected zone (decision 131).
   - **PP:** the lower app-menu icons (Stats down to the profile) and the pre-roll value sit inside the highway's near part.
   - **PL:** 18 of the HUD's items are inside the zone; with the playfield only 412 px high, the zone reaches nearly the top. The app-menu column runs down over the keyboard, and the toast's band crosses the zone too.
   - **TL, TP:** only the shortcuts icon (TL) or one label touches the zone's edge.
4. **B · PP, TP · `06-overview-strip`:** the overview toggle doesn't open the strip ("Not enough room") but opens the loop editor instead. That reason is only in the toggle's hover title, so on touch the tap just does something else.
5. **A · all · the app menu and the transport toggles:** names (and keys) appear only on hover (`HudMenuButton.vue:92`, `HudToggle.vue:104`), so on touch the nine app-menu items are bare icons and loop, tempo, pre-roll and metronome show only their value.
6. **A · all:** the custom-setup hint ("Doesn't match a bookmark · press B to save it", `PlayerView.vue:1825`) is only in a hover title.
7. **A · all:** the HUD's sizes are below 44 px:
   - app-menu items 36 px tall;
   - transport toggles 28;
   - the overview toggle 24;
   - the timeline 28, its loop handles 20.
8. **A · all:** hovering keeps the HUD up (`pointerenter`). On touch `pointerleave` fires right after each tap, so the HUD hides on the idle timer even mid-use; a tap brings it back.
9. **P · all:** 10 px bar numbers on the timeline.

### Playfield panel (sidebar)

10. **B · PP:** the panel itself fits, but it squeezes the player behind it (finding 2).
11. **A · all:** sliders have `touch-action: none` on the whole row, label included (`SliderField.vue:145`, `RangeSliderField.vue:162`). In this scrolling panel a swipe that starts on a slider moves the slider instead of scrolling.
12. **A · all:** tabs are 30 px tall, the per-setting reset buttons 30 px, Save current look and Copy look 32 px.
13. **P · all:** dropping a look or stage file is drag-and-drop only, but the Import… menu items cover it.

### Playback options

14. **A · all · `04-playback-options`:** 22 of 23 controls are under 44 px (PP):
    - the From and To fields 40;
    - their − and + buttons 28;
    - Looping and Clear 36;
    - the reset buttons 30.
15. **P · all:** Shift+arrow and PageUp/PageDown on the sliders (coarse steps) have no touch equivalent; dragging covers them.

### Song picker

16. **U · PP · `11-picker`, `12-picker-song`:** the second column is off the right edge:
    - the song's setups (Full song, the bookmarks), its sort headers, and Load, half cut;
    - the list's last column (Last) is cut too.

    On a phone in portrait you can't pick a bookmark.

17. **B · TP · `11-picker`:** the details column is squeezed to one word per line.
18. **P · all:** a double-tap loads, but double-tap is unreliable on touch; the Load button covers it. Full titles are only in hover titles.

### Overview strip

19. **A · TL, PL · `06-overview-strip`:** one finger selects bars, so the strip can't be panned by touch:
    - the wheel pans and Ctrl+wheel zooms;
    - pinch zooms but doesn't pan.

    Follow and tap-to-seek move it.

20. **A · all:** lane rows are 22 px tall, the zoom slider 16 px, the chips 28 px, lane labels 11 px. Full bookmark names are only in hover titles.

### Loop editor

21. **B · PP, TP · `14-loop-editor` (and `06-overview-strip` on PP, TP):** the roll is a tall, narrow column (about 60 px wide on PP, 200 on TP) with the editor's panel over it:
    - the 16-bar and 8-bar chips are covered;
    - the Right hand and Left hand checkboxes sit under the title;
    - Play from bar is cut off at the right edge.

    PL lays out, but Edit in bookmark manager is cut at the bottom.

22. **U · all:** the editor has no pause.
    - Play from bar only starts, and Space is the only way to pause or stop.
    - On touch you have to close the editor to stop.
23. **A · all:** the bookmark ends' resize grips are about 16 × 26 px; the From and To fields cover it.
24. **B? · all · `14-loop-editor`:** the editor is drawn over the live playfield, and its content crosses the zone at every size: 3, 21, 9 and 6 items. Open question, below: is the editor a full page, which the zone doesn't apply to?

### Home and Welcome

25. **B · PP, PL · `15-home`, `16-welcome-first-run`:** Home is drawn over the player with the app-menu column on top of it.
    - **PP:** the cards run under the app-menu icons. The icons, Resume and Choose another overlap the week and calendar cards; several are covered (tap test: 11 controls).
    - **PL:** text overlaps text. The Listen card's play buttons and All playlists are below the bottom edge, unreachable.
26. **P · all:** the highlight rotator pauses on hover only.
27. **?** Home and Welcome aren't on the page shell (no ×). Its content lies over the paused playfield and crosses the zone at every size. Open question, below.

### Library

28. **U · PP · `17-library`, `18-library-details`:** the three columns don't fit.
    - The song list is squeezed out between Filters and Details.
    - Search, Upload MIDI, Export, Import and every song row are off-screen: 56 controls.
    - The Filters column and the Details panel cover what's left (tap test).
    - The tabs' Playlists sits under the page's ×.

    You can't pick a song from the Library on a phone in portrait.

29. **B · PL:** the page's × covers Import.
30. **B · TP:**
    - the × covers Export, and Import is pushed off the right edge;
    - the list's headers overlap (Title and Composer under Length);
    - one row is covered by the next.
31. **A · all:**
    - 28 of 31 controls (PP) to 55 of 61 (TL) are under 44 px: source and tag filters, rows, headers;
    - double-tap to play (the Play button covers it);
    - full titles and file names are only in hover titles.

### Bookmark manager

32. **U · PP · `19-bookmarks`, `20-bookmark-edit`:** the same three columns. The bookmark list is squeezed out: search and every row are unreachable, so no bookmark can be chosen. The × covers the Playlists tab.
33. **A · all:** filter rows and fields under 44 px. PL, TL and TP lay out.

### Playlists

34. **U · PP · `22-playlists`, `23-playlist-open`:**
    - New playlist and Import are off the right edge;
    - the Add songs column overlaps the playlist's column, so Play, Shuffle, Repeat and Look are covered by the song list (tap test: Play can't be tapped);
    - each row's Look and Remove are off-screen.

    A playlist can't be started.

35. **U · PL:** each row's Look and Remove are off the right edge.
36. **U · all:**
    - Reordering is HTML5 drag-and-drop (`PlaylistsView.vue:795`), with the hint "Drag to reorder". Touch browsers don't drag these reliably. The other way is Alt+↑/↓, so there's no touch way.
    - Enter plays from the selected row; Play only starts from the top.
37. **A · all:** the row's Remove is 32 px.

### Listening mode

38. **U · all:** keyboard only:
    - the listening tempo (−, +, 0; the HUD only shows it);
    - seek ±5 s (Shift+←/→; tapping the timeline seeks to a bar, except in Hidden mode);
    - cycling the HUD's mode (D; otherwise only in Settings → Appearance).
39. **A · all · `24-listening`:** the HUD's toggles (shuffle, repeat) and menu items are under 44 px. On PP the mode couldn't be reached at all (finding 34).

### Review hands

40. **U · PP · `26-review-hands`:**
    - Save, Compare with and Zoom in are off the right edge, and Reset to detected, Clear flips and Zoom out are cut;
    - the roll is squeezed to a sliver beside the voices column.

    A flip can't be saved on a phone in portrait.

41. **A · all:** no pinch zoom (in the spec). The wheel zooms, a drag pans, and the zoom buttons are 28 px.
42. **P · all:** the advanced split settings' help is only in hover titles.

### Stats

43. **U · PP · `27-stats`:** Export CSV is off the right edge.
44. **A · all:** chart values show on hover only. On touch `pointerleave` hides them at once, and two charts have no focus handler either. Every card's Show as table covers it.
45. **P · TL, TP:** 16 kinds of text under 12 px (chart axes, weekday letters).

### Settings

46. **U · PP · `28-settings` … `35-settings-about`:** the window is wider than the screen.
    - Its × is off the right edge on every tab but About (x 427–680 on a 412 px screen), so Settings can't be closed, and a phone has no Esc.
    - Reset all is cut.
    - The content column is cut at the right: slider values, colour swatches.
    - On Profiles, the colours, Rename and Delete are unreachable (14 controls), so a profile can't be deleted.
47. **U · PL:** the footer's Open playfield panel is below the bottom edge on every tab.
48. **A · all:**
    - A shortcut chip's remove × shows only on hover or focus, and is 18 px.
    - The add + is 30 px, a tag's × 22 px.
    - Recording a key needs a keyboard by nature.
49. **P · all:** "Esc always closes" and why Delete is disabled ("The last profile can't be deleted") are only in hover titles.

### Dialogs

50. **— · PL, TL, TP · `21-dialog-discard-duplicate`, `29-dialog-profile-delete`:** both lay out, with their two buttons reachable.
51. **U · PP:** neither can be reached (findings 32 and 46).

### Shortcuts sheet

52. **P · all · `13-shortcuts-sheet`:** it lays out at every size. Descriptions are only in hover titles. It has little use without a keyboard.

## The page shell (decision 133)

- **The × sits in the same spot on every page** at a given size: x 314, 817, 1174 and 702 at y 50 for PP, PL, TL and TP. The one exception is Settings on PP, finding 46.
- **Home and Welcome have no ×** (finding 27).
- **Esc closes every page,** and every page also has a visible × (no Esc-only dismissal).
- **Right-click:** none anywhere.

## Today against the earlier mockups

The mockups predate the Playfield panel's tabs, quality levels, playlists and listening mode; they also predate the overview strip, loop editor, Review hands, Stats and Home's cards. Those have no phone or tablet design.

- **Phone portrait player** (`QGPhonePortrait`):
  - **The mockup:**
    - a top bar: back, song, "bar 41 of 102 · 88 bpm", a ⋯ menu;
    - a full-width timeline;
    - one row of large controls: previous, loop, a big play or pause, and L and R hand toggles;
    - a keyboard fitted to the song's range ("G2–C8 · fit to song") with larger keys;
    - nothing else over the highway.
  - **Today:** the desktop HUD scaled down: a title column at the left with a nine-icon app-menu column under it, tempo and time at the right with the transport-toggle column, and all 88 keys (white keys about 8 px wide).
- **Phone library** (`QGPhoneLibrary`):
  - **The mockup:** a single list with search, filter chips (All, Recent, Uploaded, Tags), rows with a ⋯ menu, an Add button, a mini-player, and a bottom tab bar (Home, Library, Playlists, Settings).
  - **Today:** the desktop page's three columns (filters, list, details) under the Library, Bookmarks and Playlists tabs. No bottom navigation or mini-player.
- **Phone landscape player** (`QGPhoneLandscape`):
  - **The mockup:** one top strip (back, title, timeline, transport, loop, L, R, ⋯) and a clear playfield.
  - **Today:** the desktop columns, running off the bottom (finding 1) and through the zone (finding 3).
- **Quick controls** (`QGPhoneQuick`):
  - **The mockup:** a full page:
    - Tempo;
    - Hands L and R ("tap to mute · hold to solo");
    - Loop, Keyboard range (Full 88, Fit song), Look, Count-in, Metronome;
    - buttons for Bookmarks, Playfield and Settings.
  - **Today:** the nearest is Playback options, a docked panel (tempo, loop, pre-roll, metronome) over the player. Hands, keyboard range and look are elsewhere (the Playfield panel, bookmarks).
- **Tablet player** (`QGTabletPlayer`):
  - **The mockup:** close to today's placement, with larger, carded targets:
    - a floating tool rail at the left (look, playfield, bookmarks, settings);
    - a transport card at the right (bpm, a big pause, previous and next, loop, tempo, L and R);
    - the toast in the top band ("Look applied · Undo").
  - **Today:** the same sides, but bare small icons, no L and R, and no cards.
- **Tablet library** (`QGTabletLibrary`):
  - **The mockup:** a left navigation rail (Home, Library, Playlists, Stats, Settings), two columns (list, then details with big Play, Bookmarks, Loop editor, Review hands, Edit details), and a mini-player.
  - **Today:** three columns, top tabs, no rail and no mini-player.
- **Touch targets:** the mockups use 44–48 px buttons throughout. Today the median control's smaller side is 32 px (PP) or 34 px (TL), and about 80 % are under 44.

## Open questions for the designs

1. **Home and Welcome:** are they full pages (the page shell, × and all, and outside the zone rule as not practising), or the paused player with cards over it? Today they're the latter, with the app menu over them.
2. **The loop editor and the overview strip on narrow screens:** today the strip falls back to the editor below some width. Should the phone have a strip at all? Should the editor be a full page that replaces the playfield (so the zone doesn't apply)?
3. **Bottom navigation (the phone mockups) or today's top tabs and the HUD's app menu?** That choice decides most of the phone pages.
4. **The keyboard on a phone portrait:** all 88 keys (today) or fitted to the song (the mockup)? Not a touch control, but it decides how much of the screen the zone takes.

## Appendix: the numbers by state

Each cell:

- **✗:** a step's tap failed.
- **N cut:** controls covered or cut off with no way to scroll to them.
- **N zone:** UI items crossing the protected zone.
- **a/b small:** of the b reachable controls, a are under 44 px.
- **edge:** something is cut by the screen's edge.
- **N tiny text:** kinds of text under 12 px.

`25-listening-menu` fails at every size because of the audit script: the menu is a `<nav>`, not a button, so it isn't a finding. The `hand-note` items "covered by the canvas" on Review hands are the roll's keyboard-focus stand-ins, also not a finding.

| State                       | Phone portrait                          | Phone landscape                          | Tablet landscape                  | Tablet portrait                           |
| --------------------------- | --------------------------------------- | ---------------------------------------- | --------------------------------- | ----------------------------------------- |
| 01-player-paused            | 7 zone, 17/21 small, 2 tiny text        | 6 cut, 18 zone, 11/15 small, 2 tiny text | 1 zone, 17/21 small, 2 tiny text  | 1 zone, 17/21 small, 2 tiny text          |
| 02-player-playing           | 2/2 small, 2 tiny text                  | 1 zone, 2/2 small, 2 tiny text           | 2/2 small, 2 tiny text            | 2/2 small, 2 tiny text                    |
| 03-profile-menu             | 19 cut, 3/4 small, 2 tiny text          | 2 cut, 24 zone, 17/22 small              | 3 zone, 19/24 small, 2 tiny text  | 19/24 small, 2 tiny text                  |
| 04-playback-options         | 19 cut, 22/23 small, 2 tiny text        | 6 cut, 23 zone, 23/28 small, 2 tiny text | 3 zone, 38/43 small, 2 tiny text  | 38/43 small, 2 tiny text                  |
| 05-toast                    | 7 zone, 19/23 small, 2 tiny text        | 2 cut, 22 zone, 17/21 small              | 1 zone, 19/23 small, 2 tiny text  | 1 zone, 19/23 small, 2 tiny text          |
| 06-overview-strip           | ✗ 5 cut, 2 zone, 3/4 small, 1 tiny text | 6 cut, 19 zone, 16/20 small, 5 tiny text | 2 zone, 23/27 small, 6 tiny text  | ✗ 1 cut, 5 zone, 10/11 small, 1 tiny text |
| 07-sidebar-stage            | 19 cut, 22/25 small, 2 tiny text        | 7 cut, 24 zone, 19/26 small              | 3 zone, 35/42 small, 2 tiny text  | 51/58 small, 2 tiny text                  |
| 08-sidebar-look             | 19 cut, 8/19 small, 2 tiny text         | 7 cut, 24 zone, 17/27 small              | 3 zone, 24/39 small, 2 tiny text  | 24/39 small, 2 tiny text                  |
| 09-sidebar-device           | 19 cut, 31/32 small, 2 tiny text        | 7 cut, 24 zone, 22/27 small              | 3 zone, 45/50 small, 2 tiny text  | 52/57 small, 2 tiny text                  |
| 10-sidebar-look-list        | 15/15 small                             | 6/6 small                                | 15/15 small                       | 15/15 small                               |
| 11-picker                   | 9 cut, 7/22 small                       | 11/22 small, 7 tiny text                 | 11/29 small, 7 tiny text          | 11/38 small, 1 tiny text                  |
| 12-picker-song              | 9 cut, 7/22 small                       | 11/22 small, 7 tiny text                 | 11/29 small, 7 tiny text          | 11/38 small, 1 tiny text                  |
| 13-shortcuts-sheet          | 1/2 small                               | 1/2 small                                | 1/2 small                         | 1/2 small                                 |
| 14-loop-editor              | 5 cut, 3 zone, 6/7 small, 1 tiny text   | 1 cut, 21 zone, 13/14 small, 1 tiny text | 9 zone, 14/15 small, 1 tiny text  | 1 cut, 6 zone, 13/14 small, 1 tiny text   |
| 15-home                     | 11 cut, 23 zone, 9/9 small, 5 tiny text | 7 cut, 37 zone, 11/13 small, 5 tiny text | 30 zone, 18/20 small, 5 tiny text | 19 zone, 18/20 small, 5 tiny text         |
| 16-welcome-first-run        | 9 cut, 7 zone, 3/4 small, 5 tiny text   | 3 cut, 25 zone, 8/10 small, 5 tiny text  | 12 zone, 11/13 small, 5 tiny text | 5 zone, 11/13 small, 5 tiny text          |
| 17-library                  | 57 cut, 28/31 small                     | 1 cut, 22/28 small                       | 55/61 small                       | 5 cut, 63/69 small                        |
| 18-library-details          | ✗ 57 cut, 28/31 small                   | 1 cut, 22/28 small                       | 55/61 small                       | 5 cut, 63/69 small                        |
| 19-bookmarks                | 8 cut, 15/18 small                      | 11/19 small                              | 27/35 small                       | 34/42 small                               |
| 20-bookmark-edit            | ✗ 8 cut, 15/18 small                    | 11/19 small                              | 27/35 small                       | 34/42 small                               |
| 21-dialog-discard-duplicate | ✗ 8 cut, 15/18 small                    | 0/2 small                                | 0/2 small                         | 0/2 small                                 |
| 22-playlists                | 18 cut, 2/5 small                       | 6 cut, 12/19 small                       | 27/34 small                       | 34/41 small                               |
| 23-playlist-open            | 18 cut, 2/5 small                       | 6 cut, 12/19 small                       | 27/34 small                       | 34/41 small                               |
| 24-listening                | ✗ 18 cut, 2/5 small                     | 8/11 small                               | 8/11 small                        | 8/11 small                                |
| 26-review-hands             | 6 cut, 4/5 small                        | 1 cut, 6/9 small                         | 1 cut, 8/11 small                 | 1 cut, 8/11 small                         |
| 27-stats                    | 1 cut, 9/10 small, 6 tiny text          | 7/9 small                                | 10/12 small, 16 tiny text         | 10/12 small, 16 tiny text                 |
| 28-settings                 | 2 cut, 13/13 small                      | 1 cut, 11/13 small                       | 20/22 small                       | 20/22 small                               |
| 29-dialog-profile-delete    | ✗ 14 cut, 12/12 small                   | 0/2 small                                | 0/2 small                         | 0/2 small                                 |
| 30-settings-audio           | 2 cut, 13/13 small                      | 1 cut, 13/15 small                       | 35/37 small                       | 40/42 small                               |
| 31-settings-appearance      | 2 cut, 14/14 small                      | 1 cut, 15/17 small                       | 25/27 small                       | 37/39 small                               |
| 32-settings-library         | 2 cut, 9/12 small                       | 1 cut, 13/15 small                       | 15/20 small                       | 15/20 small                               |
| 33-settings-shortcuts       | 2 cut, 15/15 small                      | 1 cut, 14/16 small                       | 39/41 small                       | 66/68 small                               |
| 34-settings-profiles        | 14 cut, 12/12 small                     | 1 cut, 22/24 small                       | 24/26 small                       | 24/26 small                               |
| 35-settings-about           | 1 cut, 9/9 small                        | 1 cut, 8/9 small                         | 9/10 small                        | 9/10 small                                |

## Round 6 (2026-12-13): the audit again, across the range

`e2e/touchAudit.spec.ts` (the round 1 script, committed as an e2e spec, tag `@range`) ran at all eleven range projects: 35 states × 11 sizes, touch emulated, silent. `node scripts/touch-audit-matrix.mjs` prints the matrix (below). Its "small" counts a control by its own box; the sweep (`touchSweep.spec.ts`) counts enlarged hit areas and is the one that must pass.

Round 1's 52 findings, one by one (F fixed, C changed by design, O open):

| #   | Round 1                                                           | Now   | How, or why it's still open                                                                                                                                                                  |
| --- | ----------------------------------------------------------------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | U · PL: the app menu's and transport's lower items off the bottom | F     | the two drawers (phase 1); nothing cut in `01` at any sideways size                                                                                                                          |
| 2   | U · PP: a docked panel squeezes the player to 30 px               | F     | panels open over the player and pause it (decision 139); upright a bottom sheet (phase 2)                                                                                                    |
| 3   | B · PP, PL: the HUD crosses the zone                              | F / O | the top band and drawers (decision 139); **open at 320 high in 4/4:** bar:beat crosses by 10 px (`01` at 667×320, 640×320; the proposal below)                                               |
| 4   | B · PP, TP: the overview toggle silently opens the editor         | C     | on a phone the tools drawer's Overview opens the loop editor, named so; never the strip on a phone now (it reached the zone at 930×430, fixed this round)                                    |
| 5   | A · names on hover only (app menu, toggles)                       | F / C | the drawers name every item (phones); on a tablet upright the hover names are off and the icons stand alone, as on the board                                                                 |
| 6   | A · the custom-setup hint only in a hover title                   | O     | still a hover title; the line itself shows the setup isn't a bookmark, and the tools drawer has Save as bookmark beside it. Roadmap (polish)                                                 |
| 7   | A · the HUD's sizes under 44                                      | F     | 44 (48 on a tablet upright): menu items, toggles, overview, the timeline's tap area                                                                                                          |
| 8   | A · hover keeps the HUD up; touch lets it hide                    | F / O | phones: the drawers replace the menu and stay open until closed. Tablets: hover still holds the HUD and a tap brings it back, as round 1 said. Roadmap if it bothers on the Tab S4           |
| 9   | P · 10 px bar numbers                                             | O     | still 10 px; they're a guide on the timeline, not text to read. Roadmap if it matters on a phone                                                                                             |
| 10  | B · PP: the panel squeezes the player                             | F     | as 2                                                                                                                                                                                         |
| 11  | A · sliders capture swipes, label included                        | F     | only the 44 px track row has `touch-action: none` now; the label and the panel scroll                                                                                                        |
| 12  | A · panel tabs, resets, buttons 30–32 px                          | F     | the sweep passes at every size                                                                                                                                                               |
| 13  | P · drop a look file is drag only                                 | C     | Import… covers it, as round 1 said                                                                                                                                                           |
| 14  | A · 22 of 23 Playback controls under 44                           | F     | the sweep passes                                                                                                                                                                             |
| 15  | P · coarse slider steps keyboard only                             | C     | roadmap idea (the keyboard-only table)                                                                                                                                                       |
| 16  | U · PP: the picker's second column off the edge                   | F     | phase 4: three steps upright                                                                                                                                                                 |
| 17  | B · TP: the picker's details squeezed                             | F     | tablet upright uses the one-column picker, wider (this round)                                                                                                                                |
| 18  | P · double-tap loads; titles on hover                             | C     | Load covers it; titles wrap or ellipsize, the row's details show them in full                                                                                                                |
| 19  | A · TL, PL: one finger selects bars in the strip                  | C     | no strip on a phone; on a tablet sideways it's as on desktop (pinch zooms, follow and tap move it). Open for tablets, roadmap                                                                |
| 20  | A · strip lanes and chips small                                   | F     | on one column the lane chips have a 44 px hit area (drawn thin)                                                                                                                              |
| 21  | B · PP, TP: the loop editor squeezed                              | F     | phase 4: the editor on a phone; tablet upright one column                                                                                                                                    |
| 22  | U · the editor has no pause                                       | F     | Play from bar N is Pause while playing (round 5)                                                                                                                                             |
| 23  | A · resize grips 16 × 26                                          | F     | 44 px hit areas; From and To have − +                                                                                                                                                        |
| 24  | B? · the editor crosses the zone                                  | C     | the editor is a full page (decision 106); the zone applies to the player only                                                                                                                |
| 25  | B · PP, PL: Home under the app menu                               | F     | phase 3: Home in one column on a phone, ☰ at the top; a swipe scrolls to the Listen card (test, this round). The audit's "partly off" there is its scroll check missing the page's scroller |
| 26  | P · the highlight rotator pauses on hover only                    | O     | it also pauses on focus; on touch it rotates. Small; roadmap if asked                                                                                                                        |
| 27  | ? · Home and Welcome not on the shell                             | C     | answered in round 2: over the paused, blurred scene (decision 93), not practising, so the zone doesn't apply                                                                                 |
| 28  | U · PP: the Library's three columns                               | F     | phase 3, one column; at 320 high the list now scrolls with its filters (this round)                                                                                                          |
| 29  | B · PL: × covers Import                                           | F     | phase 3 (the actions row)                                                                                                                                                                    |
| 30  | B · TP: the Library's headers overlap, × covers Export            | F     | tablet upright uses the one-column Library (this round)                                                                                                                                      |
| 31  | A · Library controls small, double-tap, hover titles              | F     | the sweep passes; Play covers double-tap                                                                                                                                                     |
| 32  | U · PP: the bookmark list squeezed out                            | F     | phase 3, list then edit                                                                                                                                                                      |
| 33  | A · bookmark filters small                                        | F     | the sweep passes                                                                                                                                                                             |
| 34  | U · PP: Playlists overlap, Play covered                           | F     | phase 3; at 360×550 the columns scroll (this round)                                                                                                                                          |
| 35  | U · PL: row Look and Remove off the edge                          | F     | phase 3, the row sheet (round 5)                                                                                                                                                             |
| 36  | U · reorder drag only; play from a row Enter only                 | F     | ↑ ↓ buttons on each row; the row sheet's Play from here                                                                                                                                      |
| 37  | A · row Remove 32 px                                              | F     | the sweep passes                                                                                                                                                                             |
| 38  | U · listening tempo, seek ±5 s, HUD mode keyboard only            | C     | roadmap ideas, with why (the keyboard-only table)                                                                                                                                            |
| 39  | A · listening toggles and menu small                              | F     | the sweep passes; sideways the menu is icons and the song's lines start beside it (this round: they overlapped at 320–340 high)                                                              |
| 40  | U · PP: Review hands' Save off the edge                           | F     | phase 4                                                                                                                                                                                      |
| 41  | A · no pinch; zoom buttons 28                                     | F     | two-finger pinch (round 5), zoom − + 44 px; upright the roll scrolls into view and pinches (test, this round)                                                                                |
| 42  | P · split help in hover titles                                    | O     | still titles; the advanced settings are behind a disclosure and rarely used. Roadmap                                                                                                         |
| 43  | U · PP: Export CSV off the edge                                   | F     | phase 3                                                                                                                                                                                      |
| 44  | A · chart values on hover only                                    | F     | this round: a tap keeps the value until the next tap (a finger's pointerleave no longer hides it)                                                                                            |
| 45  | P · TL, TP: text under 12 px on charts                            | O     | chart axes stay small; Show as table has the values. Roadmap                                                                                                                                 |
| 46  | U · PP: Settings wider than the screen                            | F     | phase 3, one column                                                                                                                                                                          |
| 47  | U · PL: the footer's Open playfield panel off the bottom          | F     | phase 3                                                                                                                                                                                      |
| 48  | A · shortcut chip × on hover, 18 px; + 30; tag × 22               | F     | this round: on touch the × is always shown beside its chip, 44 px; + and tag × have 44 px hit areas. Recording a key still needs a keyboard, by nature                                       |
| 49  | P · hover-only explanations                                       | O     | still titles ("Esc always closes", why Delete is off). Roadmap                                                                                                                               |
| 50  | — · dialogs lay out                                               | —     | still so; `21` and `29` pass at every size                                                                                                                                                   |
| 51  | U · PP: dialogs unreachable                                       | F     | phase 3                                                                                                                                                                                      |
| 52  | P · the shortcuts sheet on touch                                  | C     | a phone has no shortcuts button (n/a in the matrix); Settings → Shortcuts has the list                                                                                                       |

In all: 34 fixed (one of them also changed), 9 changed by design, 6 still open (polish, each with a reason above), 2 fixed on phones and open in part (3 at 320 high in 4/4; 8 on tablets), and 1 that was never a problem (50).

### The matrix, round 6

One column per range project (upright 360×640 to 430×740, sideways 667×320 to 930×430, a tablet upright, and `range-safari`: 844×390 with emulated insets). A cell: ✗ a step failed; N cut, controls covered or off-screen with no way to scroll to them; N zone, UI crossing the protected zone; a/b small, by their own box (the sweep, which counts hit areas, passes at every size); n/a, the state doesn't exist there by design.

Read the matrix with three things in mind:

- Under an open panel (`03`, `04`, `05`, `07`–`09`), the "cut" items are the HUD behind its scrim, and "zone" is the panel itself. Both are by design: panels open over the player and pause it (decision 139).
- Home, Welcome and the loop editor (`14`–`16`) aren't practising, so the zone rule doesn't apply to them (decisions 93 and 106).
- `01` at 667×320 (and 640×320, not in the range projects) is the one open zone crossing: bar:beat in 4/4 (the proposal in the report).

Every state was run again after its last change. The first full run also found the listening HUD's overlap sideways, the strip reaching the zone at 930×430, the shortcut chip's hover-only ×, and the "bar N of M" line's box stretched over the zone's edge at 750–860 px; all fixed.

| State                       | range-360x640              | range-375x553              | range-390x664              | range-412x780              | range-430x740              | range-667x320              | range-750x340              | range-800x1280               | range-860x360              | range-930x430              | range-safari               |
| --------------------------- | -------------------------- | -------------------------- | -------------------------- | -------------------------- | -------------------------- | -------------------------- | -------------------------- | ---------------------------- | -------------------------- | -------------------------- | -------------------------- |
| 01-player-paused            | 1/8 small                  | 1/8 small                  | 1/8 small                  | 1/8 small                  | 1/8 small                  | 1 zone, 1/8 small          | 1/8 small                  | 1/21 small                   | 1/8 small                  | 1/8 small                  | 1/8 small                  |
| 02-player-playing           | 1/8 small                  | 1/8 small                  | 1/8 small                  | 1/8 small                  | 1/8 small                  | 4 cut, 1 zone, 1/4 small   | 1/8 small                  | 1/2 small                    | 1/8 small                  | 4 cut, 1/4 small           | 1/8 small                  |
| 03-profile-menu             | 8 cut, 1 zone, 2/3 small   | 8 cut, 1 zone, 2/3 small   | 8 cut, 1 zone, 2/3 small   | 8 cut, 1 zone, 2/3 small   | 8 cut, 1 zone, 2/3 small   | 8 cut, 6 zone, 2/3 small   | 8 cut, 4 zone, 2/3 small   | 21 cut, 1 zone, 2/3 small    | 8 cut, 4 zone, 2/3 small   | 8 cut, 3 zone, 2/3 small   | 8 cut, 3 zone, 2/3 small   |
| 04-playback-options         | 8 cut, 16 zone, 3/11 small | 8 cut, 12 zone, 3/8 small  | 8 cut, 17 zone, 3/11 small | 8 cut, 19 zone, 3/13 small | 8 cut, 19 zone, 3/13 small | 8 cut, 11 zone, 3/5 small  | 8 cut, 10 zone, 3/5 small  | 21 cut, 19 zone, 5/22 small  | 8 cut, 10 zone, 3/5 small  | 8 cut, 14 zone, 3/11 small | 8 cut, 14 zone, 3/8 small  |
| 05-toast                    | 8 cut, 2/11 small          | 8 cut, 2 zone, 2/11 small  | 8 cut, 2/11 small          | 8 cut, 2/11 small          | 8 cut, 2/11 small          | 7 cut, 13 zone, 3/12 small | 6 cut, 12 zone, 3/13 small | 3/23 small                   | 6 cut, 12 zone, 3/13 small | 6 cut, 10 zone, 3/13 small | 6 cut, 11 zone, 3/13 small |
| 06-overview-strip           | n/a                        | n/a                        | n/a                        | n/a                        | n/a                        | n/a                        | n/a                        | n/a                          | n/a                        | n/a                        | n/a                        |
| 07-sidebar-stage            | 8 cut, 17 zone, 2/11 small | 8 cut, 14 zone, 1/10 small | 8 cut, 17 zone, 3/12 small | 8 cut, 21 zone, 5/14 small | 8 cut, 18 zone, 4/13 small | 8 cut, 15 zone, 0/9 small  | 8 cut, 16 zone, 0/9 small  | 21 cut, 31 zone, 19/28 small | 8 cut, 17 zone, 1/10 small | 8 cut, 15 zone, 3/12 small | 8 cut, 17 zone, 1/10 small |
| 08-sidebar-look             | 8 cut, 17 zone, 0/11 small | 8 cut, 14 zone, 0/10 small | 8 cut, 17 zone, 0/12 small | 8 cut, 21 zone, 0/13 small | 8 cut, 19 zone, 0/13 small | 8 cut, 16 zone, 0/9 small  | 8 cut, 16 zone, 0/9 small  | 21 cut, 15 zone, 0/18 small  | 8 cut, 16 zone, 0/10 small | 8 cut, 16 zone, 0/11 small | 8 cut, 18 zone, 0/11 small |
| 09-sidebar-device           | 8 cut, 16 zone, 2/12 small | 11 cut, 15 zone, 1/8 small | 8 cut, 17 zone, 2/13 small | 8 cut, 23 zone, 3/14 small | 8 cut, 23 zone, 3/14 small | 8 cut, 19 zone, 1/8 small  | 8 cut, 17 zone, 1/8 small  | 21 cut, 28 zone, 12/36 small | 8 cut, 18 zone, 1/8 small  | 9 cut, 15 zone, 2/12 small | 8 cut, 18 zone, 2/12 small |
| 10-sidebar-look-list        | 9 zone, 0/8 small          | 7 zone, 0/8 small          | 9 zone, 0/9 small          | 8 zone, 0/10 small         | 8 zone, 0/9 small          | 7 zone, 0/4 small          | 8 zone, 0/4 small          | 13 zone, 0/15 small          | 7 zone, 0/4 small          | 6 zone, 0/5 small          | 5 zone, 0/4 small          |
| 11-picker                   | 3/13 small                 | 3/11 small                 | 3/13 small                 | 3/15 small                 | 3/14 small                 | 3/15 small                 | 3/15 small                 | 3/32 small                   | 3/15 small                 | 3/18 small                 | 3/17 small                 |
| 12-picker-song              | 1/10 small                 | 1/10 small                 | 1/10 small                 | 1/10 small                 | 1/10 small                 | 3/15 small                 | 3/15 small                 | 3/32 small                   | 3/15 small                 | 3/18 small                 | 3/17 small                 |
| 13-shortcuts-sheet          | n/a                        | n/a                        | n/a                        | n/a                        | n/a                        | n/a                        | n/a                        | 0/2 small                    | n/a                        | n/a                        | n/a                        |
| 14-loop-editor              | 17 zone, 3/18 small        | 14 zone, 3/18 small        | 18 zone, 3/18 small        | 18 zone, 3/18 small        | 18 zone, 3/18 small        | 18 zone, 3/18 small        | 18 zone, 3/18 small        | 18 zone, 3/18 small          | 18 zone, 3/18 small        | 18 zone, 3/18 small        | 18 zone, 3/18 small        |
| 15-home                     | 14 zone, 2/6 small         | 7 zone, 2/5 small          | 16 zone, 3/7 small         | 3 cut, 19 zone, 4/5 small  | 18 zone, 4/8 small         | 8 zone, 1/4 small          | 8 zone, 1/4 small          | 18 zone, 7/20 small          | 8 zone, 1/4 small          | 11 zone, 2/5 small         | 3 cut, 8 zone, 1/1 small   |
| 16-welcome-first-run        | 11 zone, 2/6 small         | 13 zone, 2/6 small         | 10 zone, 2/6 small         | 9 zone, 2/6 small          | 9 zone, 2/6 small          | 7 zone, 2/5 small          | 9 zone, 2/5 small          | 4 zone, 2/13 small           | 9 zone, 2/5 small          | 9 zone, 2/5 small          | 9 zone, 2/5 small          |
| 17-library                  | 6/19 small                 | 6/19 small                 | 6/21 small                 | 6/23 small                 | 6/23 small                 | 4/14 small                 | 4/14 small                 | 6/31 small                   | 4/14 small                 | 4/16 small                 | 4/14 small                 |
| 18-library-details          | 4/17 small                 | 4/15 small                 | 4/17 small                 | 4/19 small                 | 4/19 small                 | 4/11 small                 | 4/11 small                 | 4/21 small                   | 4/14 small                 | 4/15 small                 | 4/14 small                 |
| 19-bookmarks                | 4/10 small                 | 4/10 small                 | 4/10 small                 | 4/10 small                 | 4/10 small                 | 4/9 small                  | 4/9 small                  | 4/10 small                   | 4/9 small                  | 4/10 small                 | 4/9 small                  |
| 20-bookmark-edit            | 6/18 small                 | 5/16 small                 | 6/18 small                 | 6/26 small                 | 6/26 small                 | 3/11 small                 | 3/11 small                 | 7/35 small                   | 3/11 small                 | 3/12 small                 | 3/12 small                 |
| 21-dialog-discard-duplicate | 0/2 small                  | 0/2 small                  | 0/2 small                  | 0/2 small                  | 0/2 small                  | 0/2 small                  | 0/2 small                  | 0/2 small                    | 0/2 small                  | 0/2 small                  | 0/2 small                  |
| 22-playlists                | 3/8 small                  | 3/8 small                  | 3/8 small                  | 3/8 small                  | 3/8 small                  | 3/8 small                  | 3/8 small                  | 3/8 small                    | 3/8 small                  | 3/8 small                  | 3/8 small                  |
| 23-playlist-open            | 5/18 small                 | 5/15 small                 | 5/21 small                 | 5/22 small                 | 5/22 small                 | 5/12 small                 | 5/12 small                 | 5/22 small                   | 5/12 small                 | 5/18 small                 | 5/15 small                 |
| 24-listening                | 5/11 small                 | 5/11 small                 | 5/11 small                 | 5/11 small                 | 5/11 small                 | 3/11 small                 | 3/11 small                 | 3/6 small                    | 3/11 small                 | 3/11 small                 | 3/6 small                  |
| 25-listening-menu           | 5/11 small                 | 5/11 small                 | 5/11 small                 | 5/11 small                 | 5/11 small                 | 3/11 small                 | 3/11 small                 | 5/11 small                   | ✗, 1/8 small               | 3/11 small                 | 3/11 small                 |
| 26-review-hands             | 0/9 small                  | 0/7 small                  | 0/9 small                  | 0/9 small                  | 0/9 small                  | 1 cut, 0/8 small           | 1 cut, 0/8 small           | 1 cut, 0/9 small             | 1 cut, 0/8 small           | 1 cut, 0/9 small           | 1 cut, 0/9 small           |
| 27-stats                    | 2/9 small                  | 2/9 small                  | 3/10 small                 | 3/10 small                 | ✗, 1/8 small               | 1/8 small                  | 1/8 small                  | 4/12 small                   | 1/8 small                  | 1/8 small                  | 1/8 small                  |
| 28-settings                 | 0/10 small                 | 0/10 small                 | 0/11 small                 | 0/11 small                 | 0/11 small                 | 0/6 small                  | 0/6 small                  | 0/11 small                   | 0/6 small                  | 0/8 small                  | 0/7 small                  |
| 29-dialog-profile-delete    | 0/2 small                  | 0/2 small                  | 0/2 small                  | 0/2 small                  | 0/2 small                  | 0/2 small                  | 0/2 small                  | 0/2 small                    | 0/2 small                  | 0/2 small                  | 0/2 small                  |
| 30-settings-audio           | 3/13 small                 | 2/12 small                 | 3/17 small                 | 3/19 small                 | 3/18 small                 | 1/7 small                  | 1/7 small                  | 6/34 small                   | 3/9 small                  | 3/17 small                 | 3/9 small                  |
| 31-settings-appearance      | 0/15 small                 | 0/14 small                 | 0/15 small                 | 0/17 small                 | 0/16 small                 | 0/11 small                 | 0/11 small                 | 2/27 small                   | 0/14 small                 | 0/15 small                 | 0/15 small                 |
| 32-settings-library         | 1/11 small                 | 1/10 small                 | 1/11 small                 | 1/13 small                 | 1/13 small                 | 1/7 small                  | 1/7 small                  | 1/13 small                   | 1/9 small                  | 1/10 small                 | 1/9 small                  |
| 33-settings-shortcuts       | 1 cut, 6/23 small          | 4/16 small                 | 8/29 small                 | 10/37 small                | 10/37 small                | 2/8 small                  | 3/12 small                 | 13/61 small                  | 3/12 small                 | 4/16 small                 | 4/16 small                 |
| 34-settings-profiles        | 10/18 small                | 10/18 small                | 10/18 small                | 11/19 small                | 11/19 small                | 5/9 small                  | 10/14 small                | 11/19 small                  | 10/14 small                | 10/17 small                | 10/17 small                |
| 35-settings-about           | 1/3 small                  | 1/3 small                  | 1/3 small                  | 1/3 small                  | 1/3 small                  | 1/3 small                  | 1/3 small                  | 1/3 small                    | 1/3 small                  | 1/3 small                  | 1/3 small                  |
