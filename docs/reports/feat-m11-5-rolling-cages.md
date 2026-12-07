# Report: `feat/m11-5-rolling-cages` (milestone 11.5)

## Round 1, 2026-12-07: plan

**Done:**

- The spec and the mockup committed as given (`ae73cfb`).
- The plan written: `docs/milestones/m11-5-plan.md`. No code yet.

**Found while planning (in the plan):**

- **The cage layers aren't culled today:** every region is uploaded and the shader clips to what's visible. For the culling and presizing you asked for, the plan moves them onto the notes' `InstanceWindow` path (packed, culled per frame, presized). The pedal cage goes there too.
- **`CageRegion` already takes arbitrary tick edges,** since milestone 10 joins bars into regions. So positions need no new idea. Ribbons and reshapes need trapezoids: end edges per instance, with slanted borders kept centred.
- **The cages are computed on the main thread at load today** (`PlaybackSession`). The planner goes to the hands worker, as the spec asks.
- **The mockup's caption says "fewest moves";** the spec's cost model says not. The plan follows the spec (question 8).

**Decisions not in the instructions (proposed in the plan):**

- the file layout of the planner;
- the review sheet as a Node script drawing SVG (no WebGL), with local passages kept out of the repo;
- `bench:cages` for corpus stats;
- overlaps drawn by the right hand's layer;
- the migration rule (By bar for anyone with stored settings).

**Questions:** ten, at the end of the plan.

**Review**

- [ ] The plan's order of work: planner and sheet before rendering.
- [ ] The ten questions.
