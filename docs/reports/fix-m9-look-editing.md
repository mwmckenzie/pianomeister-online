# fix(m9): look editing — autosave, edited built-ins, pins, Default

Branch `fix/m9-look-editing`, off main (`e7486f7`). Not part of #71.

**Number:** look editing ("· modified", Save, Save as new) arrived in milestone 9 (`docs/milestones/m9.md` item 18), so this is `fix(m9)`. Per roadmap rule 4, the PR description will also name each bug's own origin:

- "Default" disappearing: 9.1.
- The layers icon, the footer reset and the doubled "customised": 11.6.

## Round 1: the plan and mockups (2026-12-18)

**Nothing is built yet.** This round has the mockups and the plan. The questions below need answers first.

### The bugs, checked in the app (dev server, main)

| Bug                                             | Found                                                                                                                                                                                                                                                                                                        |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| "Default" disappears after switching away       | **Confirmed.** "Defaults" isn't a look: the picker shows it only while no look is picked and every setting is at its default. Once any look is picked, it's gone.                                                                                                                                            |
| The layers icon doesn't light up                | **Confirmed, and backwards.** It's lit when _some look has another value_, so it's lit on an untouched setting, and goes dim right after "Set for all looks", once every look matches.                                                                                                                       |
| "Reset look settings" deletes the look          | **Not reproduced as a deletion.** With Study or an own look picked, it puts the app's defaults on screen and the look reads "· modified". The look's appearance is gone from the screen, but the saved look is intact, even after a reload. It goes either way: Reset to original replaces it (your item 2). |
| Also found: "Classic · customised · customised" | After "Set for all looks", the closed picker repeats the word: the option's label has it, and the status after it adds it again. It goes with item 4.                                                                                                                                                        |

### Conflicts with the brief

Your decisions knowingly replace parts of two brief decisions. The brief's new text will be written with the build:

- **Decision 121:**
  - It says built-ins "can't be changed, renamed or deleted — only Save as new", with "· modified" and **Revert to ⟨Look⟩**, and Save for saved looks. That becomes autosave, "edited" built-ins and **Reset to original**.
  - "Default" becomes a built-in, first in the picker order.
- **Decision 135 ("Set for all looks"):** it copies the value into every look and into built-in overrides, with "· customised". That becomes **pins**.
- **Decision 122** (the note colour sets) gains "7 Color Default", if it ships as a built-in set (question 5).

### Mockups

Made in a scratch copy of the app on main, with the new header, pinned list, pinned row and menus hard-wired (two pins: Bloom strength and Note names). Desktop panel at its 380 px, phone upright at 360 × 740, the narrowest supported width.

![Desktop header](../design/fix-m9-look-editing/desktop-header.jpg)

![Desktop menus and a pinned row](../design/fix-m9-look-editing/desktop-menus.jpg)

![Phone](../design/fix-m9-look-editing/phone.jpg)

**What they show:**

- **Header, row 1:** the picker and ⋯. "· edited" in the warning colour, as "modified" is today, only on a changed built-in.
- **Header, row 2:**
  - Desktop: Save as new…, Copy look, and on the right ↺ Reset to original (changed built-ins only).
  - Phone: Save as new… and Copy look stay in ⋯ as today, so row 2 holds only Reset to original.
  - No Save, no Revert, no "Save current look…": the label is always "Save as new…".
- **Wrapping (item 6):** row 2's words are now fixed. Look names were what wrapped before, and names stay in the picker. Nothing wraps at 380 px or at 360 px. The build checks this with the longest built-in name ("Night Focus · edited") at both widths.
- **The pinned list:**
  - First in the tab, under the tab's one-line description: "PINNED FOR ALL LOOKS", then one row per pin with the layers mark, the setting's name, its value and × to unpin.
  - **Proposed:** hidden while nothing is pinned, so the tab starts with the picker. Tapping a name opens that setting's section.
- **A pinned row:** the layers icon lit in the primary colour, and an "All looks" tag after the name.
  - On a phone, the tag drops onto its own line under the name, because name, value and two icons fill 360 px. **Proposed:** keep that.
  - The icon's tooltip says "Pin for all looks", or "Unpin: each look its own" when pinned.
- **⋯ menu:**
  - Built-in: Export look, Import…, Paste look, plus "Export all my looks" when you have any.
  - Your own look: Rename…, Export look, Export all my looks, Import…, Paste look, Delete.
  - "Export current settings" goes: with autosave, the look _is_ what's on screen.
  - Reset to original is only on row 2, so there's one of it.
- **Footer:** the Look tab has no "Reset look settings"; Stage and Device keep theirs.
- **The list:** Default first, then the built-ins, then My looks. A changed built-in reads "⟨Name⟩ · edited" in the list. The capture has none changed; the build shows it.

**Not in the mockups:** the Bloom section is dim in the desktop pinned-row capture because bloom is off at this PC's quality level in the scratch copy. That's unrelated to pins.

### The plan

**Where things are kept** (`LooksState`, the database and localStorage as today):

- `active`: never null after the migration. New players get `builtin:default`.
- `saved`: your own looks, as today.
- `edits`: built-in id → the settings changed from its shipped values. These are today's `overrides`, renamed, since only edits will put things there now. A setting put back to the shipped value drops out, so "edited" clears by itself when nothing differs.
- `pins` (new): setting → value. One value for all looks.

**What's on screen:** the picked look (a built-in with its edits), with the pins on top. Picking a look, Reset to original, playlists' looks and Undo all go through that one function, so a pin always wins.

**Autosave:** every change to a look setting goes, in one place in the settings store, to:

- the pin, if the setting is pinned;
- otherwise the picked built-in's edits;
- otherwise your own look (with its `updatedAt`).

The database write waits until a slider stops for 300 ms, so a drag isn't hundreds of writes. A reload within that window still keeps the change, because localStorage holds the screen and the write finishes on load. Applying a look doesn't write back.

**Pins:**

- Pinning a setting also pins the settings that go with it (a Custom colour and its colour; Note colours and the copy of the set), as "Set for all looks" does today.
- Unpinning puts every look's own value back on screen. Both come with Undo.

**Reset to original:** clears the built-in's edits and puts its shipped values on screen, except pinned settings. Undo is offered.

**Default:**

- A built-in, `builtin:default`, named "Default", first in the list, with your file's 211 values. The missing "Keys you press (MIDI)" takes today's cyan.
- Like every built-in, all its values are fixed in `BUILT_IN_LOOKS`, so no later change to defaults moves it.
- An own look already called "Default" becomes "Default (2)". Your own "Practice - Solid Fill" stays as it is.

**Migration** (settings v17):

- Today's overrides become pins. "Set for all looks" always wrote every built-in with one value, so a key is pinned at that value. If a built-in was reset since, the picked look's value wins, else the first built-in's.
- The built-ins go back to unedited.
- Saved looks keep the values "Set for all looks" wrote into them. So unpinning those gives that value, not the one from before; the earlier value is gone already.
- The other two cases are questions 3 and 4.

**Backups and files:**

- Edits travel as overrides do today.
- Pins travel too, merged with this device's winning.
- Exports are question 6.

**Tests:**

- **Unit tests (core):**
  - Edits: put back to shipped, cleared.
  - Pins over looks.
  - Reset to original skipping pins.
  - Unpin restoring each look's value.
  - The migration from v16 (overrides to pins, a reset built-in, `active` null, a modified look).
  - Default first and present in every state.
- **E2e (`@looks`, `@stages`):**
  - Autosave survives closing the panel and switching looks, on both kinds of look, and a reload.
  - Reset to original skips pins.
  - The icon is lit only while pinned, through pin and unpin and a switch of look.
  - Unpin restores each look's value.
  - Default is never missing (switch away, reload).
  - The migration, from a seeded v16 store.
  - No wrap in the header at 380 and 360 px.
- **Existing tests** that use Save, Revert, "modified", "customised" or "Defaults" are rewritten for the new words.

**Not changed:** stages ("· modified", Save and Revert stay for stages), the colour set editor, listening's "Update playlist look".

### Questions for you

1. **↺ on one setting, and a section's reset, in the Look tab: reset to what?**
   - **Proposed:** in a built-in, its shipped value, so resetting everything it changed clears "edited". In your own look, Default's value.
   - The other choice is the app's default value as today, which after item 5 matches no look.
2. **Should the app's defaults become Default's values** (the registry), so "default" means one thing everywhere?
   - **Proposed: yes.** Otherwise a reset in your own look gives a mix that matches no look.
   - **Cost:** new players and fresh e2e pages draw Solid Fill (note names off, explosion and glitter on, bloom low). Tests that assume the old defaults are updated. The counters seed built-in looks, so they should stay. The benchmark runs before and after on Default at each tier, with a check at Minimal on software WebGL.
3. **Players with no look picked today** ("Defaults" or "Custom" in the picker):
   - **Proposed:** what's on screen becomes your own look "My look", picked, so nothing on screen changes. If it's exactly today's defaults, it's still saved as "My look", because Default now looks different.
4. **Players on a look with unsaved changes at the upgrade** ("· modified"):
   - **Proposed:** keep what's on screen. In your own look the changes are saved into it; on a built-in they become its edits. Nothing is lost, in line with "never loses a change".
5. **"7 Color Default":**
   - **Proposed:** a built-in note colour set, beside Default, Warm, Cool and the rest, so every look can pick it and the set editor can change and reset it.
   - The other choice is a copy carried only inside the Default look, which would read "7 Color Default (saved in look)" with "Save as a set".
6. **Copy look and Export: with or without your pins?**
   - **Proposed:** without. They're the look's own values, as pins are yours, not the look's. With pins, a shared look would carry your personal choices, such as note names on.
7. **Playlists and bookmarks with a look:**
   - **Proposed:** pins apply over a playlist's look too, as "a pin always wins".

### Checks

- Nothing built, so `npm run check` and e2e weren't run this round. The scratch copy only served the mockups and isn't part of the branch.
- The bugs were checked with a script against the dev server on main, and the file with a throwaway test.

### For you to review

- [ ] The mockups: header, pinned list, pinned row, ⋯ menus, desktop and phone.
- [ ] The tag on its own line on a phone.
- [ ] The pinned list hidden when empty.
- [ ] Questions 1 to 7.
- [ ] "Reset look settings": is there a case where it really deleted a look? If you have the steps, I'll reproduce it before the build.

## Round 1 answers (2026-12-18)

1. **↺ and Reset to original** go back to the look's own original:
   - for a built-in, its shipped values;
   - for your own look, the values it had when it was made (from the look it was saved from, or as imported), stored with it.

   So your own looks also show "edited" and get Reset to original. A setting put back to its original drops out of "edited".

2. The app's defaults become Default's values. Tests are updated, with the benchmark before and after.
3. No look picked at the upgrade: "My look", picked, its original being what's on screen.
4. Unsaved changes at the upgrade: what's on screen is kept.
5. "7 Color Default" ships as a built-in colour set.
6. Copy look and Export carry exactly what's on screen: pinned values are written in as the look's own values, and the pin itself is never written.
7. Pins also apply over a playlist's look.

Also: the pinned list is hidden while empty, and the tag on its own line on a phone is fine. Fix the phone overlap under "Saved in looks". Show the header for an edited own look, then build.

## Round 2: the build (2026-12-18)

### What changed

- **Core** (`src/core/looks/`):
  - `lookEditing.ts`, all pure:
    - where a change goes (pin, built-in edits, own look);
    - "edited";
    - what's shown (pins written in);
    - Reset to original;
    - pin and unpin;
    - adopting what's on screen at load;
    - originals for looks from before;
    - names freed from built-ins.
  - `currentLook.ts` replaces `effectiveLook.ts`.
  - `LookEdits` and `LookPins` replace `LookOverrides`, and `mergeLookEdits` replaces `mergeLookOverrides`.
  - `setForAllLooks.ts` is gone.
  - `Look.original` is new.
- **Default:**
  - `DEFAULT_LOOK_VALUES.ts` is your file, with "Keys you press (MIDI)" at its cyan. It's first in `BUILT_IN_LOOKS`, with `DEFAULT_LOOK_ID`.
  - "7 Color Default" is a built-in note colour set (`sevenColour`).
  - 63 registry defaults changed. A unit test holds every look setting's default equal to Default's value.
- **Settings v17** (`loadSettings.ts`, `V16_LOOK_DEFAULTS.ts`):
  - A look or store from before that lacks one of the changed keys gets its old default. This runs for files, localStorage, the database upgrade path, and saved looks the first time they're read.
  - Overrides become pins.
  - A pre-v17 store with no look picked gets "My look".
  - A saved look named "Default" becomes "Default (2)".
- **Store** (`settingsStore.ts`):
  - Every change to a look setting goes through one `commit`. That excludes listening and the benchmark, where changes stay temporary.
  - Saved looks are written 300 ms after a change stops, and on `pagehide`. On load, what's on screen is adopted, so a write cut short loses nothing.
  - Picking a look, Reset to original and unpinning recompute the screen from the state.
  - New: `pickLook`, `resetLook`, `pin`, `unpin`, `addPins`.
- **UI:**
  - `LookPicker`: no Save, Revert or "Export current settings"; Reset to original; Delete picks Default.
  - New: `PinnedList`, `PinButton` (was `SetForAllButton`), `PinTag`.
  - `PlayfieldSidebar` provides pinning. Its Look tab has no footer reset, and the tab note now scrolls with the content.
  - Playlists and the Welcome card use the looks as shown, with pins written in.
- **Backups:**
  - Built-ins' edits keep the `lookOverrides` field.
  - Pins go in an optional `lookPins`, so there's no new format version. Only settings not pinned here are added.
- **Brief:**
  - Decisions 121, 122 and 135 rewritten.
  - Decision 22 points at Default.
  - Decision 75 names edits and pins.

### Decisions not in the instructions

- **A pinned setting's own ↺ resets the pin** to the picked look's original value, for all looks. It's an explicit action on that setting. A group's reset, like Reset to original, skips pins.
- **Save as new… from an edited built-in** keeps that built-in's edits. They were already saved, so nothing is lost. Reset to original clears them.
- **"My look" only for stores from before v17.** A v17 store with no look picked (the app never writes one; the e2e seeds did) gets Default, keeping what's on screen as Default's edits.
- **Note colours can't be pinned from its row.** It has its own row component, which had no "Set for all looks" either; unchanged.
- **The phone overlap:**
  - Nothing slid under the line. The scroll area began right under "Saved in looks", so a row scrolled half out of view was cut at its top edge and read as overlapping.
  - The line now scrolls away with the content, on desktop too.
  - I tried `overflow: clip` on the sheet first. It fixed nothing, so it's reverted.
- **Version numbers:**
  - #71 (m18) already uses settings version 17 with its own migration 16. Whichever merges second renumbers its step to 18.
  - The backup format isn't bumped here, so it can't collide with #71's 1.9.

### Mockup and build

Same panel width, same pins (Bloom strength, Note names), same looks. Pixel diffs count pixels that differ by more than 24/255.

![Header](../design/fix-m9-look-editing/r2-desktop-header.jpg)

![Menus, list, pinned row](../design/fix-m9-look-editing/r2-desktop-menus.jpg)

![Phone](../design/fix-m9-look-editing/r2-phone.jpg)

Differences:

- **The dots after section names** (135 and 180 pixels in the two header pairs: all of the difference):
  - The mockup's compared against the app's defaults.
  - The build's compare against the picked look's original, so only the section actually changed (Lines & glow) has one.
  - Intended: the dot now means what "edited" means.
- **The edited own look:** no mockup; shown here as asked. "Recital practice · edited" and Reset to original, as for a built-in.
- **The list:** the build shows "Study · edited"; the mockup had nothing changed.
- **The desktop pinned row** (36,430 pixels): a different scroll position. The mockup was scrolled to Effects, the build captured with the list on top. The row itself (lit icon, "All looks") matches.
- **Phone, scrolled to the picker:** "Saved in looks…" scrolls away (the fix). Otherwise the same.

### Checks

- `npm run check`: passes, 1,763 unit tests. Lint: 0 errors, the same 31 warnings as main.
- **New unit tests:**
  - `lookEditing.spec.ts`, 14: Default equals the registry, where changes go, edited, originals, reset, pins, adopting the screen, old looks' originals, freed names.
  - `settingsStore.spec.ts`, 10: autosave across switch and reload, ↺ to the original, Reset to original skipping a pin, pin and unpin, the v16 upgrades, Default always listed.
  - Existing tests updated for Default's values and for the defaults an old store gets. They caught one bug in the new migration: an earlier step writes a missing key as `undefined`. Fixed.
- **E2e (`test:e2e:affected`, chromium and polish):** see "Final e2e run" below.
  - **New tests:**
    - a pin: lit only while pinned, one value across looks, unpin restores each look's own;
    - Reset to original skips a pin;
    - Default first, Undo, changes kept across closing the panel and a switch;
    - an own look's "edited" and Reset to original, the actions on one line, reload, delete picks Default;
    - the v16 → v17 upgrade.
  - **Seeds:** the chromium seeds are now at the current version, with exactly the render settings the old v6 seed became, minus bloom's three look settings. As v6 stores with no look, they had become "My look" on the old defaults, so tests weren't running what a new player gets.
- **Counters:** unchanged (`--project=counters`, 1 passed).
- **Benchmark,** the dense passage at every level. Before = main with the same cells added in a scratch build (drawing main's defaults); after = this branch, whose Default cells are in the full suite. Two runs each, run 1 / run 2:

  | GPU, engine ms  | Ultra       | High        | Balanced    | Lite        | Minimal     |
  | --------------- | ----------- | ----------- | ----------- | ----------- | ----------- |
  | Before (old)    | 0.56 / 0.53 | 0.48 / 0.48 | 0.49 / 0.50 | 0.58 / 0.57 | 0.42 / 0.56 |
  | After (Default) | 0.68 / 0.55 | 0.60 / 0.50 | 0.57 / 0.49 | 0.51 / 0.49 | 0.49 / 0.58 |
  | Draw calls      | 48 → 45     | 46 → 43     | 44 → 41     | 29 → 24     | 21 → 20     |

  | CPU 4×, engine ms | Ultra       | High        | Balanced    | Lite        | Minimal     |
  | ----------------- | ----------- | ----------- | ----------- | ----------- | ----------- |
  | Before (old)      | 2.81 / 2.57 | 2.02 / 2.51 | 2.34 / 2.41 | 1.94 / 1.95 | 1.74 / 1.78 |
  | After (Default)   | 2.83 / 2.44 | 2.40 / 2.40 | 2.29 / 2.45 | 1.96 / 1.98 | 1.85 / 1.75 |
  - Every cell held its cap (120 fps vsync, 30 at Lite and Minimal) with p95 8.4 / 33.5 ms. No note was late or lost.
  - At CPU 4× both builds had one run with 0.7 % dropped at Minimal.
  - **Floor** (no GPU, CPU 4×, 1280×720, Minimal, one run each): before 23 fps, p95 50.1 ms, 9.1 % dropped; after 28 fps, p95 41.7 ms, 0 % dropped.
  - Read: no measurable cost; Default draws a few calls fewer.

### Final e2e run

`npm run test:e2e:affected` on a clean build of `b8e77a8`: **344 passed** (chromium and polish), no failures and no retries, 4.8 minutes. It ran on 2026-12-18, after the PC's BIOS update and restart.

### Known issues

- **Note edge rims at load** (engine, not changed here):
  - Starting on any colour set but the old default, the note edge rims are drawn slightly differently at load than after the same set is picked again: about 725 pixels, a rim a touch lighter.
  - It never showed before, because everyone started on the colours the engine starts with. Now every new player starts on "7 Color Default".
  - Two tests (`visualPolish` note colours, `overview` piano roll) take their baseline after one recolouring, with a comment naming this.
  - It's outside this fix's goal, so it's not fixed here. Proposed for the roadmap.
- **Merging with #71:** the settings version (above).

### For you to review

- [ ] The build against the mockups, above; the dots meaning "edited".
- [ ] The edited own look's header.
- [ ] The phone: the line now scrolls away.
- [ ] A pinned setting's own ↺ resets the pin for all looks.
- [ ] By hand on the dev server, if you like: pick Study, change something, close the panel, switch to Classic and back, and reload. The change stays, and Reset to original clears it.
- [ ] The edge-rim issue: roadmap item, or fix with this?

## Round 3: the note edges at load, and the PR (2026-12-18)

PR #73 is open. It merges before #71, which then moves its settings migration to 18.

### The "edge rim" difference: a cage bug, fixed here

**Round 2's description was wrong.** It isn't the colours or the rims, and it isn't tied to the colour set: starting on the old default set shows it too (725 pixels).

![Before, fixed, and the difference](../design/fix-m9-look-editing/r3-note-edges.jpg)

- **What a player saw:** where a hand cage's border runs along a note, the border's colour was drawn over the note's edge, and the cage's faint fill over the note. At 900 × 720: 726 pixels, at most 29 of 255 levels, so subtle. It lasted until any look setting was changed, and came back with each song.
- **Cause:** notes are masked out of the cages (brief decision 115), but the masks were switched only when the settings were applied. Rolling's cages come from a worker after that, and nothing switched the masks on then.
- **Why it's new:** shown pedal sections also ask for the masks, and the old defaults had them on. Default has them off. Players with pedal sections off already had the bug.
- **Fix:** `syncStencil` in `Engine.ts` holds the mask switching, and also runs when the cages arrive. At load, 0 pixels now differ from the same set picked again.
- **Tests:** a new `@cages` test (the masks are on from the cages' arrival). The two tests with a workaround lost it. All three fail with the fix taken out.

### Two cage tests this branch had broken

CI failed on two `@cages` tests, and so did I locally. The e2e seeds start on Default since round 2, which uses Rolling; the tests assumed By bar. Both are updated. Round 2's affected run didn't include `@cages`, so it missed them: `src/engine` now maps to `@cages` too in `scripts/e2e-affected.mjs`.

### Checks

- `npm run check`: passes, 1,763 unit tests. Counters: unchanged.
- E2e, dev server: `@cages`, `@shortcuts` and `@midi`, 52 passed, plus the two colour tests. The full suite runs in CI on the PR.
- **Benchmark,** Default's dense passage, engine ms / GPU ms, run 1 and run 2. The PC was in use, so read it as a rough check:

  | GPU, CPU 4× | High                   | Balanced                | Lite                   |
  | ----------- | ---------------------- | ----------------------- | ---------------------- |
  | Before      | 7.54 / 9.7, 7.13 / 9.4 | 6.63 / 8.2, 5.72 / 7.1  | 3.85 / 8.3, 3.92 / 7.3 |
  | Fixed       | 5.12 / 6.6, 6.96 / 9.6 | 3.85 / 6.1, 7.21 / 10.4 | 4.46 / 7.9, 4.59 / 9.9 |
  | Draw calls  | 43 → 47                | 41 → 45                 | 24 → 28                |
  - On a GPU: within the noise.
  - On software WebGL at 1600 × 900, Lite goes from 117 to 167 ms a frame (median, both runs), because the masks are now drawn. Auto picks Minimal there, which has no masks.
  - Round 2's draw calls for Default were without the masks. With them, Default is about level with the old defaults (Balanced 44 → 45, Lite 29 → 28).

### For you to review

- [ ] The Look tab on the production build.
- [ ] The picture above.
