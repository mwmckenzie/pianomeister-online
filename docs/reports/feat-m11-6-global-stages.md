# Report: `feat/m11-6-global-stages` (milestone 11.6)

## Round 0, 2026-12-10: spec and plan (no code)

- **Branch** `feat/m11-6-global-stages` from `main` at `b217046` (11.5 merged, #46).
- **Committed as given** (`439adea`): the spec, `docs/milestones/m11-6.md`, and both mockups, `docs/design/m11-6/source/QGGlobalStages.dc.html` and `QGPlaylistStage.dc.html`.
- **Plan:** `docs/milestones/m11-6-plan.md` (`5122e32`).
  - §1 checks the spec's "Today" section against the code. It holds, with these corrections:
    - `colors.highway` is part of the Highway section;
    - the two `keys.*` settings stay look keys;
    - bookmarks don't reference looks;
    - a missing playlist look shows "Current look", not "Missing look";
    - the sidebar is its own 360 px glass panel, not the Playback options component.
  - Questions are in §12.
- **The Library offset:** not reproduced. On Library, Bookmarks, Playlists and Stats, at five window sizes, with and without a song loaded, the × and title sit at the same spot. The likely mechanism and a fix in the shell that doesn't depend on it are in plan §9. Question 1 asks for the state that shows it.
- **Checks:** none yet; nothing in `src/` changed.
- **Not pushed.**

### Review checklist

- [ ] Plan §1: the corrections to "Today".
- [ ] Plan §4: the migration, especially when and where saved looks become stages.
- [ ] Plan §7: the sidebar on the Playback options panel's pieces, at 380 px.
- [ ] Plan §12: questions 1–12.
