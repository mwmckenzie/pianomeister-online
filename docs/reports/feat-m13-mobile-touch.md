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
