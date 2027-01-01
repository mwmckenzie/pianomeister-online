# PianoMeister Online — Roadmap & Ideas Backlog

Living document. The brief (`docs/brief.md`) records _decided_ scope; this file holds the plan for upcoming milestones and ideas not yet scheduled. When a milestone starts, its items move into `docs/milestones/mN.md` and decisions go into the brief.

## How milestones are numbered _(from 2026-12-12)_

1. **One goal per milestone.** Anything found along the way that isn't that goal becomes its own milestone or a roadmap item, unless it blocks the goal: then it's fixed in the milestone and noted in its report. Phases only if the spec lists them at the start.
2. **A number is given when a milestone starts** (its spec is committed), and numbers are whole: no more 9.5 or 11.6. Planned work is an ordered list of names, without numbers.
3. **Fixes after a merge** are `fix(mN)` PRs, where N is the milestone whose work introduced the bug, where known; otherwise the current milestone.
4. **Small fixes found together go out together:** one PR, with each fix's milestone named in its description (rule 3 still decides the numbers), not one PR per fix.
5. **This history table is updated once per milestone, by that milestone's own branch:** it adds rows for everything merged since the last update. Fix PRs don't touch this file.
6. **Before asking for a merge, update the PR's title and description to cover the whole milestone,** not only its first round: the squash commit takes them.

Old names (files, branches, reports, PRs) stay as they were; the history below is the index.

## Milestone history

In merge order on `main`. The number is the one used at the time. Dependency bumps and docs-only PRs (#1–#6, #11, #12) aren't listed.

| Number             | Merged     | PR                                | Goal                                                                                                                                                                                                                                                                                                                 |
| ------------------ | ---------- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0                  | 2026-11-15 | — (`c027fa3`, straight to `main`) | Setup: base path, hash router, check script, placeholder page                                                                                                                                                                                                                                                        |
| 1                  | 2026-11-15 | #7                                | Core: MIDI import, bar map, transport                                                                                                                                                                                                                                                                                |
| 2                  | 2026-11-15 | #8                                | Audio: sampled piano, look-ahead scheduler, hands, pedal, metronome                                                                                                                                                                                                                                                  |
| 3                  | 2026-11-15 | #9                                | Engine: 3D highway, keyboard, effects, player screen                                                                                                                                                                                                                                                                 |
| 4                  | 2026-11-16 | #10                               | Song library: uploads, song details, backup                                                                                                                                                                                                                                                                          |
| 5                  | 2026-11-16 | #13                               | Visual clarity: notes, lanes and keys that read apart                                                                                                                                                                                                                                                                |
| 6                  | 2026-11-17 | #15                               | UI foundation: design system, settings registry, HUD, sidebar                                                                                                                                                                                                                                                        |
| 7                  | 2026-11-18 | #16                               | Profiles, bookmarks, stats                                                                                                                                                                                                                                                                                           |
| 7.5                | 2026-11-19 | #17                               | Shortcuts: rebind every command                                                                                                                                                                                                                                                                                      |
| 7.6                | 2026-11-19 | #18                               | Now playing and play tracking                                                                                                                                                                                                                                                                                        |
| 7.7                | 2026-11-20 | #19                               | Welcome and stats pages                                                                                                                                                                                                                                                                                              |
| 8                  | 2026-11-20 | #20                               | Section overview and loop editor                                                                                                                                                                                                                                                                                     |
| 9                  | 2026-11-22 | #21                               | Visual polish: post-processing and shader styles                                                                                                                                                                                                                                                                     |
| 9.1                | 2026-11-23 | #23                               | Looks v2 and built-in looks                                                                                                                                                                                                                                                                                          |
| 9.2                | 2026-11-23 | #24                               | Practice clarity: loop visibility, black notes, deeper black keys                                                                                                                                                                                                                                                    |
| —                  | 2026-11-23 | #25                               | E2e hardening and testing policy (standalone)                                                                                                                                                                                                                                                                        |
| 9.5                | 2026-11-24 | #27                               | Playlist mode                                                                                                                                                                                                                                                                                                        |
| 10                 | 2026-11-24 | #28                               | Hand cages                                                                                                                                                                                                                                                                                                           |
| 10.5               | 2026-11-24 | #29                               | Hand detection and split                                                                                                                                                                                                                                                                                             |
| 10.6               | 2026-11-25 | #31                               | Note colour set editor                                                                                                                                                                                                                                                                                               |
| 11, Phase 0        | 2026-11-25 | #32                               | Measure performance: benchmark mode                                                                                                                                                                                                                                                                                  |
| 11, Phase 1a       | 2026-11-26 | #33                               | Draw only what's in view, nothing at rest                                                                                                                                                                                                                                                                            |
| 11, Phase 1b       | 2026-12-05 | #38                               | Rounded note heads with 2 bevel segments                                                                                                                                                                                                                                                                             |
| 11, Phase 1c       | 2026-12-05 | #39                               | HUD renders only what changes; Play waits for samples; MIDI parsed once                                                                                                                                                                                                                                              |
| 11, Phase 1d       | 2026-12-06 | #42                               | Protected zone, page shell, Playback options, Esc rule, finer slider steps. _Not performance; would be its own milestone under the new rule._                                                                                                                                                                        |
| 11, fix            | 2026-12-06 | #43                               | Right-column toggles always toggle; centred cage borders; playfield layer order                                                                                                                                                                                                                                      |
| 11, Phase 1e       | 2026-12-06 | #44                               | Every page on the shared page shell. _Not performance; would be its own milestone under the new rule._                                                                                                                                                                                                               |
| 11, fix            | 2026-12-07 | #45                               | GPU pixel cases: window buffers presized; the refill effect measured on its own                                                                                                                                                                                                                                      |
| 11.5               | 2026-12-10 | #46                               | Rolling hand cages. _Not performance; would be its own milestone under the new rule._                                                                                                                                                                                                                                |
| 11.6               | 2026-12-10 | #48                               | Global playfield, Stages and Set for all Looks. _Not performance; would be its own milestone under the new rule._                                                                                                                                                                                                    |
| 11, fix (docs)     | 2026-12-10 | #49                               | GPU square-heads pixel cases traced, kept as known issues                                                                                                                                                                                                                                                            |
| 11, Phase 3a       | 2026-12-10 | #50                               | Quality levels Ultra to Minimal and their cuts                                                                                                                                                                                                                                                                       |
| 11, Phase 4 clock  | 2026-12-11 | #51                               | The audio clock in the benchmark; real, inaudible audio on the PC                                                                                                                                                                                                                                                    |
| 11, Phase 3b       | 2026-12-11 | #52                               | Auto quality: the probe, the governor, the Device tab                                                                                                                                                                                                                                                                |
| 11, Phase 4 timing | 2026-12-12 | #53                               | Timing safety under load                                                                                                                                                                                                                                                                                             |
| 11, Phase 5        | 2026-12-12 | #54                               | CI and regression guard; the milestone 11 close-out                                                                                                                                                                                                                                                                  |
| 11, fix            | 2026-12-12 | #56                               | The governor's noisy-series test in 5 trials, not 20: 5.6 s on a runner, over Vitest's 5 s                                                                                                                                                                                                                           |
| 7.6, fix           | 2026-12-12 | #57                               | The e2e seed waits for the player's own last opened write, which a slow runner landed after the seed                                                                                                                                                                                                                 |
| —                  | 2026-12-12 | #59                               | CI: the long jobs skip on docs-only changes; a docs-only push doesn't redeploy (standalone)                                                                                                                                                                                                                          |
| 9.1, fix           | 2026-12-12 | #58                               | A saved look's pick waits for its database write, so a reload straight after saving keeps it (stages too)                                                                                                                                                                                                            |
| 12                 | 2026-12-13 | #60                               | Starter library: 45 songs, beginner to advanced, with sources and licences (the squash commit kept round 1's title by mistake)                                                                                                                                                                                       |
| 12, fix            | 2026-12-13 | #61                               | The every-song cage tests run one test per song: the deploy runner timed them out                                                                                                                                                                                                                                    |
| 13                 | 2026-12-13 | #62                               | Mobile and touch: most modern phones (360–430 × 550–800 upright, 640–930 × 320–430 sideways) and tablets, every control usable by touch; phone HUD with drawers, panels over the player, pages in one column, the touch sweep and audit on demand                                                                    |
| 14                 | 2026-12-14 | #63                               | Two-pass sample loading: 29 first-pass files play every key while the other 197 load, then the piano swaps to them in place; on the Galaxy Tab S4 playable at 3.9 s and the full piano at 12.7 s (was 23.4 s)                                                                                                        |
| —                  | 2026-12-14 | #64                               | Licence: all rights reserved, with generated third-party notices (standalone)                                                                                                                                                                                                                                        |
| 15                 | 2026-12-15 | #65                               | Study's dense-passage stall: rolling cages built and packed in the cages worker, cached by song and hands, placed once (1–13 ms); dense Study on the Galaxy Tab S4 from a 1.1 s task and 20–40 dropped notes to 66–94 ms and none                                                                                    |
| 16                 | 2026-12-15 | #66                               | Offline: a hand-written service worker; the build and songs precached per build, hash-checked, all or nothing; samples kept whole as fetched; updates wait for Reload (Welcome card, About line). Also fixes milestone 15's cage fade under a pinned clock (loop-change pixel test 5/24 → 24/24)                     |
| 17                 | 2026-12-16 | #68                               | MIDI input: a keyboard picked once over our own Web MIDI adapter; pressed keys light with a border that shows the press, the hold and the pedal; every practice stretch kept as a raw take (backup 1.8); You play silences a hand; calibration on the highway. Checked on a Kawai NV10S (final calibration 50 ms ±7) |
| 13, 17, fix        | 2026-12-16 | #69                               | Two flaky tests: the top band on a phone held sideways, and calibration's timing limit                                                                                                                                                                                                                               |
| 7–11.6, 17, fix    | 2026-12-17 | #70                               | Five saves that a reload could lose (practice time and takes, a bookmark's edit and others); the real-time test sweep and the quarantine rule                                                                                                                                                                        |
| 14, fix            | 2026-12-18 | #72                               | The play-before-samples test waits only for the first pass                                                                                                                                                                                                                                                           |
| 9, fix             | 2026-12-18 | #73                               | Look editing: changes save themselves, edited looks with Reset to original, pins for all looks, Default as a real look                                                                                                                                                                                               |
| 7.5, fix           | 2026-12-20 | #75                               | Every mouse input can be a shortcut; the pickers' focus and keys; Next / Previous bookmark; a late note's take is written before the next begins                                                                                                                                                                     |
| 7.5, fix           | 2026-12-24 | #77                               | A default key for every command; a default gives way to a key the player has put elsewhere                                                                                                                                                                                                                           |
| 10, fix            | 2026-12-25 | #78                               | Hand cages keep their full strength while a hand rests                                                                                                                                                                                                                                                               |
| 18                 | 2026-12-31 | #71                               | Practice analysis: a page per passage (song, bars, hands) with seven measures of how it's played, note by note and over time; matching follows drift; every press is kept; "I'm practising" and "Silence the hands I play" replace You play; Home and Stats by passage                                               |
| 19                 | 2027-01-01 | #84                               | Analysis filters: the analysis page shows the session, tempo and comparison picked; a song selector on its list of passages. Also fixes a milestone 18 bug: Stats, the player's menu and the phone's drawer offered the analysis for songs without one                                                               |
| 4–18, fix          | 2027-01-01 | #85                               | Five open issues (#76, #80–#83): loop nudges save once, a tempo counted late no longer missing from Stats, Stats on a phone, address changes at start-up, Library clicks                                                                                                                                             |
| 18, fix            | 2027-01-01 | #87                               | The late-count test waits for the song before it sets the loop (a test only)                                                                                                                                                                                                                                         |

## Milestone plan

| #    | Milestone                                    | Contents                                                                                                                                                                                                                                                                                                    | Status  |
| ---- | -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| 0–3  | Setup, core, sound, engine                   | —                                                                                                                                                                                                                                                                                                           | ✅ done |
| 4    | Library                                      | Library page, uploads, song details, backup, web app manifest                                                                                                                                                                                                                                               | ✅ done |
| 5    | **Visual clarity**                           | 3D note heads; lifted black-key-lane notes with contact shadow; black-key lane shading; simple built-in shading; keyboard dimensions + rounded key edges; key edge profile (none / chamfer / rounded); animated keys; velocity-scaled effects; render quality (resolution, anti-aliasing)                   | ✅ done |
| 6    | **UI foundation**                            | Design system (tokens + Reka UI components), settings registry with reset to default everywhere; settings in two homes (playfield sidebar + settings window); Quiet player HUD with toolbar and timeline; song picker; restyled Library; animated menus (respect reduced motion)                            | ✅ done |
| 7    | **Profiles, bookmarks, stats**               | (was milestone 5) Built on the new UI, incl. profile and bookmark management screens; bookmark manager page; picker stats and sorting (plays, time, last played, bookmarks); "Full song" tracked as a bookmark                                                                                              | ✅ done |
| 7.5  | **Shortcuts**                                | Settings → Shortcuts tab to rebind every command (press-to-record, conflict warnings, per-command reset, reset all), built on the command registry; later reused for MIDI pedal/foot-switch mapping (planned: MIDI out and pedal/foot-switch mapping)                                                       | ✅ done |
| 7.6  | **Now playing & play tracking**              | The HUD shows exactly what's playing (a matching bookmark, Full song, or the setup itself); plays count starts; song stats include other setups, so editing or deleting bookmarks never changes a song's totals                                                                                             | ✅ done |
| 7.7  | **Welcome & stats** _(design session first)_ | Welcome start screen (greeting, pick up where you left off, highlights, at a glance, suggestions, quick actions); stats page (time ranges, drill-down, charts, records, CSV export)                                                                                                                         | ✅ done |
| 8    | **Section overview & loop editor**           | Horizontal 2D song overview; select A–B bars on it; create bookmarks from a selection                                                                                                                                                                                                                       | ✅ done |
| 9    | **Visual polish**                            | Post-processing (bloom/glow, distance fog, lighting) with quality presets; selectable shader styles for notes, keys and effects                                                                                                                                                                             | ✅ done |
| 9.1  | **Looks v2 & built-in looks**                | Looks cover the whole playfield sidebar (except device cost); rename, export, import, paste, backup; looks stored in Dexie; every slider range trimmed to what makes visual sense, log sliders; Note colours palettes; thirteen built-in looks (looks and defaults provisional until the tuning pass below) | ✅ done |
| 9.2  | **Practice clarity**                         | Loop visibility on the highway (dim outside the loop, boundary lines); black notes back on the highway with separate white/black note heights; deeper black keys on the keyboard; open Home when a new session starts; Change song / Library open on the current song                                       | ✅ done |
| 9.5  | **Playlist mode** _(design session first)_   | Full songs back-to-back as background music with the highway as a visualizer: playlists per profile, shuffle/repeat, crossfade, listening-mode UI (show / minimal / hidden); not logged as practice                                                                                                         | ✅ done |
| 10   | **Hand caging**                              | Per-bar hand-position look-ahead (design session first, using code from the Unity app)                                                                                                                                                                                                                      | ✅ done |
| 10.5 | **Hand detection and split**                 | Per-note right/left hand assignment from the MIDI (voice detection with confidence and reasons, note-level split for two-handed voices, overrides); replaces milestone 10's `handOf(note)` and feeds the hand cages. Source brief: `docs/milestones/m10-5-hand-detection-brief.md`                          | ✅ done |
| 10.6 | **Note colour set editor** _(spec first)_    | Settings → Appearance → Note colours: edit the built-in note colour sets in place (reset per colour and per set), save, rename, duplicate and delete custom sets, live preview; looks carry the custom set they use                                                                                         | ✅ done |
| 11   | **Performance on weak hardware**             | Benchmark mode first (Phase 0), then wasted work, the renderer, quality levels with an automatic governor, timing under load, CI guard; a PR per phase. Brief: `docs/milestones/m11-performance.md`. Close-out: `docs/reports/feat-m11-phase5-ci.md`, "Milestone 11 close-out"                              | ✅ done |
| 12   | **Starter library**                          | About 40–45 well-known piano pieces that anyone may use and redistribute (public domain compositions, freely licensed MIDI), beginner to advanced. Spec: `docs/milestones/m12.md`                                                                                                                           | ✅ done |
| 13   | **Mobile and touch**                         | Every page laid out for phones and tablets (portrait and landscape) and every control usable by touch; phone first. Spec: `docs/milestones/m13.md`                                                                                                                                                          | ✅ done |
| 14   | **Two-pass sample loading**                  | A small first set of piano samples, enough to play every key, so a song can be played within seconds on weak hardware; the full piano follows in the background and takes over without a click, gap or doubled note. Spec: `docs/milestones/m14.md`                                                         | ✅ done |
| 15   | **Study's dense-passage stall**              | On the Galaxy Tab S4, a dense passage with the Study look never blocks the main thread long enough to drop or delay notes (was one task of 0.7–1.2 s dropping 10–50 notes). Spec: `docs/milestones/m15.md`                                                                                                  | ✅ done |
| 16   | **Offline**                                  | After one visit online the app works with no connection: it opens, lists the library and plays any bundled song or upload with the full piano, in a tab and as the installed app. Spec: `docs/milestones/m16.md`                                                                                            | ✅ done |
| 17   | **MIDI input**                               | A MIDI keyboard picked once; pressed keys light with a border, the hand you play is muted in the song, and everything you play along with a song is recorded silently as a take. Spec: `docs/milestones/m17.md`                                                                                             | ✅ done |
| 18   | **Practice analysis**                        | For every passage practised with a MIDI keyboard, a page shows how the playing of it is going and how it has changed over time; nothing from it appears while playing. Spec: `docs/milestones/m18.md`                                                                                                       | ✅ done |
| 19   | **Analysis filters**                         | The practice analysis page shows the session, tempo and comparison the player picks. Spec: `docs/milestones/m19.md`                                                                                                                                                                                         | ✅ done |
| 20   | **Listen-back**                              | See and hear your own playing of a time through: a ▶ on each row of the analysis page's list opens it in the player as a song of its own. Spec: `docs/milestones/m20.md`                                                                                                                                    | current |

### Planned, in order _(numbered when each starts)_

1. ✅ **Saved-look fix:** `fix(m9.1)`, #58 ("Saved look lost on reload within milliseconds of saving", below).
2. ✅ **Mobile and touch:** milestone 13, #62 (spec `docs/milestones/m13.md`).
3. ✅ **Two-pass sample loading:** milestone 14, #63 (spec `docs/milestones/m14.md`).
4. ✅ **Study's dense-passage stall:** milestone 15, #65 (spec `docs/milestones/m15.md`).
5. ✅ **Offline:** milestone 16, #66 (spec `docs/milestones/m16.md`).
6. ✅ **MIDI input:** milestone 17, #68 (spec `docs/milestones/m17.md`).
7. ✅ **Practice analysis page:** milestone 18, #71 (spec `docs/milestones/m18.md`).
8. ✅ **Analysis filters:** milestone 19, #84 (spec `docs/milestones/m19.md`).
9. **Listen-back:** milestone 20, in progress (spec `docs/milestones/m20.md`).
10. **Notes engine:** planned as milestone 21.
11. **MIDI out and pedal/foot-switch mapping.**
12. **Controller follow-ups.**
13. **Device validation:** last; Piano memory is under it now (deferred 2026-12-15: only if a current phone runs out of memory).

Details for each are under "Planned work" below.

### Why this order

- **Visual clarity first (5):** the main issue today is separation — notes, lanes and keys blend together. Everything in this milestone is engine + settings work on the keyboard and notes, and it affects every session. A sketch session tunes the defaults before building.
- **UI foundation before profiles (6 → 7):** milestone 7 adds several new screens (profiles, bookmarks, stats). Building the design system and app shell first means those screens are built once, in the final style, instead of being restyled later.
- **Loop editor after bookmarks (7 → 8):** an A–B selection and a bookmark are the same thing in different clothes; the overview is the natural place to create and edit them.
- **Visual polish after the features settle (9, 9.1):** post-processing and shader styles change how everything looks; doing them once the screens and scene are stable avoids re-tuning. Quality presets keep tablets smooth.
- **Practice clarity right after looks (9.2):** while practising, the loop ending is a surprise, lifted black notes read late on a tilted camera, and pressed white keys show the black keys' bottoms. It's highway and keyboard work on the freshly settled visuals, and its new settings join looks.
- **Hand caging (10)** is exploratory and independent — it can move earlier if it becomes the priority.
- **Performance before the tablet pass (11 → Tablet and touch layouts):** nothing can be judged without measuring, so benchmark mode comes first, as Phase 0 of milestone 11; the tablet work then starts from a renderer that holds up on weak hardware.
- **Starter library (12)**, then the planned list in its order (decided 2026-12-12).
- **Tablet and touch layouts**, with a quick iPad check at the end of every milestone so problems surface early.

## Standalone items (not tied to a milestone)

### E2e hardening ✅ _(done: branch `chore/e2e-hardening`, report `docs/reports/chore-e2e-hardening.md`)_

- `loopJump.spec.ts:259` (range-slider arrow keys) failed in 9.1 and 9.2 the same way: it reads the bar while playback is running. Pause, or wait for the value to settle, before asserting.
- Replace fixed timeouts that wait on animations or timers (the settings close animation, the Welcome highlight rotation, the loop nudge) with waits on the actual state (the element gone, the attribute set), so load doesn't fail them.
- **Done when:** a full green run (`chromium` + `polish`, `--retries=0`) twice in a row.

### Finer slider steps _(milestone 11 Phase 1d, on its own branch; not a performance change)_

Every settings slider (playfield sidebar, settings window, playlists; anything using the registry's range format) steps too coarsely. Every step becomes at least 5× finer, rounded to a clean 1-2-5 value: 0.5 → 0.1, 0.1 → 0.02, 5 → 1, 10 → 2, 1 → 0.2, and so on.

- Log sliders: the same for the value they snap to.
- Displayed values get enough decimals to show the new step, with no trailing noise (0.02, not 0.020000001).
- Arrow keys move by the new step; Shift+arrow by the old, coarse step.
- Stored values don't change on load: old values stay valid, and nothing re-snaps until the player moves the slider.
- The special stops (the 0 stop on 9.1's ranges) still land exactly.
- The report lists every slider with its old and new step, for review.
- **To watch:** `sameSettingValue` counts two numbers as equal within half a step, so finer steps make "modified" on looks stricter; values that only make sense whole (counts, if any) are listed for a decision.
- **Song sliders never reach 0.** Some sliders act on the song's timing or playback rather than the picture: tempo / playback speed, and others such as absolute bpm, count-in and crossfade length. Each of these gets a minimum of exactly one step: a 2 % step means a 2 % minimum, a 5 % step a 5 % minimum. The 1d plan lists these sliders for confirmation.
- **Every other slider** (graphical, look, camera and so on) keeps the minimum tested in earlier rounds. Only its step gets finer.
- **Stored values below a new minimum** are raised to it on load. Nothing else about them changes.

### Looks & defaults tuning pass _(done when there is time)_

The built-in looks (milestone 9.1) and the playfield defaults (milestones 9 and 9.1) are provisional. In the app, each built-in look and the defaults are tuned by hand and sent as Copy-look JSON; Claude pins them (built-ins in `BUILT_IN_LOOKS`, defaults in the registry) with their tests and the all-looks sheet.

Known items:

- Fireworks: glare at the keys where the explosion rings start.
- The very low "subtle" bloom (0.1) in Study and Night Focus.
- Octave glow is brighter at the same value since the 9.1 line-glow fix.

### Global playfield settings, Stages and Set for all Looks _(a later round; spec first)_

- **A "Global" group** at the top of the playfield panel: Camera, Highway (with look-ahead), Keyboard, Render quality. These are no longer look keys; swapping looks never changes them.
- **Stages:** the global settings can be saved and loaded as named sets: save, rename, duplicate, delete, export and import, and in backups.
- **Set for all Looks:** every Look setting gets a button beside its reset that applies the value to:
  - every saved look;
  - every built-in look, as an override marked "· modified" and resettable, as with 10.6's colour sets.

  It has Undo. Its notice goes in the top band (design rule 1).

- **Open points for the spec:**
  - **Migration:** the global values come from the look active at the upgrade. Old look files still import, and their camera, highway and keyboard fields are ignored.
  - **Optional Stage per playlist or song, and per bookmark:** the default is "keep current".
  - **The brief:** this partly reverses 9.1's decision that looks include camera and look-ahead (brief decision 121, "a look is the complete playfield setup"). Decision 121 and the self-contained rule need rewriting.
  - **Render quality is device cost under decision 121:** it is never stored or applied by a look. Should a Stage carry it, given that Stages export and go in backups that may reach another device?

### E2e follow-ups _(done when there is time)_

- `@library` 'a file already in the library selects that song; mixed drops report both' — failed once in m10's affected run, passed on re-run; investigate if it recurs.
- **Two flaky GPU frame-equality tests** (milestone 11 Phase 1b report, round 1). Both compare two GPU frames for byte equality, and the GPU doesn't draw a frame the same way twice. Fix them in a change of their own: compare within measured noise, as `e2e/culling.spec.ts` does, or render these checks on software WebGL.
  - `@looks note names on and off` (`visualPolish`): failed 1 in 10 runs with the new heads and 6 in 20 with the old ones.
  - `@player what rest leaves on screen is what a later frame would show`: failed once, then passed 13 times in a row.
- `@colours the piano roll follows an edited set` (milestone 11 Phase 1d): a flake under parallel load. The roll's screenshot doesn't come back equal to the one before within the poll; it failed 3 times in about 6 parallel runs and passed every time alone. It probably compares while the roll is still redrawing; wait for its draw count to settle.
- `@hands songs from an older version are detected in the background; own hands stay` (milestone 11 Phase 1c report, round 1): waited 10 s for 3 detections and saw 1 under the full affected run's load, then passed 17 times in a row. Investigate whether the background detection is starved under load or the wait is too short.

### Relink a missing playlist song _(done when there is time)_

A playlist entry whose song is no longer in the library (deleted, or a playlist imported from another device) shows as "Missing song · Not in this library" and is skipped when playing (milestone 9.5). Relinking would let you point it at a song in this library (e.g. the same piece uploaded again with a different file hash), keeping its place and per-song look. Possible matches: the same title and composer.

### Hand split tuning _(done when there is time)_

Where the split methods of milestone 10.5 stand, measured with `npm run bench:hands` (report `docs/reports/feat-m10-5-hands.md`, round 5). Nothing was tuned in 10.5.

- **Correct notes**, 215 files: look-ahead 91.6 %, chord 89.8 %, moving 79.2 %, fixed 82.3 %.
- **Uncertain notes** (look-ahead): 28.9 % of wrong notes are marked; 33.2 % of marked notes are wrong (4× the base rate). Ideas to try:
  - a 4-chord window (more caught, more marked);
  - striping a whole run once a few of its notes are marked;
  - a setting for how much to stripe.
- **Longest wrong runs** look like real hand crossings. Look at the music before tuning for them:
  - liz_et_trans5 bar 68: one way, all methods fail;
  - Schubert D959 and D960, and Don Juan: both ways.
- **Benchmark folder:** a local folder (`%USERPROFILE%\Music\midi`).
- **Cage-informed hand split** _(follow-up of milestone 11.5)_: use the rolling cage plan to improve the split itself. 11.5 only counts notes "likely in the wrong hand" (they force their hand beyond the maximum stretch while the other hand's cage could take them within its comfortable span) and marks them uncertain in Review hands; detection is unchanged.

### Saved look lost on reload within milliseconds of saving ✅ _(fixed: `fix(m9.1)`, #58, report `docs/reports/fix-m9-1-saved-look-reload.md`)_

Found in Phase 5 (`docs/reports/feat-m11-phase5-ci.md`, round 2): "Save as new…" shows the new look at once, but `settingsStore.setLooks` writes it to the database without waiting (`void Promise.all(writes)`), and the picked look's id is written to localStorage first. A reload or a closed tab before the write commits loses the look, and the picker then reads "Custom". The window is milliseconds; Playwright's immediate reload hit it 3 of 3 at Balanced.

- **Fix:** await the write before the select changes, or flush pending writes on `pagehide`.
- **Also:** check the other settings writes for the same gap (anything written to the database without being awaited while localStorage already points at it).
- **Test:** the looks e2e test reloads straight after saving (no wait for the database), and a unit test of the store's ordering.

## Backlog — idea details

### 3D note heads _(milestone 5)_

- Note heads become raised blocks (same footprint as today's 1/64-note head), with adjustable height and optional rounded edges. Sustains stay flat.
- Needs simple built-in shading (lighter top face, darker sides, highlight on rounded edges) so the 3D shape reads — done in the shaders, not the full lighting of milestone 9.

### Black-key lane notes lifted + contact shadow _(milestone 5)_

- Notes in black-key lanes float slightly higher (default: the black keys' raise height, adjustable), so they meet the raised black key tops exactly at the now line.
- A soft contact shadow under black-lane notes falls onto neighboring white-lane notes, separating them when they sit side by side. Toggle + strength.

### Black-key lane shading _(milestone 5)_

- Black-key lanes on the highway are shaded slightly darker than white-key lanes (piano-roll style), so sharps are recognizable even in empty lanes. Toggle + strength.

### Animated keys _(milestone 5)_

- Keys press down on note-on and return on note-off, pivoting at the back like a real key. Toggle + press depth.

### Velocity-scaled effects _(milestone 5)_

- Now-line sparks and glow scale with note velocity (harder = bigger/brighter). Settings: minimum and maximum size, or a uniform size for all notes.

### Render quality _(milestone 5)_

- Settings: render scale (e.g. 0.5×–2× of device pixel ratio, plus "auto"), anti-aliasing (off / MSAA / FXAA or SMAA), max pixel ratio cap (currently 2).
- Investigate why it looks grainy today (likely pixel-ratio cap, no MSAA on the render target, or thin lines aliasing) and fix the defaults, not just add knobs.
- Show the resulting internal resolution and frame time in the settings so the trade-off is visible.

### Keyboard dimensions & rounded edges _(milestone 5)_

- Settings: black key length (ratio of white), black key height (raise), key thickness (depth of the key bodies), gap between keys.
- Rounded key edges: toggle + radius (uses the same built-in shading as the note heads).
- Gaps must keep lanes and keys aligned: lane positions are derived from the same key layout.
- Defaults stay the grand-piano proportions from decision 20; "Reset to grand piano".

### UI foundation _(milestone 6)_

- Decide: custom components vs. a headless component library (e.g. Reka UI) + own styling. No heavy UI framework.
- Design tokens (colors, type, spacing, radii, motion) matching the dark scene palette.
- App shell: navigation between Player, Library, Settings (and later Profiles/Bookmarks/Stats).
- Tabbed settings pages (Display/Camera, Keyboard, Highway, Notes, Audio, Effects, Data).
- Animated menus, tabs and panel transitions (Vue transitions; respect "reduce motion").
- Replace the player's temporary top-center controls with a designed transport bar.

### 7.5 Shortcuts _(milestone 7.5)_

Settings → **Shortcuts** tab to rebind every command: press-to-record a key, conflict warnings (two commands on one key in the same scope), per-command reset and reset all. Built on the command registry (`src/core/commands/COMMANDS.ts`, brief decision 80), which already holds every command's id, label, default keys and scope. Later reused for MIDI pedal / foot-switch mapping (planned: MIDI out and pedal/foot-switch mapping).

### 7.6 Now playing & play tracking _(milestone 7.6)_

The player's now-playing line reflects the current setup live: a matching bookmark (or Full song) shows its name with the bookmark icon, anything else shows the setup itself. A play is a start (load, stop, song end, loop wrap, loop jump). Song stats come from all of a song's records — "other setups" included — and a bookmark or Full song only gets plays and time while the setup matches it exactly. See `docs/milestones/m7-6.md`.

### 7.7 Welcome & stats (design session first)

**Welcome screen** — the default start screen, fun and inviting, showing off what the profile has been up to:

- Greeting by name and time of day ("Good evening, Matt").
- "Pick up where you left off": the last song/bookmark with when it was played and its range bar, and a Resume button that loads it and opens the player.
- Highlights that fade in and out: favourite song (by practice time this month), most practiced bookmark this week/month, longest session, current streak, a tempo milestone ("B section: 70% → 85% this month").
- At a glance: this week's minutes vs last week, days practiced in a row, a small 12-week calendar heatmap.
- Gentle suggestions: a bookmark not practiced in a while, a song never played.
- Quick actions: pick a song, library, switch profile. Backdrop: the softly blurred highway, maybe slowly playing.
- Setting: start on Welcome or go straight to the player.

**Stats page** — everything in one explorable place, for stats lovers:

- Time range filter (week / month / year / all) and drill-down by song and bookmark.
- Charts: daily/weekly minutes, calendar heatmap, practice by weekday and time of day, session length distribution, top songs and bookmarks, tempo progress per bookmark over time, plays (starts) per bookmark and setup, time on other setups per song.
- Records: longest session, longest streak, most plays in a day, total time.
- Export the play log as CSV.

The play log already keeps what these need: each record stores the full setup it was played with — tempo, loop range, hand modes, pre-roll beats and mode, metronome mode — and the bookmark or Full song it matched, or none for other setups (brief decision 70).

Open questions for the design session: how much animation on Welcome, which highlights rotate vs. stay fixed, and whether Welcome replaces the player as the home route.

### Section overview & loop editor _(milestone 8)_

- A horizontal, scrollable 2D view of the whole song (piano-roll style, bars numbered, notes colored by pitch class, hands distinguishable).
- Drag to select bars → sets the A–B loop; current loop and playback position shown live.
- "Save as bookmark" from a selection; bookmarks listed and editable here.
- Possibly zoom levels (whole song ↔ a few bars).

### Post-processing & lighting _(milestone 9)_

- Selective bloom/glow on note heads, sounding keys and effects (not on the whole scene).
- Real distance fog (complementing the existing horizon haze), subtle scene lighting on keys.
- Quality presets (Off / Low / High); tablets default to Low or Off. This revises the earlier "no full-screen bloom" guidance into "bloom optional, preset-controlled".

### Shader styles _(milestone 9)_

- Selectable looks for notes, keys and now-line effects (e.g. neon outline, glass/gloss, gradient trails, particle variants).
- Start with a design session: collect reference videos/screenshots of looks you like, sketch them, then pick 2–3 to implement as presets.
- Architecture: a "visual style" setting that swaps shader/material variants without touching the render model.

### 9.2 Practice clarity: loop visibility, black notes, keyboard, small fixes _(done: spec `docs/milestones/m9-2.md`, report `docs/reports/feat-m9-2-practice-clarity.md`; the spec replaces these notes where they differ)_

#### A. Loop visibility on the highway

Problem: while practising, the loop ending and resetting is a surprise.

- **Dim outside the loop:** while a loop is active, everything on the highway outside it (notes, lanes, lines and effects before the loop start and after the loop end) is dimmed by an overlay in the highway background colour.
  - Settings: on/off and dim strength (adjustable transparency).
  - They are part of looks.
- **Loop boundary lines** run across the highway at the loop start and end (colour, width, glow), so the loop end is visible well before it arrives.
- **To consider in the spec — "Show the loop's start after its end":** beyond the loop end, the highway shows the next repeat's notes instead of the song's continuation, so what you see is what you'll play next.

#### B. Black notes back on the highway

Problem: lifting black-key notes off the highway makes them look later than they are on a tilted camera (parallax), and more tilt makes it worse. Shadows don't fix it on dark, bloomed or low-resolution scenes.

- **Draw order:** black notes sit on the highway again. Where they overlap white notes, they always draw above them, by explicit draw order, not by depth alone.
  - A tiny world lift is kept only as a safety margin.
  - No z-fighting at any distance.
- **Lift setting removed:** the "black-key note lift" setting goes, and stored values and looks are migrated.
- **Separate head heights:** "White note height" and "Black note height", with black taller than white by default.
  - The front edge always starts on the highway, so timing is read where the note touches it.
  - Range-test the maximum height at high tilt: heights where the top face dominates are out.
- **Optional, off by default:** black-note sustains as a low raised ridge, the same shape as a 3D head (flat top, square ends) but lower.
  - Keep the height range low: range-test the point where releases start to look late, and make that the maximum.
- **Consider:** darker side faces on 3D black heads, so they read as solid blocks when shadows are lost.
- **No change to sustain width:** black lanes are already narrower.

#### C. Deeper black keys on the keyboard

Problem: when a white key is pressed, the bottoms of the neighbouring black keys show.

- **Depth:** black keys extend below the surface at least as deep as the white keys. Their bottoms never show: not with any white key pressed, not with the black key itself pressed, at any camera tilt in the allowed range.
- **Shading:** the newly visible side faces use the black key's normal side shading, with no lighter or mismatched faces. Key light spill and pressed overlays still look right on them.
- **Visual check:** a chord of white keys pressed next to black keys, at the lowest and highest tilt, at quality Off and High.

#### D. Open on Home at the start of a new session

- **When:** a new session starts, by the same rules the stats already use to decide one. That is not every refresh or refocus, only when those rules say a new session has begun.
- **What:** the app switches to the Home/Welcome page, including on load, refresh and refocus.
- **Setting:** Settings → Home/Welcome, "Open Home when a new session starts", on by default, with a reset like every setting.
- **Never interrupts:**
  - not while a song is playing;
  - not while there's an unsaved draft or an open dialog, such as a bookmark draft. It then waits until the next new session.

#### E. Change song / Library open on the current song

- **Selection:** opening the Change song picker or the Library highlights and selects the current song and, if there is one, the current bookmark, and scrolls both into view, whatever sort order is active.
- **Hidden by a filter:** if an active search or filter hides the current song, don't clear it silently. Show a small line, "Current song is hidden by the filter · Show", that clears the filter and reveals the song.
- **Focus:** keyboard focus starts on the selected song, so list keys continue from there.

### 9.5 Playlist mode _(done: spec `docs/milestones/m9-5.md`, report `docs/reports/feat-m9-5-playlists.md`; the spec replaces these notes where they differ)_

Play full songs back-to-back as background music, with the piano and highway as a visualizer.

- Playlists contain full songs only (no bookmarks — keeps them simple to manage). Create, rename, delete; add songs from the library or picker; reorder by drag; remove. Stored per profile, included in backups.
- Playback: play a playlist from any song; next/previous song; shuffle and repeat (playlist / one song).
- Crossfade between songs: a setting, 0–8 s in 0.5 s steps, default 2 s, with its reset icon. At 0 there's a short silent gap (~1 s) instead. Design question: how the highway transitions while two songs overlap in audio.
- Play UI in listening mode: show (normal HUD), minimal (title and composer only), or hidden (pure visualizer). In every option the menu icons stay reachable and follow the idle-hide setting, so you can change settings or leave listening mode at any time. Mute as a quick toggle.
- Full songs at 100% (tempo changeable for the session); no loops, pre-roll or count-in.
- Listening is not practice and is not logged: no plays, practice time or listening stats. Playlist mode turns on the **tracking suspended** switch (added in 9.2): nothing is recorded and the session/idle timer is paused while it's on.
- Entry points: a Playlists tab next to Library | Bookmarks, and possibly a Welcome-screen tile (7.7).

**Later idea — bookmarks can have a look** _(9.5 or later)_: a bookmark may name a look that's applied temporarily while practising that section (e.g. more look-ahead or a different tilt for a tricky passage), using the same temporary-look overlay as playlists. The overlay function stays pure and reusable for this.

### Hand caging _(milestone 10; done: spec `docs/milestones/m10.md`, report `docs/reports/feat-m10-hand-cages.md`; the spec replaces these notes where they differ)_

- Look-ahead visualization of where each hand needs to be per bar (a "cage" spanning the hand's key range).
- Design session first: review the approach from the Unity app (code to be provided), decide range computation, transitions between bars, and how it's drawn on the highway/keyboard.

### Note colour set editor _(milestone 10.6; spec to be written when we reach it)_

- **Where:** Settings → Appearance, new section "Note colours". The playfield sidebar's Note colours select gets an "Edit colours…" link to it.
- **What a colour set is:** 12 pitch-class colours (C … B) — and for Two-tone-style sets, a white-key and a black-key colour — plus a name.
- **Built-in sets** (Default, Warm, Cool, Neon, Pastel, Mono, Two-tone) are editable in place, with a reset icon per colour and "Reset set to default"; an edited built-in shows "· modified".
- **Custom sets:** "Save as new set…" creates one (name it); custom sets can be renamed, duplicated and deleted (with Undo). They appear in the Note colours select alongside the built-ins.
- **Live preview:** a small keyboard + highway strip in the editor, and the playfield updates live while editing.
- **Looks:** a look stores which set it uses; a look using a custom set carries a copy of that set in look files and backups (same collision rules as looks), so a look always shows the same colours on another device. Classic stays on the built-in Default.
- **Accessibility helper** (optional): a warning when two neighbouring pitch classes are too close in lightness/hue to tell apart.

### Performance on weak hardware _(milestone 11; brief `docs/milestones/m11-performance.md`)_

#### Phase 0: Benchmark mode

The earlier notes; the brief and `docs/milestones/m11-plan.md` replace them where they differ.

A built-in, repeatable performance test that can be run on any device (PC, laptop, iPad, a desktop build), with results collected.

- **Where:** main Settings, in a "Benchmark" area under Render/Performance (exact place decided in the spec). A Start button with a short explanation; Esc cancels.
- **What it runs:** a fixed, scripted sequence:
  - bundled test songs: a normal piece and the dense-chord stress passage;
  - a fixed camera and a fixed look;
  - each quality preset (Off / Low / Medium / High), interleaved and repeated so drift hits all presets alike;
  - a short warm-up first.
- **What it measures:**
  - frame interval (median, p95, p99, dropped frames);
  - engine CPU per frame, and GPU time where the timer query exists;
  - draw calls, particle counts, bloom availability;
  - load times (song, samples).
- **Device info:**
  - browser and user agent, GPU renderer string (where available);
  - screen size and pixel ratio, CPU cores, device memory;
  - device class (desktop/tablet), app version and commit.
- **Output:**
  - a results screen (a table per preset);
  - Export (.json, a stable documented format) and Copy summary (short text);
  - results kept locally with a history, so runs can be compared.

#### Phase 1, first: A hidden tab stops a playlist

A correctness bug, confirmed in Phase 0 (plain Chrome): with the tab hidden more than about 12 s before a song's end, the next song is never prepared (`ListeningController` runs from the HUD's animation frames, which stop in a hidden tab). Playback stops at the end and stays stopped when the tab is shown again. Hidden later than that, once the next song is prepared, it plays on. Fix: drive it from a timer the hidden tab keeps. The e2e test is in `e2e/playlists.spec.ts`, marked `test.fail()`; remove that mark with the fix.

#### Phase 1: Protected-zone fixes _(Phase 1d, branch `feat/m11-ui-zone`; plan `docs/milestones/m11-phase1d-plan.md`)_

Brief decision 131. Found by reading the code, then checked on screen at 1440 × 900, 1024 × 768 and 768 × 1024 (Phase 0). **Seen at all three sizes:** toasts, settings window, song picker, shortcuts sheet. **Seen at 1024 and 768:** the HUD columns over the highway's far half, and the tooltips of the right-hand column and of the app menu reaching over its sides. **Not violations on screen:** the Play tooltip (above its button) and the look menu (inside the panel); the panel narrows the playfield at all three sizes. **Not seen yet:** the small dialogs, the tempo, loop and profile popovers, the panel's other menus and the overview strip; check them when they are fixed.

| Violation now                                                              | Fix                                                                        |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| **Toasts** (`ToastHost`): bottom centre, over the keyboard                 | top band, centred                                                          |
| **Settings window** and **song picker**: dialogs over the playfield        | full pages that replace it (decision 50 is superseded)                     |
| **Keyboard shortcuts sheet**: a dialog                                     | full page                                                                  |
| **Small dialogs**: look names, delete, note colour sets, profile collision | anchored in the top band, not centred                                      |
| **Tempo, loop and profile popovers**: open towards the middle              | open towards the gutter or the top band, never the middle                  |
| **Tooltips** (transport, reset buttons): placed by room                    | above or to the side, away from the zone; none over the zone while playing |
| **The playfield panel's menus** when they have no room                     | inside the panel                                                           |
| **HUD columns and overview strip** on narrow and portrait screens          | Tablet and touch layouts (planned; listed there too)                       |
| **Perf overlay**: bottom left (a developer tool, exempt)                   | top-right corner anyway, so screenshots and runs stay clean                |

Fine: the loop editor (a full page that replaces the playfield: you're editing, not reading ahead, and the engine is frozen under it), Home, the benchmark (not practising), and the playfield panel as long as the playfield reflows (highway and keyboard narrow) instead of being covered.

#### Phase 1: Parse MIDI once ✅ _(done in Phase 1c: report `docs/reports/feat-m11-perf-hud.md`)_

`parseMidi` reads the file twice (raw events for the notes, @tonejs/midi for tempo, meter and title). Read tempo, meter and title from the raw events too and drop @tonejs/midi from `parseMidi`, comparing the result with `main` on every bundled song and fixture. The extra read was measured and accepted in milestone 10.5 (report, round 2).

#### Phase 1e: All pages on the shared page shell _(done: brief decision 133, plan `docs/milestones/m11-phase1e-plan.md`)_

Phase 1d builds one full-page shell and uses it for Settings, the song picker and the shortcuts sheet: no container, the content straight on the dimmed, blurred, frozen scene; columns parted by 1 px dividers only; a header with the title, the page's own controls and a round × at the top right; a footer under a divider. It also sets the Esc rule: Esc closes only the topmost layer (tooltip, dialog, side panel, page), one per press. Phase 1e moves every remaining page onto the shell, with × close and the Esc rule:

- **Library**, and its Bookmarks and Playlists tabs, restyled to match.
- **Stats.**
- **The loop editor:** drop its Home button, its card and its pills.
- **Review hands**, **the benchmark page**, **About**.
- **Home / Welcome:** aligned in style (type, spacing, header), but it may keep its own layout over the scene. The 1e plan lists exactly what aligning means for it.

#### Phase 3: Quality levels: cheaper note heads for Lite and Minimal

Phase 1b made 2 bevel segments (300 triangles) the rounded head at every level; nobody could tell it from the old 4 (`docs/milestones/m11-phase1b-plan.md`, with screenshots). Two cheaper heads are candidates for the Lite and Minimal levels; no settings for them until then:

- **1 segment** (108 triangles): Floor, Canon about 48 ms against 63–65 at 2 segments. Slightly flatter corners, seen only at pixel ratio 2 with the closest camera.
- **A 12-triangle box with the bevel in the shader** (the normal bends near the edges): about 43 ms. The outline stays square, which shows near the hit line on large screens.

**Cold-start shader compile (1.6 s before first frame):** compile in the background while Home shows. On a cold start at CPU 4×, three.js waits about 1.6 s for its programs to compile before the first frame (0.25 s warm; Phase 1c report, round 1). Candidates: `compileAsync` with `KHR_parallel_shader_compile`, started from Home so the player's first frame finds them ready.

#### Phase 5: Make CI e2e workable _(milestone 11 Phase 5, `feat/m11-phase5-ci`)_

**Before:** the E2E workflow ran on manual trigger only. On PR #25 (2026-11-23) two of four shards failed after 16–18 min, almost all timeouts (software WebGL starving the main thread). Since then: silent stand-in samples, render scale 0.5 and no AA in CI, the browser cache, render on demand while paused (Phase 1a). A manual run on main (`dfb4496`, 2026-12-12): 4 shards, 259 tests, slowest shard 7.6 min, 0 timeouts, 5 failures.

**Phase 5:**

- The 5 failures fixed (all in the tests; report `docs/reports/feat-m11-phase5-ci.md`): the functional tests are pinned to a quality level each, so none depends on the device's Auto level; two tests no longer depend on how fast the runner is.
- E2E back on pull requests (and by hand). A required check, in GitHub's settings, after a few green PRs.
- Frame-time gating dropped: software WebGL on shared runners is too noisy and doesn't measure GPU-bound cost; the fast loop on real hardware is the guard. The CI benchmark job stays report only.
- The counters gate instead: a `counters` job in CI, exact against `e2e/counters.json`.

#### Milestone 11 close-out _(2026-12-12; the targets against the latest numbers: `docs/reports/feat-m11-phase5-ci.md`, round 2)_

- **The Floor's 30 fps target: missed, and accepted.** The Floor is software rendering with no GPU (SwiftShader, CPU 4×, 1280 × 720), not a supported device class; it stays as the worst case the benchmark measures.
  - At Minimal (the Auto suite, `feat-m11-phase3b-auto.md`): median frames 33.3–58.3 ms, 17–28 fps; dense 7–8 fps on its first cell.
  - At Lite (Phase 4 full validation, `d58d9b2`): dense 6 fps; normal p95 58.5–66.9 ms.
  - Phase 0 had 0.8–6 s a frame there.
- **Measurements not built yet** (built when needed):
  - **Floor input-to-paint** (target < 100 ms): an Event Timing recorder (`PerformanceObserver`, `event` entries with `interactionId`) in the benchmark, with a cell that clicks and presses keys while playing.
  - **Home usable mark** (target < 3 s on Weak): a mark when Home's first tile is interactive, recorded by `perf:first-frame` with Home on.
  - **Library-click-to-song mark** (target < 1 s on Weak): a mark from the row's click to `pm-song`, in a `perf:first-frame` variant that opens the Library first.
  - **30-minute memory soak** (no growth while listening): a listening playlist for 30 min with quiet audio, reading the heap and `renderer.info` every minute.
- **Mainstream and Weak on real devices:** in "Device validation" below.

## Planned work _(in order; each is numbered when it starts)_

### Saved-look fix ✅ _(`fix(m9.1)`, #58)_

A `fix(m9.1)` PR: saved looks moved to the database in milestone 9.1, whose work introduced the race (rule 3). "Saved look lost on reload within milliseconds of saving", under Standalone items above.

### Mobile and touch _(milestone 13, started 2026-12-13; spec `docs/milestones/m13.md`)_

- Layouts for narrow and portrait screens that keep the HUD columns and the overview strip out of the protected zone (brief decision 131).
- Touch pinch zoom on the Review page (drag pans and the buttons zoom since milestone 10.5).
- The spec replaces these notes where they differ.

### Two-pass sample loading ✅ _(milestone 14, #63; spec `docs/milestones/m14.md`, report `docs/reports/feat-m14-two-pass-samples.md`)_

- **Raised in priority** _(Galaxy Tab S4, milestone 11 Phase 3, `test-results/bench/bench-tablet-2026-12-10-1938.json`)_: on the tablet the samples finished loading at **23.4 s**, the first frame came at 11.1 s and the song opened at 5.2 s (production build over USB port forwarding, so no network delay is counted). Load the middle octaves first so a tablet can play within seconds.
- **Sample decoding is CPU-bound (1.0–1.3 s):** consider with two-pass loading. Locally all 177 files (14.9 MB) download in 0.15–0.2 s, then take 1.0–1.3 s more to decode (milestone 11 Phase 1c report, round 1), so a first pass of fewer samples would shorten decoding as well as download.
- The spec replaces these notes where they differ.

### Study's dense-passage stall _(milestone 15, done 2026-12-15, #65; spec `docs/milestones/m15.md`; found in milestone 14, round 3)_

- **Done:** the stall was the rolling cages' shapes, built twice on the main thread when the plan arrived. They are now built and packed in the cages worker, cached by song and hands, and placed once. On the Tab S4: 0 dropped notes in all 105 standard cells; dense Study's longest task 66–94 ms (report `docs/reports/feat-m15-study-stall.md`). The Tab S4 is no longer a performance target (brief decision 137).

_As raised:_

- **What happens:** on the Galaxy Tab S4, in every dense cell of the Study look, one task blocks the main thread for **0.7–1.2 s**, and **10–50 notes are dropped**. Chrome attributes it to `Worker.onmessage`: a message from one of the app's workers, the ticker (`src/audio/WorkerTicker.ts`) or the hands worker (`src/ui/hands/HandsWorkerClient.ts`). The bench doesn't say which.
- **Evidence** _(`test-results/bench/bench-tablet-2026-12-14-1825.json`, standard, and `-1838.json`, samples; both over Wi-Fi)_:
  - **Standard:** in 9 of the 10 dense Study cells (both rounds, all five quality levels), the longest task is 832–1,133 ms. 20–50 notes are dropped in each, and up to 10 are late. The tenth cell (Minimal, round 1) dropped 50 notes with no long task recorded in its window.
  - **Samples:** in all 12 dense Study cells (High and Lite, with and without the second pass loading), the longest task is 691–1,058 ms. Up to 30 notes are dropped in each, and up to 10 are late. So it doesn't come from the second pass.
  - **The other looks' dense cells** (Classic, Inferno, Crystal) have no long task over 136 ms, and drop no notes.
  - **Over the budget:** no main-thread task over 50 ms during playback, and no note dropped (decision 137).
- **10 December's tablet run** (`bench-tablet-2026-12-10-1938.json`, before milestone 14) **doesn't show it in this form.** `Worker.onmessage` tasks appear in most cells, every look's, but the longest is 392 ms. In dense Study they are 64–381 ms, and no note is late (the dropped-notes count didn't exist yet). Something since then, or the full piano now in memory during the cells, made it longer. The spec's first step is finding which.
- **Spec first.**

### Offline _(milestone 16, done 2026-12-15, #66; spec `docs/milestones/m16.md`, report `docs/reports/feat-m16-offline.md`)_

- **Done:** a hand-written service worker. The build and the songs are precached per build, each file hash-checked, all or nothing. Samples are cached as fetched, only whole. An update waits for Reload, offered on Welcome and in About. Checked offline in desktop Chrome by hand and in the e2e tests. The installed app on an Android phone passed offline on the deployed site after the merge. The Welcome card is left to check on the next deploy (Other ideas, "Milestone 16 on the deployed site").

_As planned:_ a service worker so the app and its songs work without a connection (brief decision 33: until then, persistent storage and the web app manifest).

### MIDI input _(milestone 17, done 2026-12-16, #68; spec `docs/milestones/m17.md`, report `docs/reports/feat-m17-midi-input.md`)_

- **Done:** a MIDI keyboard picked once in Settings → MIDI, its keys on the 3D keyboard, takes of every practice stretch, You play, calibration on the highway, two optional effects for right and wrong keys. Checked by hand on a Kawai NV10S in Chrome on a laptop.
- **Left for later:** what reads the takes (Practice analysis page, next), MIDI out and pedal bindings, and recording while the song is stopped (Shelved).

### Practice analysis page _(milestone 18, done 2026-12-31, #71; spec `docs/milestones/m18.md`, report `docs/reports/feat-m18-practice-analysis.md`)_

- **Left for later:** listen-back and the notes engine, below.
- **Distinguish attack and sustain in tracking and comparison** _(from milestone 17, round 5)_: the press, how long the key was held, and how long the pedal kept it sounding, each on its own. Takes already store every note's on and off and the pedal.

### Listen-back _(milestone 20, in progress; spec `docs/milestones/m20.md`)_

A time through from the analysis page's list, seen and heard in the player.

### Notes engine _(planned as milestone 21)_

Spec first. Patterns in the practice and suggestions with "Try it"; Trends.

- **"Try about X%"** _(from milestone 18, round 6)_: when a passage keeps drifting ahead at a tempo, say that the tempo is probably too slow for the player, and suggest one. Milestone 18 only shows the drift.
  - It needs **several drifting times through** of the passage at that tempo, never one.
  - **Late starts don't count:** drift is measured from where the time through has settled after its start.
  - It follows from the tempo, not from how long the player has played.
- **A calibration hint, from a steady lean** _(from milestone 18, round 6)_: a wrong input offset shows as playing that is early or late by about the same amount across many times through. When that lasts, offer to calibrate again. Loops that are too short say nothing about it.
- **Storage: no automatic thinning of takes, ever** _(decided 2026-12-31, milestone 18, round 6)_: recorded presses are never deleted by the app. If space ever becomes a problem, making room is an explicit choice in Settings that shows the size first.

### MIDI out and pedal/foot-switch mapping

MIDI out (through milestone 17's adapter, per-hand routing), and MIDI pedals and foot switches as command bindings on the Shortcuts tab (brief decision 88: `Binding` is a tagged union so a `{ kind: 'midi', … }` binding can be added).

### Controller follow-ups

From using a TourBox with `fix(m7.5)` (#75). Not started.

- **Right-hand and left-hand sound on/off as commands,** so they can have a key or a mouse input. Today they're only in Playback options.
- **Saving a bookmark identical to an existing one highlights the existing one.** Most of this is there (brief decision 69): no duplicate is made, the existing one is loaded, and a message says "Already saved as …" with Show. What's left is to make it stand out more, if that isn't enough.
- **An easy way to set up a controller's shortcuts:** export and import of the shortcuts as a file. It fits the code better than a built-in "TourBox" set: shortcuts are stored as a small list of changes from the defaults that is already checked when read, and looks, stages and playlists have files already. A built-in set would also have to match one person's controller preset, and a file works for any controller. Settings have no export of their own today, and the library backup leaves shortcuts out (decision 88).

### Device validation _(last)_

The section of that name at the end of this file.

## Other ideas (unscheduled)

- **Home says "Nothing played yet" after a backup import** _(found in milestone 18, round 1)_: in a new browser, Home shows it next to "10 min this week". The backup doesn't hold the last opened song, so the resume card has none. Fix: fall back to the song of the newest play record.
- **Touch polish** _(milestone 13, round 6)_: what the touch audit left open, each small:
  - the custom-setup hint ("Doesn't match a bookmark …") is only in a hover title (finding 6);
  - the timeline's bar numbers are 10 px (finding 9);
  - the highlight rotator pauses on hover only, so on touch it keeps rotating (finding 26);
  - Review hands' advanced split settings explain themselves only in hover titles (finding 42);
  - chart axes and weekday letters are under 12 px (finding 45);
  - "Esc always closes" and why Delete is disabled are only in hover titles (finding 49);
  - on a tablet, hovering still holds the HUD up; a tap brings it back (finding 8).
- **Listening mode's keyboard-only actions on touch** _(milestone 13, round 6)_: the listening tempo (− + 0), seek ±5 s (Shift+← →) and cycling the HUD's mode (D) have no button. Fine for now: listening is lean-back, each song plays at its own tempo, a tap on the listening timeline seeks by bar, and the HUD's mode is in Settings → Appearance. If touch listening needs more, put them in the listening HUD's menu.
- **Coarse slider steps on touch** _(milestone 13, round 6)_: Shift+arrows and PageUp/PageDown step sliders in tens. Fine for now: a finger drags the slider, and the loop's From and To have − + steppers.
- **The perf readout on touch** _(milestone 13, round 6)_: Ctrl+Alt+P opens it. Fine for now: it's a debugging tool, not for players, and `?perf=1` in the address opens it on any device.
- **Long-press drag to reorder on touch** _(milestone 13, round 5)_: a playlist's songs reorder by HTML5 drag, which touch browsers don't do. On a phone, ↑ ↓ on each row cover it (round 4). A touch drag (long-press a row, then move it) would match the desktop's drag.
- **Starter library: our own arrangements** _(split from milestone 12; shelved 2026-12-13, out of the planned order)_:
  - **What:** the starter library's pieces that have no free MIDI anywhere, made by us and released as CC0:
    - Gershwin, Prelude No. 2, typeset from the 1927 first edition;
    - Bartók, Romanian Folk Dances Nos. 1–3, as one file, typeset from the 1918 Universal Edition (No. 2's notes may come from Mutopia 2162, which is public domain);
    - three Celtic pieces: Carolan's Concerto, the Londonderry Air and Sí Bheag Sí Mhór.
  - **Why split:** milestone 12 ships the ready files and the two files of our own that it needs now (Minuet and Canon replace today's bundled songs, and the tests move to them).
  - **Celtic settings:** PDMX had no usable piano setting of the three tunes (milestone 12 report, round 6). Its Carolan entries are melody lines only, and its Londonderry Air piano settings are uploads of unknown arrangements. So these are our own arrangements, or 19th-century public domain settings typeset.
  - **Same rules as milestone 12:** the spec's rules 1–6, the candidate checks, the playability test, and Matt listening.
- **Practice pieces for the library** _(2026-12-13, shelved with the arrangements above)_: developmental, skills and technique pieces (scales, studies, exercises) beside the repertoire, with the same licence rules as milestone 12.
- **The deploy runs `npm run check` again** _(found after milestone 12, low priority)_: the GitHub Pages deploy checks code that already passed CI on its PR, and that is what failed after #60 (two every-song tests timed out on the deploy runner; fixed in #61). Consider running the slow tests only on the PR.
- **Uploads from LilyPond get the title "control track"** _(found in milestone 12, round 2)_: LilyPond names its MIDI's conductor track "control track", and `guessSongMetadata` takes a conductor track's name as the title. 21 of the 36 Mutopia candidate files came out as "control track" (bundled songs set their title in the manifest, so it doesn't block milestone 12). Fix: treat "control track" as a generic name (`isGeneric`), so the file name is used.
- **Test fixtures of our own** _(milestone 12, plan answer A)_: the unit tests still read the old Minuet and Invention No. 1, moved to `test-fixtures/midi/` (milestone 1's spec calls them the author's own files). Replacing them with fixtures made for the tests would mean writing the readers' expected values again (bar maps, facts, hands, cages): about half a day. Only if their origin ever needs to be beyond doubt.
- **Track names in UTF-16 import as garbled titles** _(found in milestone 12, round 6)_: Mutopia's Mozart Minuet K. 2 names its tracks in UTF-16 with a byte-order mark, so `guessSongMetadata` shows "þÿ M e n u e t t N ° 2…" as the title. Uploads hit it; bundled songs set their title in the manifest. Fix: decode text events that start with a UTF-16 byte-order mark as UTF-16.
- **Detection gives extra tracks their channel's hand** _(found in milestone 12, round 5)_:
  - **What happens:** detection picks one voice for the right hand and one for the left. Every other voice takes its channel's default hand (`initialRoles` → `rolesFromChannels`).
  - **Where it went wrong:** piano-midi.de puts every track on channel 0, so in its 3- and 4-track files every extra track goes right. The Pathétique's "Accompaniment left" went right, and the right hand got chords over four octaves wide. Uploads hit the same.
  - **Fix:**
    - let an extra voice's name ("left", "right"…) and its pitch decide its hand too;
    - and flag splits a hand can't play: a chord wider than a tenth, or more than five notes at once, as in milestone 12's candidate check.
  - **Bundled songs aren't affected:** milestone 12 moves those notes in the file.
- **LilyPond's quintuplets drift** _(found in milestone 12, round 5)_:
  - **What happens:** LilyPond's MIDI rounds each note of a 5-in-4 sixteenth group down (76 ticks instead of 76.8 at 384 ppq). A staff with many such groups runs early against the others: Wedding Day at Troldhaugen's left hand ended 56 ticks early.
  - **The meter events drift with it,** and the bar map takes the earlier of two tracks' disagreeing events, so the bar lines move too.
  - **Fix for uploads:** when two tracks' copies of a meter change disagree by under a beat, re-align the drifting track to the other.
  - **Bundled songs aren't affected:** milestone 12 corrects that file.
- **A stage per song** _(after milestone 11.6)_: a stage per song in a playlist, per bookmark, or per song outside playlists, defaulting to "keep current". 11.6 has a stage per playlist only (decision 134): the song table has no room for a second column yet.
- **Playlist seam frame** _(performance follow-up, present since milestone 11; mostly done in milestone 11 Phase 4)_:
  - **Before Phase 4:** placing a playlist's next song on the timeline cost a 45–57 ms first draw on the PC (strong to weak-cpu), after the worker's 16–21 ms reply; **on the Galaxy Tab S4 the seam frame took 960 ms** (Study, Balanced, crossfade cell). Evidence: `docs/reports/feat-m11-5-rolling-cages.md`, round 11.
  - **Phase 4:** the next song is built ahead between frames, the shared shader programs are kept, and the easing frames no longer recompile. On weak-cpu the seam's long tasks went from 10 of 10 cells (53–75 ms) to none, and its longest frames from 58–75 ms to 25–50 ms (report `docs/reports/feat-m11-phase4-timing.md`, round 3).
  - **What's left (accepted for Phase 4):** on weak-cpu each crossfade still drops 1–4 frames of 25–42 ms, 0–0.46 % of the cell (one cell 1.2 %), with no long task; strong drops none. Three sources, and the next steps:
    - one 25–42 ms frame where the seam is crossed (the next look starts easing in, the HUD announces the song): **apply the new parts' settings in the build ahead**, so the swap doesn't apply them;
    - one 25–33 ms frame when the rebuilt timeline is swapped in (`applySettings` and the first upload): **upload the new parts' buffers ahead** (`renderer.initTexture` / a hidden draw of the prepared parts) before the swap;
    - at Lite and Minimal, a few 42 ms frames during the 2 s ease: **make each easing frame cheaper** (ease uniforms only, not a settings pass).
  - **The tablet:** measure the seam again on the Galaxy Tab S4 (parked with "Device validation").
- **Browser-work long frames on weak-cpu** _(performance follow-up; milestone 11 Phase 4)_: 2–3 per run, 54–75 ms, no script of ours, rendering under 2 ms; every run records each long frame's make-up, so any that return can be classified then. Evidence: `docs/reports/feat-m11-phase4-timing.md`, round 4.
- **Main-thread long tasks on tablets** _(performance follow-up; Galaxy Tab S4 run, milestone 11 Phase 3)_: `Worker.onmessage` takes 200–390 ms in many cells (the worker's messages are handled in one piece on the main thread), and Crystal at Lite, dense, had a 280 ms stall with 10 late notes (round 1; its round 2 was clean). Find what the messages carry at that point and split or transfer the work so no single handler blocks a frame. Evidence: `test-results/bench/bench-tablet-2026-12-10-1938.json`, report `docs/reports/feat-m11-phase3-quality.md` round 3.
- **GPU pixel case: Canon, Study and Classic, square heads + ridges + outline, Off quality** _(follow-up of milestones 11.5–11.6; traced in `fix/gpu-square-heads`)_. One view, two differences on the GPU (RTX 4090, ANGLE D3D11); software WebGL draws it exactly. Both `@full-pixels` cases are marked `test.fixme` (`KNOWN_GPU_FAILURES` in `e2e/culling.spec.ts`), so validations list them and skip them by name; the fast loop never runs them. Reports: `docs/reports/feat-m11-5-rolling-cages.md` rounds 10–11, `docs/reports/feat-m11-6-global-stages.md` round 2, and the trace in `docs/reports/fix-gpu-square-heads.md` (with diff images).
  - **Fold into Phase 3 quality levels, which rebuilds the note heads; remove the tie there and run the full pixel review once.**
  - **Study:** the culled frame differs from the whole song by 5 px at level 25, in one column at the right edge of a raised black ridge (the red C♯ sustain) at the far end of the highway (x 346, y 43–47 of 640 × 360, bar 4).
    - **Cause:** a depth tie between the ridge's translucent top and its opaque side at the edge column, resolved differently with the depth-stencil state the note-mask pass leaves.
    - **Evidence:** removing the ridges' stencil mask makes it pass, though the mask covers the same pixels in both frames. No depth writes on the ridges halves it (level 12).
    - **Fixed in milestone 11 Phase 3** (`feat/m11-phase3-quality`): the ridge draws its opaque sides first, writing depth, then its translucent top without, in a second draw. Now 2 px at level 1; with the fix taken out the test fails again (5 px, level 25, bar 4). Its `fixme` is gone.
  - **Classic:** a separate cause. The first draw after a refill differs by 51 px at level 1 along a horizontal line at the far end (y 76–79, bar 20), the same in every run (11.5 on `6a3d3ac`, 11.6 on `7b53376`). Against the refill cap (the run's noise + 48 px) it fails whenever that run's noise is under 3 px.
    - **Cause:** tied to the cage layers at the refill. Hiding the hand and pedal cages removes it.
    - **Layer by layer (Phase 3):** still 52 px at level 1 at bar 20 at Lite. Hiding the pedal cage, the right-hand cage or the cage border changes nothing; hiding the **left-hand cage or its fill** (opacity 0) makes it pass. So it is the left-hand cage's translucent fill on the first draw after its refill: the documented refill effect (`docs/performance.md`), just over its 48 px. Why that first draw rounds differently isn't found. Its `fixme` stays; the cap stays.
  - **Both move to bar 40 (level 8–9)** when the stencil pass is removed, rather than going away.
- **Look preview at the current quality** _(from milestone 11 Phase 3, answer 7)_: a look editor preview showing the look at this device's quality level, with a note when the level reduces the look's effects (fallback fills, fake glow, no glow). Out of Phase 3's scope.
- **Governor: step down on sustained dropped frames, then the grouped probe** _(performance follow-up of milestone 11 Phase 3b, review round 2, 2026-12-11)_: also step down on sustained dropped frames (e.g. more than 2 % over 3 s), then reconsider the grouped probe measure (4 frames per GPU wait), which read 1–4 ms more realistically.
  - **Why:** the grouped measure only helps if the governor corrects a pick that is too high, and at the edge it doesn't. On weak-cpu, High plays at a p90 near 16.7 ms, under the governor's 1.25 × budget line (20.8 ms), while the crossfade cell drops 4.4–4.8 % of frames.
  - **Round 2's numbers** (`auto` suite, 120 Hz, quiet audio; the PC slower that day than in round 1):
    - **Grouped, strong:** High at p90 9.9 and 8.7 / 16.7 ms; 106–119 fps; crossfade 0.21–0.22 % dropped, the rest 0 %.
    - **Grouped, weak-cpu:** High at p90 14.5, 14.5 and 12.3 / 16.7 ms; 80–104 fps; crossfade 4.40 and 4.82 % dropped; dense 0.33–0.70 %; the rest ≤ 0.11 %.
    - **A wait per frame, weak-cpu (the control, `052cfcd`):** High 16.7 > 16.67, so Balanced at 13.8; 94–120 fps; crossfade 0.70 %, dense 0.04–0.27 %, the rest 0 %.
    - **Round 1, a wait per frame, weak-cpu:** High at 15.0 and 14.9.
  - **Evidence:** `docs/reports/feat-m11-phase3b-auto.md`, round 2; the grouped code is in `a2a1c82` (reverted).
- **Auto's probe and the first song's load** _(performance follow-up of milestone 11 Phase 3b, review round 3, 2026-12-11)_: check whether the probe, which can start in the player's first idle second on a fresh profile, delays the first song; if so, start it only after a song has drawn its first frame.
  - **Why:** on alternating fresh builds, the branch's time to the song was 20 ms earlier to 310 ms later than main's cold, and 90–260 ms later warm. Within that day's noise, but warm was slower every time. The time after the song was the same, so it isn't drawing.
  - **When:** measure it again with the tablet runs (`perf:first-frame`, main against the branch, alternating).
  - **Evidence:** `docs/reports/feat-m11-phase3b-auto.md`, round 3 (cold start).
- **Milestone 16 on the deployed site** _(follow-up; a failure is a `fix(m16)` PR)_: ✅ closed.
  - **Done after the merge (2026-12-15):**
    - the installed app on an Android phone, offline after a cold start: passed;
    - the first-visit sample download, measured on the live site: 19.0 MiB, no sample twice.
    - Welcome's "Update ready" card, confirmed after a manual deploy (2026-12-15).
  - **Evidence:** `docs/reports/feat-m16-offline.md`, round 3 and "After the deploy".
- **Faint marks on pressed black keys, software WebGL only** _(found in milestone 17, round 2)_: a dotted line down the middle of a pressed black key at Ultra, also when only the song presses it, so it isn't the lit border. Probably a seam in the key's mesh. Not seen on the GPU.
- **Loudness's switch on Attack** _(idea from milestone 18, round 8)_: Typical, Every press, Each time through. "Each time through" would show each loop running ahead as a slope, which the dots hide. Blue and orange already mean early and late there, so the hands would need line styles instead of colours.
- **The passage list's figure follows the same rules as the page** _(from milestone 19, decision 16)_: a song's list of passages shows the last session at mixed tempos, while the page it opens shows that session at its most measured tempo, so the two can differ.
- _(add new ideas here; they get scheduled when a milestone is planned)_

## Shelved _(decided 2027-01-01 with Matt: not planned, kept for the record)_

Why: listen-back is kept to seeing and hearing one time through from the analysis page; none of these was worth the extra design for how rarely they'd be used.

- **Ghost notes**
- **Comparing a time through with the song or another take** (A/B)
- **MIDI export of a take**
- **The take list** _(from milestone 18, round 6)_:
  - In time order, newest first, grouped by session.
  - Each take and time through shows the same indicators as the analysis page, with the same names, wording, colours and figures (notes matched, timing, drift and start lines such as "0.6 s late, then ran ahead"), so the two read the same going back and forth.
  - Links both ways: a time through in the analysis page's "This session and the time range, each time through" opens it in listen-back, and a take in the list opens its passage's analysis.
  - Takes with almost no presses, or where nothing could be lined up, are hidden by default, with a count ("12 hidden") and a switch to show them all. Nothing is deleted.
- **Free play: playing while the song is stopped** _(from milestone 17, round 5)_: takes cover only practice stretches, where there is a song position to set the notes against. Free playing would need a take of its own kind.

## Device validation (Galaxy Tab S4, plus a Weak/Mainstream laptop if available) _(last on the roadmap; decided 2026-12-10, widened at milestone 11's close-out)_

Everything that needs a real device, done together at the end. The Tab S4 (Adreno 540, Android 10) is the floor of what we support, not a typical tablet. Until then, performance work is validated on the PC tiers only (strong, weak-cpu, the Floor).

- **Validate on a current mid-range phone instead of the Tab S4** (decided at milestone 15's close-out, 2026-12-15). The Tab S4 is no longer a performance target, only a "loads and plays" floor (brief decision 137); its 4 GB can't run the bench's `samples` suite. The tablet items below are measured on the phone instead, except a final "loads and plays" check on the Tab S4.

- **Offline on an iPhone** _(milestone 16; only if an iPhone becomes available)_: what couldn't be checked without one, by hand on the installed app (Add to Home Screen):
  - eviction under storage pressure, and whether persistent storage is granted;
  - the `.m4a` samples decoding from the worker's cache (Chrome with Safari's user agent took the path, `e2e/offline.spec.ts`, but on Chrome's decoder);
  - a cold start in airplane mode from the home screen;
  - when a backgrounded app really closes, so a waiting update starts without Reload;
  - the 7-day storage limit not applying to the home-screen app (WebKit bug 232302 reported a case where it did).

- **Piano memory** _(raised by milestone 14, round 3; deferred here 2026-12-15, when the Tab S4 was retired as a target: done only if a current phone runs out of memory)_:

  - **The decoded piano holds 535 MB** of audio (226 stereo samples, 1,461 s, at 48 kHz; 492 MB at 44.1 kHz), a large share of a 4 GB tablet's memory.
  - **Evidence** _(milestone 14, round 3, the Galaxy Tab S4)_:
    - The measuring page crashed the tab ("Aw, Snap!") while it held more than one decoded piano. It finished once it freed each phase's buffers and ran one phase per page load.
    - The bench's `samples` suite crashed the tab too, on its first try. It finished after the other Chrome tabs were closed. Each of its cells decodes the 197 second-pass files again. The old ones are freed (checked on the desktop: the live AudioBuffer count falls to the first pass's 29, plus a few still sounding), but they wait for the garbage collector while the new ones decode.
    - In everyday use the app decodes the piano once, but a 4 GB tablet with other tabs open has little room left.
  - **Options:**
    - a lower sample rate, decoding into a 22.05 or 32 kHz context;
    - mono for the softest layers;
    - shorter release tails;
    - fewer velocity layers;
    - decoding the second pass on demand, only the layers and range a song uses.
    - Each changes the piano, so each needs a listening check of its own.
  - **Spec first.** Measured in `docs/reports/feat-m14-two-pass-samples.md`, rounds 1 and 3.

- **Weak and Mainstream on a laptop** (milestone 11's targets; never measured, round 2 of `docs/reports/feat-m11-phase5-ci.md`):
  - a Weak laptop (2015–2018, Intel HD 520 / 4000-class) and a Mainstream one (2019+, Iris / UHD 620, Apple M1), or the Iris Xe laptop from the Phase 0 plan on mains (Mainstream) and on battery (a Weak stand-in);
  - on each: the `#/bench` page ("Another device", `docs/performance.md`) or `npm run bench:render -- --gpu --suite=standard`, then `--suite=auto`, about 30 min a suite;
  - against the targets: Mainstream 60 fps at the default quality, p95 < 17 ms; Weak steady 30 fps at Auto, p95 < 34 ms, < 1 % dropped; plus start-up and memory where the marks exist.

- **Clock runs A and B** (milestone 11 Phase 4, step 1):
  - the clock suite, muted half then audible half, from the build and steps in `docs/reports/feat-m11-phase4-clock.md`, round 4;
  - **A:** USB debugging and port forwarding, on the charger;
  - **B:** unplugged, on battery, no debugging, served over the LAN with Chrome's secure-origin flag;
  - Matt's notes on what he hears in the audible half, cell by cell.
- **The driftMs conclusion:**
  - In 3a, the tablet's audio clock ran 5–56 % slow (`docs/reports/feat-m11-phase3-quality.md`, round 3).
  - The benchmark mutes the app, so that was a silent stream. On the PC a silent real output keeps time, and the slow clock there was Chrome's `--mute-audio` path (`docs/reports/feat-m11-phase4-clock.md`, rounds 2–3).
  - Decide from A and B whether the tablet's clock slips under a silent stream only or under real playback too, and whether the debug connection matters. Then whether the app needs a fix: latency hint, voice cap, or Auto reading the clock.
- **3b's Auto on the tablet:**
  - which level the probe picks;
  - how the governor steps during dense passages: whether it reaches Minimal, which is allowed on tablets by the governor's usual rules;
  - Lite stays the tablet default until Auto ships.
- Check the loop repeat's draw calls on the tablet (measured by milestone 11's benchmark, fixed in its Phase 2 if needed) (worst case 223 at Medium: one-bar loop at look-ahead 32); fallback = one instanced draw per layer, rebuilt on loop change.
- **Also from the 3a tablet run** (roadmap items above): two-pass sample loading (Tablet and touch layouts), the playlist seam frame, and main-thread long tasks. Re-measure each after its fix.
