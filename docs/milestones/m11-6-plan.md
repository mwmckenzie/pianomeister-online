# Milestone 11.6 plan: Global playfield, Stages and Set for all Looks

Spec: `docs/milestones/m11-6.md`. Mockups: `docs/design/m11-6/source/QGGlobalStages.dc.html` and `QGPlaylistStage.dc.html`. Branch `feat/m11-6-global-stages`, from `main` at `b217046` (11.5 merged, #46).

No code until this plan is approved. Questions are in §12.

## 1. Today, checked against the code

The spec's "Today" section is right on every point. Corrections and additions:

- **The key counts.** The sidebar has 234 keys. `COST_KEYS` holds 8. `LOOK_KEYS` is the other 226 (`src/core/looks/LOOK_KEYS.ts`: sidebar keys minus `COST_KEYS`). Camera (3: tilt, distance, pan), look-ahead and keyboard (11) are look keys today, as the spec says.
- **The sections and their order match** `SETTINGS_LAYOUT.sidebar`: Camera, Keyboard, Highway, Loop, Lines & glow, Notes, Note style, Effects, Pedal & cages, Note names, Render quality.
- **The Highway section also holds `colors.highway`,** the highway's own colour. The spec's list of the rest of the section ("background, lane, bar and beat colours and opacities, lane shading, vignette") leaves it out. It belongs to the look, with the others.
- **The Notes section holds two `keys.*` settings:** `keys.fadeBeats` and `keys.maxApproachAlpha`, the approaching keys' fade. They aren't `keyboard.*`, so under the spec's definitions they stay look keys. That's right: they're colour behaviour, not the keyboard's shape.
- **Render quality is as the spec says:** 8 cost keys, plus `render.bloomStrength`, `render.bloomRadius` and `render.bloomThreshold`, which are look keys.
- **Every built-in look pins all 15 stage keys, each at the desktop default.** So dropping them from built-ins changes nothing on a desktop. The benchmark already pins the camera and takes keyboard and look-ahead from the look, so its cells stay as they are. On a tablet, built-ins today force the desktop values; after this milestone they don't.
- **Playlist looks are a temporary overlay,** as the spec says.
  - `settingsStore.setOverlay` keeps the user's own `LOOK_KEYS` values aside (`ownSettings`), and `endOverlay` puts them back.
  - `ListeningController.applyLook` resolves the song's look, else the playlist's, through `lookSettings` (pure).
- **A missing playlist look shows "Current look", not "Missing look"** (`PlaylistsView.lookName`). The spec gives a stage "the same rules as the playlist's `lookId`", but also "Missing stage". See question 6.
- **Bookmarks don't reference looks** (`Bookmark` holds a practice config and a loop). The spec's "playlists and bookmarks that reference a built-in see its overrides" applies to playlists only, until bookmarks get looks.
- **Built-in colour sets store changes as overrides,** listed as "⟨Name⟩ · modified" (`ColourSetList`, decision 129). As the spec says.
- **The look row today:**
  - the select;
  - `⋯`: Rename, Export look, Export current settings, Export all my looks, Import…, Paste look, Delete;
  - Save (a saved look, while modified), Save as new…, Copy look;
  - **Update playlist look**, while a playlist's saved look is on screen.
  - There is **no Revert** today.
- **The playfield sidebar is not the Playback options panel's component.** It's its own `aside` (`PlayfieldSidebar.vue`): 360 px, glass, the subtitle "Changes show live on the highway.", one accordion over all eleven sections. The footer has All settings… and Reset all playfield settings.
  - Playback options is a `DockedPanel`: 380 px, no card, a 1 px divider on the left, a title and a round ×, uppercase `section-caps` headings.
  - Both reflow the playfield. Both rows come from the same `SettingRow`.
- **Versions now:**
  - settings 12 (`SETTINGS_VERSION`);
  - Dexie schema 9;
  - library backup 1.6 (it holds the note colour sets, the only settings in it, decision 75);
  - playlist file 1.

## 2. Keys

New sets in `src/core/looks/` (or a new `src/core/stages/`), each with a test of the partition:

- **`STAGE_KEYS`:** `camera.*`, `highway.lookAheadBeats`, `keyboard.*`. That's 15 keys.
- **`GLOBAL_KEYS`:** `STAGE_KEYS` ∪ `COST_KEYS` (23 keys).
- **`LOOK_KEYS`:** sidebar keys minus `GLOBAL_KEYS` (211 keys).
- **Unit test:** the three sets are disjoint and cover all 234 sidebar keys. It fails if a new sidebar setting isn't placed.

Everything that uses `LOOK_KEYS` follows on its own: applying, capturing and comparing looks, files, and the overlay. Each of them gets a test that a global key never moves.

## 3. The registry and layout

- **The Highway section splits in two:**
  - `highway.lookAheadBeats` stays in `highway` (Stage tab: HIGHWAY);
  - the other 11 move to a new section `highwayStyle`, "Highway style" (Look tab).
- **Bloom moves:** bloom strength, radius and threshold move from `render` to `effects`, with the group "Bloom" (the mockup's BLOOM subsection).
- **`render` becomes device-only.** Device tab: the quality preset, then DETAIL (bloom resolution, particle budget, shader detail) and RESOLUTION (auto scale, render scale, max pixel ratio, anti-aliasing), as groups.
- **`SETTINGS_LAYOUT.sidebar` becomes three tabs:**
  - `stage`: camera, highway, keyboard;
  - `look`: highwayStyle, loop, lines, notes, noteStyle, effects, cages, names;
  - `device`: render.
- **New `SettingGroup` kinds:** `{ kind: 'stage' | 'look' | 'device' }`, for the footers' resets and the changed counts. The `sidebar` kind stays for anything that wants all three.

## 4. Storage and migration

**Settings v13** (`loadSettings`):

- **The stored shape gains:**
  - `stages: { active: string | null }`, the picked stage's id;
  - `lookOverrides: { [builtinId]: { [key]: value } }`, beside `noteColourSets`.
- **The settings' own values don't change.** The global values are the ones in use, so nobody's view moves (spec: Migration).

**Dexie v10:** a `stages` table, `'id, createdAt'`, device-wide like `looks`.

**Saved looks to stages** (one time, in the settings store's start, like `Looks.adopt` moved looks into Dexie in 9.1):

- **A pure function** `migrateLooksToStages(looks, current, device)` returns:
  - the looks without their stage keys;
  - a stage, "⟨Look name⟩ stage", for each distinct set of stage values that differs from `current`. A look's missing stage keys count as the device's default. Identical sets are merged into one stage, named after the first look in `createdAt` order.
- **When:** it runs when the stored settings are older than v13. The looks and stages are written in one Dexie transaction, then the settings are stored as v13, so a failure runs it again next time.
- **The same function strips** `looks.saved`, which holds looks that haven't moved to Dexie yet.

**Built-in looks** drop their stage keys in `BUILT_IN_LOOKS`. They all equal the desktop defaults (§1), so no built-in changes on a desktop.

**Old look files** (`.pmlook.json`) still import. `readLookValues` reads `LOOK_KEYS`, so their camera, look-ahead and keyboard fields are dropped with the cost keys.

- **Old backups** (1.0–1.6) are treated like old look files: their saved looks lose their stage values, and no stages are made. See question 9.

**Backup 1.7** (`LIBRARY_VERSION`):

- **`stages`,** imported with the looks' rules:
  - an identical stage (same id and values) is skipped;
  - the same id with other values gets a new id;
  - a taken name becomes "Name (2)".
- **`lookOverrides`,** with the colour sets' rule (decision 129): an override set comes along only for a built-in not changed here. See question 12.
- 1.0–1.6 still import.

**Playlists:** `Playlist.stageId: string | null`, default null on read, so stored playlists need no Dexie upgrade.

## 5. Stages

- **Type:** `Stage { id, name, createdAt, updatedAt, values }`, as `Look`. `values` holds `STAGE_KEYS` only.
- **Core** (`src/core/stages/`, mirroring `src/core/looks/`):
  - `stageValue`, `stageSettings` (pure), `applyStage` (with `previous` for Undo), `isStageModified`, `captureStage`;
  - `toStageFile` and `readStageFile`: `pianomeister-stage`, version = the settings version. Import migrates, validates, drops unknown and cost keys, clamps, renames a taken name, gives a taken id a new one, never overwrites, and refuses a newer version;
  - `stageFileName`, `uniqueStageName`, `mergeStages` (for the backup).
  - Where the look code is generic (name uniqueness, file envelope, merge by id and values), it's shared, not copied.
- **Data:** `src/data/Stages.ts`, like `Looks.ts`.
- **UI:** `StagePicker.vue`, built from the parts of `LookPicker.vue` that are the same (select, `⋯` menu, naming form, status line). Those parts are factored into a shared component first, so the two pickers can't drift apart.
  - **Menu:** Save, Save as new…, Rename…, Duplicate, Delete (with Undo), Export stage, Export all stages, Import….
  - **With no stages:** "No stage saved", and only Save as new and Import are enabled.
  - **Picking a stage** applies its values with the same Undo notice as a look.
  - **"⟨Stage⟩ · modified"** shows while the stage keys differ from the stage. **Revert to ⟨Stage⟩** re-applies it.
  - Dropping a `.pmstage.json` on the sidebar imports it, as for look files.
- **Copy/paste:** nearly free. The clipboard code is the look's, with the file type as a parameter, and it adds two items to the `⋯` menu. I'd leave it out, as the spec says, unless you want it (question 8).

## 6. Set for all Looks

- **Pure core function:** `setForAllLooks(key, value, savedLooks, overrides, device)` returns:
  - the changed saved looks (`values[key]`, and `updatedAt`);
  - the new `lookOverrides`, with every built-in getting `{ [key]: value }`;
  - an Undo snapshot: each saved look's previous value of the key (or its absence), and the previous overrides.
  - Undo restores exactly that.
- **Linked keys go together:**
  - a colour select set to Custom also sets its `…Custom` key;
  - Note colours (`notes.palette`) also set the look's saved colour copy (`notes.paletteSaved`, decision 129), and Mono and Two-tone their colours.
  - The row knows its keys. See question 11.
- **A setting hidden in the current look** (its `visible` rule is false) is still applied as is.
- **Effective built-ins:** `effectiveLook(builtIn, overrides)` = the built-in's values with its overrides on top. It's used everywhere looks are listed or resolved: the pickers, playlists, export, and "modified".
  - **The benchmark keeps the original built-ins** (`BUILT_IN_LOOKS` directly), so its runs stay comparable.
- **A built-in with overrides:**
  - shows "⟨Name⟩ · modified" in warning colour (question 3);
  - its `⋯` menu gets **Reset to original** (clears its overrides, with Undo);
  - exporting it exports its effective values.
- **UI:** `SettingRow` gets an optional second icon button beside its reset: "Set for all looks", a layers icon, with the reset's size and opacity rules. Only look keys in the sidebar show it.
- **Notice:** in the top band (design rule 1), for example "Bloom strength set for 14 looks", with **Undo**. One Undo, for the last action only. It's the existing toast with Undo (decision 51).

## 7. The sidebar (mockup QGGlobalStages)

- **Built on the Playback options panel's pieces,** not its copied styles:
  - the `DockedPanel` header (title "Playfield", round ×);
  - `section-caps` headings;
  - `SettingRow` (label left, value right, the slider under it);
  - `SegmentedControl`;
  - 1 px dividers, no card, the app accent.
- **The glass `aside` goes.** The sidebar stays where it is, in the playfield panel's place, and keeps its other behaviour:
  - one panel at a time with the docked panels;
  - the playfield reflows;
  - Esc;
  - dropping a file.
- **Width:** **380 px**, the Playback options panel's width, instead of 360. The two panels then match and the playfield reflows the same way for both. The mockup's 420 px is the canvas's scale. See question 2.
- **Tabs** under the title: text tabs with an underline, as on the pages (`ManageTabs`' style). The open tab is remembered in `uiStateStore` (`sidebarTab`, in the same stored object as `sidebarSection`).
- **Stage tab:**
  - "Saved in stages · the same for every look";
  - the stage row (§5);
  - CAMERA, HIGHWAY (look-ahead) and KEYBOARD, always open, each with its reset. The keyboard's is "Reset keyboard to grand piano", as now.
  - Footer: Reset stage settings, and All settings….
- **Look tab:**
  - "Saved in looks · swaps when you pick a look";
  - the look row, unchanged, plus **Revert to ⟨Look⟩** while modified. **Update playlist look** stays in the row;
  - the eight sections in an accordion, one open at a time (`AppAccordion`, as now; the open one is remembered as now);
  - every setting with its reset and Set for all looks.
  - Footer: Reset look settings, and All settings….
- **Device tab:**
  - "This device only · never in looks, stages or backups";
  - the quality preset as a segmented control;
  - a line saying what it sets, for example "Medium sets bloom, particles and shader detail", with "· modified" as today;
  - DETAIL and RESOLUTION;
  - the render readout (frame time and resolution), now in the Render section, at the end of the tab.
  - Footer: Reset device settings, and All settings….
- **"Reset all playfield settings" goes:** the three footers replace it.
- **The listening note** ("Changes here last until you leave listening") stays under the tabs.

## 8. Playlists (mockup QGPlaylistStage)

- **Editor:** a **Stage** select right after the Look select in the playlist's header. It wraps onto the second row with Export and `⋯` when needed.
  - Options: "Current stage (no change)", the stages, and "Missing stage" for a missing reference.
  - The list on the left shows "Look: ⟨name⟩ · Stage: ⟨name⟩" when a stage is set.
  - The song table doesn't change.
- **Playback:**
  - **At the start,** `ListeningController` applies the stage as part of the overlay: the target settings are `stageSettings(lookSettings(own, look), stage)`.
  - **At seams,** the look eases as today; the stage is applied again unchanged, so it never moves within a playlist.
  - **What's kept aside widens** to `LOOK_KEYS ∪ STAGE_KEYS`, so `endOverlay` restores the player's own stage values too. Today that's already the case, since `LOOK_KEYS` includes them.
  - **Stage changes during listening last until listening ends,** as look changes do now (question 10).
- **Playlist file version 2** carries `stageId`; version 1 still imports, with null. A playlist imported without its stage shows "Missing stage" until a stage with that id is imported. See question 7 on carrying the stage itself.

## 9. The page shell fix

- **Measured:** I compared the × and the title's top on Library, Bookmarks, Playlists and Stats at 1440 × 900, 1472 × 828, 1472 × 700, 1472 × 620 and 1280 × 560, with and without a song loaded. **They match on every page**: × at y = 50, title at y = 59, frame at y = 32. So the e2e fixture's small library doesn't reproduce it.
- **The likely mechanism:** the frame's height is fixed (`100dvh − 64`, 32 px top margin), and the route page is `position: fixed; overflow: hidden`. `overflow: hidden` can still be scrolled programmatically.
  - When the Library opens it centres the current song with `scrollIntoView({ block: 'center' })`. That scrolls every ancestor with any scroll range, the route page included.
  - If anything in the Library's content (a longer header, notices, the details panel) makes the frame's content overflow, the route page gains a scroll range, and the centring moves the whole frame up, × and all. That fits "about 20 CSS px higher, title and × together".
- **Fix, in the shared shell:**
  - `.route-page` and `.page-frame` get `overflow: clip`. It looks the same, but nothing can scroll them, so no `scrollIntoView` or `focus()` inside any page can move the frame.
  - The frame's main column gets `min-height: 0` where it's missing, so overflow scrolls inside the page body, not past the frame.
- **e2e** (spec): the × and the title's top are equal on Library, Bookmarks, Playlists, Stats and Settings, at 1440 × 900 and 1472 × 828.
  - Plus a **can-fail case:** a Library with enough uploads that its content overflows, which must fail without the fix. I'll build the overflowing state first to reproduce your report. Your state would help (question 1).

## 10. Brief

- **Decision 121 rewritten:**
  - a look is the complete **look** of the playfield, not the setup;
  - what it holds, named by the Look tab's groups;
  - "self-contained" and "pure function of (settings, look, device)" kept;
  - built-ins can't be changed **except by Set for all Looks' overrides**.
- **New decision 134, Global playfield and Stages:**
  - the global, stage, look and device keys;
  - the three tabs;
  - Stages (storage, files, backup);
  - a stage per playlist;
  - the migration.
- **New decision 135, Set for all Looks:** the button, built-in overrides with "· modified" and Reset to original, the notice with Undo.
- **Updated:**
  - decision 75: backup 1.7, stages and look overrides;
  - decision 120: settings v13, the stored shape;
  - decision 126: a playlist's stage;
  - decision 129: overrides travel like colour set overrides.

## 11. Tests and order of work

**Unit tests** (as the spec lists, plus):

- the partition (§2);
- applying a look moves no global key, and applying a stage no look or cost key;
- Set for all Looks over saved looks, overrides and linked keys, with Undo exact;
- Reset to original;
- effective built-ins in playlists and export;
- stage file round trip and import rules;
- the migration: current values kept, stages from differing looks, identical sets merged, looks stripped, `looks.saved` too;
- backup round trip at 1.7 and a 1.6 import;
- playlist stage resolution, including a missing stage;
- the overlay restoring stage keys;
- seams keeping the stage;
- playlist file v1 and v2.

**e2e** (the spec's list):

- the three tabs, and the open tab remembered;
- picking a look leaves the camera;
- save, apply and Undo a stage;
- Set for all Looks with Undo, and "· modified" on a built-in;
- a playlist with a stage: applied at the start, unchanged at seams, the player's own back after;
- the page shell positions;
- existing sidebar tests updated for the tabs;
- a new `@stages` area tag, added to `scripts/e2e-affected.mjs`.

**Pixel tests:** unchanged, since no drawing changes.

- The fast loop runs where the sidebar or settings plumbing could touch the engine's settings path.
- Full validation runs once before the PR, on a clean build of the exact commit, with the commit id recorded.

**Order, small commits:**

1. The key sets and the registry and layout moves (§2–3), with tests. No UI yet.
2. Stages in core and data (§5), with Dexie v10, settings v13 and the migration (§4).
3. Set for all Looks in core, and effective built-ins (§6).
4. The sidebar rebuild (§7): the shared picker part, then `StagePicker`, the tabs and the icons.
5. Playlists (§8).
6. Backup 1.7.
7. The page shell fix with its e2e (§9). It can go first if you'd like it on its own.
8. The brief, then the report: the build next to each mockup, at the same size and state, with every difference named.

## 12. Questions

1. **The Library offset (§9):** I can't reproduce it with the e2e library. Which state shows it? How many songs, a song selected or current, opened from the player or Home, the browser zoom? The `overflow: clip` fix doesn't depend on the answer, but the e2e should fail without it, and that needs your state.
2. **Sidebar width:** 380 px, to match Playback options (today 360)? The mockup's 420 px is the canvas's scale.
3. **"· modified" means two things in the look select.**
   - Today, "Study · modified" means the screen differs from Study.
   - The spec also uses "Study · modified" (warning colour) for a built-in with overrides.
   - **My proposal:**
     - **in the list,** an overridden built-in is "Study · modified" in warning colour;
     - **in the closed select,** the screen differing from the picked look keeps today's "· modified", and an overridden built-in that's on screen unchanged shows "Study (modified)" in warning colour;
     - **both at once:** "Study (modified) · modified".
   - Or would you rather a different word for overrides, such as "Study · customised"?
4. **The keyboard in the Stage tab:** the mockup shows three rows and "+ 8 more keyboard settings". Show all 11 rows (my reading: the mockup abbreviates), or three plus a "More" expander?
5. **The Look tab's open fold:** remember the open section (as now), or start folded each time? My default: remember, as now.
6. **Missing references:** today a deleted playlist look shows "Current look". The spec wants "Missing stage" for stages. Should looks also show "Missing look" now, for consistency? My default: yes, both show "Missing …" and play with the current values.
7. **Playlist files and stages:** carry only the stage's id, as the spec says, or also the stage itself, as playlist files already carry their saved looks? Carrying it is little more work and avoids "Missing stage" after sharing a playlist. My default: carry it, with the looks' collision rules.
8. **Copy/paste stage:** nearly free (§5). Add Copy stage and Paste stage to the `⋯` menu, or leave them out? My default: leave them out.
9. **Old backups (1.0–1.6):** their saved looks' stage values are dropped, as for old look files. Or make stages from them as the upgrade does? My default: drop them; the upgrade migration covers this device's looks.
10. **Stage changes while listening:** today any look-key change while a playlist plays lasts until listening ends, and camera is a look key. Keep that for stage keys (my default), or keep camera, look-ahead and keyboard changes made during listening?
11. **Set for all Looks on linked keys:** confirm that a Custom colour also sets its custom value, and Note colours also set the look's saved colour copy (§6).
12. **Overrides in a backup:** the colour sets' rule, so a built-in's overrides come along only when that built-in isn't changed here? My default: yes.

## 13. Answers (plan approved, 2026-12-10)

1. **Library offset, reproduced by the reviewer.**
   - **When:** every time the Library opens, or is switched to from another tab, while the selected song is further down the list (134 songs, sorted by title, e.g. Divenire selected). With the first song selected it doesn't move.
   - **Fix:** `overflow: clip` in the shared shell. The song is still centred in the list itself.
   - **e2e:** a library long enough to scroll, a song far down selected. Open the Library, and switch to it from Bookmarks; the × and title must not move. It must fail without the fix.
2. **Width:** 380 px, as Playback options.
3. **Overrides are "customised":**
   - "Study · customised" (warning colour) for a built-in with overrides;
   - "· modified" keeps meaning the screen differs from the look;
   - both at once: "Study · customised · modified".
   - The same word in the look list, the playlist selects and the `⋯` menu. "Reset to original" stays.
4. **Keyboard:** all 11 rows in the Stage tab.
5. **Look tab:** the open section is remembered, as today.
6. **Missing references:** "Missing look" and "Missing stage", both playing with the current values.
7. **Playlist files** carry the stage itself, with the looks' collision rules.
8. **Copy/paste stage:** left out.
9. **Old backups:** their looks' stage values are dropped.
10. **Stage changes while listening** stay temporary, as today.
11. **Linked keys, confirmed:** a Custom colour sets its custom value; Note colours set the look's saved colour copy.
12. **Overrides in a backup:** the colour sets' rule.

**Order:**

- the page shell fix first, as its own commit with its e2e;
- then §11's order;
- stop for review after the sidebar rebuild (step 4), with the build next to the mockup.
