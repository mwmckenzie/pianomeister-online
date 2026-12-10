# Report: `feat/m11-phase3-quality` (milestone 11, Phase 3)

## Round 0, 2026-12-10: spec, mockup and plan (no code)

- **Branch** `feat/m11-phase3-quality` from `main` at `f9609e3`.
- **Committed as given** (`85c5671`): the spec, `docs/milestones/m11-phase3.md`, and the mockup, `docs/design/m11-phase3/source/QGQuality.dc.html`.
- **Plan:** `docs/milestones/m11-phase3-plan.md`.
  - **§1** checks "Today" against the code. It holds, with these corrections:
    - the preset sets only bloom, particles and shader detail, not resolution;
    - there are 10 fills, used by notes and all three cages;
    - Reduce motion has three options;
    - the performance brief's "shadows, reflections, camera motion" don't exist in the playfield.
    - It also has today's measured cost per preset (standard suite and the Floor on `7b53376`).
  - **§2:** proposed values per level, and the migration.
  - **§3:** the fill fallback list.
  - **§10:** questions.
- **Checks:** none yet; nothing in `src/` changed.
- **Not pushed.**

### Review checklist

- [ ] Plan §2: the level table and the migration.
- [ ] Plan §3: the fallbacks.
- [ ] Plan §10: questions 1–9.
