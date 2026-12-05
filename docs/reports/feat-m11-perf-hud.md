# Milestone 11 Phase 1c report: the HUD, opening a song, parsing MIDI once

## Round 0: plan (2026-12-05)

**Status: plan written. No app code changed.** Nothing pushed.

### Done

- **First commit (docs only):**
  - "Finer slider steps" in the roadmap is now Phase 1d. Song sliders (tempo and the others acting on timing or playback) get a minimum of exactly one step. All other sliders keep their tested minimums. Stored values below a new minimum are raised on load. The 1d plan will list the song sliders for confirmation.
  - The "Global playfield settings, Stages and Set for all Looks" item was already on `main` (merged with #38), so it wasn't added again.
- `docs/milestones/m11-phase1c-plan.md`.
- **How it was checked:**
  - Read `PlayerView`'s HUD loop and template, `Library.openSong`, `PlaybackSession` and `parseMidi`, and the Phase 0 findings.
  - Nothing was measured or prototyped, and no tests were run, since only documents changed.

### Found while reading

- The HUD builds a new object every frame, so `PlayerView`'s whole template renders every frame while playing.
- Opening a song hashes the file again (`importMidi`), although its id is known.
- Sample loading starts only after the song has opened.

### Decisions not in the instructions

- Build order: parse once, then opening a song, then the HUD.
- The timeline thumb and the overview playhead move every frame, with a CSS transform. The beat dots and the bar/beat counter change only when the beat changes (they go with the click). The text updates at 12 Hz. The plan gives the reasons.

**Review**

- [ ] Approve the plan or change it.
- [ ] Answer the three questions, or take the defaults.
