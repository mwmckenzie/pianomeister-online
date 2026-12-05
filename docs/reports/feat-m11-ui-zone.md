# Milestone 11 Phase 1d report: the protected zone, finer slider steps

## Round 0: plan (2026-12-05)

**Status: plan written; no app code changed.** Nothing pushed.

### Done

- `docs/milestones/m11-phase1d-plan.md`: the fixes, the zone measure and its e2e check, and every slider with its old and new step. The song sliders are listed for confirmation.
- **Screenshots at 1440 × 900** in `docs/milestones/m11-phase1d/`: `before/` (`main`) and `after/` for Settings, the song picker and a toast.
  - The after shots come from a throwaway prototype (an `AppDialog` page layout, the toast at the top), reverted after the shots.
  - Two more before shots: Canon at 1024 × 768, and the loop popover at 1024 × 768.
- **Measured:** the tempo popover is 320 × 110 and the loop popover 320 × 342. Both open at y ≈ 250–600, over the highway's middle.

### Found

- **In 4/4 at the default look-ahead,** the zone (two bars ahead) reaches y ≈ 100–167 at 1024 × 768. Only a toast fits above it, so the plan moves the tempo, loop and profile UI to a side panel docked at the right edge (question 3).
- **The roadmap's song-slider rule, as read,** changes the minimum of only Pre-roll and Crossfade. For both, 0 means "off" (question 4).
- **Tempo:** already 25–200 % (decision 60). Its step is the user's Tempo step setting, so it isn't made finer.

### Decisions not in the instructions (proposed)

- The zone is a trapezoid (the keyboard's width carried up the highway) plus the keyboard's box, not a rectangle (question 2).
- The steps are clean in shown units (0.2 mm, not 0.235 mm).
- Log sliders get 1000 positions instead of 200.
- Shift+arrow moves the old step.
- Full pages keep the dialog mechanics: focus trap, Esc and focus return.

**Review**

- [ ] The before and after shots: are the full-page Settings and picker right?
- [ ] Questions 1–5 in the plan.
- [ ] The slider table.
