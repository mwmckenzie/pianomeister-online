# Report: `feat/m11-6-global-stages` (milestone 11.6)

## Round 0, 2026-12-10: spec and plan (no code)

- **Branch** `feat/m11-6-global-stages` from `main` at `b217046` (11.5 merged, #46).
- **Committed as given** (`439adea`): the spec, `docs/milestones/m11-6.md`, and both mockups, `docs/design/m11-6/source/QGGlobalStages.dc.html` and `QGPlaylistStage.dc.html`.
- **Plan:** `docs/milestones/m11-6-plan.md` (`5122e32`).
  - §1 checks the spec's "Today" section against the code. It holds, with these corrections:
    - `colors.highway` is part of the Highway section;
    - the two `keys.*` settings stay look keys;
    - bookmarks don't reference looks;
    - a missing playlist look shows "Current look", not "Missing look";
    - the sidebar is its own 360 px glass panel, not the Playback options component.
  - Questions are in §12.
- **The Library offset:** not reproduced. On Library, Bookmarks, Playlists and Stats, at five window sizes, with and without a song loaded, the × and title sit at the same spot. The likely mechanism and a fix in the shell that doesn't depend on it are in plan §9. Question 1 asks for the state that shows it.
- **Checks:** none yet; nothing in `src/` changed.
- **Not pushed.**

### Review checklist

- [ ] Plan §1: the corrections to "Today".
- [ ] Plan §4: the migration, especially when and where saved looks become stages.
- [ ] Plan §7: the sidebar on the Playback options panel's pieces, at 380 px.
- [ ] Plan §12: questions 1–12.

## Round 1, 2026-12-10: the page-shell fix, and steps 1–4 (keys, stages, Set for all looks, the panel)

The plan was approved with answers 1–12 (plan §13). As asked, the page-shell fix went first, in its own commit with its e2e, and this round stops after the panel rebuild (step 4), with the build next to the mockup. Steps 5–8 are next: playlists, backup 1.7, the brief, and the final report.

### What changed

| Step                 | Commits                         | What                                                                                                                                                                                                                                                                                                                                                                              |
| -------------------- | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Page-shell fix       | `cffc772`, `0b8df9f`            | The route page and the page frame use `overflow: clip` instead of `hidden`. The Library's `scrollIntoView` (centring the selected song) used to scroll the whole frame up by 32 px; it can't now. The song is still centred in the list.                                                                                                                                          |
| 1. Keys              | `5d0cf3c`                       | `STAGE_KEYS` (camera, look-ahead, keyboard: 15), `GLOBAL_KEYS` (stage + cost: 23), and `LOOK_KEYS` = the other 211 sidebar keys. The Highway section's style moves to **Highway style**; bloom strength, radius and threshold move to **Effects** (first, under BLOOM). Built-ins drop their stage keys (all at the desktop defaults). Picking a look no longer moves the camera. |
| 2. Stages            | `9f84b29`                       | Stage values: apply with Undo, modified, `.pmstage.json` files with decision 121's import rules, merging. Dexie v10 adds `stages`; settings v13 stores the picked stage. The one-time migration makes stages of the saved looks' differing camera setups. The listening overlay keeps stage changes temporary (answer 10).                                                        |
| 3. Set for all looks | `3122d88`                       | Core and store. A setting goes into every saved look and, as overrides, every built-in, with exact Undo. Linked keys go along (answer 11). Reset to original. Built-ins are used with their overrides everywhere looks are listed or resolved (playlists too), except the benchmark.                                                                                              |
| 4. The panel         | `84f6f97`, `03d8cff`, `bf0dca9` | Shared panel pieces; the panel in Stage, Look and Device tabs; the stage picker; the look picker on a shared shell, with Revert, "· customised" and Reset to original; e2e.                                                                                                                                                                                                       |

**Page-shell e2e** (`e2e/pageShell.spec.ts`):

- **The scenario:** 30 uploads, a song far down the list played, then Stats, the Library, Bookmarks, Playlists, the Library again, and Settings (over the player). The × and title must be at the same place on each, at 1440 × 900 and 1472 × 828.
- **Without the fix it failed** at both sizes: × at y = 18 instead of 50, title at 27 instead of 59.
- **With it, it passes.**
- **A race found later** in this round's runs: the test measured a lazily loaded page before it had drawn its frame. `0b8df9f` waits for the frame; then 6 of 6 passed under parallel load.

### The build next to the mockup

Same state as the mockup, side by side at the same height (960 px). The mockup panels are cut from `QGGlobalStages.dc.html` at its 420 px; the build is at 380 px (answer 2).

- **Stage:** "Desk · modified", with Revert.
- **Look:** Study · modified, Effects open on Bloom.
- **Device:** Medium.

- `docs/design/m11-6/sidebar-stage.png`
- `docs/design/m11-6/sidebar-look.png`
- `docs/design/m11-6/sidebar-device.png`

**Every difference I see:**

1. **Width:** 380 px against the mockup's 420 (answer 2).
2. **Accent:** the app accent (blue with the default menu colours) against the mockup's purple. The spec says "the app accent".
3. **Row labels** are the registry's, as everywhere else in the app: "Key thickness", "Gap between keys", "Bloom strength", "Quality preset". The mockup shortens them: Thickness, Gap, Strength, Quality.
4. **Controls are the app's existing ones.** The mockup simplifies them:
   - bloom resolution is segmented (Off / ¼ / ½ / Full), not a slider;
   - shader detail has four options, not Low / Full;
   - render scale is "Match the display (auto)" with a scale slider when off, not Auto / Fixed;
   - anti-aliasing has four modes, not On / Off.
5. **Keyboard:** all 11 rows (answer 4), where the mockup shows three and "+ 8 more".
6. **Look tab:**
   - a changed section's fold shows the dot it already had;
   - each fold still ends with its "Reset ⟨section⟩", which the mockup doesn't draw;
   - the first Effects rows after Bloom (Now-line effects and on) have no subheading, as today.
7. **"Save as new…"** shows instead of "Save current look…" while the look is modified. That's today's rule, kept: the spec moves the look row "unchanged".
8. **Device tab:**
   - "Quality preset" sits above its control (label and control don't fit side by side at 380 px);
   - the render readout (resolution, frame times) stays at the end, as it was in Render quality.
9. **Values** show in the app's formats, for example Distance 0.06 against the mockup's "+0.6".

### Decisions not in the instructions (please confirm)

- **The Look tab opens first** on a device that hasn't chosen a tab; after that the last tab is remembered.
- **Set for all looks' icon** follows the reset's rule: dim while every look already has this value, primary when pressing it would change a look.
- **Look sections keep their "Reset ⟨section⟩"** at the foot of each fold. Every caps heading (CAMERA, DETAIL, BLOOM…) has a reset icon, as in the mockup, through a new `group` reset kind. The keyboard's is still named "Reset keyboard to grand piano".
- **The stage picker:**
  - "No stage saved" when there are none, with only Save as new and Import enabled;
  - "Current stage" when stages exist but none is picked;
  - its `⋯` has Save (enabled while modified, with Undo), Save as new…, Rename…, Duplicate (named "⟨Name⟩ (2)"), Delete (with Undo), Export stage, Export all stages, Import….
- **A file dropped on the panel** is imported as a stage when it's a stage file, otherwise as a look.
- **Built-in overrides are stored with the picked look** (`looks.overrides` in the stored settings), validated on load: built-in ids only, look values only.
- **The migration runs once per database,** marked in `appState`, not by settings version. An interrupted run simply runs again.
- **Undo of Set for all looks** restores looks by id, so a look saved or deleted since stays as it is.
- **Device line:** "⟨Preset⟩ sets bloom, particles and shader detail.", with "⟨Preset⟩ · modified." in front when a detail differs from the preset.

### Checks

- **`npm run check`:** pass, 1,206 unit tests in 179 files. The 4 lint warnings predate the branch.
- **New unit tests:**
  - the key partition;
  - stage values, apply and Undo;
  - stage files: round trip, import rules, file names including a backslash;
  - the migration;
  - settings v13;
  - the Stages repository and its one-time adoption;
  - Set for all looks, effective built-ins, linked keys, stored overrides, Reset to original;
  - the store's Set for all, Undo and reload;
  - the listening overlay keeping stage changes temporary (shown to fail when only look keys are kept aside);
  - the controller resolving playlist looks through all looks.
- **E2e affected** (chromium + polish):
  - 216 tests: 214 passed and 2 failed, both the page-shell race above;
  - fixed, then 6 of 6.
  - Before that, the first run had 9 failures, all old-sidebar expectations (the camera fold, section footers, the separate look status line, camera in look files). They were updated to the panel in `bf0dca9`.
- **New e2e** (`@stages`, 4 tests, 2 of 2 each):
  - the tabs, and the open tab kept across a reload;
  - picking a look leaves the camera and look-ahead;
  - a stage saved, modified, reverted and undone, with the empty-state menu;
  - Set for all looks: "customised", Undo, Reset to original.
- **Pixel tests:** not run. No drawing changed. Full validation comes before the PR.
- **Not pushed.**

### Review checklist

- [ ] The three sheets in `docs/design/m11-6/`, and differences 1–9.
- [ ] The decisions above.
- [ ] Live: pick a look and check the camera stays.
- [ ] Live: save a stage, change it, Revert, Undo.
- [ ] Live: Set for all looks on a bloom setting, then the built-ins' "· customised" and Reset to original.
- [ ] Live: the Library with a song far down the list: the × stays put.
