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

## Round 2 (2026-12-12): piano-midi.de checked; the review table, checks 2, 3, 4 and 6

### What you gave

- **The 16 piano-midi.de files** in `C:\Users\Matt\Music\pm-candidates\piano-midi`.
- **The licence wording** from piano-midi.de/copy.htm: CC BY-SA 3.0 Germany; attribution "Bernd Krueger, http://www.piano-midi.de". The files stay under that licence, and the app's code isn't affected by bundling them.

### How the checks ran (no sound)

- **Checks 2, 3 and 4** ran through the app's own code (`importMidi`, `guessSongMetadata`, `computeSongFacts`, `BarMap`, `detectSongHands` with the default split method, beam), in a throwaway Vitest file outside the commit, on all 52 files (36 Mutopia, 16 piano-midi.de).
- **Pickups:** where each file's first note falls in bar 1, and every Mutopia `.ly` source searched for `\partial`.
- **Check 6:**
  - each file was uploaded in a fresh browser context at the default look (High), headless, muted, with the silent stand-in samples;
  - screenshots at bar 1 and bar 9 went to `C:\Users\Matt\Music\pm-candidates\shots\`;
  - **all 52 opened with no console errors;**
  - I looked through the shots on four contact sheets.
- **Check 1** (licence) is in the plan's section 2. **Check 5** (sound) is yours. **Check 7** (tags) comes with the list.

### What the checks found

1. **piano-midi.de keeps the hands on separate tracks** ("Piano right", "Piano left"), **all on MIDI channel 0**.
   - Detection keys voices on track and channel, so it splits every file correctly: 85–90 %.
   - `mond_1` has a third track ("right second", the triplets) and `pathetique_2` two accompaniment tracks. Detection marks those "other" and the split method assigns them; check in listening and on the highway.
2. **No file is below the "Check hands" line (70 %).** The lowest is Bartók No. 2 at 73 %; the Mutopia files are 77–90 %.
3. **Pickups:**
   - **Six Mutopia files have one** (Für Elise, the Nocturne, the Venetian Boat Song, the Old French Song, Maple Leaf Rag; Tambourin's is half a bar).
   - LilyPond's MIDI starts the pickup at tick 0 with no short bar, so **every bar line in the app is early by the pickup**. That's check 3 failing for those six (plan question I).
   - **piano-midi.de pads its pickups** into a full first bar: Für Elise, Rondo alla Turca, Träumerei, The Happy Farmer, Chopin Op. 28 No. 4, Liebestraum. Bar lines are right; bar numbers run one ahead of the score's.
4. **Tempo: six Mutopia files play at exactly 60 bpm throughout:**
   - the Prelude in C (5), Elite Syncopations (1540), the Venetian Boat Song (1741), Clair de lune (1778), Gymnopédie (37) and Rumores de la Caleta (898);
   - 60 is LilyPond's default when a score has no tempo mark, so some of these will play at the wrong speed;
   - for your ear. A regenerated or re-tempoed file is the fix (noted in `changes`).
5. **Title guess:** 21 of the 36 Mutopia files come out as "control track", LilyPond's conductor-track name. The manifest sets titles, so it doesn't block anything; it's a roadmap item for uploads.
6. **On the highway:** nothing odd at the default look. The denser bands on piano-midi.de files are the alternate-bar shading at their tempo. Grieg's upper track reaches G1, which is crossed hands or staff changes in the score: check in testing.

### The review table

Checks 2, 3, 4 and 6 for every candidate file; 1 is in the plan, 5 and 7 are yours.

- **Import:** "control track" = the title is set in the manifest; every file parsed.
- **Bar map:** bars, main meter (+ changes), pickup.
- **Hands:** detection's confidence, and the voices' roles.
- **Highway:** bar 1 and bar 9 shots.
- **Recommendation:** provisional, before your listening.

| #   | File                                            | Licence           | Import (2)                     | Bar map (3)                            | Hands (4)                              | Highway (6)           | Recommendation                                     |
| --- | ----------------------------------------------- | ----------------- | ------------------------------ | -------------------------------------- | -------------------------------------- | --------------------- | -------------------------------------------------- |
| 1   | M5 Prelude in C                                 | PD                | "control track"                | 35 bars, 4/4; 60 bpm default           | 85 %: right, left                      | ok                    | keep; listen (tempo)                               |
| 1   | — (P `bach_846` wasn't downloaded)              |                   |                                |                                        |                                        |                       | —                                                  |
| 2   | M61 Invention 8                                 | PD                | "control track"                | 34, 3/4 (opens with a rest)            | 90 %                                   | ok                    | keep (also the benchmark's light song, question B) |
| 3   | M79 Musette                                     | PD                | "control track"                | 20, 2/4                                | 90 %                                   | ok                    | keep; short (20 s)                                 |
| 4   | M76 Minuet in G minor                           | PD                | "control track"                | 32, 3/4                                | 90 %                                   | ok                    | keep                                               |
| 5   | M550 Prelude in C minor                         | PD                | file name                      | 38, 4/4                                | 77 %                                   | ok                    | keep                                               |
| 6   | M487 Tambourin                                  | PD                | "control track"                | 62, 2/2; **half-bar pickup at tick 0** | 90 %                                   | ok                    | keep after the pickup fix (I)                      |
| 7   | M804 Clementi, 1st mvt                          | PD                | "control track"                | 38, 2/2                                | 90 %                                   | ok                    | keep (1st mvt)                                     |
| 8   | P mz_545_1                                      | CC BY-SA 3.0 DE   | "Sonate KV 545 1. Satz"        | 146, 4/4                               | 87 %                                   | ok                    | keep                                               |
| 9   | P mz_331_3                                      | CC BY-SA 3.0 DE   | "Klaviersonate No. 11 KV 331…" | 224, 2/4; pickup padded                | 90 %                                   | ok                    | keep                                               |
| 10  | M2034 Fantasia K. 397                           | PD (1951 edition) | "control track"                | 122, 2/2 + 1 change                    | 80 %                                   | ok                    | question D                                         |
| 11  | M931 Für Elise                                  | PD                | "control track"                | 105, 3/8; **pickup at tick 0**         | 90 %                                   | ok                    | P preferred                                        |
| 11  | P elise                                         | CC BY-SA 3.0 DE   | "Für Elise"                    | 126, 3/8; pickup padded                | 90 %                                   | ok                    | **keep (P)**                                       |
| 12  | P mond_1                                        | CC BY-SA 3.0 DE   | "Sonata No. 14 in cis-Moll…"   | 69, 4/4                                | 90 %; 3 tracks, "right second" = other | ok                    | keep; check the triplets' hand                     |
| 13  | P pathetique_2                                  | CC BY-SA 3.0 DE   | "Sonata No. 8 in C minor…"     | 73, 2/4 + 2 changes                    | 90 %; 2 accompaniment tracks = other   | ok                    | keep; check the accompaniment's hands              |
| 14  | P scn68_10                                      | CC BY-SA 3.0 DE   | "Fröhlicher Landmann…"         | 21, 4/4; pickup padded                 | 85 %                                   | ok                    | keep                                               |
| 15  | M354 Of Foreign Lands                           | PD                | file name                      | 22, 2/4                                | 80 %                                   | ok                    | either                                             |
| 15  | P scn15_1                                       | CC BY-SA 3.0 DE   | "Kinderszenen Op. 15"          | 44, 2/4 (repeats written out)          | 85 %                                   | ok                    | **keep (P)**                                       |
| 16  | P scn15_7 Träumerei                             | CC BY-SA 3.0 DE   | "Kinderszenen Op. 15"          | 33, 4/4; pickup padded                 | 87 %                                   | ok                    | keep (title to set)                                |
| 17  | M230 Inquiétude                                 | PD                | "control track"                | 31, 2/4                                | 90 %                                   | ok                    | keep                                               |
| 18  | P chpn-p4                                       | CC BY-SA 3.0 DE   | "Prelude No. 4, Op. 28"        | 26, 4/4; pickup padded                 | 90 %                                   | ok                    | keep                                               |
| 19  | P chpn-p15                                      | CC BY-SA 3.0 DE   | "Prelude No. 15, Op. 28"       | 89, 4/4                                | 85 %                                   | ok                    | keep                                               |
| 20  | P chpn_op7_1                                    | CC BY-SA 3.0 DE   | "Mazurka Op. 7 No. 1"          | 104, 3/4                               | 90 %                                   | ok                    | keep                                               |
| 21  | M1590 Nocturne Op. 9 No. 2                      | CC BY-SA 3.0      | "control track"                | 38, 12/8; **pickup at tick 0**         | 90 %                                   | ok                    | keep after the pickup fix (I)                      |
| 22  | P chpn_op66                                     | CC BY-SA 3.0 DE   | "Fantasie-Impromptu…"          | 138, 4/4                               | 90 %                                   | ok                    | keep                                               |
| 23  | M1023 Moment musical 3                          | PD                | "control track"                | 78, 2/4                                | 87 %                                   | ok                    | either                                             |
| 23  | P schumm-3                                      | CC BY-SA 3.0 DE   | "Sechs Moments Musicaux…"      | 78, 2/4                                | 85 %                                   | ok                    | **keep (P)**                                       |
| 24  | M1741 Venetian Boat Song                        | PD                | "control track"                | 56, 6/8; **pickup at tick 0**; 60 bpm  | 90 %                                   | ok                    | keep after fixes (I, tempo)                        |
| 25  | M2080 Old French Song                           | PD                | "control track"                | 33, 2/4; **pickup at tick 0**          | 87 %                                   | ok                    | keep after the pickup fix (I)                      |
| 26  | M781 Wedding Day                                | PD                | file name                      | 211, 4/4 + 2 changes                   | 90 %                                   | ok (upper reaches G1) | keep; check the crossings                          |
| 27  | P liz_liebestraum                               | CC BY-SA 3.0 DE   | "Liebestraum No. 3"            | 88, 6/4 + 5 changes; pickup padded     | 85 %                                   | ok                    | keep                                               |
| 28  | M1778 Clair de lune                             | PD                | "control track"                | 72, 9/8; 60 bpm                        | 85 %                                   | ok                    | P preferred                                        |
| 28  | P deb_clai                                      | CC BY-SA 3.0 DE   | "Suite bergamasque"            | 72, 9/8                                | 87 %                                   | ok                    | **keep (P)** (title to set)                        |
| 29  | P debussy_cc_6                                  | CC BY-SA 3.0 DE   | "Childrens Corner 6"           | 128, 2/4                               | 85 %                                   | ok                    | keep (title to set)                                |
| 30  | M37 Gymnopédie 1                                | PD                | "control track"                | 47, 3/4; 60 bpm                        | 90 %                                   | ok                    | keep; listen (tempo)                               |
| 31  | M263 The Entertainer                            | PD                | "The Entertainer"              | 152, 2/4                               | 90 %                                   | ok                    | keep                                               |
| 32  | M23 Maple Leaf Rag                              | PD                | "control track"                | 144, 2/4; **pickup at tick 0**         | 90 %                                   | ok                    | keep after the pickup fix (I)                      |
| 33  | M482 Solace                                     | PD                | "control track"                | 148, 2/4                               | 90 %                                   | ok                    | keep                                               |
| 34  | M1540 Elite Syncopations                        | PD                | "control track"                | 148, 2/4; 60 bpm                       | 90 %                                   | ok                    | keep; listen (tempo)                               |
| 36  | M2162 Bartók No. 2                              | PD                | "Romanian Folk Dance No. 2"    | 16, 2/4 (no repeats in the source)     | 73 %                                   | ok                    | keep with Nos. 1 and 3 (ours)                      |
| 37  | M898 Rumores de la Caleta                       | PD                | "control track"                | 167, 3/8 + 4 changes; 60 bpm           | 85 %                                   | ok                    | keep; listen (tempo)                               |
| 38  | M831 Swedish dance nr 9                         | CC BY 2.5         | file name                      | 38, 3/4                                | 90 %                                   | ok                    | keep                                               |
| 38  | M815 Swedish dance nr 1                         | CC BY 2.5         | file name                      | 24, 3/4                                | 85 %                                   | ok                    | keep                                               |
| 38  | the other eight dances (816, 820, 823, 826–830) | CC BY 2.5         | file name                      | 16–32 bars, 3/4                        | 85–90 %                                | ok                    | spares                                             |

Not in the table: 35 and 39 (to make), and the other two Clementi movements (`sonatina-1-1.mid`, 26 bars; `sonatina-1-2.mid`, 70 bars: both 90 %, ok).

### What changed in the docs

- **The plan:**
  - section 2's piano-midi.de rows: licence, file and tracks;
  - its summary, and the answer on tracks per hand;
  - question C answered;
  - **question I added** (the pickups).
- **The roadmap:** "Uploads from LilyPond get the title 'control track'", as a finding that doesn't block milestone 12.
- **Nothing from `pm-candidates` is committed.** The throwaway test files were deleted before the commit.

### Checks

- Docs only: Prettier on the changed files.
- CI on `ae9adf3`: docs only again: `changes` and `docs` ran, `check`, `counters`, `bench`, the E2E shards and `report` were skipped; the PR is mergeable ("clean").

### Questions (new or changed)

- **C:** answered.
- **I:** the six Mutopia pickups: pad the files (my proposal), or a first-bar offset in the manifest.
- **The P-or-M pairs** (11, 15, 23, 28): I'd take the piano-midi.de file in each (performed, with pickups padded); 15, 23 and 28 also have good Mutopia files if you prefer PD to BY-SA.
- **Still open:** A, B, D, E, F, G, H.

## Round 3 (2026-12-12): your answers; bands, tempos, repeats

### Your answers (plan section 9)

- **A:** split.
  - The e2e tests, pixel cases, contact sheets and benchmark move to the new songs, with baselines once at the end.
  - The unit tests use the old three, moved to `test-fixtures/midi/` with `git mv`; a roadmap line covers replacing them.
- **B:** Invention No. 8.
- **D:** Mozart K. 397 dropped.
- **E:** the "song replaced" mark is in scope.
- **F:** the overrides are dropped.
- **G:** Swedish nr 9 and nr 1 first.
- **H:** you merge #58; I then merge main and fix the row. **#58 is still open**, so that's still to do.
- **I:** the manifest's first-bar offset, wired in if needed.
- **The P-or-M pairs:** piano-midi.de, pending your listening.
- **The order of work** (plan section 8, step 5) now follows these: the `source` fields and the first-bar offset first, the mapping with the review mark, the tests split, the songs, then the e2e and benchmark move.

### The bands on the piano-midi.de highways (plan section 10)

- **What they are:** the alternate-bar shading and the bar lines. The tempo maps make no extra bars.
- **The bar counts match the scores:** Golliwogg 128, the Pathétique 73, the Moonlight 69.
- **Moment musical No. 3** has 78 bars in both versions, with identical lines at bar 9.
- **The density comes from the meter:** 2/4 bars are short, so more fit in the look-ahead.
- **Check 3 holds.** The Pathétique's single 9/16 bar and Liebestraum's 12/4 and 8/4 cadenza bars are the files' own, with the score's bar count.

### Tempos (plan section 10)

- **Clair de lune** doesn't need one: the piano-midi.de file is the one kept.
- **Proposed:**
  - Prelude in C (5): keep ♩ = 60, the typesetter's own choice;
  - Venetian Boat Song (1741): ♩. = 54, from "Allegretto tranquillo";
  - Gymnopédie (37): ♩ = 66, from "Lent et douloureux".
- **Need the edition's marks:** Elite Syncopations (1540), and Rumores de la Caleta (898), which wants one tempo per section.
- Each is set in the file and recorded in `source.changes`.

### Found: the Mutopia Gymnopédie plays once through

- 47 bars (141 s), where a performance is about 78 bars.
- The typesetter folded the written-out second half into a volta repeat that the MIDI doesn't unfold.
- Repeats are part of the listening and overview checks for every Mutopia file. Maple Leaf Rag does play its repeats.

### Checks

- Docs only: Prettier on the changed files.
- CI on `18c09c2`: docs only: `changes` and `docs` ran, the rest skipped; mergeable.

### Questions

- **The two tempo marks** (Elite Syncopations, Rumores): a PDF of each edition in `pm-candidates`, or the marks from you.
- **The Gymnopédie:** unfold its repeat in the file (recorded in `changes`), or keep it half length.
- **Your verdict on the five files** (plan question 2).

## Round 4 (2026-12-12): main merged; tempos set; the Gymnopédie unfolded

### Your answers

- **Tempos:**
  - Elite Syncopations and Rumores de la Caleta: a typical performance tempo, by section for Rumores, recorded as "tempo set by us; no mark in the source";
  - the others as proposed.
- **The Gymnopédie:**
  - write out the repeat exactly as the `.ly` has it, first and second endings included, recorded in `changes`;
  - then compare with a public domain edition;
  - if the halves differ beyond the repeat and its endings, make our own file from the edition (CC0);
  - no half-length piece in the library.
- **#58 merged:** main merged here, and the history row sorted.

### What was done

- **Main merged into this branch** (`079a998`). The history table's conflict is resolved in merge order: #59's row, then #58's, both 2026-12-12. #58's own roadmap edits (the saved-look item marked fixed) came in unchanged.
- **The prepared files** are in `C:\Users\Matt\Music\pm-candidates\prepared\`; the downloads stay untouched in `mutopia\`.
  - Made by a script outside the repo with `midi-file` (the parser and writer `@tonejs/midi` uses). It round-trips all five files byte for byte, so only what's listed below changes.
  - For the three tempo-only files, I checked that every event but the tempo events is identical to the download.

| File                      | Change                           | `source.changes`                                                                                                                                              | Result             |
| ------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| M1741 Venetian Boat Song  | tempo ♩ = 60 → ♩. = 54 (♩ = 81)  | "Tempo set from the score's mark (Allegretto tranquillo): ♩. = 54."                                                                                           | 56 bars, 123 s     |
| M1540 Elite Syncopations  | tempo ♩ = 60 → ♩ = 84            | "Tempo set by us; no mark in the source: ♩ = 84."                                                                                                             | 148 bars, 211 s    |
| M898 Rumores de la Caleta | one tempo per section (below)    | "Tempo set by us, by section; no metronome marks in the source."                                                                                              | 167 bars, 235 s    |
| M37 Gymnopédie No. 1      | repeat written out; tempo ♩ = 66 | "Repeat written out as the source has it (bars 1–31 twice, with the first and second endings); tempo set from the score's mark (Lent et douloureux): ♩ = 66." | **78 bars**, 213 s |
| M5 Prelude in C           | none (♩ = 60 kept)               | none                                                                                                                                                          | as downloaded      |

**Rumores' sections,** with bars from the source's `%%` bar comments, which agree with the bar map:

| Bars    | Mark in the source                  | Tempo            |
| ------- | ----------------------------------- | ---------------- |
| 1       | the opening arpeggio, fermata (3/4) | ♩ = 60           |
| 2–25    | no mark                             | ♩ = 88 (♪ = 176) |
| 26–69   | Meno tempo                          | ♩ = 72           |
| 70–71   | Lento (4/4, fermata)                | ♩ = 50           |
| 72–74   | Lento                               | ♩ = 54           |
| 75–94   | Tempo I°                            | ♩ = 88           |
| 95–119  | Adagio                              | ♩ = 50           |
| 120–165 | Meno mosso                          | ♩ = 66           |
| 166–167 | Lento (4/4)                         | ♩ = 50           |

**The Gymnopédie's repeat:**

- The source has `\repeat volta 2 { bars 1–31 } \alternative { bars 32–39 } { bars 40–47 }`.
- Its MIDI played the body once and then both endings: 31 + 8 + 8 = 47 bars.
- Written out, it's bars 1–31, 32–39, 1–31 again, 40–47: **78 bars**.
- **Checked:**
  - each part of the new file equals its source bars note for note;
  - no note crosses a cut;
  - the app reads 78 bars, ♩ = 66 and 90 % hands.
- **One bug, caught by that check and fixed:** where two parts meet, a note ending exactly on the shared bar line was first taken by both parts (a duplicate note-off).

### Next for the Gymnopédie: the comparison with an edition

- **The Mutopia source says only "Dover Edition"** (a reprint).
- **The file to compare with,** on IMSLP's page "3 Gymnopédies (Satie, Erik)":
  - the first edition of No. 1 (Paris: Dupré, 1888);
  - or, if that isn't there, the Rouart, Lerolle et Cie edition;
  - any edition from before Satie's death (1925) will do.
- **What I'd compare:** bar for bar, whether the written-out second half equals the first except for its ending (bars 32–39 against 40–47). If it doesn't, our own file from the edition, CC0.

### Checks

- Docs only on the branch (`pm-candidates` is outside the repo; the throwaway test file was deleted).
- CI on `06db4de` (including the merge of main): docs only: `changes` and `docs` ran, the rest skipped; mergeable.

### Questions

- **The Gymnopédie edition:** the PDF in `pm-candidates`.
- **Your verdict on the five** (plan question 2).
- **The tempos by ear:** Venetian Boat Song, Elite Syncopations, Rumores, Gymnopédie.

## Round 5 (2026-12-13): your listening verdict; the playability check; the proposed list

### Your verdict

- **Mutopia files are used as downloaded,** with no regenerating (plan question 2): the Prelude, the Clementi and The Entertainer are all fine.
- **Prelude in C: ♩ = 72,** recorded in `source.changes`.
- **Tempos fine as set:** Venetian Boat Song, Elite Syncopations, Rumores. Gymnopédie: sound, tempo and second half fine.
- **Moonlight:** the third track is assigned correctly.
- **Two hand problems:**
  - the Gymnopédie's opening gives the right hand chords it can't play;
  - in the Pathétique, the left-hand accompaniment track went to the right hand. Moved to the left by hand, it plays well.
- **Next:**
  - a playability check on every file;
  - the fixes, through the manifest if the app can ship a hand assignment, otherwise by moving notes between tracks;
  - a roadmap item for the Pathétique's detection;
  - the proposed final list.

### The playability check

- **Hands:** the app's own detection, with its default split, gives each note's hand, as a player opening the song would see it.
- **Per hand, two rules:**
  - **width:** a chord (notes starting within 40 ms of each other) spans more than 16 semitones (a major tenth);
  - **notes:** more than 5 notes sound at a chord's onset.
- **Not counted as sounding:**
  - a note ending within 60 ms of the onset (legato overlap);
  - a note whose key has been struck again since: a held key can't be struck.
  - The second exclusion was a refinement. Without it, piano-midi.de's Clair de lune "held" 6–9 notes in bars 10, 12, 15, 17 and 60, where its file overlaps repeated chords.
- **Bars as the score numbers them:**
  - the six Mutopia pickups shifted by their length;
  - piano-midi.de's padded pickups shifted by one, as the manifest's first-bar offset will do.
- **All 52 files:**
  - the 36 Mutopia files (the Clementi's three movements included) and the 16 piano-midi.de files;
  - the prepared version of a file where one exists.
- **No sound:** it ran as a throwaway Vitest file in `src/`, now deleted. A copy is kept with the scratch tools outside the repo.

### Every file that fails, and where (as downloaded, with today's detection)

44 of the 52 files pass. The 8 that fail:

| File                                                  | Hand, rule       | Bars                                                       | What                             | Cause                                                                                                                                                                                                                                                                       |
| ----------------------------------------------------- | ---------------- | ---------------------------------------------------------- | -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M37 Gymnopédie (unfolded)                             | R width          | 5–6, 13–14, 36, 44–45, 52–53, 75                           | up to 21 semitones (A3–F♯5)      | The accompaniment chords are a voice of their own on the treble staff (bars 1–18 and both endings), so LilyPond wrote them into the treble track. From bar 19 the source moves them to the bass staff.                                                                      |
| P pathetique_2                                        | R width, R notes | width: 10–15, 17–20, 22, 42–44, 60–61, 65–70; notes: 42–43 | width up to 50 (D♯2–F6); 6 notes | Detection put "Accompaniment left" in the right hand (roadmap item below).                                                                                                                                                                                                  |
| P pathetique_2, with "Accompaniment left" set to left | L width          | 3, 5, 7–8, 29–36, 53–58                                    | 17–19 (e.g. F2 + C4 together)    | The theme's three statements (bars 1–8, 29–36, 51–58) have no "Accompaniment right": the right hand plays the accompaniment under the melody there. Elsewhere, with both accompaniments, "Accompaniment left" is the left hand's, next to the bass (checked in bars 10–11). |
| P mond_1                                              | R width          | 60, 62–66                                                  | up to 36 (G♯2–G♯5)               | The coda's bass theme (G♯2, the dotted rhythm) is in the melody track "Piano right first".                                                                                                                                                                                  |
| P chpn-p15 Raindrop                                   | R width          | 4, 8, 23, 79                                               | 17 (C4–F5, an eleventh)          | The inner C under the melody is in the right track; the left hand is free on that beat.                                                                                                                                                                                     |
| P liz_liebestraum                                     | L width          | 2–4, 8–9, 13, 15–16, 20–22                                 | up to 28 (C2–E4)                 | The tenor melody is in the left track, struck with the bass. The right hand comes in on the half beat, so its thumb is free for the melody.                                                                                                                                 |
| P deb_clai Clair de lune                              | L width          | 17                                                         | 19 (E♭1–B♭2)                     | The B♭ belongs to the right hand: the Mutopia source has it in the right hand's lower voice, crossing to the bass staff (`rhDownGreen`, `\cl`).                                                                                                                             |
| M781 Troldhaugen                                      | R notes, R width | 45–47, 183–185                                             | 8 notes, 24 semitones            | On beat 4, the right hand's chord (A♭5–A♭6) and the left hand's (A♭4–E♭5) are both in the upper track: the source moves the left hand's chord to the upper staff.                                                                                                           |
| M1778 Clair de lune (Mutopia)                         | L width          | 17                                                         | 19                               | The same B♭ as above. Not used: the piano-midi.de file is the one kept.                                                                                                                                                                                                     |

**Still failing after the fixes, and left as they are:** these are the score as written, not a hand assignment.

| File              | Bars                           | What                                                                                                               |
| ----------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| Troldhaugen       | R notes: 48, 186               | A 5-note chord over a whole note: the whole note is held by the pedal.                                             |
| Troldhaugen       | L width: 72, 92, 104, 124, 136 | Rolled chords: marked `\arpeggio` in the source.                                                                   |
| Clair de lune (P) | R notes: 17; L notes: 15, 17   | The low E♭ octave and the B♭ are written to last 3 beats while the hands play on: the pedal holds them.            |
| Pathétique        | L width: 24, 26                | B♭1 with E♭3, and B♭1 with F3 and A♭3: chords in the bass track as downloaded. **Do these play as you have them?** |

### Found along the way: Troldhaugen's left hand runs early

- **LilyPond rounds quintuplet sixteenths down:** 76 ticks each instead of 76.8 (384 ppq), so each 5-note group ends 4 ticks early.
- **The lower staff has 14 such groups:** seven around bars 49–51 and seven in the reprise. From bar 49 its notes ran 28 ticks (0.07 beat) early against the upper staff's, and 56 ticks (0.15 beat) early after the reprise's groups.
- **Its meter changes drifted with it:** the 2/4 at tick 85988 instead of 86016. The bar map takes the earlier of the two tracks' events, so every bar line from bar 57 sat 0.07 beat early.
- **Fixed in the prepared file:**
  - each group's notes are put at 76.8-tick steps;
  - everything after a group moves on by the 4 ticks it lost.
- **Checked:**
  - both tracks' meter changes now fall on the same ticks;
  - the upper track is unchanged;
  - every note keeps its pitch and velocity, and the lower track's notes move by 0–56 ticks.
- **Scanned every other file:** no other track drifts. Rumores de la Caleta's onsets sit 4–5 ticks (about 1 % of a beat) off the grid in both tracks, 1 tick apart: invisible, so left alone.
- **A roadmap item** (below), since uploads from LilyPond can hit it.

### The fixes: moving notes, not the manifest

- **The app can't ship a hand assignment for a bundled song today.**
  - The manifest has no hands field, and detection reads the file alone.
  - Adding one would be small: voice roles by `track:channel`, used in place of detection's guess. But it's an app change, and the spec keeps those to the licence fields (with your additions: the first-bar offset and the review mark).
- **It wouldn't be enough anyway.**
  - In all but the Pathétique, the wrong notes share a track with right ones, which a per-track assignment can't separate.
  - Even the Pathétique's track changes hands by section.
- **So the notes move between tracks** in the prepared files, recorded in `source.changes`.
  - Every note keeps its pitch, time, length and velocity, checked file by file. Only its track changes, and its channel where the tracks' channels differ.
  - Re-run on the prepared files with today's detection, every file gets the right hands: all pass except the score-as-written cases above.
  - CC BY-SA allows changes as long as they're indicated, which the `changes` field does.

| File                       | Moved                                                                                                           | `source.changes` (to add)                                                                                                                                                                             |
| -------------------------- | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M37 Gymnopédie             | 151 notes, treble track → bass track                                                                            | "The accompaniment chords moved from the treble track to the bass track: the left hand plays them."                                                                                                   |
| P pathetique_2             | all 622 notes of "Accompaniment left": 210 → "Accompaniment right", 412 → "Piano left"; its track is left empty | "The 'Accompaniment left' track's notes moved: in the theme's statements (bars 1–8, 29–36, 51–58) to 'Accompaniment right', elsewhere to 'Piano left', so each track holds one hand's notes."         |
| P mond_1                   | 21 notes, bars 60–67, "Piano right first" → "Piano left"                                                        | "The coda's bass theme (bars 60–67) moved from 'Piano right first' to 'Piano left'."                                                                                                                  |
| P liz_liebestraum          | 87 notes, bars 1–24, F3 and up, "Piano left" → "Piano right"                                                    | "The tenor melody in bars 1–24 moved from 'Piano left' to 'Piano right' (played by the right hand's thumb)."                                                                                          |
| P deb_clai                 | 1 note, bar 17, "Piano left" → "Piano right"                                                                    | "Bar 17's B♭ moved from 'Piano left' to 'Piano right', as the score's voices have it."                                                                                                                |
| P chpn-p15 (reserve)       | 4 notes, "Piano right" → "Piano left"                                                                           | "The inner C in bars 4, 8, 23 and 79 moved from 'Piano right' to 'Piano left'."                                                                                                                       |
| M781 Troldhaugen (reserve) | the timing fix, and 18 notes, upper → lower                                                                     | "The lower staff's timing restored where LilyPond's rounding of 14 quintuplets made it run up to 56 ticks early; the left hand's chord on beat 4 of bars 45–47 and 183–185 moved to the lower track." |
| M5 Prelude in C            | tempo only                                                                                                      | "Tempo set by us: ♩ = 72 (the typesetter's ♩ = 60 replaced)."                                                                                                                                         |

- **To check by playing:**
  - **Liebestraum:** I couldn't check the hands against a score; Mutopia has no source for it. The move gives the melody to the right hand's thumb. If your edition gives it to the left hand, the bass must be rolled, and the move should go.
  - **Pathétique:** the theme's statements now go to the right hand, which differs from what you tried (all of "Accompaniment left" in the left hand). The check shows that version needs F2 and C4 together in the left hand in bars 3, 5 and 7.
- **All prepared files are in** `C:\Users\Matt\Music\pm-candidates\prepared\`, under the downloads' names. The downloads stay untouched.

### The proposed final list

32 pieces, one file each. Difficulty follows the spec's estimates, which held up in testing. Once you approve it, the list moves into the plan (section 11 has this round's decisions).

| #   | Piece                                     | File                                       | Licence         | Difficulty         | Genre            | Changes                          |
| --- | ----------------------------------------- | ------------------------------------------ | --------------- | ------------------ | ---------------- | -------------------------------- |
| 1   | Bach: Prelude in C, BWV 846               | M 5                                        | PD              | intermediate       | baroque          | tempo ♩ = 72                     |
| 2   | Bach: Invention No. 8, BWV 779            | M 61                                       | PD              | intermediate       | baroque          |                                  |
| 3   | Bach (Petzold): Minuet in G, BWV Anh. 114 | **T, to make**                             | CC0             | early intermediate | baroque          |                                  |
| 4   | Pachelbel: Canon in D, our arrangement    | **T, to make**                             | CC0             | intermediate       | baroque          |                                  |
| 5   | Clementi: Sonatina Op. 36 No. 1, 1st mvt  | M 804 (`sonatina-1.mid`)                   | PD              | early intermediate | classical        |                                  |
| 6   | Mozart: Sonata K. 545, 1st mvt            | P `mz_545_1`                               | CC BY-SA 3.0 DE | intermediate       | classical        |                                  |
| 7   | Mozart: Rondo alla Turca                  | P `mz_331_3`                               | CC BY-SA 3.0 DE | late intermediate  | classical        |                                  |
| 8   | Beethoven: Für Elise                      | P `elise`                                  | CC BY-SA 3.0 DE | intermediate       | classical        |                                  |
| 9   | Beethoven: Moonlight Sonata, 1st mvt      | P `mond_1`                                 | CC BY-SA 3.0 DE | intermediate       | classical        | hands (coda)                     |
| 10  | Beethoven: Pathétique, 2nd mvt            | P `pathetique_2`                           | CC BY-SA 3.0 DE | late intermediate  | classical        | hands                            |
| 11  | Schumann: The Happy Farmer                | P `scn68_10`                               | CC BY-SA 3.0 DE | early intermediate | romantic         |                                  |
| 12  | Schumann: Träumerei                       | P `scn15_7`                                | CC BY-SA 3.0 DE | intermediate       | romantic         |                                  |
| 13  | Chopin: Prelude in E minor                | P `chpn-p4`                                | CC BY-SA 3.0 DE | early intermediate | romantic         |                                  |
| 14  | Chopin: Mazurka Op. 7 No. 1               | P `chpn_op7_1`                             | CC BY-SA 3.0 DE | intermediate       | romantic, polish |                                  |
| 15  | Chopin: Nocturne Op. 9 No. 2              | M 1590                                     | CC BY-SA 3.0    | late intermediate  | romantic         |                                  |
| 16  | Chopin: Fantaisie-Impromptu               | P `chpn_op66`                              | CC BY-SA 3.0 DE | advanced           | romantic         |                                  |
| 17  | Tchaikovsky: Old French Song              | M 2080                                     | PD              | early intermediate | romantic         |                                  |
| 18  | Liszt: Liebestraum No. 3                  | P `liz_liebestraum`                        | CC BY-SA 3.0 DE | advanced           | romantic         | hands (bars 1–24)                |
| 19  | Debussy: Clair de lune                    | P `deb_clai`                               | CC BY-SA 3.0 DE | advanced           | impressionist    | hands (one note)                 |
| 20  | Debussy: Golliwogg's Cakewalk             | P `debussy_cc_6`                           | CC BY-SA 3.0 DE | advanced           | impressionist    |                                  |
| 21  | Satie: Gymnopédie No. 1                   | M 37                                       | PD              | intermediate       | impressionist    | repeat written out, tempo, hands |
| 22  | Joplin: The Entertainer                   | M 263                                      | PD              | late intermediate  | ragtime          |                                  |
| 23  | Joplin: Maple Leaf Rag                    | M 23                                       | PD              | advanced           | ragtime          |                                  |
| 24  | Joplin: Solace                            | M 482                                      | PD              | late intermediate  | ragtime          |                                  |
| 25  | Gershwin: Prelude No. 2                   | **T, to make**                             | CC0             | late intermediate  | jazz             |                                  |
| 26  | Bartók: Romanian Folk Dances Nos. 1–3     | **T, to make** (No. 2's notes from M 2162) | CC0             | intermediate       | folk, hungarian  |                                  |
| 27  | Albéniz: Rumores de la Caleta             | M 898                                      | PD              | advanced           | folk, spanish    | tempos by section                |
| 28  | Swedish dance No. 9 (1814 collection)     | M 831                                      | CC BY 2.5       | early intermediate | folk, swedish    |                                  |
| 29  | Swedish dance No. 1 (1814 collection)     | M 815                                      | CC BY 2.5       | early intermediate | folk, swedish    |                                  |
| 30  | Carolan's Concerto                        | **T, to make**                             | CC0             | intermediate       | folk, celtic     |                                  |
| 31  | The Londonderry Air                       | **T, to make**                             | CC0             | early intermediate | folk, celtic     |                                  |
| 32  | Sí Bheag Sí Mhór                          | **T, to make**                             | CC0             | early intermediate | folk, celtic     |                                  |

- **By difficulty:** 9 early intermediate, 11 intermediate, 6 late intermediate, 6 advanced.
- **By genre:**

  | Genre         | Pieces |
  | ------------- | ------ |
  | baroque       | 4      |
  | classical     | 6      |
  | romantic      | 8      |
  | impressionist | 3      |
  | ragtime       | 3      |
  | jazz          | 1      |
  | folk          | 7      |

- **By licence:**

  | Licence                         | Pieces |
  | ------------------------------- | ------ |
  | PD                              | 9      |
  | CC BY-SA 3.0 DE (piano-midi.de) | 13     |
  | CC BY-SA 3.0 (the Nocturne)     | 1      |
  | CC BY 2.5 (the Swedish dances)  | 2      |
  | CC0 (ours)                      | 7      |

- **Still to make:**
  - Minuet, Canon, Gershwin and the three Celtic pieces;
  - Bartók Nos. 1 and 3. My proposal is one file for Nos. 1–3, with No. 2's notes from Mutopia (PD, recorded in `changes`): No. 2 alone is 13 s.

**Passed but not proposed (the reserve):** every one of these passes the checks and could replace a piece above.

| Candidate                                                      | Why it's in the reserve                       |
| -------------------------------------------------------------- | --------------------------------------------- |
| Musette (M 79)                                                 | 20 s                                          |
| Minuet in G minor (M 76)                                       | close to the Minuet in G                      |
| Prelude in C minor (M 550)                                     | a third Bach keyboard piece                   |
| Tambourin (M 487)                                              |                                               |
| Of Foreign Lands and Peoples (P `scn15_1`)                     | a second short Schumann                       |
| Inquiétude (M 230)                                             | 26 s                                          |
| Raindrop Prelude (P `chpn-p15`; prepared, hands moved)         | a fifth Chopin                                |
| Moment musical No. 3 (P `schumm-3`)                            |                                               |
| Venetian Boat Song (M 1741; prepared, tempo)                   |                                               |
| Wedding Day at Troldhaugen (M 781; prepared, timing and hands) | 366 s; the list has 6 advanced pieces already |
| Elite Syncopations (M 1540; prepared, tempo)                   | a fourth Joplin rag                           |
| The other eight Swedish dances                                 |                                               |

**Dropped:**

- Fantasia K. 397 (your answer D).
- The Mutopia files of the four pieces where piano-midi.de's is used: 931, 354, 1023, 1778.

### Roadmap items added

- **Detection gives extra tracks their channel's hand,** which is how the Pathétique's accompaniment went right.
- **LilyPond's quintuplets drift,** which is how Troldhaugen's left hand ran early.

### Checks

- Docs only on the branch:
  - the candidate and prepared files are outside the repo;
  - the throwaway test file is deleted;
  - the scripts are in the scratch folder.
- CI on `42fed7d`, docs only: `changes` and `docs` ran and passed; `check`, `counters`, `bench`, the e2e shards and `report` were skipped. The PR is mergeable.

### Questions

1. **The list:** approve it, or swap pieces in from the reserve.
2. **Bartók:** one file for Nos. 1–3, or three files?
3. **The Pathétique's theme statements in the right hand,** and **the Liebestraum melody in the right hand:** do they play as you'd play them?
4. **The Gymnopédie edition:** does "second half fine" settle it, or do you still want the comparison with the 1888 edition?
5. **A permanent guard:** the playability check as a unit test over every bundled song, so a future file can't ship with hands a player can't play. It would be a small pure function in `core/hands` with its own tests, run over `public/songs` in `npm run check`. In scope, or a roadmap item?

## Round 6 (2026-12-13): beginner pieces, PDMX, the list again

### Your answers (round 5)

- **The list:**
  - accepted, with Moment musical No. 3 (P `schumm-3`) and the Venetian Boat Song (M 1741, prepared) added from the reserve;
  - Elite Syncopations stays in the reserve.
- **Scope split:**
  - this milestone ships the ready files plus our Minuet and Canon;
  - Gershwin, Bartók Nos. 1–3 (one file) and the three Celtic pieces become the planned item "Starter library: our own arrangements", right after milestone 12.
- **Pathétique and Liebestraum:** both splits are right. You'll confirm them by ear on the highway.
- **The Gymnopédie:** settled, with no edition comparison.
- **The playability check** becomes a unit test over every bundled song, in this milestone.
- **New:**
  - beginner and late-beginner pieces (real repertoire), with two difficulty tags below early intermediate;
  - 21 Mutopia candidates to check;
  - a capped PDMX search;
  - then the list again, with about 40–45 pieces.

### What changed in the docs

- **Spec (`m12.md`):**
  - the goal now reads "beginner to advanced";
  - rule 5 gains `beginner` (about grade 1–2) and `late beginner` (about grade 2–3), and says "real repertoire, not nursery tunes";
  - a new section, "Changes after the start", records the beginner levels, the scope split and the playability guard, all dated.
- **Roadmap:**
  - milestone 12's row: about 40–45 pieces, beginner to advanced;
  - "Starter library: our own arrangements" second in the planned list, with its own section;
  - a new idea: track names in UTF-16 import as garbled titles (below).
- **Plan:**
  - section 8: our own files in this milestone are Minuet and Canon only;
  - step 5.4 now covers the prepared files, the PDMX conversion, the new tags and the playability test (a pure function in `core/hands` plus a test over the manifest, in `npm run check`);
  - a new section 12 for this round.

### The Mutopia beginner candidates (A)

- **Checked as before:**
  - **licence:** read from each piece page;
  - **checks 2, 3 and 4:** the app's own import, bar map and hand detection;
  - **check 6:** the highway at bar 1 and bar 9, paused, so no sound;
  - **playability:** round 5's rules.
- **Where things are:**
  - downloads: `C:\Users\Matt\Music\pm-candidates\mutopia-beginner\` (with `ly\`);
  - shots: `shots-beginner\`.
- **Every file:**
  - imports with no errors;
  - splits hands at 70–90 %;
  - passes the playability check;
  - draws normally on the highway.
- **Every title comes out as "control track"** (roadmap item from round 2), so all titles are set in the manifest.
- **Mozart's K. 2** names its tracks in UTF-16: a new roadmap item.

| Id   | Piece                                                   | Licence      | As downloaded                   | Repeats in the MIDI           | Level (yours) | Proposed |
| ---- | ------------------------------------------------------- | ------------ | ------------------------------- | ----------------------------- | ------------- | -------- |
| 77   | Bach: Minuet in G, BWV Anh. 116                         | PD           | 40 bars, 58 s, ♩ = 125          | not written out               | beginner      | **yes**  |
| 1014 | Bach: Minuet in B♭, Anh. 118                            | PD           | 26 bars, 78 s, ♩ = 60 (default) | not written out, with endings | beginner      | reserve  |
| 1612 | Bach: Minuet in A minor, Anh. 120                       | PD           | 28 bars + pickup, 64 s, ♩ = 80  | not written out               | beginner      | **yes**  |
| 1770 | Mozart: Minuet K. 2                                     | PD           | 24 bars, 72 s, ♩ = 60 (default) | first half not written out    | beginner      | **yes**  |
| 647  | Schumann: Melody, Op. 68 No. 1                          | CC BY-SA 2.5 | 24 bars, 96 s, ♩ = 60           | written out                   | beginner      | **yes**  |
| 650  | Schumann: Soldiers' March, Op. 68 No. 2                 | CC BY-SA 2.5 | 48 bars, 47 s, ♩ = 120          | written out                   | beginner      | **yes**  |
| 651  | Schumann: Humming Song, Op. 68 No. 3                    | CC BY-SA 3.0 | 24 bars, 95 s, ♩ = 60           | written out                   | beginner      | reserve  |
| 202  | Burgmüller: La Candeur, Op. 100 No. 1                   | PD           | 23 bars, 36 s, ♩ = 152          | not written out, with endings | beginner      | **yes**  |
| 1016 | Bach: Polonaise in G minor, Anh. 119                    | PD           | 16 bars, 48 s, ♩ = 60 (default) | not written out               | late beginner | reserve  |
| 1614 | Bach: March in E♭, Anh. 127                             | PD           | 28 bars + pickup, 71 s, 𝅗𝅥 = 96 | not written out               | late beginner | **yes**  |
| 203  | Burgmüller: Arabesque, Op. 100 No. 2                    | PD           | 33 bars, 26 s, ♩ = 152          | not written out, with endings | late beginner | **yes**  |
| 218  | Burgmüller: La Pastorale, No. 3                         | PD           | 29 bars, 51 s                   | not written out               | late beginner | reserve  |
| 214  | Burgmüller: Innocence, No. 5                            | PD           | 17 bars, 27 s, ♩ = 112          | not written out, with endings | late beginner | **yes**  |
| 215  | Burgmüller: Progrès, No. 6                              | PD           | 16 bars, 29 s                   | not written out               | late beginner | reserve  |
| 653  | Schumann: Little Piece, Op. 68 No. 5                    | CC BY-SA 2.5 | 24 bars + pickup, 86 s          | none                          | late beginner | reserve  |
| 691  | Schumann: Hunting Song, Op. 68 No. 7                    | CC BY-SA 3.0 | 56 bars + pickup, 72 s          | written out                   | late beginner | reserve  |
| 655  | Schumann: The Wild Horseman, Op. 68 No. 8               | CC BY-SA 2.5 | 32 bars + pickup, 38 s          | written out                   | late beginner | **yes**  |
| 675  | Schumann: Folk Song, Op. 68 No. 9                       | CC BY-SA 2.5 | 24 bars, 82 s, ♩ = 60–108       | none                          | late beginner | reserve  |
| 2032 | Tchaikovsky: Morning Prayer, Op. 39 No. 1               | PD           | 24 bars, 70 s                   | none                          | late beginner | reserve  |
| 1806 | Tchaikovsky: March of the Wooden Soldiers, Op. 39 No. 5 | PD           | 48 bars, 40 s, ♩ = 140          | none                          | late beginner | **yes**  |
| 232  | Kuhlau: Sonatina Op. 20 No. 1, 1st mvt                  | PD           | 80 bars, 159 s, ♩ = 120         | exposition not written out    | late beginner | **yes**  |

- **Licences, from each piece page:**
  - the Schumann pieces are CC BY-SA, with attribution "Philippe Hézaine" (Peters edition);
  - the rest are Public Domain, with the editions Bach-Gesellschaft, Breitkopf (Mozart), Collection Litolff (Burgmüller), Schirmer 1904 (Tchaikovsky) and Schott (Kuhlau).
- **Pickups** (`\partial` in the source, at tick 0 in the MIDI) are in 1612, 1614, 653, 655 and 691. The manifest's first-bar offset covers them, as for the six in round 2.
- **Repeats:**
  - the Schumann sources unfold theirs for the MIDI;
  - every other source with repeats plays each half once, as the Gymnopédie did.
  - Following your rule there (no half-length pieces), the proposed files have their repeats written out, exactly as each source has them.

**The proposed files, prepared** (in `pm-candidates\prepared\`):

| File                 | Change (`source.changes`)                                                                     | Result                  |
| -------------------- | --------------------------------------------------------------------------------------------- | ----------------------- |
| 77 Minuet Anh. 116   | repeats written out: 1–16 twice, 17–40 twice                                                  | 80 bars, 115 s          |
| 1612 Minuet Anh. 120 | repeats written out, both halves twice                                                        | 56 bars + pickup, 126 s |
| 1770 Mozart K. 2     | first half written out twice, as the source repeats it; tempo ♩ = 104 (no mark in the source) | 32 bars, 55 s           |
| 202 La Candeur       | repeats written out with the first and second endings                                         | 38 bars, 60 s           |
| 1614 March Anh. 127  | repeats written out, both halves twice                                                        | 56 bars + pickup, 140 s |
| 203 Arabesque        | both repeats written out with their endings                                                   | 55 bars, 43 s           |
| 214 Innocence        | both repeats written out, the first with its endings                                          | 32 bars, 51 s           |
| 232 Kuhlau           | exposition written out twice, as the source repeats it                                        | 111 bars, 221 s         |
| 647 Melody           | tempo ♩ = 92, from the source's "pas vite" (the typesetter's ♩ = 60 replaced)                 | 24 bars, 63 s           |

- **How:** the round-4 script (`rearrange`), driven by the bar counts read from each `.ly`.
- **Checked:**
  - every part of each file equals its source bars note for note;
  - no note crosses a cut;
  - no source note is left out;
  - the app reads the bar counts above, the hands at 87–90 %, and every file passes the playability check.
- **Found and handled:** in 1612 and 1614 each half ends with a spacer rest (`s4`) that LilyPond plays as a silent beat. That puts the second half a beat off the bar lines in the downloads. The written-out files leave the spacer out, so every bar line falls where the score has it. The spacer held no notes.
- **For your ear:** the two tempos set by us (K. 2 at ♩ = 104, the Melody at ♩ = 92). The rest keep the typesetters' tempos.

### PDMX (B): capped at about an hour

- **The dataset:** "PDMX: A Large-Scale Public Domain MusicXML Dataset" (Zenodo record 15571083, CC BY 4.0). It has 254,077 MuseScore scores.
- **What I used:**
  - its metadata file, its subset lists, its metadata records and its MIDI renderings, all in the scratch folder outside `pm-candidates`;
  - only the `no_license_conflict` subset (222,856 scores: 189,714 with the Public Domain Mark, 33,142 CC0), piano only.
- **How I judged each hit:**
  - its MuseScore record: the uploader, the licence, whether the uploader marked it as their own work, and a "transcription" tag;
  - its MIDI: whether a left hand is there at all.
- **The MusicXML** of the three proposed scores went into `C:\Users\Matt\Music\pm-candidates\pdmx\`, each with its metadata record. The 2.3 GB of archives were deleted after.

| Searched for                                                                                      | What PDMX has                                                                                                                                                                                                                 | Usable?                                                                  |
| ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Türk                                                                                              | 1 score: "Das Rondo im Kleinen"                                                                                                                                                                                               | **yes**                                                                  |
| Gurlitt                                                                                           | 5 scores                                                                                                                                                                                                                      | **yes**, 2 proposed, 3 in the reserve                                    |
| Bartók, For Children                                                                              | about 40 scores, all from the **January 1945 revision** (published 1946), as the composer field says                                                                                                                          | **no:** fails rule 1 (published after 1931)                              |
| Bartók, other                                                                                     | Mikrokosmos (Sz. 107, published 1940)                                                                                                                                                                                         | **no:** same rule                                                        |
| Carolan's Concerto                                                                                | 29 scores, every one a bare melody line (no left hand), mostly bulk copies from shared "Misc tunes" accounts                                                                                                                  | **no piano setting**                                                     |
| Sí Bheag Sí Mhór                                                                                  | 34 scores: melody lines only, plus one with a modern performer's name                                                                                                                                                         | **no piano setting**                                                     |
| Londonderry Air                                                                                   | 57 scores. The few piano settings are uploads not marked as the uploader's own work, so their arranger is unknown; the best known is tagged "transcription". The one the uploader did mark as their own (CC0) is melody only. | **no:** no setting that's clearly public domain or CC0 as an arrangement |
| Easy folk settings (Greensleeves, Skye Boat Song, Scarborough Fair, The Water is Wide and others) | 291 scores, 27 with a left hand, 6 of them CC0 and the uploader's own: a Skye Boat Song (965 notes, not beginner), four parts of one "The Water is Wide", and a carol                                                         | **no beginner piano setting**                                            |

- **So the Celtic pieces stay ours,** in the follow-up item. Our own arrangement of a traditional tune is the clean route.

**The three proposed PDMX scores:**

| Piece                                                                      | MuseScore URL                                      | Licence | Arranger / typesetter                                                                                     | Arrangement status                                                             | Checks (on PDMX's own MIDI)       | Level         |
| -------------------------------------------------------------------------- | -------------------------------------------------- | ------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | --------------------------------- | ------------- |
| Türk: Das Rondo im Kleinen (Handstücke für angehende Klavierspieler, 1792) | https://musescore.com/user/13620466/scores/3971066 | CC0 1.0 | no arranger: Türk's own piece, typeset by the account of Musikschule Tastenläufer (credited in the score) | clear: a public domain original, and the typesetter waives any rights with CC0 | 40 bars, 44 s; hands 80 %; passes | beginner      |
| Gurlitt: Op. 82, a piece from the set                                      | https://musescore.com/user/24795991/scores/5996532 | CC0 1.0 | no arranger: Gurlitt's own, typeset by user "odikrause"                                                   | clear, as above                                                                | 32 bars, 33 s; hands 80 %; passes | beginner      |
| Gurlitt: Träumerei                                                         | https://musescore.com/user/15479/scores/26659      | CC0 1.0 | no arranger: Gurlitt's own, typeset by user "Eric"                                                        | clear, as above                                                                | 44 bars, 65 s; hands 90 %; passes | late beginner |

- **In the reserve:**

  | Piece                                           | Typeset by      | Notes                  |
  | ----------------------------------------------- | --------------- | ---------------------- |
  | Gurlitt: "Nordische Klänge" (3882866)           | Tastenläufer    | CC0                    |
  | Gurlitt: a second piece from Op. 82 (3971246)   | Tastenläufer    | CC0                    |
  | A 16-bar Sonatina credited to Gurlitt (5056911) | a music academy | CC0, no composer field |

- **Still to do for these:**
  - **the Gurlitt opus numbers:** neither score says which piece of Op. 82 it is, or which opus the Träumerei comes from. I'd find them in an IMSLP edition for `source.edition`, or record "Gurlitt, from Op. 82" as the score has it.
  - **the MIDI:** made from the MusicXML with MuseScore 4 in step 5.4, and recorded in `source`. PDMX's own MIDI was used only for the screening.
  - **the credit:** the dataset is CC BY 4.0, so `CREDITS.md` names PDMX alongside each score's MuseScore URL, even though the scores themselves are CC0.

### The list again (C)

**Shipped in milestone 12: 44 pieces.** The 29 from round 5 that stay here, with your two additions, plus 15 beginner and late-beginner pieces.

| #   | Piece                                                   | File                           | Licence         | Level              | Genre            |
| --- | ------------------------------------------------------- | ------------------------------ | --------------- | ------------------ | ---------------- |
| 1   | Bach: Minuet in G, BWV Anh. 116                         | M 77 (prepared)                | PD              | beginner           | baroque          |
| 2   | Bach: Minuet in A minor, BWV Anh. 120                   | M 1612 (prepared)              | PD              | beginner           | baroque          |
| 3   | Mozart: Minuet in F, K. 2                               | M 1770 (prepared)              | PD              | beginner           | classical        |
| 4   | Schumann: Melody, Op. 68 No. 1                          | M 647 (prepared)               | CC BY-SA 2.5    | beginner           | romantic         |
| 5   | Schumann: Soldiers' March, Op. 68 No. 2                 | M 650                          | CC BY-SA 2.5    | beginner           | romantic         |
| 6   | Burgmüller: La Candeur, Op. 100 No. 1                   | M 202 (prepared)               | PD              | beginner           | romantic         |
| 7   | Türk: Das Rondo im Kleinen                              | PDMX 3971066                   | CC0             | beginner           | classical        |
| 8   | Gurlitt: from Op. 82                                    | PDMX 5996532                   | CC0             | beginner           | romantic         |
| 9   | Bach: March in E♭, BWV Anh. 127                         | M 1614 (prepared)              | PD              | late beginner      | baroque          |
| 10  | Burgmüller: Arabesque, Op. 100 No. 2                    | M 203 (prepared)               | PD              | late beginner      | romantic         |
| 11  | Burgmüller: Innocence, Op. 100 No. 5                    | M 214 (prepared)               | PD              | late beginner      | romantic         |
| 12  | Schumann: The Wild Horseman, Op. 68 No. 8               | M 655                          | CC BY-SA 2.5    | late beginner      | romantic         |
| 13  | Tchaikovsky: March of the Wooden Soldiers, Op. 39 No. 5 | M 1806                         | PD              | late beginner      | romantic         |
| 14  | Kuhlau: Sonatina Op. 20 No. 1, 1st mvt                  | M 232 (prepared)               | PD              | late beginner      | classical        |
| 15  | Gurlitt: Träumerei                                      | PDMX 26659                     | CC0             | late beginner      | romantic         |
| 16  | Bach (Petzold): Minuet in G, BWV Anh. 114               | T, to make                     | CC0             | early intermediate | baroque          |
| 17  | Clementi: Sonatina Op. 36 No. 1, 1st mvt                | M 804                          | PD              | early intermediate | classical        |
| 18  | Schumann: The Happy Farmer                              | P `scn68_10`                   | CC BY-SA 3.0 DE | early intermediate | romantic         |
| 19  | Chopin: Prelude in E minor                              | P `chpn-p4`                    | CC BY-SA 3.0 DE | early intermediate | romantic         |
| 20  | Tchaikovsky: Old French Song                            | M 2080                         | PD              | early intermediate | romantic         |
| 21  | Swedish dance No. 9                                     | M 831                          | CC BY 2.5       | early intermediate | folk, swedish    |
| 22  | Swedish dance No. 1                                     | M 815                          | CC BY 2.5       | early intermediate | folk, swedish    |
| 23  | Bach: Prelude in C, BWV 846                             | M 5 (prepared)                 | PD              | intermediate       | baroque          |
| 24  | Bach: Invention No. 8, BWV 779                          | M 61                           | PD              | intermediate       | baroque          |
| 25  | Pachelbel: Canon in D, our arrangement                  | T, to make                     | CC0             | intermediate       | baroque          |
| 26  | Mozart: Sonata K. 545, 1st mvt                          | P `mz_545_1`                   | CC BY-SA 3.0 DE | intermediate       | classical        |
| 27  | Beethoven: Für Elise                                    | P `elise`                      | CC BY-SA 3.0 DE | intermediate       | classical        |
| 28  | Beethoven: Moonlight Sonata, 1st mvt                    | P `mond_1` (prepared)          | CC BY-SA 3.0 DE | intermediate       | classical        |
| 29  | Schumann: Träumerei                                     | P `scn15_7`                    | CC BY-SA 3.0 DE | intermediate       | romantic         |
| 30  | Chopin: Mazurka Op. 7 No. 1                             | P `chpn_op7_1`                 | CC BY-SA 3.0 DE | intermediate       | romantic, polish |
| 31  | Schubert: Moment musical No. 3                          | P `schumm-3`                   | CC BY-SA 3.0 DE | intermediate       | romantic         |
| 32  | Mendelssohn: Venetian Boat Song, Op. 30 No. 6           | M 1741 (prepared)              | PD              | intermediate       | romantic         |
| 33  | Satie: Gymnopédie No. 1                                 | M 37 (prepared)                | PD              | intermediate       | impressionist    |
| 34  | Mozart: Rondo alla Turca                                | P `mz_331_3`                   | CC BY-SA 3.0 DE | late intermediate  | classical        |
| 35  | Beethoven: Pathétique, 2nd mvt                          | P `pathetique_2` (prepared)    | CC BY-SA 3.0 DE | late intermediate  | classical        |
| 36  | Chopin: Nocturne Op. 9 No. 2                            | M 1590                         | CC BY-SA 3.0    | late intermediate  | romantic         |
| 37  | Joplin: The Entertainer                                 | M 263                          | PD              | late intermediate  | ragtime          |
| 38  | Joplin: Solace                                          | M 482                          | PD              | late intermediate  | ragtime          |
| 39  | Chopin: Fantaisie-Impromptu                             | P `chpn_op66`                  | CC BY-SA 3.0 DE | advanced           | romantic         |
| 40  | Liszt: Liebestraum No. 3                                | P `liz_liebestraum` (prepared) | CC BY-SA 3.0 DE | advanced           | romantic         |
| 41  | Debussy: Clair de lune                                  | P `deb_clai` (prepared)        | CC BY-SA 3.0 DE | advanced           | impressionist    |
| 42  | Debussy: Golliwogg's Cakewalk                           | P `debussy_cc_6`               | CC BY-SA 3.0 DE | advanced           | impressionist    |
| 43  | Joplin: Maple Leaf Rag                                  | M 23                           | PD              | advanced           | ragtime          |
| 44  | Albéniz: Rumores de la Caleta                           | M 898 (prepared)               | PD              | advanced           | folk, spanish    |

- **Counts by level (44):**

  | Level              | Pieces |
  | ------------------ | ------ |
  | beginner           | 8      |
  | late beginner      | 7      |
  | early intermediate | 7      |
  | intermediate       | 11     |
  | late intermediate  | 5      |
  | advanced           | 6      |

- **By genre:**

  | Genre         | Pieces |
  | ------------- | ------ |
  | baroque       | 7      |
  | classical     | 9      |
  | romantic      | 19     |
  | impressionist | 3      |
  | ragtime       | 3      |
  | folk          | 3      |

- **By licence:**

  | Licence                         | Pieces |
  | ------------------------------- | ------ |
  | PD                              | 19     |
  | CC BY-SA 3.0 DE (piano-midi.de) | 14     |
  | CC BY-SA 2.5 (Mutopia)          | 3      |
  | CC BY-SA 3.0 (the Nocturne)     | 1      |
  | CC BY 2.5 (the Swedish dances)  | 2      |
  | CC0 (PDMX)                      | 3      |
  | CC0 (ours: Minuet, Canon)       | 2      |

- **By composer,** among the 15 beginner pieces:

  | Composer    | Pieces |
  | ----------- | ------ |
  | Bach        | 3      |
  | Schumann    | 3      |
  | Burgmüller  | 3      |
  | Gurlitt     | 2      |
  | Mozart      | 1      |
  | Türk        | 1      |
  | Tchaikovsky | 1      |
  | Kuhlau      | 1      |

- **Still to make here:** the Minuet and the Canon.
- **After the follow-up item, "Starter library: our own arrangements":** 49 pieces. It adds Gershwin's Prelude No. 2 (late intermediate, jazz), Bartók's Romanian Folk Dances Nos. 1–3 (intermediate, folk, hungarian) and three Celtic pieces (early intermediate to intermediate, folk, celtic). Jazz and Celtic arrive only then.
- **The reserve:**

  | Group                     | Pieces                                                                                                                                                                                                    |
  | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | from round 5              | Musette, Minuet in G minor, Prelude in C minor, Tambourin, Of Foreign Lands and Peoples, Inquiétude, Raindrop (prepared), Troldhaugen (prepared), Elite Syncopations (prepared), the other Swedish dances |
  | from this round (Mutopia) | 1014, 1016, 651, 653, 675, 691, 215, 218, 2032                                                                                                                                                            |
  | from this round (PDMX)    | the three Gurlitt scores above                                                                                                                                                                            |

### Checks

- **No sound:**
  - the unit checks ran as a throwaway Vitest file;
  - the highway shots were a throwaway Playwright file, run headless with every song paused and stepped bar by bar.
  - Both are deleted, with copies kept outside the repo.
- **On the branch:** docs only (the spec, the plan, the roadmap and this report).
- **CI on `e790430`:** docs only. `changes` and `docs` ran and passed; `check`, `counters`, `bench`, the e2e shards and `report` were skipped. The PR is mergeable.

### Questions

1. **The list of 44:** approve, or swap pieces with the reserve.
2. **The two tempos set by us:** Mozart's K. 2 at ♩ = 104 and Schumann's Melody at ♩ = 92, by ear.
3. **The Gurlitt opus numbers:** look them up in an IMSLP edition, or record "from Op. 82" and "Träumerei" as the scores have them?
4. **PDMX's licence:** credit the dataset (CC BY 4.0) in `CREDITS.md` next to each score's CC0, as proposed?

## Round 7 (2026-12-13): code round 1, the source fields and the first-bar offset; the Minuet

### Your answers (round 6)

- **The list of 44 is approved,** with Gurlitt's "Träumerei" titled distinctly.
- **The tempos** for K. 2 and Schumann's Melody stay; you'll confirm them by ear later.
- **Gurlitt:** up to 15 minutes on IMSLP. If a piece isn't identified, it takes its title from the score's heading, with "opus not identified" in `source`.
- **PDMX in `CREDITS.md`:** credited (Long et al., 2024, CC BY 4.0) for the three PDMX scores, next to each score's CC0.
- **Now the code rounds,** in the plan's order, with the Minuet and Canon in parallel. Each round stops for your review before it's pushed.

### Gurlitt (IMSLP, about 5 minutes)

- **Op. 82** is "Die ersten Schritte des jungen Klavierspielers", Op. 82 ("The First Steps of the Young Pianist"):
  - 100 short pieces in 4 books, first published in 1877 by August Cranz, Hamburg;
  - per IMSLP, the pieces have no names, "only the Tempo in Italian", and its page lists no keys;
  - so our piece (Allegretto, A minor, 2/4, 32 bars) is in the right set, but **its number is not identified**.
- **The "Träumerei"** matches by title only: Op. 210 No. 32 (Der erste Vortrag, Litolff, 1886). IMSLP doesn't give its key or meter, so its B♭ major and 3/4 can't be checked. Under your rule it counts as **opus not identified**, with Op. 210 No. 32 noted as a possible match.
- **Titles,** for step 5.4 (no second "Träumerei" in the Library):
  - "Allegretto in A minor (from The First Steps, Op. 82)", with `source.edition`: "Op. 82 (Cranz, 1877); number not identified";
  - "Reverie (Träumerei)", with `source.edition`: "opus not identified (possibly Op. 210 No. 32, by title)".

### What was built (code round 1, plan step 5.1)

**The `source` fields:**

- **`BundledSource`** (`src/core/library/BundledSource.ts`), the shape from plan section 3:
  - `from`: `mutopia` | `piano-midi` | `pdmx` | `ours` (`pdmx` added for the PDMX scores);
  - `url`, `licence`, `licenceUrl`, `attribution`, `edition`, `changes`.
- **Optional `source` on `ManifestSong`.** It's optional while today's three songs, which have no known source, are still bundled. Step 5.4 makes it required, with the CREDITS test and the difficulty-tag test.
- **`BUNDLED_LICENCES`** lists the allowed licence ids, with the names shown: PD-Mutopia, CC0 1.0, CC BY 2.5, CC BY-SA 2.5 / 3.0 / 3.0 DE.
- **The library entry** carries `bundledSource` (null for uploads). `updateManifest` keeps hand edits, so it keeps `source` too, and a test covers that.
- **The song details panel** gets a **Source** section under File, for bundled songs that have one:
  - Licence (by name, linked), Attribution (when the licence asks), From (the site, linked), Edition, Changes;
  - the rows come from a pure `bundledSourceRows` function with its own tests.
- **The manifest test** checks every source: a known licence, `https` links, and CC0 for ours.

**The first-bar offset** (your answer I):

- **`ManifestSong.barOneStartTick`** (optional): where bar 1 starts on the file's **own** meter. Every later meter change is kept, so the Liebestraum's six and the Pathétique's 9/16 bar stay right.
- **`BarMap`:** the bar map's source may carry `barOneStartTick`, and the file's segments then start at it. Bar 0 is everything before; meter events up to bar 1 set bar 1's meter. A meter override still replaces it all.
- **`Song.barOneStartTick`** (optional): `Library.openSong` sets it from the entry. So every bar map built from the song uses it with no change at its call site: the player, the cages, the details panel and the meter editor's view of the file. The cage plan's worker input carries it too.
- **`npm run songs:manifest`** applies an entry's offset before it computes the facts, so the Library's bar count and meter use it, and the manifest test checks facts the same way.
- **The details panel's Meter line** shows the song's own bar 1 ("from file · bar 1 at tick 480").
- **Left as they are, and on the roadmap:** two places that already ignore meter overrides ignore the offset too:
  - the joined bar grid in listening mode;
  - the Review hands page's likely-wrong-hand check.
- **Brief decision 138** records both the source fields and the offset.

**Tests added:**

| File                        | Tests                                                                                                         |
| --------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `BarMap.spec.ts`            | 4: a pickup at tick 0, a padded pickup with a later meter change, the override winning, the meter up to bar 1 |
| `buildEntries.spec.ts`      | 1                                                                                                             |
| `updateManifest.spec.ts`    | 1                                                                                                             |
| `manifest.spec.ts`          | 2                                                                                                             |
| `bundledSourceRows.spec.ts` | 3                                                                                                             |
| `Library.spec.ts`           | 1: `openSong` gives a bundled song its offset, and uploads none                                               |

**Files:**

| Area               | Files                                                                                                                                                              |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/core/library` | `BundledSource`, `BUNDLED_LICENCES`, `bundledSourceRows` (+ spec), `ManifestSong`, `LibraryEntry`, `buildEntries` (+ spec), `manifest.spec`, `updateManifest.spec` |
| other `src/core`   | `src/core/timing/BarMap` (+ spec), `src/core/song/Song`, `src/core/cages/rolling/CagePlanInput`, `src/core/testing/makeEntry`                                      |
| `src/data`         | `Library` (+ spec)                                                                                                                                                 |
| `src/ui`           | `src/ui/components/SongDetailsPanel.vue`, `src/ui/playback/cagePlanInput.ts`                                                                                       |
| other              | `scripts/build-song-manifest.mjs`, `docs/brief.md`                                                                                                                 |

### The Minuet in G (ours, CC0)

- **In** `C:\Users\Matt\Music\pm-candidates\ours\`: `minuet-in-g.musicxml`, plus the `.mid` and `.pdf` MuseScore 4 renders from it on the command line.
- **Typeset from the Bach-Gesellschaft edition** (vol. 43/2, 1894) as MusicXML, by a small generator script outside the repo:
  - 32 bars with repeat signs, and MuseScore plays the repeats in the MIDI: 64 bars;
  - ♩ = 126, today's file's tempo, so the benchmark and the tests stay comparable.
- **Cross-checked note for note** against Mutopia #75, which was typeset from the same edition and is in `pm-candidates\minuet-crosscheck\`:
  - every onset and pitch matches, in both halves, both times;
  - the one difference is the grace B4 before bar 8's A, which I left out with the other ornaments (below);
  - note lengths are 95 % of the written ones (MuseScore's playback gap).
- **The app's checks:**
  - 64 bars of 3/4, 91 s, G2–B5;
  - hands 87 % (two tracks, right and left);
  - passes the playability check.
  - Today's file is 64 bars, 1:31 and 126 bpm too, with 408 notes to our 406.
- **The PDF** shows the edition's layout, the left hand's two voices in bars 25, 26 and 29, and the CC0 line. It's for you to compare with the edition.

### Checks

- **`npm run check`:** passes. Type-check, lint (0 errors; the 4 warnings are older, in `e2e/culling.spec.ts`), and 1,341 unit tests in 192 files.
- **`npm run test:e2e:affected`:** 170 passed (chromium; tags @smoke @cages @library @hands @player @loop @bookmarks @stats).
- **Viewed:** the Source section, in a screenshot of the details panel. The current Minuet was given a sample `source` for the shot only, and the manifest was restored afterwards. Nothing has a `source` until step 5.4, so no e2e test asserts the section yet; one comes with the songs.
- **Not pushed:** the commits are local, waiting for your review.

### Questions

1. **This round's code:** approve to push?
2. **The Minuet's ornaments:**
   - the edition has mordents in bars 3, 5, 11 and 13, the grace note before bar 8's A, and a trill in bar 30;
   - MuseScore can play them, but they'd show as quick extra notes on the highway at early intermediate level;
   - leave them out of the MIDI as now, or play them?
3. **The Minuet by ear,** from the `.mid` in `pm-candidates\ours`. The Canon comes next, in rounds with you.

## Round 8 (2026-12-13): listening mode's bar lines; the Minuet's ornaments; the Canon, round 1

### Your answers (round 7)

- **Code round 1 approved:** `5e338ce` and `b116762` are pushed to #60.
- **The listening-mode limitation:** estimate the fix (bar lines from the player's bar map, which covers meter overrides too; the Review hands check likewise). Fix it here if it's an hour or two, as its own commit with a test.
- **The Minuet:** play the ornaments, written out the standard way and recorded in `source.changes`; re-check hands and playability.
- **Then the Canon's first round.**

### Listening mode and the Review hands check (`bea10c5`, local, for your review)

- **Size:** small, about an hour and a half, so fixed here.
- **Listening mode:**
  - each song in a playlist already has the bar map the player uses (with its override, or its first-bar offset);
  - `buildTimeline` now takes each song's meter segments from that map (a new `BarMap.meterSegments()`), instead of the file's time signatures;
  - for a song with a pickup, the grid is laid back from its bar 1 in whole bars, so the pickup sits in the song's own bar 0 and never in a bar of its own;
  - it never reaches back past the previous song's last meter change.
  - Without a bar map, the old behaviour stays.
- **The Review hands check:**
  - the worker request carries the song's meter (`SongMeter`: its override and offset, from the library entry);
  - `reviewSongHands` builds the cages' bar map from it, so the likely-wrong-hand check groups bars as the player shows them.
- **Tests:**
  - `timeline.spec.ts` (3): a pickup's bar 1 and the next bar line fall where the offset puts them, with no line at the song's start; an override's meter is followed; with no bar map, a bar starts at the song as before;
  - `reviewSongHands.spec.ts` (3, new): the planner gets the file meter by default, the offset, or the override over the offset.
- **Brief decision 138** is corrected to match, and the roadmap item is removed.
- **Checks:**
  - `npm run check` passes: 1,347 unit tests in 193 files; lint 0 errors (the same 4 older warnings);
  - `npm run test:e2e:affected`: 180 passed (chromium, now with @playlists).

### The Minuet's ornaments

- **Written out the standard way,** on the beat:
  - the mordents in bars 3, 5, 11 and 13 as C–B–C, two 32nds then the rest of the note;
  - the grace note before bar 8's A as an eighth B, resolving to the A;
  - bar 30's short trill from the upper note: C–B–C–B in 32nds, then B.
- **`source.changes`:** "Ornaments written out: the mordents in bars 3, 5, 11 and 13 as a quick three-note figure on the beat; the grace note before bar 8's A as an eighth on the beat; a short trill on the upper note in bar 30."
- **Checked against Mutopia #75:** every difference is one of those ornaments; every other note matches as before.
- **The app's checks:** 64 bars, 91 s, hands 87 % (282 right, 150 left), and it passes the playability check.
- **The files** in `C:\Users\Matt\Music\pm-candidates\ours\` (`minuet-in-g.mid`, `.pdf`, `.musicxml`) are replaced; they're ready for your ear.

### The Canon, round 1

**The frame:** the same as today's file, so the tests and the benchmark stay comparable.

- **The values:** the original's quarter notes are our half notes, so one cycle of the ground (D A B F♯ G D G A) takes 4 bars of 4/4 at ♩ = 100.
- **The length:** 25 cycles (100 bars) plus a 2-bar ending gives 102 bars, about 245 s. Today's file is 102 bars, 247 s.
- **The right hand enters at bar 5,** as in today's file.

**The source of the notes:**

- **Pachelbel's own lines** (violin I, and the canon voices one cycle behind it), read from Mutopia #2047, "Canon per 3 Violini e Basso" (CC BY 4.0, typeset from an IMSLP source).
- **It's in** `pm-candidates\canon-reference\`. Pachelbel's notes are public domain, so our arrangement is ours (CC0). The typeset file is only the reference, and it's credited in `source.edition`.

**The plan, cycle by cycle** (the original's 28 cycles, less 3):

| Our bars | Original cycles | Right hand                                                                              | Left hand                                      | Dynamic |
| -------- | --------------- | --------------------------------------------------------------------------------------- | ---------------------------------------------- | ------- |
| 1–4      | 1               | rests: the ground alone                                                                 | root and fifth held, half notes                | p       |
| 5–8      | 2               | violin I in half notes                                                                  | the same                                       | p       |
| 9–12     | 3               | **the canon:** violin II (cycle 2's line) over violin I, in thirds and sixths           | root, then fifth, in quarters                  | mp      |
| 13–20    | 4–5             | violin I in quarters                                                                    | quarters, then broken eighths within an octave | mp → mf |
| 21–28    | 6–7             | violin I in eighths (the original's 16ths)                                              | broken eighths                                 | mf      |
| 29–36    | 8–9             | violin I's leaps; held notes of the canon voice added where the hand allows             | broken eighths                                 | mf      |
| —        | 10–11           | **left out:** 32nd-note runs (our 16ths at ♩ = 100), beyond intermediate                |                                                |         |
| 37–44    | 12–13           | the detached eighths (our quarters with rests), with the canon's echo in a second voice | quarters                                       | mp      |
| 45–60    | 14–17           | 16th runs and repeated notes (our eighths)                                              | quarters, to keep the texture clear            | f       |
| 61–64    | 18              | 16ths in pairs                                                                          | broken eighths                                 | f       |
| —        | 19              | **left out:** the busiest mix of 16ths and 32nds                                        |                                                |         |
| 65–84    | 20–24           | the lyrical, dotted variations, with the canon voice in thirds where it fits            | half and quarter chords                        | mp → mf |
| 85–100   | 25–28           | the closing variations, building to chords and octaves                                  | octave bass                                    | f       |
| 101–102  | ending          | a D major chord, held                                                                   | D octave                                       |         |

**The draft of cycles 1–6** (bars 1–24, 58 s) is in `C:\Users\Matt\Music\pm-candidates\ours\`: `canon-in-d-round1.mid`, `.pdf` and `.musicxml`.

- **Made by** a generator script outside the repo, as for the Minuet; MuseScore 4 renders the MIDI and the PDF.
- **The app's checks:** 24 bars of 4/4 at ♩ = 100, D2–B5, hands 90 % (88 right, 128 left), and it passes the playability check.
- **The PDF** shows the layout above: the ground alone in held fifths; violin I from bar 5; the canon in thirds from bar 9; then single lines over a left hand that moves from quarters to eighths.

### Checks

- **Docs:** only this report changes in this round's docs commit.
- **The code:** `bea10c5` is local and waits for your review.
- **No sound:** the candidate checks ran as a throwaway spec, deleted again; the PDFs were read as images.

### Questions

1. **`bea10c5`** (listening mode and the Review hands check): approve to push?
2. **The Minuet with its ornaments,** by ear.
3. **The Canon, round 1:**
   - the plan: which cycles to leave out (10, 11 and 19 as proposed), and where the canon voice is added;
   - the draft of cycles 1–6, by ear: the left hand's patterns, the dynamics, and the thirds of the canon in bars 9–12.

## Round 9 (2026-12-13): the Canon stays; Canon in D (easy), the whole piece

### Your answers (round 8)

- **Pushed:** `bea10c5` and `1f6dfd8`.
- **The Canon: a change of plan (your decision).**
  - Today's `canon-in-d.mid` is our own transcription. It stays exactly as it is, tagged `late intermediate`, with source "ours", CC0, attribution "PianoMeister", and no changes.
  - The new arrangement becomes a second song, "Canon in D (easy)", `early intermediate`, CC0.
  - Cycles 10, 11 and 19 are simplified rather than left out, keeping the shape of their runs.
  - So the Canon needs no mapping, and nothing on it moves or is measured again.
- **The Minuet with its ornaments:** approved as final.
- **The Canon (easy):** rework it for early intermediate, with the runs simplified, and give you the whole piece next.

### Where today's Canon came from (git)

- **First commit:** it came in with milestone 1 (#7, `36d156d`, 2026-11-15) as `test-fixtures/midi/canon-in-d.mid`, in the commit "docs: milestone 1 plan, meter override in brief, MIDI test fixtures".
- **Moved:** to `public/songs/` in milestone 4 (#10, `6a4e110`, 2026-11-16).
- **No script made it.** The only Canon-related scripts are milestone 11.5's cage review tools, which read it.
- **Milestone 1's spec** (`docs/milestones/m1.md`) says the three fixtures are "three of the author's own MIDI files (safe to publish)".
  - It records the Canon's facts as verified then: type 1, 480 ppq, 4/4, ♩ = 100 with a slowdown from bar 101, the right hand from bar 5, and 246.6 s.
  - The same line covers the old Minuet and Invention 1. Your decisions for those stand: the Minuet is replaced by ours, and Invention 1 is dropped.

### What changed in the docs

- **Spec:**
  - "The three songs bundled today" now says the Canon stays, and adds Canon in D (easy). The old wording is quoted, dated.
  - Its stored-data rule now names the Minuet only.
  - "Changes after the start" gains a dated line.
- **Plan:**
  - section 5 maps the Minuet only (`BUNDLED_RENAMES` has one entry);
  - section 6 describes Canon (easy);
  - step 5.2 drops the Canon's overrides rule, and step 5.5 moves only the Minuet's and Invention 1's uses;
  - a new section 13 records the decision, the Canon's history and the tests split. The Canon is still bundled, so its unit tests keep reading `public/songs/`.

### The list: 45 pieces

- **Changes from round 6:**
  - #25 becomes today's "Canon in D" (ours, CC0, `late intermediate`, baroque), no longer "to make";
  - "Canon in D (easy)" is added (ours, CC0, `early intermediate`, baroque).
- **By level:**

  | Level              | Pieces |
  | ------------------ | ------ |
  | beginner           | 8      |
  | late beginner      | 7      |
  | early intermediate | 8      |
  | intermediate       | 10     |
  | late intermediate  | 6      |
  | advanced           | 6      |

- **By genre:**

  | Genre         | Pieces |
  | ------------- | ------ |
  | baroque       | 8      |
  | classical     | 9      |
  | romantic      | 19     |
  | impressionist | 3      |
  | ragtime       | 3      |
  | folk          | 3      |

- **By licence:**

  | Licence                                 | Pieces |
  | --------------------------------------- | ------ |
  | PD                                      | 19     |
  | CC BY-SA 3.0 DE                         | 14     |
  | CC BY-SA 2.5                            | 3      |
  | CC BY-SA 3.0                            | 1      |
  | CC BY 2.5                               | 2      |
  | CC0 (PDMX)                              | 3      |
  | CC0 (ours: Minuet, Canon, Canon (easy)) | 3      |

### Canon in D (easy): the whole piece, for your ear

- **The files,** in `C:\Users\Matt\Music\pm-candidates\ours\`: `canon-in-d-easy.mid`, `.pdf` and `.musicxml`. The round-1 draft files are removed.
- **The frame:**
  - all 28 cycles of the ground plus a closing chord: 113 bars of 4/4 at ♩ = 100, 272 s;
  - the last two cycles' final bars slow to ♩ = 90, and the closing D major chord is at ♩ = 72.
- **The right hand is Pachelbel's violin I,** read straight from the reference (Mutopia #2047), with every value doubled.
  - **Simplified:** the 32nd-note runs are reduced to the original's 16th grid, one note per 16th, so the run's shape stays and its passing 32nds drop out. That's 63 of violin I's 593 notes, all in cycles 10 and 11 (24 each), 18 (8) and 19 (7).
  - **The longest held values** are capped at the cycle's end.
  - **The shortest note** is an eighth, in both hands.
  - **Cycle 3** has the canon: violin II (cycle 2's line) over violin I, in thirds and sixths, in the right hand.
- **The left hand** plays the ground throughout (D A B F♯ G D G A, one bass note per half bar), building and easing:

  | Cycles | Left hand                                | Dynamic |
  | ------ | ---------------------------------------- | ------- |
  | 1–2    | root and fifth held                      | p       |
  | 3–5    | root, fifth in quarters                  | mp      |
  | 6–11   | broken eighths within an octave          | mf      |
  | 12–13  | quarters again, under the detached notes | mp      |
  | 14–19  | broken eighths                           | f       |
  | 20–24  | held fifths, for the lyrical variations  | mp      |
  | 25–28  | octave bass                              | f       |
  | end    | the D chord held                         |         |

- **Checked:**
  - every on-grid note of violin I is in our right hand, and nothing else is added there except cycle 3's canon voice (8 notes) and the closing chord;
  - the app's checks: 113 bars, hands 90 % (540 right, 642 left), D1–D6;
  - it passes the playability check (5 notes, a tenth).

### Checks

- **Docs only** on the branch this round (the spec, the plan and this report).
- **No sound:** the candidate check ran as a throwaway spec, deleted again.

### Questions

1. **Canon in D (easy), the whole piece, by ear:**
   - especially cycles 10, 11 and 19, the simplified runs (bars 37–44 and 73–76);
   - if they sound thin, those cycles are dropped.
2. **The left hand's plan and the dynamics,** as in the table above.

## Round 10 (2026-12-13): the code round: mapping, fixtures, 45 songs, tests moved; full validation

### Your answers (round 9)

- **Canon in D (easy):** approved as final. All three of our files are done: the Minuet, the Canon and the Canon (easy).
- **The remaining code work, as one round** with separate commits, stopping once for your review before pushing:
  - the mapping;
  - the old fixtures moved with `git mv`;
  - the 45 songs;
  - the tests and benchmark moved;
  - full validation on a clean build of the final commit.

### Commits (local, not pushed)

| Commit    | What                                                                                                                                                                                                                                                                                   |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `3d00324` | **The tests split:** the old Minuet and Invention No. 1 move to `test-fixtures/midi/` with `git mv`. `readFixture` points there; a cage test and `scripts/cages-review.mjs` that named the old paths follow.                                                                           |
| `2f02c05` | **The 45 songs:** 44 files beside Canon in D (kept as it is). The manifest with titles, composers, tags, a `source` on every song, first-bar offsets and the tempos already in the prepared files. `docs/CREDITS.md`, "Bundled songs". The tag, source, credits and playability tests. |
| `7c009e7` | **The stored-data mapping,** with the check-bars mark: database v11, backup and playlist-file imports, the per-song memory.                                                                                                                                                            |
| `39adcca` | **Two fixes the new library needed:** a bundled song is detected before it opens, and the hands panel survives a refresh (below).                                                                                                                                                      |
| `34d162a` | **The e2e tests and the benchmark move off the old Minuet and Invention No. 1;** three new e2e tests.                                                                                                                                                                                  |

### The songs (step 5.4)

- **`public/songs/`:** 45 files, 636 KB. Canon in D is byte for byte the same.
- **The manifest:**
  - the Minuet stays first (the first-run song, decision 27);
  - every song has its title, composer and tags (one difficulty, then genre and country), and its `source`;
  - the 13 pickups have their `barOneStartTick` (the six Mutopia pickups, three of the beginner pieces, the six padded piano-midi.de files). Each song's bar count now matches its score: Für Elise 125, the Rondo alla Turca 223, the Happy Farmer 20, Liebestraum 87.
- **The PDMX scores:**
  - made into MIDI from their MusicXML with MuseScore 4;
  - credited "Typeset by … on MuseScore; from the PDMX dataset (Long et al., 2024, CC BY 4.0)";
  - `CREDITS.md` cites the dataset in full.
- **Gurlitt's titles:** "Allegretto in A minor (from The First Steps, Op. 82)" and "Reverie (Träumerei)", with the editions as in round 7.
- **`docs/CREDITS.md`:** a "Bundled songs" section, one line per song from a pure `creditsLine` (licence linked, attribution, edition, changes), sorted by composer.
- **New tests:**
  - **the manifest test:**
    - every song has a source with a known licence and working links; piano-midi.de's pages are http, which the test allows;
    - exactly one difficulty tag, and only known tags (`BUNDLED_TAGS`);
    - every song's line is in `CREDITS.md`, exactly as `creditsLine` writes it;
    - `BUNDLED_REPLACEMENTS` names the real files;
  - **`bundledPlayability.spec.ts`:**
    - every bundled song, through the app's own detection, is checked by `playabilityIssues` (`core/hands`, its own 5 tests): no chord wider than a tenth, at most 5 notes at once per hand;
    - the places that are the score as written are listed by file, hand and bar: Clair de lune bars 15 and 17 (pedal), Pathétique bars 24 and 26. Any other finding fails;
    - 45 tests, under a second.
- **`ManifestSong.source`** stays optional in the type: `npm run songs:manifest` adds new files without one. The manifest test makes it required for every bundled song.

### The stored-data mapping (step 5.2)

- **One set of rules, `SongRemap`** (`core/library`, 10 tests), from plan section 5, used four ways:
  - **database v11** (`remapBundledSongs`): a v10 database seeded with every kind of row, opened as v11 (2 tests);
  - **a backup from before this milestone:** `remapLibraryDocument` in `prepareImport` (2 tests, and a Library test that imports such a backup onto the new Minuet);
  - **a playlist file:** `readPlaylistFile`'s new `remap` (1 test);
  - **the per-song toggle memory** in localStorage, moved once at load (1 test).
- **The rules:**
  - plays (their `full:` setups too), bookmarks, playlists, metadata edits and each profile's last song follow the Minuet to its new id;
  - its hand assignments, detections and meter overrides go;
  - Invention No. 1 keeps its data as a missing song; only its last-opened entry and memory go.
- **Ids the library has are left alone,** say if someone uploaded the old file. In the upgrade that's the uploads. In an import it's every song the library or the backup has.
- **The check-bars mark:**
  - `Bookmark.checkBars`, set when a replacement's bar count or meter differ;
  - "Song replaced: check the bars" in the bookmark manager's row, and a note with "Bars are right" in the edit panel;
  - cleared by editing the range or by that button (`editBookmark`, 1 test).
  - **Our Minuet has 64 bars of 3/4 like the old one,** so its bookmarks move unmarked. The mark is shown with a seeded bookmark in an e2e test, and I looked at it in a screenshot.
- **Brief decision 138** gains the mapping and the open-time detection.

### Fixes the new library needed (decisions not in the instructions)

1. **A bundled song is detected before it opens** (`libraryStore.openSong`).
   - **The problem:** the new Minuet (like the 14 piano-midi.de files, the PDMX scores and our three) keeps both hands on channel 0. Until its hands are detected, the channel map gives every note to the right hand.
   - **Why now:** the background pass detects one song at a time when the browser is idle, so with 45 songs the first song opened on that guess. The cages e2e showed 64 right-hand cages and 0 left for at least 6 s.
   - **Now:** a bundled song not yet detected is detected first, in the worker. Uploads follow "Detect hands on upload" as before (an e2e test caught the first version, which detected uploads too).
2. **The hands panel survives a refresh** (`HandsSection.vue`).
   - The longer background pass refreshes the entries while an upload is being deleted or imported, so the panel could read a song mid-change and log an error (an e2e test caught it under load).
   - It now retries a failed load once, after 300 ms, and says nothing about a song that's gone.
3. **Song rows got `data-testid="song-title"`.**
   - "Minuet in G, BWV Anh. 116" contains "Minuet in G", and "Canon in D (easy)" contains "Canon in D", so the tests' `hasText` filters matched two rows.
   - The tests now match a row by its exact title.
4. **The cage invariant test** (`planRollingCages.spec.ts`, every bundled song) measured slopes against a fixed 480-tick quarter. The planner uses the song's own beat, and Rumores is 384 ppq in 3/8, so the test now measures by the song's beat as the planner does. The planner is unchanged.
5. **The benchmark's Invention No. 8** is on channels 1 and 2, so its fixed channel split gets right = 1, left = 2.
6. **A guessed composer takes the library's spelling:** an uploaded Bach invention is now credited "Johann Sebastian Bach" (the manifest's), no longer "J.S. Bach". The Library test that checks this was updated.

### The tests (step 5.5)

- **`SONG_IDS`:** the Minuet's id is ours (same title, 64 bars, ♩ = 126), and `invention` is Invention No. 8.
- **Exact titles** in every row filter.
- **Lists of three songs became 45:**
  - counts (45, 46, 48);
  - sorts check the seeded songs first (`expectFirst`);
  - list keys and the picker step to the right neighbours ("Minuet in F, K. 2", "Allegretto…", "Arabesque…");
  - the side list's first tag is "advanced";
  - searches for "canon" find 2 songs.
- **The hands-pass test** moves to the Canon: the new Minuet's single channel can't carry an old channel map. It waits for 45 detections.
- **The cages contact sheet** uses Invention No. 8 at bar 20, since it has 34 bars.
- **Three new e2e tests** (`e2e/starterLibrary.spec.ts`):
  - a v10 database with data on the old Minuet, opened by the app: plays, bookmark and last song on the new Minuet, its meter override gone, no mark;
  - the check-bars mark and "Bars are right";
  - a bundled song's Source section (Für Elise: CC BY-SA 3.0 DE with Krueger's attribution; the Minuet: CC0, made for PianoMeister, its changes).
- **Pixel cases, counters, contact sheets:**
  - the pixel cases compare culled and unculled frames of the same scene, so they keep no stored images;
  - the counters (Canon and the long demo) are unchanged, and checked exactly against `e2e/counters.json`;
  - the crossfade cases play Invention No. 8 → the new Minuet.

### The cost check

| What                   | Result                                                                               |
| ---------------------- | ------------------------------------------------------------------------------------ |
| Songs                  | 45 files, 636 KB                                                                     |
| `manifest.json`        | 68 KB (9 KB gzipped), up from 3.3 KB                                                 |
| Production build       | 621 files                                                                            |
| Library, 45 rows shown | 120–235 ms                                                                           |
| Picker, 45 rows        | 170–340 ms                                                                           |
| Search                 | 20–90 ms                                                                             |
| First frame, CPU 4×    | cold 2,907 ms (883 ms after the song), warm 1,714 ms (155 ms after): the median of 3 |

- **The list timings** are on the production build, at CPU 1× and 4×; none is a long task worth naming.
- **Songs load when opened,** with one exception to decide (question 2). At start only `manifest.json` loads. A song loads when it's opened, or when the Library selects it to show its details.
  - **But the background hands pass,** from milestone 10.5, fetches every song it hasn't detected, one at a time, when the browser is idle and never during playback. In a new browser that's all 45 files once (636 KB), then they're stored.
  - Bundled songs are now detected when first opened, so the pass could skip them, leaving each file to load only when it's opened. That would change the Library's hands column ("Detected · 87 %") for songs not opened yet.

### Full validation

**On `34d162a`, a clean tree** (`git status --porcelain -uno` empty). Every result counted below is stamped `34d162a` with no "+".

- **Build:** a clean `npm run build`, 621 files in `dist`. SHA-256 over the sorted file hashes: `df90e4370e0134698dddcb2c6787defbcc23f1aa76f61c909f1f49a34d7484a1`.
- **The long pixel cases** (`PERF_FULL=1`, pixels and exact): **32 passed, 1 skipped** (7.2 min), as in Phase 4.
- **The Floor,** twice:
  - the first two runs were stamped `34d162a+`: I had edited three docs while they ran. I set the edits aside and ran both again on the clean tree; only those count.

  | Cell   | Run 1: p95 ms, dropped | Run 2                |
  | ------ | ---------------------- | -------------------- |
  | dense  | 175.0, 100 % (6 fps)   | 183.4, 100 % (6 fps) |
  | normal | 58.4, 45.5 %           | 58.4, 45.5 %         |
  | idle   | 58.3, 36.4 %           | 50.1, 9.1 %          |

  Notes never / late: 0 / 0. Clock rate 0.997–1.007. Phase 4 had dense 166.8 / 200.1, normal 58.5 / 66.9, idle 50.2 / 58.5.

- **The standard suite, weak-cpu** (RTX 4090, CPU 4×), 105 cells:
  - 0 notes never or late;
  - 12 cells drop 0.09–0.68 % (1–4 frames), in normal, dense, crossfade and pause/resume cells. Phase 4 had 5 of 105;
  - the crossfade drops in 3 of 5 cells (0.11–0.33 %);
  - frames over 50 ms: 5, at most 66.8 ms. Two cells have long tasks, one of them the render loop's frame callback (66.6 ms).
- **The standard suite, strong,** 105 cells:
  - **The first run** was disturbed from its 28th cell on: every frame took about 1 second with 0 script (the browser holding the window at 1 fps; the run is flagged "refresh rate changed"). It doesn't count.
  - **The repeated run:** 0 notes never or late; 5 cells drop 0.09–3.17 %.
  - **Two of those cells** (Inferno at Minimal, normal; Inferno at Ultra, dense) each have frames of about 1 s with 0 script and 0 blocking, the same signature as the disturbed run. I count them as disturbed too.
  - **The other three** drop one frame each (0.09–0.17 %), one of them the crossfade. Phase 4's strong run had 0 of 105.
  - **A repeat on the strong tier** with the screen kept awake would settle it. I'd rather you ran it, or told me when the PC is free.
- **The light segment and the crossfade** now play Invention No. 8 (plan answer B): p95 8.4–33.5 ms on both tiers, the same range as the other segments.
- **The benchmark baselines are written again:** `docs/perf/baseline-strong.json`, `baseline-weak-cpu.json` and `baseline-floor.json`, from these runs (the strong one is the repeated run). They replace Phase 0's, which predate the quality levels.

### Checks

- **`npm run check`:** passes. 1,464 unit tests in 200 files. Lint has 0 errors; its 4 warnings are the older ones in `e2e/culling.spec.ts`.
- **`npm run test:e2e:affected` on `34d162a`:** 252 passed, 1 failed (3.3 min; tags @smoke @library @bookmarks @cages @loop @playlists @counters @hands @settings @shortcuts @stats @bench @looks @welcome @player).
  - **The failure,** `cages.spec.ts:55` ("toggles apply at once, without rebuilding"), passes alone 5 out of 5, and 18 out of 18 at CPU 8× (`CI=1 PW_CPU_THROTTLE=8`).
  - **Named as a flake.** Likely cause: the longer background pass refreshing the entries during the test's "nothing recomputed" check.
- **Earlier in the round:**
  - the polish project: 22 passed;
  - the counters (`CI=1`, software WebGL): 1 passed, exact;
  - the hands-related specs run twice each: 58 passed.
- **No sound anywhere:** the benchmark's audio runs at −90 dB, and the e2e tests are muted.

### Docs

- **Brief decision 138:** the mapping, and detection on first open.
- **The roadmap:** a line for test fixtures of our own (plan answer A).
- **The plan:** section 14.
- **This report.**

### Questions

1. **Push** the five commits and the docs commit to #60?
2. **The background hands pass:**
   - keep it for bundled songs, as now (every file loads once, in idle time; the Library's hands column is filled in);
   - or skip bundled songs, since they're detected when opened (files load only when opened; until then their hands column shows the channel map's figures)?
3. **The strong tier:**
   - run the standard suite once more with the screen kept awake, by you or by me when the PC is free;
   - or accept the repeated run with its two disturbed cells?
4. **piano-midi.de's pages:**
   - the sources link the site's index (`midi_files.htm`), or `beeth.htm` for Beethoven;
   - the site refuses automated requests, so I can't check the composer pages;
   - can you give me the right page names (e.g. for Chopin, Mozart, Schumann, Debussy, Liszt, Schubert), or keep the index?

### Manual review checklist

- [ ] **The Library:** 45 songs; the Minuet first on a fresh start, its hands split (left-hand cages on the highway).
- [ ] **A piano-midi.de song** (Für Elise) and one of ours (Minuet): the Source section, its licence link, the attribution and the changes.
- [ ] **A pickup song** (Für Elise, Maple Leaf Rag): bar 1 where the score's bar 1 is; the pickup is bar 0.
- [ ] **Listening mode:** a playlist with Maple Leaf Rag; bar lines on its own grid.
- [ ] **An old profile** (or a backup from before): plays and bookmarks on "Minuet in G" kept; no meter override.
- [ ] **`docs/CREDITS.md`:** "Bundled songs" reads right.

## Round 11 (2026-12-13): your answers; the last checks before merge

### Your answers (round 10)

1. **Push the six commits:** done (`68d74d4`).
2. **Keep the background hands pass for bundled songs,** and note in the spec that it's the one exception to "songs load when opened".
3. **The strong tier:** rerun only the two disturbed cells with `--cells`, the display awake, and replace them in `baseline-strong.json`.
4. **piano-midi.de:** link each song's source to its composer's page under `http://piano-midi.de/`.
5. **Before merge:**
   - trace the weak-cpu long task in the render loop's frame callback and classify it;
   - fix `cages.spec.ts:55` if the background pass is the cause and the fix is cheap, or list it as flaky.

### What was done

| Commit      | What                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `d794e1b`   | **piano-midi.de sources** link their composer's page: `beeth.htm`, `chopin.htm`, `debuss.htm`, `liszt.htm`, `mozart.htm`, `schub.htm`, `schum.htm`, in the manifest and `CREDITS.md`. Only the 14 links change; the attribution keeps the wording the licence asks for. **The spec** notes the background hands pass as the one exception to "songs load when opened" (636 KB once, idle only, never during playback). |
| `f243972`   | **The pass skips a song detected since it made its list** (`Library.isDetected`): the cages flake's cause, below.                                                                                                                                                                                                                                                                                                      |
| this commit | `docs/perf/baseline-strong.json` with the two cells measured again, and this report.                                                                                                                                                                                                                                                                                                                                   |

### The two strong cells

- **Rerun** on `d794e1b` with `--cells="inferno minimal normal, inferno ultra dense"`, with the display awake. Both rounds of each cell came out clean:

  | Cell                     | p95 ms                 | Dropped | Notes never / late |
  | ------------------------ | ---------------------- | ------- | ------------------ |
  | Inferno, Minimal, normal | 33.4 (30 fps, its cap) | 0 %     | 0 / 0              |
  | Inferno, Ultra, dense    | 8.4 (120 fps)          | 0 %     | 0 / 0              |

- **In the baseline,** the two disturbed round-1 cells are replaced by these, and the run's notes say so.
- **The baseline now has no frame over 50 ms in any cell.** Three cells drop one frame each (0.09–0.17 %): Crystal at High (normal), and the crossfade and pause/resume at Ultra.

### The weak-cpu long task: browser work, not this milestone

- **The cell:** Classic, Ultra, normal, round 2, in round 10's weak-cpu run.
- **Two long frames, as recorded:**
  - 69.9 ms: 62.5 ms of "tasks before rendering", 5.8 ms of script, 0 ms blocking. The only script attributed is the render loop's frame callback, with 6 ms;
  - 58.1 ms: no script at all.
- **So 6 ms of the 70 is our frame;** the rest is the browser's own work before rendering. That's the signature Phase 4 classified as browser work.
- **The background pass doesn't show:** its detections would appear as script (the database's `onsuccess`, the entries rebuild), and there's none.
- **Traced** with `--cells="classic ultra normal r2" --trace-run` at CPU 4×: the cell had **0 long frames** (p95 8.4 ms). The trace's long tasks were all between cells, the benchmark's own work: a forced WebGL context loss (115 ms) and the next cell's set-up.
- **Classification: browser work.** Nothing to fix.

### cages.spec.ts:55: the background pass was the cause, now fixed

- **The cause:** a bundled song is detected when it first opens (round 10), but the pass makes its list at start, so it detected the open Minuet a second time a few seconds later. That refreshed the entries and reloaded the open song's hands in the middle of the test's "nothing recomputed" check.
- **The fix,** in the app and cheap: the pass asks `Library.isDetected` before each song and skips one detected since its list was made. It's a waste removed, not only a test fix.
- **Tests:**
  - a unit test for `isDetected` (current, missing, an older detector's);
  - the hands-pass e2e now expects "Hands detected for **43** songs": the open Minuet is no longer detected twice.
- **Checks:**
  - the cages and hands specs, 3 times each: 33 passed;
  - the affected set: 253 passed, 0 failed (3.4 min; round 10 had the one flake);
  - `npm run check`: 1,465 unit tests.
- **No Flaky tests entry needed.**

### Full validation and the later commits

- **Full validation stands on `34d162a`** (round 10).
- **Since then, two commits change the app:**
  - `d794e1b`: the 14 source links in `manifest.json`, data the details panel shows;
  - `f243972`: the background pass skipping songs already detected, which runs only in idle time and never during playback.
- **The two strong cells** were measured on `d794e1b`.
- **If you want full validation on the final head,** it's about 50 minutes on this PC with the display awake. Say so and I'll run it before the merge.

### Questions

1. **Full validation again on the final head,** or does `34d162a`'s stand, given the two commits above?

### Manual checklist (yours, before merging)

As in round 10.
