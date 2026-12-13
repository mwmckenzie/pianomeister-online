# Report: `feat/m13-mobile-touch` (milestone 13, Mobile and touch)

## Round 1 (2026-12-13): the spec, the roadmap, and the touch audit

### What was done

- **The spec,** as given: `docs/milestones/m13.md`.
- **The roadmap** (rule 5, this branch's update):
  - the history gains milestone 12's row, with the goal "Starter library: 45 songs, beginner to advanced, with sources and licences", noting that its squash commit kept round 1's title by mistake; also #61, the fix after its deploy;
  - the plan table: milestone 12 done, milestone 13 started;
  - "Starter library: our own arrangements" is out of the planned order and into Ideas, shelved, with a new idea beside it: practice pieces for the library (scales, studies, exercises);
  - "Two-pass sample loading", with the decoding note, is its own planned item, right after this milestone;
  - a new low-priority idea: the deploy runs `npm run check` again on code that passed CI on its PR, which is what failed after #60.
- **New process rule 6** (`CLAUDE.md` and the roadmap): before asking for a merge, update the PR's title and description to cover the whole milestone.
- **The audit:** `docs/milestones/m13-audit.md`, with contact sheets in `docs/design/m13/audit/` (14 JPEGs, 5.7 MB):
  - 35 states at 4 viewports (140 shots), touch emulated and muted;
  - 52 findings grouped by page and ranked;
  - the page shell;
  - a comparison with the six earlier mockups;
  - four open questions for the designs.

  No fixes proposed, as asked.

### Decisions not in the instructions

- **Viewports:** the spec's sizes taken as the whole screen. Pixel ratios assumed: 3.5 for the phone (a 1440 px-wide panel at 412 CSS px) and 2 for the Tab S4. Chrome's own bars take roughly 60–120 px more on the real devices; the audit says so where it matters.
- **Data:** the visual tests' practice history, plus two playlists, so the pages are populated. Quality pinned to Lite, as the functional tests, since layout doesn't depend on the level.
- **Every step taps,** so "can't tap it" is tested, not inferred. The DOM measurements decide reachable, scroll to reach, covered or cut off, with a fixed layer's clipping handled.
- **"Home" and "Welcome":** taken as Home with a history and Welcome on a first run (both `WelcomeView`).
- **The audit script isn't committed** (a docs-only round). It's in `test-results/audit-m13/` (gitignored); I suggest adding it as an e2e project in the first code round, so the same audit can be rerun after each fix.
- **Hover, right-click and keyboard-only features** came from a code review, since screenshots can't show them; each item cites its `file:line`.

### Checks

- **Docs only:** no code changed; `npm run build` ran only to serve the audit.
- **The audit:** 140 of 140 states ran. Two artefacts of the script are named in the appendix (the listening menu tap, and the Review page's focus stand-ins).
- **Prettier:** `docs/roadmap.md` and `docs/milestones/m13.md` pass.

### Known issues and open questions

- **Four questions for the designs** are at the end of the audit:
  1. Home and Welcome as full pages or not;
  2. the loop editor and the overview strip on narrow screens;
  3. bottom navigation or today's tabs and app menu;
  4. the phone keyboard's range.
- **Not tested here:** the real devices, and Safari or WebKit (the iPad's sticky hover after a tap). The audit is Chromium's touch emulation.

### Manual review checklist

- [ ] Look at the phone portrait sheets first: `docs/design/m13/audit/phone-portrait-*.jpg`.
- [ ] Check the headline and the unreachable (U) findings against your phone.
- [ ] Read the mockups beside today: `mockups-phone.jpg`, `mockups-tablet.jpg`.
- [ ] Answer the four open questions before the designs.
- [ ] The roadmap changes and rule 6 read as you wanted.

## Round 2 (2026-12-13): the designs into the spec, the plan, and phase 1 (phone landscape player)

### What was done

- **The spec** (`docs/milestones/m13.md`, "Changes after the start"):
  - the real target sizes (792 × 360 and 360 × 780 on the phone, 1280 × 800 on the tablet);
  - a Design section with a line for each of the 21 boards;
  - the round's decisions;
  - the five phases.
- **The mockups,** committed in `docs/design/m13/mockups/`.
- **Phase 1, the phone landscape player:**
  - **The form factor** (`src/core/layout/formFactorOf.ts`, with tests): from the viewport's size, not the device:
    - **phone landscape:** wider than tall, under 500 px high;
    - **phone portrait:** upright, under 600 px wide;
    - **tablet portrait:** upright, under 900 px wide;
    - **desktop:** anything else.

    `useFormFactor` keeps it on the document root as `data-form`, with `--target-min` (44 px on a phone, 48 on a tablet upright, 0 on the desktop).

  - **Touch sizes** from that token: every control the two panels use takes `max(<desktop size>, var(--target-min))`. These are the icon and text buttons, segmented controls, sliders (the whole row is the target; the thumb grows to 26 px), selects, panel tabs, fields and the loop's − and +. On the desktop nothing changes.
  - **The HUD** (`PlayerView.vue`): today's layout, scaled; bar:beat 40 px, bpm 38 px; the seek bar on top with ⌄; the transport under the bpm.
  - **The round buttons and drawers:**
    - **The buttons:** ☰ under bar:beat and the tools button under the transport (`HudRoundButton`, 44 px).
    - **The drawers:** they open from their edge (`PhoneDrawer`, `PhoneAppDrawer`, `PhoneToolsDrawer`, `DrawerRow`), and don't pause playback.
    - **The tools' Tempo − / +** use `stepTempo`, the Settings tempo step.
  - **The faded state:** playing, once the existing auto-hide runs out, the app drawer closes itself, and the tools drawer fades to its button plus Tempo (− value +), Loop and Metronome (`PhoneToolsFaded`).
  - **Panels over the player** (phones and tablets upright, decision 4):
    - Playback options, the Playfield panel and the profile switcher leave the grid for the right edge, over a scrim; the player keeps its size.
    - Opening any of them, or the picker, pauses playback.
    - A tap on the scrim closes the panel.
  - **The Playfield panel on a phone:** the Look tab's sections are 46 px rows, each opening on its own with ← back. Save current look… and Copy look move into ⋯.
  - **The loop's From and To on a phone:** one under the other, the label on the left, as on the board.

### Building from the approved mockups: side by side

`docs/design/m13/build/round2-p1-phone-landscape.jpg`: each board (left) beside the build (right) at 792 × 360, in the same state. The build shots come from `e2e/touchReview.spec.ts` (`npx playwright test --project=visual e2e/touchReview.spec.ts`), with touch emulated and muted, on the boards' song, Moment musical No. 3.

**How it was compared:** by eye, state by state. A pixel diff means nothing here: the boards are drawings with a flat keyboard and made-up notes, and the build is the real scene.

**Differences:**

1. **Collapsed:** the board shows "bar 30:1 of 78" on one line; the build keeps today's "bar 30:1 beat" with "bar 30 of 78" under it. The scene is the real one (perspective keyboard) where the board's is flat.
2. **App drawer:** the board's rows are about 32 px, nine of them filling 360 px. Mine are 44 px (rule 5), so seven show, and Settings and "Me · switch" need a scroll in the drawer. **Question 3** below.
3. **Tools drawer:** the same rows and states. The build also lights Pre-roll when it's on, as the desktop column does; the board lights only Loop.
4. **Faded tools:** the same arrangement. The Metronome icon sits about 25 px lower than on the board, because each icon keeps a 44 px target.
5. **Playback options:** today's panel has the loop's Bars range slider between Tempo and From/To, which the board doesn't show, so From/To start below the fold. **Question 4.**
6. **Playfield:** as the board (the select shows "Defaults" here, "Custom" there: a state, not a difference).

### The protected zone, measured (decision 131)

**The zone at 792 × 360** (Minuet, 3/4, default look-ahead, measured with `pianomeisterZone`):

- the trapezoid's top edge is at y 106, from x 189 to 603;
- its right edge runs from x 603 at the top to 737 at the hit line (y 282);
- the keyboard's box starts at y 278.

**What stays out of it** (tested in `e2e/touch.spec.ts`): the HUD's title, bar:beat, bpm, time, and both round buttons.

**What crosses it:**

- **The transport, where the board puts it (under the bpm):**
  - Stop (x 571–615, y 120–164) and Previous bar cross its right edge; at y 164 that edge is at x 647. Play and Next bar are clear.
  - Four buttons with 44 px targets need 176–192 px, and only about 125 px are free there.
- **The faded tools:**
  - the tempo row's − (x 556–600) and + (x 648–692), at y 172–216;
  - the Metronome icon (y 264–308), which runs into the keyboard's box.

  Loop and the tools button are clear.

- **The drawers when open,** by design (they cover part of the highway and the keyboard). That's the conflict noted in the spec.

The board's zone guide is a rectangle starting at y 150. The real zone is a trapezoid that widens downward, and in 4/4 it reaches even higher (two bars are 8 of the 10 look-ahead beats).

### Decisions I made that weren't in the instructions

- **Form-factor lines:** under 500 px high (phone landscape), under 600 wide upright (phone portrait), under 900 wide upright (tablet portrait). By size, so a desktop window made phone-sized gets the phone layout.
- **Tablet portrait already gets** panels over the player and 48 px targets in them this round, since both rules are size-based. Its player otherwise stays the desktop one, as decided; the rest is phase 5.
- **Drawer rows are 44 px,** and a drawer scrolls if it doesn't fit (Question 3).
- **The scrim:** a tap on it closes the panel over the player. The desktop's docked panels stay open on an outside press, since closing them reflows the playfield; nothing reflows here.
- **"Me · switch" with one profile** opens Settings → Profiles, as there is nothing to switch to.
- **The drawers' behaviour:**
  - Picking an app drawer item closes the drawer.
  - The tools drawer stays open after a toggle; Playback options closes it, since that panel opens over the player.
- **Touches on the faded tools don't wake the controls:** changing the tempo mid-song keeps the faded state. A touch anywhere else brings the rest back.
- **Idle round buttons:** while the controls are hidden, ☰ dims to 40 % (as on the faded board) and stays tappable. The tools button does the same when its drawer is shut.
- **Listening mode** keeps its own HUD, unchanged in phase 1: no drawers there.
- **Fixed along the way (it blocked the goal):**
  - **The bug:** the stage could scroll sideways. The timeline's playhead carrier overhangs its right edge by the played share (the round 1 audit flagged `span.head-track`). On the phone something scrolled the stage by 217 px, shifting the whole HUD off the screen.
  - **The fix:** the stage is now `overflow: clip`, so it can't scroll at all. On the desktop the overhang was harmless until now.

### Still keyboard-only

No UI was invented for these; each has a suggestion:

| Action                            | Today                         | Suggestion                                                                                |
| --------------------------------- | ----------------------------- | ----------------------------------------------------------------------------------------- |
| Listening tempo −, +, 100 %       | keys − + 0                    | the tools drawer's Tempo − / + in the listening HUD's menu                                |
| Seek ±5 s while listening         | Shift+← →                     | tapping the listening timeline already seeks by bar; or a long-press on Previous and Next |
| Cycle the listening HUD's mode    | D                             | a row in the listening menu                                                               |
| Pause in the loop editor          | Space                         | Play from bar N turns into Pause while playing (phase 4)                                  |
| Play a playlist from a chosen row | Enter                         | a tap on the row's number plays from there (phase 3)                                      |
| Coarse slider steps               | Shift+arrows, PageUp/PageDown | dragging covers it; none needed                                                           |
| The perf readout                  | Ctrl+Alt+P                    | a debug tool, `?perf=1` already works; none needed                                        |

### Checks

- **`npm run check`:** passes; 1,583 unit tests in 201 files (6 new for the form factor). Lint: 0 errors. The 8 warnings are the older ones in `e2e/culling.spec.ts` and three conditionals in the review spec's state setup.
- **`npm run build`:** passes.
- **`e2e/touch.spec.ts`** (new area tag `@touch`, mapped in `scripts/e2e-affected.mjs`): 6 of 6 pass.
  - the HUD and round buttons are clear of the zone, and the buttons are 44 px;
  - the app drawer keeps playing and closes itself;
  - the tools drawer: tempo by the step, and the faded tools work;
  - Playback options opens over the player, keeps the stage's size and pauses;
  - the Playfield drill-in;
  - a desktop window keeps the columns and docks its panels.
- **`npm run test:e2e:affected`** (tags `@smoke @player @looks @touch @loop @bench @playlists`, chromium and polish projects): 145 of 145 pass.
- **The performance budgets** aren't affected: no renderer or engine change. The counters job guards the draw counts in CI.

### Not checked on the real device

This PC has no `adb` and no phone attached, so the 792 × 360 and 360 × 780 sizes are still Matt's figures. To check them: on the phone, open the Playfield panel's Device tab (☰ → Playfield → Device). The readout under the quality settings gives the canvas size in CSS px, which is the viewport. Check both orientations, with the address bar shown and scrolled away.

### Questions

1. **Decision 139** (in the spec): confirm the two exceptions to decision 131. First, the drawers may cover the zone while open, playing or not. Second, on phones and tablets upright, panels open over the player and pause it. I'll then add decision 139 to the brief.
2. **The transport and the faded tools cross the zone at 792 × 360** (numbers above). Options:
   - **A.** Accept it: on a phone in landscape the HUD's controls may lie at the zone's outer edges (another exception in decision 139).
   - **B.** Move the transport into the top band, left of the bpm on the same line (y about 40–84). The faded tools then go above the tools button rather than beside and under it.
   - **C.** On phones, the zone counts one bar ahead instead of two. That frees the upper half of the highway.

   I'd suggest B: it's the only one that keeps rule 131 as written, at the cost of the board's "transport under the bpm".

3. **The app drawer's rows:** 44 px (rule 5), with Settings and "Me · switch" scrolled off at 360 px high? Or 36 px, so all nine fit (as the board, nearly)?
4. **Playback options on a phone:** keep the Bars range slider above From and To (today's), or drop it there, as the board shows?

### Review checklist

- [ ] The side-by-side sheet: `docs/design/m13/build/round2-p1-phone-landscape.jpg`.
- [ ] On the phone in landscape:
  - ☰ and the tools button open their drawers, and playback keeps going;
  - after the auto-hide time the menu closes, and the tools fade to three;
  - Tempo − / + step by the Settings step.
- [ ] Playback options and the Playfield panel open over the player and pause it; a tap beside them closes them.
- [ ] The Device tab readout gives the real viewport in both orientations (for the spec).
- [ ] A desktop window and the tablet in landscape look as before.
- [ ] Answer questions 1–4.

## Round 3 (2026-12-13): the round 2 answers, and phase 2 (phone portrait player)

### What was done

- **Pushed round 2** (five commits) to #62, and updated its title and description to cover the milestone so far (rule 6).
- **Decision 139** is in the brief: the phone's drawers may cover the zone while open; on phones and tablets upright, panels open over the player and pause it. The spec's board notes say what changed and why.
- **Landscape, option B:**
  - the transport moved into the top band, on the bpm's line, left of it, as a 44 px row (the play button included);
  - the faded tools take its place while it's faded (Tempo − value +, Loop, Metronome, in one row);
  - both round buttons stay where they were.
- **The app drawer:** its rows stay 44 px and it scrolls, with a soft fade at its bottom edge while more rows sit below (`data-more` on the rows).
- **The Bars range slider** stays above From and To on the phone.
- **Phase 2, the phone portrait player** (360 × 780):
  - **The HUD:** stacked in a 236 px band above the playfield, and the canvas starts under it:
    - the seek bar with ⌄;
    - title, composer and setup on the left; bpm, % and time on the right;
    - bar:beat (40 px);
    - the transport row, with ☰ and the tools button at its ends.
  - **The keyboard** fits the song in whole octaves:
    - **The fit** (`src/core/layout/fitOctaves.ts`, tested): from the C at or below the lowest note to the C at or above the highest, at least two octaves, within the 88 keys.
    - **The camera** (`cameraFit` gains a `span`; `Engine.setKeyFit`): frames those keys. Only the camera moves; every key is still drawn.
    - **Fit song | Full 88:** a switch in Playback options' new Keyboard section, shown only on a phone upright and remembered in the UI state.
    - Phone landscape, tablets and desktop keep all 88 keys.
  - **Panels come up from the bottom** over the player, about two-thirds high, with the board's grab handle, and pause playback. The Playfield panel's Look sections open one at a time, as in landscape.
  - **The drawers** take most of the width upright (`min(300px, 100vw − 48px)`).

### Side by side

- **Landscape:** `docs/design/m13/build/round3-landscape.jpg`, every landscape board beside the build at 792 × 360 (the round's changed states: collapsed, the app drawer's fade, the tools faded, Playback options).
- **Portrait:** `docs/design/m13/build/round3-portrait.jpg`, the two portrait boards (player, Playback options) beside the build at 360 × 780. It also shows the portrait states that have no board: Full 88, the two drawers, the tools faded and the Playfield panel.

**Compared** by eye, state by state, as in round 2: the boards are drawings, so a pixel diff means nothing.

**Differences in landscape, since round 2:**

1. **The transport** is on the bpm's line (option B), not under it. The play button is 44 px rather than the board's larger circle: the row has to fit between the timeline (to y 28) and the zone (y 75 in 4/4).
2. **The tools button** stays under the tempo text, at y 112–156, where the transport used to start.
3. **The faded tools** sit in the transport's place, in one row, not beside and under the button.

**Differences in portrait** (board phone-port-play):

1. **The bar:beat line:** the board shows "bar 30:1 of 78" with the time on the same line. The build keeps today's "bar 30:1 beat" with "bar 30 of 78" under it, and the time under the bpm's % line.
2. **The keyboard's range:** the board labels it "G2–C6 · fit to song" over the keyboard's right end. That spot is inside the zone, so the build shows the range in Playback options' Keyboard section instead ("C2–C6 · the song's octaves"). The fit is whole octaves, C to C.
3. **The transport row's ends:** the board puts the round buttons 16 px from the screen's edges; the build uses 12 px, so the faded row fits between them.

**Differences in portrait** (board phone-port-sheet):

1. **Today's controls stay** (only the sizes change, rule 1), where the board shows others:
   - **Loop:** the board has a "Looping | Off" switch; the panel keeps today's Looping and Clear buttons.
   - **Pre-roll:** the board has Off / 1 bar / 2 beats; the panel keeps today's slider.
   - **Bars:** the range slider stays (answer 4).
2. **From and To** stack, label on the left, as on the board.

### The protected zone, measured again

Everything is measured at the default look-ahead and tilt, on the functional tests' render pin, with the engine's own zone (`pianomeisterZone`).

| Viewport  | Meter        | Zone's top       | HUD (text, transport, round buttons)              | Faded tools               |
| --------- | ------------ | ---------------- | ------------------------------------------------- | ------------------------- |
| 792 × 360 | 3/4 (Minuet) | y 106, x 189–603 | clear; transport y 28–72, x 474–668               | clear; y 28–72, x 409–659 |
| 792 × 360 | 4/4 (Canon)  | y 75, x 213–579  | clear; the transport row ends 3 px above the zone | clear                     |
| 360 × 780 | 3/4          | y 407            | clear; the HUD band ends at y 236                 | clear; y 180–224          |

`e2e/touch.spec.ts` now asserts all of it:

- the HUD's text, the four transport buttons and the two round buttons;
- the faded tools (Tempo −, +, Loop, Metronome) and the tools button;
- in 3/4 and 4/4 in landscape, and upright.

**One margin to know about:** in 4/4 in landscape the transport row clears the zone by 3 px at the default look-ahead (10 beats). The zone is two bars ahead, or the look-ahead's end if that's nearer. So with a shorter look-ahead the zone's top climbs higher and the row would cross it. At 8 beats in 4/4, for example, the zone ends at the look-ahead itself, about two-thirds up the highway. There's no room higher up (the timeline ends at y 28). Possible ways out, for later:

- on a phone, the zone counts no further than the default look-ahead's two bars;
- the top band grows when the look-ahead shrinks.

I haven't changed this; it's your call.

### Decisions I made that weren't in the instructions

- **"The faded tools go above the tools button":** read as the top band above it, in the transport's place, which is free while the transport is faded. Straight above the button lies the tempo text (bpm, %, time), so they wouldn't fit there.
- **The play button** is 44 px in landscape (to fit the band) and 52 px upright.
- **Fit song | Full 88** is UI state (remembered across reloads like the open panel), not a setting.
- **The keyboard's range goes in Playback options,** not over the keyboard, as text in the zone isn't allowed.
- **Upright, the faded row** leaves 3 px to each round button, under rule 5's 8 px. Its tempo icon is hidden there, and the value sits tight between − and +, so the row fits between the two buttons. The alternative is to hide ☰ while the tools are faded.
- **The app drawer upright** runs the screen's full height; its nine rows use the top half, and the rest is empty glass.
- **Found and fixed in this round:** the drawer's side classes were `left` and `right`. The player's HUD columns are `.left` and `.right`, and option B's grid for `.right` made the tools drawer a grid, laying its rows over its title. They're now `edge-left` and `edge-right`.

### Seen in review

- **With the tools drawer open in landscape, the transport is under it,** as on the board: to pause, shut the drawer first.
- **Upright, the open app drawer covers Play.**

Neither is new to the boards. If you want either changed, the fix is either a narrower drawer, or the drawer closing on any transport tap.

### Still keyboard-only

The table from round 2 carries forward unchanged to the phase 5 report, as asked.

### Checks

- **`npm run check`:** passes; 1,588 unit tests in 202 files (fitOctaves 4, cameraFit's span 1). Lint: 0 errors, 6 warnings (the older ones in `e2e/culling.spec.ts`, and two conditionals in the review spec).
- **`npm run build`:** passes.
- **`e2e/touch.spec.ts`:** 11 of 11 pass. The new tests:
  - the transport and the faded tools out of the zone in 3/4 and 4/4;
  - the drawer's 44 px rows and its fade;
  - the portrait HUD above the playfield and out of the zone;
  - portrait panels from the bottom, pausing, with Full 88 remembered.
- **The review shots** (`e2e/touchReview.spec.ts`, visual project): 6 of 6 with `--repeat-each=3`. On a slow software-rendered page the 1 s auto-hide raced its taps, so the review helper now pauses with Space; the touch path itself is tested in `touch.spec.ts`.
- **`npm run test:e2e:affected`** (tags `@smoke @touch @player @looks @bench @loop @playlists`): 150 of 150 pass.
- **Renderer:** only the camera's framing changes, and only on a phone upright. Desktop and the counters' fixed positions are unchanged.

### Questions

1. **The 4/4 margin** with a shorter look-ahead (above): leave it, or one of the two ways out?
2. **Upright:** keep the faded row's 3 px gaps to the round buttons, or hide ☰ while the tools are faded?

### Review checklist

- [ ] `docs/design/m13/build/round3-landscape.jpg` and `round3-portrait.jpg`.
- [ ] On the phone in landscape: the transport on the bpm's line; the tools faded in its place while playing; the app drawer scrolls and fades at the bottom.
- [ ] On the phone upright:
  - the HUD above the playfield;
  - the keyboard fits the song, and Full 88 in Playback options;
  - panels come up from the bottom and pause.
- [ ] The Device tab sizes, when you have them.

## Round 4 (2026-12-13): the round 3 answers, and phase 3 (pages in one column)

### What was done

- **Pushed round 3** (five commits) to #62, and updated its title and description (rule 6).
- **Decision 139, its third exception:**
  - **The rule:** on a phone in landscape, the top band (from the top of the screen to the bottom of the transport row, y 76, `PHONE_LANDSCAPE_TOP_BAND`) is outside the zone at any look-ahead.
  - **The code:** `zoneBelow` (core, tested) cuts the engine's trapezoid at that height. The player's zone uses it, and so does the `pianomeisterZone` test hook, which now returns the zone the rule protects rather than the engine's raw one.
  - **The band doesn't grow.** The brief says it all.
- **`e2e/touch.spec.ts`** asserts that the transport and the faded tools sit inside the band, and that the whole HUD stays clear of the zone, at the shortest (2 beats) and the longest (32 beats) look-ahead, in 3/4 and 4/4.
- **Upright, ☰ hides** while the tools are faded (opacity 0, no taps); a touch brings it back with the rest.
- **The upright app drawer** is only as tall as its rows, and scrolls if they don't fit.
- **A tap outside an open drawer closes it** and doesn't pause; this wasn't so before. The tap still does what it does where it lands, so a tap on Play closes the drawer and plays. The drawer's own button toggles it. Opening one drawer shuts the other.
- **Phase 3, the pages in one column on a phone,** in both orientations (the boards are upright):
  - **The shell** (`PageLayout`, the page frame):
    - the page is the whole screen;
    - the tabs (or the title) share the first row with the ×;
    - the actions take a second row;
    - the footer is pinned, with its buttons side by side.
  - **Library:**
    - **The list:** search with ⋯ (sort, and the storage line); three selects: source with counts, Tags (the tag chips in a popover) and "Group: …". Each row shows the title over "composer · difficulty", the length and ›. Upload MIDI, Import and Export are pinned.
    - **A song's details:** a step of its own with ‹ back. Play, Bookmarks and + Playlist are pinned.
  - **Bookmarks:**
    - **The list:** the song filter as one select ("All bookmarks 4"); rows grouped by song, each with its name and summary over its range bar, "44 plays" and "1 h 13 min · Today" on the right, and ›.
    - **Editing:** a step with ‹ back; Load in player, Open in editor, Duplicate and Delete pinned.
  - **Playlists:** three steps.
    - **Your playlists:** New playlist and Import pinned.
    - **A playlist:** ‹ back; Name; Play, Shuffle, Repeat; Look, Stage and ⋯ (Export is in ⋯ here). Each song row has its number, its title over "composer · length · look", and ↑ ↓ ×. "+ Add songs…" opens the next step.
    - **Add songs:** ‹ back.
  - **Settings:**
    - **The list:** the profile row (badge, name, "2 profiles on this device", Switch, and ⋯ with Rename… and Delete…), then today's seven tabs as rows, each with a line saying what's in it.
    - **A tab:** its own page with ‹ back.
    - **Rename… and Delete…** open the Profiles tab doing exactly that for the active profile (its rename field, its delete dialog).
  - **Home:** one scrolling column with ☰ (the player's) at the top left and the profile chip at the top right: resume, this week, listen, maybe next. The twelve-week calendar and the highlight stay on larger screens, and the "Enter to resume" keyboard hint is hidden on a phone.
  - **Stats:**
    - ⋯ (Export CSV) sits beside the title, so the range (7 d / 30 d / 12 mo / All) and the song select fit one row;
    - the headline figures sit three to a row;
    - every chart has a row of its own.

### Fit song, measured

Over the 45 bundled songs (`fitOctaves`, 360 px wide):

|           | Songs                                                                                                               | Range | White keys | Each, at 360 px |
| --------- | ------------------------------------------------------------------------------------------------------------------- | ----- | ---------- | --------------- |
| Widest    | 5: Für Elise, Fantaisie-Impromptu, Nocturne Op. 9 No. 2, Clair de lune, Liebestraum No. 3                           | C1–C8 | 50         | 7.2 px          |
| Narrowest | 5: Gurlitt's Allegretto Op. 82; Schumann's Melody, Soldiers' March and Wild Horseman; Tchaikovsky's Wooden Soldiers | C3–C6 | 22         | 16.4 px         |
| Full 88   |                                                                                                                     | A0–C8 | 52         | 6.9 px          |

Nothing breaks. For the widest songs the fit is the same as Full 88 within a key on each side; for most songs it doubles the key width. No change, as asked.

### Side by side

`docs/design/m13/build/round4-pages.jpg`: each page board beside the build at 360 × 780 (Library, a song, Bookmarks, a playlist, Settings, Home, Stats). It also shows the states that have no board: a bookmark's editing, Your playlists, Add songs, three Settings tabs and the profile menu. Compared by eye.

**Differences:**

1. **Library:**
   - It opens scrolled to the current song, as on the desktop; the board starts at the top.
   - The board's column header reads "TITLE · COMPOSER"; ours reads "TITLE" (sortable).
   - Group reads "Group: none", as on the board.
2. **A song:**
   - Today's Reset to original and the note under Hands are kept.
   - The meter line keeps today's wording ("bar 1 at tick 720", not "after the pickup").
   - Override… is on its own line.
3. **Bookmarks:** as the board. An auto-named bookmark ("Bars 1–8 · 100% · …") shows its name only, as today.
4. **A playlist:**
   - Look and Stage keep their labels beside their selects; the board writes "Look: current ▾".
   - The meta line shows "Playlist look" as on the board.
   - "Hold and drag" isn't built: drag-to-reorder is HTML5 drag, which touch browsers don't do, so on a phone it's ↑ ↓ only. A touch drag would be new work; question 1.
   - A row's own look (a select on the desktop) isn't on the phone row, as on the board, so on a phone a song's own look can't be set. Question 2.
5. **Settings:**
   - **The list** keeps today's tabs and names (Practice, Audio, Appearance, Shortcuts, Profiles, Library & data, About), as decided. The board's are Appearance, Sound, Practice, Hands, Playfield, Keyboard shortcuts, Backup and About.
   - **The playfield note:** the "Camera, keyboard and note looks live in the playfield panel" note and its button stay under the list.
6. **Home:**
   - "Choose another…" keeps today's label (the board says "Another song…").
   - This week keeps its chart (the board's is smaller, beside the minutes).
7. **Stats:** as the board, with today's "Show as table" links kept.

### Found and fixed in this round

- **The pages' frame** left 48 px each side on a phone; it's full-bleed now.
- **The Profiles tab** was wider than the phone, so its × was off the screen. The profile cards wrap now, and the summary has two figures a row. A new test opens every Settings tab at 360 px and checks the × is on screen and nothing is wider.
- **The tab list's footer** (Reset all) showed on the Settings list step: a specificity clash with the shell's phone footer rule.

### Still keyboard-only

The table carries forward to phase 5's report, as asked.

### Checks

- **`npm run check`:** passes; 1,591 unit tests in 203 files (zoneBelow 3 new). Lint: 0 errors, 6 warnings (the older ones).
- **`npm run build`:** passes.
- **`e2e/touch.spec.ts`:** 17 of 17 pass. New: the band at 2 and 32 beats in 3/4 and 4/4; the outside tap; the upright drawer's height; ☰ hidden while faded.
- **`e2e/touchPages.spec.ts`** (new, tagged by page plus `@touch`): 8 of 8 pass.
  - the Library's list, details, back and sorting;
  - Bookmarks editing and back;
  - Playlists' ↑ ↓ and Add songs;
  - Settings' two steps and the profile row's Delete;
  - every Settings tab fitting the phone;
  - Stats' Export CSV from ⋯;
  - Home's ☰ and Resume;
  - the Library sideways.
- **`npm run test:e2e:affected`** (tags `@smoke @touch @player @looks @bench @hands @library @bookmarks @playlists @settings @colours @stats @loop @welcome`): 260 of 260 pass.

### Questions

1. **Playlists, "hold and drag":** should a phone get a touch drag (long-press, then move) as well as ↑ ↓? It's new work; ↑ ↓ covers the need.
2. **A playlist song's own look on a phone:** leave it to the desktop (as the board), or put it in a row's tap (a small sheet with the look select)?

### Review checklist

- [ ] `docs/design/m13/build/round4-pages.jpg`.
- [ ] On the phone upright:
  - Library → a song → back;
  - Bookmarks → a bookmark → back;
  - a playlist's ↑ ↓;
  - Settings → a tab → back, and the profile row;
  - Home and Stats.
- [ ] In landscape:
  - the transport and the faded tools in the top band;
  - a tap outside a drawer closes it.

## Round 5 (2026-12-13): the round 4 fixes, and phase 4 (picker, loop editor, Review hands)

### What was done

- **Pushed round 4** (nine commits) to #62, and updated its title and description (rule 6).
- **A row's long name ends in an ellipsis before its right column on a phone:**
  - **The cause:** the Bookmarks name was a flex box. Flex boxes ignore `text-overflow`, so a long auto-name was clipped flush against "14 plays".
  - **The fix:** on a phone it's a block box; the Library's song titles (SongRow) and the playlist and picker rows end in an ellipsis too.
  - **The check** in `touchPages.spec.ts`, at 360 px: every row's name in the Library, Bookmarks, a playlist and the picker ends at least 4 px before its right column. A name too long for its box must end in an ellipsis on a block box (a flex box only clips it).
  - **Shown to fail:** without the fix, the check fails on exactly "Bars 1–8 · 100% · both hands · no pre-roll". A first version passed anyway, because the flex box declared an ellipsis it couldn't draw; the check now rejects that.
- **The roadmap's Ideas:** "Long-press drag to reorder on touch".
- **A playlist song row's sheet on a phone:** a tap on a row (outside ↑ ↓ ×) opens a small sheet from the bottom with the song's name, **Play from here** (listening from that song) and the song's **Look** select (the desktop's per-song look). This takes "play a playlist from a chosen row" off the keyboard-only table.
- **Phase 4:**
  - **The picker** (board phone-picker):
    - **Sideways:** the songs on the left (title over composer, the length) and the chosen song's bookmarks on the right, headed "Minuet in G · Bookmarks", each row with its practice time and last practice. Details › shows the song's details in that column, with ‹ back. Library, + Playlist, Cancel and Load bookmark are pinned. The search stays on the title's row (a page's actions now take a second row only upright).
    - **Upright:** one column at a time: songs, then bookmarks with ‹ back, then details. Library shows on the songs step; Cancel is left to the × so + Playlist and Load fit.
  - **The loop editor** (board phone-loop-editor):
    - **Layout:** the title, zoom and × on one row; the roll and the bookmark lanes at full width (no minimap on a phone); along the bottom, the bookmark's line with Right hand and Left hand buttons, then From and To with − + steppers, Play from N and Load in player.
    - **Large handles:** on touch the roll draws a 28 × 44 grip at each loop handle's middle, and each handle's target is 44 px wide.
    - **Upright:** the zoom choices take their own row, and From and To one row each.
  - **Pause in the loop editor:** Play from bar N turns into Pause while playing, on every screen. OverviewHost gains `pause()`. This takes it off the keyboard-only table.
  - **Review hands** (board phone-review-hands):
    - **Sideways:** Save at the top; the voices and split method on the left; the proposed roll on the right, filling the height, with − + and "Tap a note to flip its hand · pinch or − + to zoom". The current roll, Compare with, Clear flips and the voices' reasons stay on larger screens, as on the board.
    - **Upright:** the voices and split method over the roll.
    - **Pinch zoom** (HandRoll): two fingers zoom around their middle, and the second finger cancels the first's pan or flip.

### Side by side

- **Landscape:** `docs/design/m13/build/round5-landscape.jpg`, the three boards beside the build at 792 × 360.
- **Upright:** `docs/design/m13/build/round5-portrait.jpg`, the three pages at 360 × 780; there are no boards for these.

**Differences:**

1. **The picker:**
   - The song list keeps its column head ("TITLE · COMPOSER").
   - The bookmark rows keep their range bars and bar ranges ("17–32").
   - "Library…" stays a text button; the board has it outlined.
2. **The loop editor:**
   - The zoom keeps today's four choices (Whole song, 32, 16, 8 bars); the board shows three.
   - The bar tags (17, 32) stay above the roll.
   - The summary keeps "pre-roll 2".
3. **Review hands:**
   - The legend keeps Uncertain.
   - A voice's line keeps "· right hand".
   - The split method's name is cut with an ellipsis ("Phrase look-ahead · recom…").

### Still keyboard-only

Carried forward to phase 5, two items fewer:

| Action                         | Today                         | Suggestion                                                                                |
| ------------------------------ | ----------------------------- | ----------------------------------------------------------------------------------------- |
| Listening tempo −, +, 100 %    | keys − + 0                    | the tools drawer's Tempo − / + in the listening HUD's menu                                |
| Seek ±5 s while listening      | Shift+← →                     | tapping the listening timeline already seeks by bar; or a long-press on Previous and Next |
| Cycle the listening HUD's mode | D                             | a row in the listening menu                                                               |
| Coarse slider steps            | Shift+arrows, PageUp/PageDown | dragging covers it; none needed                                                           |
| The perf readout               | Ctrl+Alt+P                    | a debug tool, `?perf=1` already works; none needed                                        |

Done this round:

- **Pause in the loop editor:** Play from bar N is Pause while playing.
- **Playing a playlist from a chosen row:** the row's sheet, Play from here.

### Checks

- **`npm run check`:** passes; 1,591 unit tests in 203 files. Lint: 0 errors, 6 warnings (the older ones).
- **`npm run build`:** passes.
- **`e2e/touchPages.spec.ts`:** 14 of 14 pass. New:
  - row names clear of their right column;
  - the playlist row's sheet (look and Play from here);
  - the picker upright (three steps) and sideways (two columns, Details);
  - the loop editor's steppers and Play/Pause;
  - Review hands' Save in view and a real two-finger pinch (touch events through the DevTools protocol).
- **`npm run test:e2e:affected`:** 265 of 266 pass. The one failure, `player.spec.ts:679` ("during a count-in the HUD shows the target bar dimmed…"), was a click timing out under the run's load; alone with `--repeat-each=3` it passes 3 of 3. It's a flake, not touched by this round.

### Review checklist

- [ ] `docs/design/m13/build/round5-landscape.jpg` and `round5-portrait.jpg`.
- [ ] On the phone:
  - the picker both ways;
  - the loop editor's handles, − + and Play/Pause;
  - Review hands' pinch;
  - a playlist row's sheet.
