# Report: `chore/milestone-numbering` (milestone numbering rules, history, milestone 12's spec)

From main at `273f012` (after #54). Docs only, plus two code comments (below).

## Round 1 (2026-12-12): the rules, the history, the plan split; stopped before pushing

### What was done

- **The rules** (one goal per milestone; a whole number given when a milestone starts; `fix(mN)` after a merge):
  - at the top of `docs/roadmap.md`, "How milestones are numbered";
  - in CLAUDE.md, a short "Milestones" section before "Working rules".
- **"Milestone history"** at the top of `docs/roadmap.md`:
  - in merge order on `main` (`git log --first-parent main`, dates from each PR's merge date);
  - the number used at the time, date, PR and a one-line goal;
  - every milestone 11 PR has its own row: Phases 0, 1a–1e, 3a, 3b, 4 clock, 4 timing and 5; 11.5 and 11.6; and the fix PRs #43, #45 and #49 (#49 is docs only);
  - 11.5 and 11.6 are marked "Not performance; would be its own milestone under the new rule";
  - milestone 0 has no PR (committed straight to `main`, `c027fa3`);
  - #25 (e2e hardening) is listed as standalone;
  - dependency bumps and docs-only PRs (#1–#6, #11, #12) are left out, and the table says so.
- **The milestone table:**
  - 11 is done, pointing to the close-out in `docs/reports/feat-m11-phase5-ci.md`;
  - 12 is **Starter library** ("started"), pointing to its spec;
  - the old 12, "Tablet, MIDI out, offline", is gone.
- **Planned, in order (no numbers)**, after the table:
  1. the saved-look fix;
  2. Tablet and touch layouts;
  3. Offline;
  4. MIDI input;
  5. Practice analysis page;
  6. MIDI out and pedal/foot-switch mapping;
  7. Device validation.
- **A "Planned work" section** with each item's details. The old milestone 12 section's items went to Tablet and touch layouts (narrow/portrait layouts, pinch zoom, two-pass loading, the decoding note). Its "check the loop repeat's draw calls on the tablet" moved to Device validation, since it's a measurement on the device.
- **`docs/milestones/m12.md`** committed as given (not run through Prettier, so it stays byte for byte as unzipped).
- **No file, branch, report or PR renamed.**

### "Milestone 12" references changed to the item's name

| Where                                            | Before                                           | Now                                                                                              |
| ------------------------------------------------ | ------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| brief, decision 33                               | offline "stays in milestone 12"                  | "stays for Offline, a planned item in `docs/roadmap.md`"                                         |
| brief, decision 88                               | "so milestone 12 can add `{ kind: 'midi', … }`"  | "so MIDI out and pedal/foot-switch mapping (planned) can add…"                                   |
| brief, "Milestones" list                         | ended "11. Tablet, MIDI out, offline."           | 11. Performance on weak hardware; 12. Starter library; a note on the history and on planned work |
| roadmap, 7.5 row and the Shortcuts backlog entry | "MIDI pedal/foot-switch mapping in milestone 12" | "…(planned: MIDI out and pedal/foot-switch mapping)"                                             |
| roadmap, 11 row                                  | "Phase 0, was milestone 12"                      | "Phase 0" (the old number now clashes with Starter library)                                      |
| roadmap, "Why this order"                        | "11 → 12", "Tablet pass (12)"                    | "11 → Tablet and touch layouts"; Starter library (12), then the planned list                     |
| roadmap, the protected-zone table                | "milestone 12's layouts"                         | "Tablet and touch layouts (planned)"                                                             |
| roadmap, Device validation                       | "two-pass sample loading (milestone 12)"         | "(Tablet and touch layouts)"                                                                     |
| `src/core/commands/Binding.ts` (comment)         | "so milestone 12 can add…"                       | "so "MIDI out and pedal/foot-switch mapping" (roadmap) can add…"                                 |
| `src/core/settings/PlayerSettings.ts` (comment)  | "until MIDI out (milestone 12)"                  | "until MIDI out (planned, roadmap)"                                                              |

**Left as they are (records of their time, like the old names):**

- `docs/milestones/m11-performance.md`: the renumbering note ("the old 11 … becomes 12");
- `docs/milestones/m11-phase1c-plan.md` and `m11-phase1d-plan.md`;
- the reports `feat-m9-visual-polish.md`, `feat-m11-perf-hud.md`, `feat-m11-phase3-quality.md` and `feat-m11-phase5-ci.md` ("Tablet validation", the old name).

**Nothing numbered a milestone 13 or later.** I searched docs, CLAUDE.md, `src`, `e2e` and `scripts` for "milestone 1[2-9]" and the like; the other hits were ordinary numbers.

### Decisions not in the instructions

1. **The two code comments** in `src/` counted as "anywhere else that numbered a future milestone": comments only, no code change. Say if you'd rather keep `src/` untouched on a docs branch, and I'll revert them.
2. **Historical docs unchanged** (the list above).
3. **#25 and #49 are in the history**, as standalone and as an M11 fix (docs). The other docs-only PRs are left out.
4. **The "Planned work" details for MIDI input and the Practice analysis page are short**: nothing was written about them before. Practice analysis says "Spec first".

### Checks

- Prettier: the changed files pass (`m12.md` left as given).
- No other checks, as asked.

### Questions

1. **MIDI input against the brief:** the brief's v1 scope lists "MIDI input / play-along / scoring" as out of scope (line 31). It's now on the planned list. Should the scope line change now, or when its spec is written? The Planned work entry says the spec decides.
2. **The saved-look fix's prefix under rule 3:** saved looks in the database came with 9.1, and the race was found in milestone 11 Phase 5. `fix(m11)` (where it was found and promised) or `fix(m9.1)`?
3. **Phases 1d and 1e** (protected zone, page shell) weren't performance work either. Mark them like 11.5 and 11.6?

### Review checklist

- [ ] The rules in CLAUDE.md and at the top of the roadmap.
- [ ] The history table: order, dates, goals, the 11.5/11.6 marks.
- [ ] The milestone table and the planned list.
- [ ] The "milestone 12" changes, and the list of what's left as it was.
- [ ] `docs/milestones/m12.md` committed as given.
