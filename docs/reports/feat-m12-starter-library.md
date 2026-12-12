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
