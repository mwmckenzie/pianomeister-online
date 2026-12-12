# Report: `fix/m9-1-saved-look-reload` (fix(m9.1): saved look lost on reload within milliseconds of saving)

From main at `e040e8e` (after #55). Roadmap item: "Saved look lost on reload within milliseconds of saving", found in milestone 11 Phase 5 (`docs/reports/feat-m11-phase5-ci.md`, round 2).

## Round 1 (2026-12-12): the fix and its tests; stopped before pushing

### The bug

- "Save as new…" put the new look in the store at once: the select showed it, and the picked id went to localStorage (settings, written on every change).
- The look itself was written to IndexedDB in the background (`setLooks`: `void Promise.all(writes)`).
- A reload before that write committed lost the look. The picked id still pointed at it, so the picker read "Custom".
- Playwright's reload straight after the select showed the name hit it 3 of 3 at Balanced (Phase 5).

### Which fix, and why

You offered two options: await the write before the select changes, or flush pending writes on `pagehide`.

- **Flushing on `pagehide` can't be made reliable.** The page doesn't wait for promises while it unloads, and an IndexedDB transaction still open then can be dropped. It would shrink the window, not close it.
- **Awaiting the whole state change** (the list and the pick, only after the write) would close it, but it opens a new race:
  - about 20 callers build the next looks state from `settings.looks` and expect it to change at once (apply, import, Undo, rename, delete);
  - a second call during the write would start from the old state and drop the first change.
- **So I awaited the write for the one thing the bug is about: the pick.**
  - `setLooks` still updates the list at once.
  - If the picked look is one still being written, the pick keeps its old value until that write resolves; then it changes, unless something else was picked meanwhile.
  - The select shows the new look only once it's in the database, and localStorage never points at a look the database doesn't have.
  - Dexie resolves an implicit read-write transaction only after it commits (`trans._completion`, checked in `node_modules/dexie`), so "resolved" means stored.
  - A reload in those milliseconds now loses at most the new look: the app reopens on the previous pick, never on a dangling one.
  - Picking an existing look, which writes nothing, changes at once as before.

### The other settings writes, checked for the same gap

**Same race, fixed the same way:**

- **Stages** (`setStages`, milestone 11.6): the picked stage id goes to localStorage, and the stage to the database without being awaited. "Save as new stage" had the same gap. The pick now waits for the stage's write.

**Un-awaited, but not this race** (nothing in localStorage points at the row, so a reload in the window loses only that edit and leaves nothing dangling):

- renaming, saving over, deleting and Undo of looks and stages: the same `setLooks`/`setStages` writes, with no new pick;
- `PlaylistsView.vue`: `store.save(...)` for entries added or removed and for renames (`void`); the open playlist isn't stored in localStorage.

**Not a gap:**

- looks moving out of localStorage (`reloadLooks`): awaited before localStorage drops them;
- the profile's active id: in the database beside the profiles, awaited;
- `songMemoryStore`, `uiStateStore`, `useHomeOnNewSession`, `qualityStore`: localStorage only, one write each;
- note colour sets: stored with the settings in the same localStorage entry.

### Tests

**Unit** (`src/ui/stores/settingsStore.spec.ts`, new):

| Test                                                            | Without the fix                       | With it |
| --------------------------------------------------------------- | ------------------------------------- | ------- |
| the pick of a new look is stored only once the database has it  | **fails**                             | passes  |
| a look picked while the write is pending stays picked           | passes (it guards the fix's own rule) | passes  |
| the pick of a new stage is stored only once the database has it | **fails**                             | passes  |

**E2e:**

- `visualPolish.spec.ts` "looks: apply with Undo, modified, save as new, persist, delete with Undo" reloads straight after the select shows "Neon night" again. The database wait added in Phase 5 is removed.
- `CI=1`, 3 runs each:
  - without the fix: **fails 2 of 3** ("Custom");
  - with it: passes 3 of 3.

### Validation

`src/` changed, so the full definition of done applies:

- `npm run check`: passes, **1329 unit tests** (3 new); lint has the 4 old warnings.
- `npm run build`: passes.
- `npm run test:e2e:affected` (tags `@smoke @looks @settings @colours @bench`): **70 passed**.
- `@stages` and `@playlists` (stages changed too): **17 passed**.

The performance rule's full validation isn't run. It's for renderer and performance changes: nothing here touches drawing or timing, only the order of two writes in the settings store. Say if you want it anyway.

### Docs

- **Roadmap:**
  - a history row for this PR: its number and merge date are placeholders (`#58`, `PR_DATE`), filled in when it's opened;
  - the saved-look item is marked fixed, in the planned list and in its two entries.

### Decisions not in the instructions

1. **A third way between the two you offered:** only the pick waits for the write (above).
2. **Stages fixed in the same PR:** the same race in the same store, which you asked me to fix where found.

### Review checklist

- [ ] The fix in `settingsStore.ts` (`setLooks`, `setStages`) and why not `pagehide`.
- [ ] The list of other writes.
- [ ] The tests failing without the fix.
- [ ] The roadmap's history row (#58).

## Round 2 (2026-12-12): pushed after #56 and #57; PR #58

- Merged `origin/main` (with #56 and #57) into the branch; the history table keeps #56's and #57's rows (both 2026-12-12), then #58's (pending).
- `npm run check` after the merge: one unit test failed in the first run, and I couldn't catch which; the next 8 runs (5 of the unit suite, 3 of `check`) passed, 1329 of 1329.
- PR #58 opened; its description notes that the stage part is a bug from milestone 11.6's work, fixed here as the same race with the same fix.
- The PR's checks (#58, `24720de`): all pass. check 1 min 46 s, counters, bench, E2E shards 1–4 (4.7–7.9 min), report.
