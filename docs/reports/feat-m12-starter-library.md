# Report: `feat/m12-starter-library` (milestone 12: Starter library)

Spec: `docs/milestones/m12.md`. Plan: `docs/milestones/m12-plan.md`. From main at `54fbc0d` (after #59).

## Round 1 (2026-12-12): the plan, no code

### What was done

- **Process rules** (CLAUDE.md, Milestones, and the top of `docs/roadmap.md`):
  - 4: small fixes found together go out together, in one PR naming each fix's milestone;
  - 5: the history table is updated once per milestone, by its own branch; fix PRs don't touch `docs/roadmap.md`.
- **CLAUDE.md, Working rules:** never cancel the latest run on a PR's head commit.
- **History table:** #57's merge date (2026-12-12) and a row for #59 (standalone, 2026-12-12). **#58 (the saved-look fix) isn't merged**, so it has no row yet (plan question H).
- **`docs/reports/chore-ci-docs-only.md`:**
  - the note lost with the branch: the `changes` job compares the whole PR with its base, so the skip shows only after merge;
  - #59 was merged with `--admin` after run 1 (`c89f4a8`) was green.
- **The plan** (`docs/milestones/m12-plan.md`):
  - the four plan questions answered;
  - every candidate's source checked;
  - the list of tests, pixel cases and benchmarks that use the three songs;
  - the order of work;
  - eight questions.

### What the source check found

- **Mutopia:**
  - 23 candidates, 35 files;
  - every piece page exists, and its licence matches the spec;
  - every file downloads, and has two tracks, one per staff.
- **Added:**
  - candidate 21, Nocturne Op. 9 No. 2: Mutopia #1590, CC BY-SA 3.0;
  - the ten Swedish dances (CC BY 2.5).
- **To check:** 10 (Mozart K. 397, typeset from a 1951 edition), and 36 (Bartók No. 2, only 13 s).
- **piano-midi.de: not checked.** The site answers automated requests with HTTP 418, and I didn't try to get around the block. So its 16 entries are unverified: files, licence page and tracks per hand (question C).
- **The spec's "fixtures"** aren't copies. Since milestone 4 the tests read the three songs from `public/songs/`, so replacing them changes the tests in this milestone (question A).
- **The benchmark** uses Invention 1 as well as Canon (question B).

### Files outside the repo

- `C:\Users\Matt\Music\pm-candidates\mutopia\`: the 35 Mutopia MIDI files, the Clementi zip unpacked into `M804-zip\`, and the Bartók `.ly` in `ly\`.
- No sound was played; listening is your step (plan, section 8, step 1).

### Decisions not in the instructions

1. **No fetch from piano-midi.de**, rather than getting round its block.
2. **#1590 for candidate 21**, and **nr 9 and nr 1** proposed for the Swedish dances.
3. **MusicXML rendered by MuseScore 4** (installed) for our own files, since LilyPond isn't installed: plan question 4.

### Checks

- Docs only: Prettier on the changed files.
- **CI on this PR (the first live check of #59),** run on `6c98339`:

  | Workflow | Job                   | Result                                                |
  | -------- | --------------------- | ----------------------------------------------------- |
  | CI       | changes               | ran, success (8 s): docs only                         |
  | CI       | docs                  | ran, success (12 s): Prettier on the changed Markdown |
  | CI       | check                 | **skipped**                                           |
  | CI       | counters              | **skipped**                                           |
  | CI       | bench                 | **skipped**                                           |
  | E2E      | changes               | ran, success (9 s)                                    |
  | E2E      | e2e (the four shards) | **skipped**                                           |
  | E2E      | report                | **skipped**                                           |

  GitHub shows the PR as mergeable, state "clean": the skipped required `check` counts as passing, as #59 intended. A run that was 15–20 minutes of jobs on a code PR took about 25 s.

### Questions

The plan's section 9:

- A: the test fixtures;
- B: the benchmark's Invention 1;
- C: piano-midi.de;
- D: Mozart K. 397;
- E: the review flag on bookmarks;
- F: hand and meter overrides;
- G: the Swedish dances;
- H: #58's roadmap edits.

### Review checklist

- [ ] The two process rules, the cancel rule, the history rows, the CI report's note.
- [ ] The source table (plan section 2), and the five files to listen to (section 8, step 1).
- [ ] The answers to the four plan questions (sections 3–6).
- [ ] The test and benchmark list (section 7).
- [ ] Questions A–H.
