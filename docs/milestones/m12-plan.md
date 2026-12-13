# Milestone 12 plan: Starter library

Spec: `docs/milestones/m12.md`. Branch `feat/m12-starter-library`. Round 1: the plan, no code. Report: `docs/reports/feat-m12-starter-library.md`.

## 1. Where things stand (checked 2026-12-12)

Three things the spec assumes have turned out differently:

1. **The test fixtures aren't copies.** `test-fixtures/midi/` holds only the nine demo files our own scripts generate (`scripts/make-*-demo.mjs`). The copies of Canon, Minuet and Invention 1 there were deleted in milestone 4 (#10). Since then the tests read the three songs from `public/songs/` (`src/core/testing/readFixture.ts`). So replacing Canon and Minuet and dropping Invention 1 in `public/songs/` changes what the tests read, in this milestone: question A.
2. **The benchmark uses Invention 1,** not just Canon (`src/ui/bench/BenchRunner.ts`):
   - the `light` segment plays it;
   - the crossfade and seam-ahead cells play a playlist Canon → Invention 1.
     Dropping Invention 1 needs a replacement there, and the baselines are measured again for every cell that used either song, not only Canon's: question B.
3. **piano-midi.de couldn't be checked.** The site answers automated requests with HTTP 418. So for the 16 piano-midi.de entries, I couldn't confirm the files, the licence page or the tracks per hand; I didn't try to get around the block. Question C asks how you'd like to do it.

Two gaps in the spec are filled:

- **Candidate 21 (Chopin, Nocturne Op. 9 No. 2):** Mutopia **#1590**: CC BY-SA 3.0, typeset by Renato Biolcati Rinaldi from G. Schirmer, 1881. The file exists (202 s, two tracks).
- **Candidate 38 (Swedish folk dances):** Mutopia has the ten dances of the 1814 collection's first part (#815, #816, #820, #823, #826–#831), all CC BY 2.5, typeset by Erik Sjölund. The two biggest are nr 9 (#831: 691 notes, 68 s) and nr 1 (#815: 426 notes, 43 s); I'd test those two first.

## 2. Every candidate's source

The Mutopia pages and files were checked on 2026-12-12: the licence on each piece page (its "Copyright" field and licence link), the source edition, and the MIDI file downloaded.

- **Downloaded into** `C:\Users\Matt\Music\pm-candidates\mutopia` (outside the repo; nothing committed).
- **Hands:** every Mutopia file has **two tracks, one per staff**, as the spec says.
- **"Mechanical":** a single velocity through the whole file. Most are; a few vary it by dynamic.
- **Licence ids:** `PD` = Mutopia's Public Domain dedication (creativecommons.org/licenses/publicdomain); the rest as named.

| #   | Piece                                  | Source checked        | Licence on the page                              | File                                                                       | Notes                                                                                                       | Holds up?                                                                                       |
| --- | -------------------------------------- | --------------------- | ------------------------------------------------ | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| 1   | Bach: Prelude in C, BWV 846            | M 5                   | PD                                               | 140 s, 2 tracks, one velocity                                              | Source edition "Unknown"                                                                                    | yes; edition unrecorded                                                                         |
| 2   | Bach: Invention No. 8, BWV 779         | M 61                  | PD                                               | 67 s, 2 tracks, one velocity                                               | Bach-Gesellschaft                                                                                           | yes                                                                                             |
| 3   | Bach: Musette, BWV Anh. 126            | M 79                  | PD                                               | 20 s, 2 tracks                                                             | Bach-Gesellschaft; short                                                                                    | yes                                                                                             |
| 4   | Bach: Minuet in G minor, BWV Anh. 115  | M 76                  | PD                                               | 41 s, 2 tracks                                                             | Bach-Gesellschaft                                                                                           | yes                                                                                             |
| 5   | Bach: Prelude in C minor, BWV 847      | M 550                 | PD                                               | 79 s, 2 tracks                                                             | Breitkopf & Härtel, 1866                                                                                    | yes                                                                                             |
| 6   | Rameau: Tambourin                      | M 487                 | PD                                               | 186 s, 2 tracks                                                            | Durand, 1895                                                                                                | yes                                                                                             |
| 7   | Clementi: Sonatina Op. 36 No. 1        | M 804                 | PD                                               | a zip of the three movements; 1st: `sonatina-1.mid`, 58 s                  | Schirmer, 1893                                                                                              | yes (1st movement)                                                                              |
| 8   | Mozart: Sonata K. 545, 1st mvt         | P `mz_545_1`          | **CC BY-SA 3.0 DE** (copy.htm, as you copied it) | 261 s, 2 tracks, rubato and dynamics                                       | attribution: Bernd Krueger, http://www.piano-midi.de                                                        | yes                                                                                             |
| 9   | Mozart: Rondo alla Turca               | P `mz_331_3`          | **CC BY-SA 3.0 DE** (copy.htm, as you copied it) | 190 s, 2 tracks; pickup padded                                             | attribution: Bernd Krueger, http://www.piano-midi.de                                                        | yes                                                                                             |
| 10  | Mozart: Fantasia K. 397                | M 2034                | PD                                               | 283 s, 2 tracks, varied velocity                                           | Typeset from a **1951** Budapest edition (Zeneműkiadó, "Mozart Album")                                      | **check:** rule 1 covers editors; an editor's work in a 1951 edition may not be PD (question D) |
| 11  | Beethoven: Für Elise                   | M 931 (P `elise`)     | PD                                               | 130 s, 2 tracks                                                            | Breitkopf & Härtel, 1888                                                                                    | yes (both M and P)                                                                              |
| 12  | Beethoven: Moonlight, 1st mvt          | P `mond_1`            | **CC BY-SA 3.0 DE** (copy.htm, as you copied it) | 362 s, **3 tracks** (right first, right second, left)                      | attribution: Bernd Krueger, http://www.piano-midi.de                                                        | yes                                                                                             |
| 13  | Beethoven: Pathétique, 2nd mvt         | P `pathetique_2`      | **CC BY-SA 3.0 DE** (copy.htm, as you copied it) | 304 s, **4 tracks** (right, accompaniment right, left, accompaniment left) | attribution: Bernd Krueger, http://www.piano-midi.de                                                        | yes                                                                                             |
| 14  | Schumann: The Happy Farmer             | P `scn68_10`          | **CC BY-SA 3.0 DE** (copy.htm, as you copied it) | 50 s, 2 tracks; pickup padded                                              | attribution: Bernd Krueger, http://www.piano-midi.de                                                        | yes                                                                                             |
| 15  | Schumann: Of Foreign Lands and Peoples | M 354 (P `scn15_1`)   | PD                                               | 37 s, 2 tracks                                                             | "Leichte Stücke", 1900                                                                                      | yes (both M and P)                                                                              |
| 16  | Schumann: Träumerei                    | P `scn15_7`           | **CC BY-SA 3.0 DE** (copy.htm, as you copied it) | 128 s, 2 tracks, pedal; pickup padded                                      | attribution: Bernd Krueger, http://www.piano-midi.de                                                        | yes                                                                                             |
| 17  | Burgmüller: Inquiétude, Op. 100 No. 18 | M 230                 | PD                                               | 26 s, 2 tracks, varied velocity                                            | Collection Litolff; no Arabesque on Mutopia                                                                 | yes                                                                                             |
| 18  | Chopin: Prelude in E minor             | P `chpn-p4`           | **CC BY-SA 3.0 DE** (copy.htm, as you copied it) | 99 s, 2 tracks, pedal; pickup padded                                       | attribution: Bernd Krueger, http://www.piano-midi.de                                                        | yes                                                                                             |
| 19  | Chopin: "Raindrop" Prelude             | P `chpn-p15`          | **CC BY-SA 3.0 DE** (copy.htm, as you copied it) | 270 s, 2 tracks, pedal                                                     | attribution: Bernd Krueger, http://www.piano-midi.de                                                        | yes                                                                                             |
| 20  | Chopin: Mazurka Op. 7 No. 1            | P `chpn_op7_1`        | **CC BY-SA 3.0 DE** (copy.htm, as you copied it) | 136 s, 2 tracks, pedal                                                     | attribution: Bernd Krueger, http://www.piano-midi.de                                                        | yes                                                                                             |
| 21  | Chopin: Nocturne Op. 9 No. 2           | **M 1590** (found)    | **CC BY-SA 3.0**                                 | 202 s, 2 tracks                                                            | Schirmer, 1881; attribution: Renato Biolcati Rinaldi                                                        | yes                                                                                             |
| 22  | Chopin: Fantaisie-Impromptu            | P `chpn_op66`         | **CC BY-SA 3.0 DE** (copy.htm, as you copied it) | 270 s, 2 tracks, pedal                                                     | attribution: Bernd Krueger, http://www.piano-midi.de                                                        | yes                                                                                             |
| 23  | Schubert: Moment musical No. 3         | M 1023 (P `schumm-3`) | PD                                               | 117 s, 2 tracks                                                            | Sauer & Leidersdorf, 1827                                                                                   | yes (both M and P)                                                                              |
| 24  | Mendelssohn: Venetian Boat Song        | M 1741                | PD                                               | 166 s, 2 tracks, pedal                                                     | Breitkopf & Härtel, 1874–77                                                                                 | yes                                                                                             |
| 25  | Tchaikovsky: Old French Song           | M 2080                | PD                                               | 55 s, 2 tracks                                                             | Schirmer, 1904                                                                                              | yes                                                                                             |
| 26  | Grieg: Wedding Day at Troldhaugen      | M 781                 | PD                                               | 366 s, 2 tracks                                                            | Schirmer, 1903; the upper track reaches down to G1 (crossed hands, or a staff change to check)              | yes                                                                                             |
| 27  | Liszt: Liebestraum No. 3               | P `liz_liebestraum`   | **CC BY-SA 3.0 DE** (copy.htm, as you copied it) | 245 s, 2 tracks; pickup padded                                             | attribution: Bernd Krueger, http://www.piano-midi.de                                                        | yes                                                                                             |
| 28  | Debussy: Clair de lune                 | M 1778 (P `deb_clai`) | PD                                               | 323 s, 2 tracks                                                            | E. Fromont, 1905                                                                                            | yes (both M and P)                                                                              |
| 29  | Debussy: Golliwogg's Cakewalk          | P `debussy_cc_6`      | **CC BY-SA 3.0 DE** (copy.htm, as you copied it) | 143 s, 2 tracks                                                            | attribution: Bernd Krueger, http://www.piano-midi.de                                                        | yes                                                                                             |
| 30  | Satie: Gymnopédie No. 1                | M 37                  | PD                                               | 141 s, 2 tracks, varied velocity                                           | "Dover Edition" (a reprint; Satie died 1925)                                                                | yes                                                                                             |
| 31  | Joplin: The Entertainer                | M 263                 | PD                                               | 253 s, 2 tracks                                                            | Original edition, 1902                                                                                      | yes                                                                                             |
| 32  | Joplin: Maple Leaf Rag                 | M 23                  | PD                                               | 144 s, 2 tracks                                                            | Original edition, 1899                                                                                      | yes                                                                                             |
| 33  | Joplin: Solace                         | M 482                 | PD                                               | 246 s, 2 tracks, pedal                                                     | Original manuscript, 1909                                                                                   | yes                                                                                             |
| 34  | Joplin: Elite Syncopations             | M 1540                | PD                                               | 296 s, 2 tracks                                                            | John Stark & Son                                                                                            | yes                                                                                             |
| 35  | Gershwin: Prelude No. 2                | T                     | (ours, CC0)                                      | to make                                                                    | 1927 first edition                                                                                          | to make (section 6)                                                                             |
| 36  | Bartók: Romanian Folk Dances 1–3       | M 2162 (No. 2) + T    | PD (M) / CC0 (T)                                 | No. 2: 13 s, 2 tracks                                                      | Universal Edition, 1918, as the spec asks. 13 s: the source has no repeat marks; check it's the whole dance | yes (No. 2); Nos. 1 and 3 to make                                                               |
| 37  | Albéniz: Rumores de la Caleta          | M 898                 | PD                                               | 262 s, 2 tracks                                                            | Unión Musical Española, undated (Albéniz died 1909)                                                         | yes; edition undated                                                                            |
| 38  | Swedish folk dances                    | M 815…831 (10 dances) | **CC BY 2.5**                                    | 29–68 s each, 2 tracks                                                     | 1814 collection; attribution: Erik Sjölund                                                                  | yes                                                                                             |
| 39  | Celtic: three pieces                   | T                     | (ours, CC0)                                      | to make                                                                    | section 6                                                                                                   | to make                                                                                         |

**Summary:**

- **Mutopia (23 candidates, 35 files):** every file exists, and every licence matches the spec; the nocturne (CC BY-SA 3.0) and the ten Swedish dances (CC BY 2.5) are additions.
- **Two to check:**
  - **10, Mozart:** the 1951 edition (question D);
  - **36, Bartók No. 2:** its length.
- **piano-midi.de (16 files):** checked in round 2 from the files you downloaded and the licence wording you copied: CC BY-SA 3.0 DE, "Bernd Krueger, http://www.piano-midi.de". The review table (checks 2, 3, 4 and 6) is in the report, round 2.
- **To make (T):** 35, 36 (Nos. 1 and 3), 39, plus Canon and Minuet.

**piano-midi.de and separate tracks per hand:** yes, every file keeps the hands on separate tracks ("Piano right", "Piano left"), **all on MIDI channel 0**. The app's detection tells voices apart by track and channel together, so it splits them correctly: 85–90 % in every file. Two files have more tracks:

- `mond_1`: right first, right second, left. Detection marks "right second" (809 notes, the triplets) as "other", which the split method then assigns.
- `pathetique_2`: right, accompaniment right, left, accompaniment left. Both accompaniments are "other".

## 3. Plan question 1: the source, licence and attribution fields

**In the manifest:** each song gains a `source` object, filled in by hand like title, composer and tags. `npm run songs:manifest` keeps it, as it keeps those.

```jsonc
"source": {
  "from": "mutopia",            // "mutopia" | "piano-midi" | "ours"
  "url": "https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1590",
  "licence": "CC-BY-SA-3.0",    // SPDX ids where they exist: "CC0-1.0", "CC-BY-2.5",
                                // "CC-BY-SA-3.0", "CC-BY-SA-3.0-DE"; "PD-Mutopia" for Mutopia's PD dedication
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
  "attribution": "Typeset by Renato Biolcati Rinaldi for the Mutopia Project",
  "edition": "G. Schirmer, New York, 1881",   // where it applies
  "changes": null               // what we changed, if anything ("repeats written out, regenerated
                                // with LilyPond"): BY-SA asks for it
}
```

- **Difficulty and genre** go in `tags`, from a fixed list: one of `early intermediate`, `intermediate`, `late intermediate`, `advanced`, plus the genre and country tags in the spec. A unit test checks every bundled song has exactly one difficulty tag and only known tags.
- **Song details panel:** a "Source" row under the metadata, showing:
  - the licence's short name, linked to `licenceUrl`;
  - the attribution;
  - "from Mutopia / piano-midi.de / PianoMeister" with a link to `url`;
  - the edition when there is one;
  - the changes when there are any.
    Bundled songs only; uploads have no source.
- **`docs/CREDITS.md`, "Bundled songs":** a line per song (piece, source, licence, attribution, edition), and a unit test that checks it lists every song in the manifest.
- **The MIDI files' own text events** (copyright, sequencer) stay as they are.
- `source` isn't a fact, so `FACTS_VERSION` stays. A brief decision records the fields (proposed as decision 138 when the code round starts).

## 4. Plan question 2: Mutopia files as they are, or regenerated

- **Proposal:** start with the files as they are, and decide after you've listened to the first five (section 8).
- **What the files show:** most use one velocity for the whole piece (90 or 127), and a few vary it by dynamic (10, 17, 30). Pedal is in 24 and 33 only.
- **Regenerating** from the `.ly` (`\unfoldRepeats`, `articulate.ly`) needs **LilyPond, which isn't installed here** (MuseScore 4 is). It would be a tool on your PC, not a project dependency. Each regenerated file records it in `changes`.
- **Repeats:** whether each file writes them out is part of check 3 (the bar map) in testing; regeneration is the fix where they aren't.
- **Answer (2026-12-13, after listening):** the Mutopia files are used as downloaded, with no regenerating. Changes to a file are the ones in its `source.changes`: tempos, the Gymnopédie's repeat, and the hand and timing fixes of section 11.

## 5. Plan question 3: the stored-data mapping

**Where it runs:** a Dexie version (v11), in its upgrade function.

- It runs once per database, before anything reads it, in one transaction.
- A settings migration is the wrong place: the data is in the database.
- Doing it "on library load" would repeat the work and race the stores that read the same rows.
- **The ids:** one table, `BUNDLED_RENAMES` in `src/core/library` (old id → new id, for the Minuet only since round 9: the Canon stays), and Invention 1's old id in `DROPPED_BUNDLED`. The new ids are the hashes of the final files, so this is written once those are fixed (section 8, step 5).

**One pure function,** `remapReplacedSongs(rows, renames)` in `core/`, applied by three callers:

1. the Dexie upgrade;
2. the backup import (`planImport` / `planBackupMerge`), for a backup made before this milestone;
3. the playlist file import (`readPlaylistFile`), whose `.pmplaylist.json` files carry song ids.

**Rules, by table:**

| Data                                                                | Minuet (replaced; Canon stays, section 13)                                                                                 | Invention 1 (dropped)                                      |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| plays, practice time (`playRecords`; `full:<id>` bookmark refs too) | mapped to the new id                                                                                                       | stay on the old id: in the totals, shown as a missing song |
| playlist entries                                                    | mapped                                                                                                                     | stay: "Missing song", as for a deleted upload              |
| bookmarks                                                           | mapped. Bars kept if the new file has the same bar count and meter; otherwise kept and **flagged for review** (question E) | stay: missing song                                         |
| last opened (`appState`)                                            | mapped                                                                                                                     | removed: start falls back to the first bundled song        |
| metadata edits (`songMeta`)                                         | mapped (your title and tags)                                                                                               | stay                                                       |
| hand overrides (`handAssignments`), detections, meter overrides     | **dropped**: they describe the old file's voices and bars (question F)                                                     | stay (harmless)                                            |
| per-song tempo and loop memory (localStorage, `songMemoryStore`)    | mapped once at load (its own small migration, the same table)                                                              | dropped                                                    |

**Tests:**

- unit tests of `remapReplacedSongs` (each table, bar count equal and different, Invention);
- a Dexie upgrade spec on a v10 database seeded with every kind of row (like `PianoMeisterDb.upgrade.spec.ts`);
- a backup-import spec with an archive made before the change, and the same for a playlist file;
- one e2e test: data seeded on the old ids, reload, the new song's stats and bookmarks shown.

## 6. Plan question 4: who makes Canon, Minuet and the T entries, and how

**Proposal: I write each piece as text, and you check it.**

- **What I write:** MusicXML (LilyPond if you install it).
- **What MuseScore 4 makes from it**, on the command line (installed): the MIDI file and a PDF.
- **The check:** you compare the PDF with the edition, open the file in MuseScore to correct anything, and listen.
- **The editions:** I can read a PDF of the edition if you put one in `pm-candidates`. PDFs of the public domain editions are on IMSLP; you download them, since IMSLP needs a person to click through.

Listed separately, as they cost more than the rest:

| Piece                                                                 | What                                                                                                                                                                                                                                                   | Size                                           | Cost                                                  |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------- | ----------------------------------------------------- |
| **Minuet in G**, BWV Anh. 114                                         | Typeset from the Bach-Gesellschaft edition (or the 1725 facsimile), repeats written out. Mutopia #75 ("Menuet", Bach-Gesellschaft, PD) looks like the same keyboard setting and can serve as a cross-check; per your decision ours is still made fresh | 32 bars, 64 with repeats (today's file has 64) | small: first                                          |
| **Canon in D (easy)** (round 9: a second song; today's Canon stays)   | A new solo-piano arrangement (early intermediate): the ground bass in the left hand throughout, the canon in the right, building over the variations; the 32nd-note runs simplified, not left out                                                      | about 28 variations of 2 bars                  | large: an arrangement, so your ear decides, in rounds |
| **Bartók**, Romanian Folk Dances Nos. 1 and 3                         | Typeset from the 1918 Universal Edition (not Peter Bartók's revision)                                                                                                                                                                                  | short                                          | medium                                                |
| **Gershwin**, Prelude No. 2                                           | Typeset from the 1927 first edition                                                                                                                                                                                                                    | about 2½ min, dense                            | medium to large                                       |
| **Celtic**: Carolan's Concerto, the Londonderry Air, Sí Bheag Sí Mhór | Sources to confirm on IMSLP: Bunting's collections (1796–1840) for the Carolan tunes, Petrie (1855) for the Londonderry Air. If a setting is melody only, ours is an arrangement (CC0)                                                                 | short each                                     | medium: three pieces                                  |

Every one of these is CC0, `from: "ours"`, with `edition` naming the source we worked from.

## 7. The tests, pixel cases and benchmarks that use the three songs

They read `public/songs/` (section 1).

**What depends on the file itself** (notes, bars, tempo, ids):

- **Unit tests** (through `readFixture`):
  - `src/core/library/computeSongFacts.spec.ts` (Canon, Minuet);
  - `src/core/song/importMidi.spec.ts` (all three);
  - `src/core/song/readControllerEvents.spec.ts` (all three);
  - `src/core/timing/BarMap.spec.ts` (all three);
  - `src/core/timing/TempoMap.spec.ts` (Canon);
  - `src/data/Library.spec.ts` (Minuet as an upload);
  - `src/data/PianoMeisterDb.upgrade.spec.ts` (Canon, Minuet);
  - `src/engine/model/noteInstances.spec.ts` (Canon, Minuet).
- **E2e, by id** (`SONG_IDS` in `e2e/support.ts`): 24 spec files and helpers. The most:
  - `playlists` and `practiceHistory` (8 and 11 uses);
  - `welcome`, `visual-review`, `nowPlaying`, `longNames` and `stats` (3–5 each);
  - then `backup`, `cages`, `culling`, `currentSong`, `hands`, `homeOnNewSession`, `idle`, `listKeys`, `listeningSheets`, `loopEditor`, `loopJump`, `pages`, `practiceSeeds`, `profiles`, `stages`, `timing` (1–3 each).
- **E2e, by title, bar count or behaviour:**
  - the start song is Minuet ("Minuet in G", `hud-bars` 64) in most player specs;
  - `library`, `picker`, `listKeys` and `playlists` expect the three titles in order;
  - `perf.spec` and `currentSong` use Canon.
- **Pixel cases and counters:**
  - `e2e/culling.spec.ts`: the Canon pixel cases (fast loop and full validation);
  - the counters (Canon and long-demo) against `e2e/counters.json`;
  - `cagesPixels`, `cagesSheets`, `cagesRollingSheets` and `listeningSheets` (contact sheets with Canon, Minuet, Invention 1).
- **Benchmark:**
  - `src/ui/bench/BenchRunner.ts`: Canon for the normal and loop segments, Invention 1 for `light` and as the crossfade's second song;
  - `scripts/bench-render.mjs` (Canon by title);
  - `scripts/cages-review.mjs` (all three).

**Not affected:** tests that only use the names as strings (`insights`, `playlists`, `formatUploadToast`, `guessSongMetadata`, `manifest`, `mergeMeta`); the probe (`long-demo`); the debug page (`pedal-demo`).

**What replacing them with our own fixtures would cost** (the later roadmap item):

- make the fixtures: copies of our new Canon and Minuet, plus a third file for Invention 1's uses;
- point `readFixture` at them;
- write `SONG_IDS` and the counters baseline again;
- redo the pixel and contact-sheet baselines;
- re-measure the benchmark.

That's about a day, mostly re-measuring, and it falls out of question A anyway.

## 8. Order of work

1. **Now (your step): listen to five Mutopia files.** These are a mix of styles and of fixed and varied velocity:
   - 1, Bach Prelude in C (`M5-wtk1-prelude1.mid`);
   - 7, Clementi 1st mvt (`M804-zip/sonatina-1.mid`);
   - 30, Satie (`M37-gymnopedie_1.mid`);
   - 31, The Entertainer (`M263-entertainer.mid`);
   - 24, Mendelssohn (`M1741-…mid`, which has pedal).
     Your verdict decides question 2.
2. **Testing (me, no sound): checks 2, 3, 4 and 6 for every Mutopia file.** A script outside the repo runs the app's own import, bar map and hand detection on each file in `pm-candidates`. The highway check is a screenshot per file through the app, muted. Results go into the review table.
3. **piano-midi.de**, once question C is answered: the same checks, plus tracks per hand.
4. **Our own files in this milestone:** Minuet (final), then Canon in D (easy) (rounds with you; section 13). Bartók Nos. 1–3 (one file), Gershwin and the Celtic pieces moved to the planned item "Starter library: our own arrangements" (round 6).
5. **Code, after you approve the list** (one round each, tests first):
   1. **the `source` fields and the first-bar offset** (I):
      - the manifest's `source` object, the song details row, the CREDITS test, a brief decision;
      - a `barOneStartTick` in the manifest wired to the bar map, as the meter override already is for uploads.
   2. **the stored-data mapping** (section 5), with the bookmark manager's "song replaced: check the bars" mark (E). Hand and meter overrides on the old Minuet are dropped (F). The Canon isn't mapped: it stays (section 13). This needs the Minuet's final file.
   3. **the tests split** (A):
      - the old three move to `test-fixtures/midi/` with `git mv`;
      - `readFixture` points there; the unit tests that read files use them unchanged;
      - a roadmap line for replacing them later.
   4. **the songs:**
      - `public/songs/` (Invention 1 removed), the manifest, tags, `CREDITS.md`;
      - the prepared files from `pm-candidates\prepared` where they exist (tempos, written-out repeats, hand and timing fixes), each change in `source.changes`;
      - the PDMX scores made into MIDI from their MusicXML with MuseScore, recorded in `source`;
      - the difficulty tags with `beginner` and `late beginner` (spec rule 5);
      - **the playability test:** a pure function in `core/hands` (per hand: no more than 5 notes sounding, no chord wider than 16 semitones; the rules of round 5) with its own unit tests, and a test that runs it over every song in the manifest, in `npm run check`;
      - the cost check, with about 45 songs.
   5. **the e2e tests, pixel cases, contact sheets and benchmark** move to the new Minuet, and to Invention No. 8 in the benchmark's light segment and crossfade (B). Everything on the Canon stays as it is, unmeasured again (section 13).
6. **Full validation on the final commit:** baselines measured once (counters, pixel cases, contact sheets, the benchmark).

## 9. Questions

- **A. The three files the tests read:**
  - **(a)** copy today's three into `test-fixtures/midi/`, so nothing in the tests changes now. Their unknown source stays in the public repo, as it already is in its history. Their replacement is the later roadmap item.
  - **(b)** move the tests to the new files in this milestone.
  - I'd take (a): it keeps this milestone to its goal.
  - **Answer (round 3):** split. The e2e tests, pixel cases, contact sheets and benchmark move to the new Canon and Minuet (and Invention No. 8) in this milestone, with baselines measured again once at the end. The unit tests that read files use the old three, moved to `test-fixtures/midi/` with `git mv`. A roadmap line covers replacing those later.
- **B. The benchmark's Invention 1** (light segment, the crossfade's second song): replace it with Invention No. 8 (candidate 2, similar texture), and re-measure those cells along with Canon's?
  - **Answer:** yes, Invention No. 8; measured again in the final full validation.
- **C. piano-midi.de:** answered in round 2. You downloaded the files and copied the licence wording; they're checked (the report's review table).
- **D. Mozart K. 397 (Mutopia #2034)** comes from a 1951 edition: keep it (Mozart's notes, a plain edition) or drop it under rule 1?
  - **Answer:** drop Mozart K. 397.
- **E. "Flagged for review" bookmarks** need a small mark in the bookmark manager ("the song was replaced: check the bars"): in scope here, as part of the mapping?
  - **Answer:** yes, in scope.
- **F. Hand and meter overrides** on the old Canon and Minuet: drop them (they describe the old file), as proposed?
  - **Answer:** yes, drop them.
- **G. Swedish dances:** test nr 9 and nr 1 first?
  - **Answer:** yes, nr 9 and nr 1 first.
- **H. The saved-look fix (#58)** is open, not merged, so it has no history row here yet. It also edits `docs/roadmap.md`, which the new rule 5 gives to the milestone branch. Remove its roadmap edits before you merge it, so this branch adds its row?
  - **Answer:** #58 is merged as it is; then main is merged into this branch and the history row sorted out. #58 was still open when round 3 was written.
- **I. Pickups in six Mutopia files.**
  - The files: Für Elise (931), the Nocturne (1590), the Venetian Boat Song (1741), the Old French Song (2080) and Maple Leaf Rag (23) start with an eighth-note pickup; Tambourin (487) with a half-bar one.
  - LilyPond's MIDI puts the pickup at tick 0 with no short bar, so in the app every bar line sits early by the pickup's length. That's check 3 failing.
  - Fix, either:
    - **(a)** pad each file with rests so the pickup ends where bar 1 begins. A small script on the MIDI, or a regenerated file if LilyPond is installed. Recorded in `changes`.
    - **(b)** let the manifest carry a first-bar offset, as the meter override already does for uploads (`barOneStartTick`). An app change.
  - I'd take (a): it keeps the app change to the licence fields. The piano-midi.de files pad their pickups already (bar numbers then run one ahead of the score's: the pickup is bar 1).
  - **Answer:** the manifest's first-bar offset, not padding. It fixes both the six Mutopia pickups and piano-midi.de's bar numbers, and leaves every file as downloaded; wiring it to the manifest is in scope.
- **Also answered:** where both sites have a piece (11, 15, 23, 28), the piano-midi.de file, pending your listening.

## 10. Round 3 (2026-12-12): bands, tempos, repeats

### The horizontal bands on the piano-midi.de highways

- **They're the alternate-bar shading and the bar lines, not extra bars.**
- **The bar counts match the scores:** Golliwogg's Cakewalk 128, the Pathétique's Adagio 73, the Moonlight's first movement 69. Moment musical No. 3 has 78 bars in both files, and its two highways at bar 9 show the same lines in the same places.
- **The bars are in tick space,** so piano-midi.de's rubato tempo maps don't move or add them.
- **Why the bands are denser in some shots:** short bars (2/4) put more bars in the look-ahead than 9/8 or 4/4 do. Golliwogg's Cakewalk and the Pathétique are both 2/4.
- **Two irregular bars, both in the files' own meter and with the score's bar count:**
  - the Pathétique has one 9/16 bar (bar 21) where the file fits a flourish;
  - Liebestraum's 12/4 and 8/4 bars (26–27, 61–62) are its cadenzas.
- **Check 3 holds** for both.

### Tempos for the 60 bpm Mutopia files

The marks are as typeset in each `.ly` (from the edition). The values are my proposals: set as tempo events in the file, and recorded in `source.changes` ("tempo set from the score's mark: ♩. = 54").

| #   | File                      | The score's mark                                                                                                        | In the file now              | Proposed                                                  |
| --- | ------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ---------------------------- | --------------------------------------------------------- |
| 1   | M5 Prelude in C           | none (Bach marks none); the typesetter wrote `\tempo 4=60` himself                                                      | ♩ = 60                       | keep ♩ = 60 (a deliberate choice, within the usual 60–72) |
| 24  | M1741 Venetian Boat Song  | "Allegretto tranquillo", 6/8                                                                                            | ♩ = 60, so ♩. = 40: too slow | ♩. = 54                                                   |
| 30  | M37 Gymnopédie No. 1      | "Lent et douloureux", 3/4                                                                                               | ♩ = 60                       | ♩ = 66                                                    |
| 34  | M1540 Elite Syncopations  | none in the `.ly`; the Stark edition's mark to check                                                                    | ♩ = 60                       | ♩ = 80, once the edition is checked                       |
| 37  | M898 Rumores de la Caleta | sections marked "Meno tempo", "Lento", "cadenza lento"; the opening mark isn't in the `.ly`, so the edition's is needed | ♩ = 60 throughout            | one tempo per section, from the edition                   |
| 28  | M1778 Clair de lune       |                                                                                                                         |                              | not needed: the piano-midi.de file is the one kept        |

- **For 34 and 37** I need the edition's marks: a PDF of the Stark (1902) and Unión Musical Española editions in `pm-candidates`, or the marks read off by you.

### Repeats: the Gymnopédie plays once through

- **The file has 47 bars:** 141 s at ♩ = 60, where a performance runs about 78 bars and 3–3½ minutes.
- **Why:** the typesetter turned the original's written-out second half into a `\repeat volta` (a comment in the source says so), and the MIDI wasn't unfolded.
- **Others play their repeats:** Maple Leaf Rag's volta repeats come out unfolded (144 bars, AABBACCDD).
- **The sources alone don't say which files play their repeats,** so repeats are part of your listening and of the overview check, file by file.
- **Fix for the Gymnopédie,** with your ruling on "files as downloaded":
  - unfold the repeat in the file (recorded in `changes`), as the tempo fix is;
  - or keep it as it is, half length.

## 11. Round 5 (2026-12-13): playability, hand fixes, the list

### The playability check (on every candidate)

- **The hands:** the app's own detection gives each note's hand.
- **Per hand, a file fails** if:
  - a chord (onsets within 40 ms) spans more than 16 semitones;
  - or more than 5 notes sound at a chord's onset.
- **Not counted as sounding:**
  - a note ending within 60 ms of the onset;
  - a note whose key has been struck again since.
- **Bars are the score's,** with the first-bar offsets applied.
- **The results** are in the report, round 5: 8 of the 52 files fail.

### The hand fixes: notes move between tracks

- **Not through the manifest:**
  - the app has no way to ship a hand assignment for a bundled song, and adding one is an app change beyond the licence fields;
  - and a per-track assignment can't separate wrong notes from right ones in the same track, which is the case in every file but the Pathétique.
- **So the notes move between tracks in the file,** recorded in `source.changes`.
  - Every note keeps its pitch, time, length and velocity.
  - With the notes moved, today's detection gives every file the right hands.
- **The files:**
  - Gymnopédie: the accompaniment chords to the bass track;
  - Pathétique: "Accompaniment left" emptied into "Accompaniment right" (the theme's statements) and "Piano left";
  - Moonlight: the coda's bass theme to "Piano left";
  - Liebestraum: the tenor melody to "Piano right";
  - Clair de lune: one B♭ to "Piano right";
  - in the reserve, Raindrop and Troldhaugen.
- **Troldhaugen also gets a timing fix:** LilyPond's rounded quintuplets made its lower track run up to 56 ticks early.

### The list

- **The proposed list of 32 is in the report,** round 5, with the reserve. It moves here once approved.
- **Step 5.4 (the songs) uses the prepared files** from `pm-candidates\prepared` where they exist.

## 12. Round 6 (2026-12-13): your answers; beginner pieces; PDMX

- **Round 5's answers:**
  - the list, plus Moment musical No. 3 and the Venetian Boat Song from the reserve;
  - Gershwin, Bartók and the Celtic pieces split off (roadmap: "Starter library: our own arrangements"), Bartók as one file there;
  - the Pathétique and Liebestraum splits confirmed;
  - the Gymnopédie settled with no edition comparison;
  - the playability check as a unit test in this milestone (section 8, step 5.4).
- **Beginner levels:** spec rule 5 gains `beginner` and `late beginner` (the spec's "Changes after the start").
- **Candidates checked:** 21 from Mutopia and 6 from PDMX. The results are in the report, round 6. The proposed list (about 44 pieces) moves here once you approve it.

## 13. Round 9 (2026-12-13): the Canon stays; "Canon in D (easy)" is added

**Your decision:**

- **Today's `canon-in-d.mid` stays exactly as it is,** with the same file and the same id. It's our own transcription, made for this project.
  - Its manifest entry gets the tag `late intermediate` (with `baroque`) and a `source`: `from: "ours"`, licence CC0-1.0, attribution "PianoMeister", no edition, no changes.
  - Its history, from git: it came in with milestone 1 (#7, 36d156d) as `test-fixtures/midi/canon-in-d.mid`, and moved to `public/songs/` in milestone 4 (#10, 6a4e110). No script made it. Milestone 1's spec (`docs/milestones/m1.md`) lists all three fixtures as "the author's own MIDI files (safe to publish)".
- **"Canon in D (easy)" is a second song,** our arrangement, CC0, tagged `early intermediate`.
  - Cycles 10, 11 and 19 are kept, with their 32nd-note runs simplified, keeping the shape of the runs.
  - If the simplified runs sound thin, those cycles are dropped.

**What changes in the plan:**

- **Stored data (section 5):** only the Minuet (replaced) and Invention 1 (dropped) are mapped. `BUNDLED_RENAMES` has one entry.
- **Tests, pixel cases, counters, benchmark (section 7, question A):**
  - nothing that uses the Canon moves or is measured again: its unit tests, the Canon pixel cases in `culling.spec.ts`, the counters, the contact sheets' Canon cells, and the benchmark's normal and loop segments all stay;
  - what moves is the Minuet's uses (to the new Minuet, also 64 bars of 3/4 at ♩ = 126) and Invention 1's (to Invention No. 8, question B).
- **The tests split (step 5.3):** the old Minuet and Invention 1 move to `test-fixtures/midi/` with `git mv`. The Canon is still bundled, so the unit tests read it from `public/songs/` as before.
- **The list:** 45 pieces (the 44, plus Canon in D (easy); today's Canon is one of the 44's "Canon in D"). The report has the updated counts.

## 14. Round 10 (2026-12-13): the code round

- **The list of 45 is approved** (rounds 6 and 9) and is now `public/songs/manifest.json`, with `docs/CREDITS.md`, "Bundled songs".
- **Steps 5.1 to 5.5 are done:**
  - 5.1 (code round 1): the source fields and the first-bar offset;
  - 5.2: the mapping, with the check-bars mark;
  - 5.3: the old Minuet and Invention No. 1 moved to the test fixtures;
  - 5.4: the songs;
  - 5.5: the e2e tests and benchmark.
- **The report** (round 10) has the commits, the decisions taken along the way, the cost check and full validation.
