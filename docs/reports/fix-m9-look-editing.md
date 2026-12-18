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
