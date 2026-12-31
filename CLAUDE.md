# PianoMeister Online

Browser-based piano practice visualizer: MIDI songs scroll down a perspective note highway toward a full 88-key 3D keyboard, with sampled piano sound (or Web MIDI out) and bar-based practice tools. Static site deployed to GitHub Pages. Targets desktop and tablet (iPad included).

**Read `docs/brief.md` before planning any feature.** It is the source of truth for scope, decisions, data model, visual behavior, and milestones. If a request conflicts with the brief, say so before writing code.

## Commands

- `npm run dev` — dev server (served under `/pianomeister-online/`)
- `npm run check` — type-check + lint + unit tests. **Must pass before any task is called done.**
- `npm run build` — production build to `dist/`
- `npm run preview` — serve the production build locally
- `npm run test:unit` — Vitest (watch mode); `npx vitest run` for a single pass
- `npm run test:unit:changed` — Vitest on the tests related to files changed against main (`npx vitest related <files> --run` for specific files)
- `npm run test:e2e:affected` — builds, then runs the e2e `@smoke` set plus the area tags of every file changed against main (`-- --dry` lists them; other arguments go to Playwright, e.g. `-- --last-failed`). The local e2e command during a milestone.
- `npm run test:e2e:smoke` — the `@smoke` set only (~17 main-path tests)
- `npm run test:e2e` — the full functional suite (chromium + polish) against the production preview. **Only when asked;** the full suite runs in CI.
- `npm run test:e2e:dev` — Playwright against the dev server (5173, reused if running) for quick checks. Expect flakes in full runs: on the dev server the ~230 sample downloads saturate HTTP/1.1's six connections and lazy chunks queue behind them.
- `npx playwright test --project=range-360x640` (and the other `range-*` projects: the phone range, a tablet upright, `range-safari`) — the touch sweep and audit (`@range`), on demand only; `node scripts/touch-audit-matrix.mjs` prints the audit's matrix. `--project=webkit-touch` runs `touch.spec.ts` on WebKit, on demand.
- `node scripts/sample-measure/server.mjs` — the piano's loading in parts (download, decode, the 48 instruments, each first-pass candidate), silent: open `http://localhost:4180/` and tap Run (on a tablet, Run on a tablet: one phase per page load, so the decoded piano never piles up); each run saves to `test-results/sample-measure/`, after every phase. On an Android device: USB debugging, `chrome://inspect/#devices` → Port forwarding `4180` to `localhost:4180`, then open the same address on the device. `node scripts/sample-measure/run.mjs <label> [throttle]` runs it in desktop Chrome; `node scripts/sample-measure/app.mjs [--throttle=4]` reads the production app's start-up marks. On demand only.
- `npm run test:visual` / `npm run test:perf` — visual review shots / frame timings, also against the production preview. Only when a milestone asks; never in CI.
- `npm run bench:hands -- <folder>` — scores the hand-split methods on a **local** folder of MIDI files with tracks named right/left (`--algos=beam,chord`, `--params=<JSON>`). Never commit those files; not part of `check`.
- `npm run perf:fast` — the fast loop of perf work (see Performance work). Not part of `check`.
- `npm run perf:first-frame` — time to the first frame with a song, cold and warm, at CPU 4× (Chrome with the GPU, a production build). Not part of `check`.
- `npm run bench:render` — the benchmark (`#/bench`) in a browser of its own, on a production build; options and other devices in `docs/performance.md`. Not part of `check`.
- `npm run songs:manifest` — regenerate `public/songs/manifest.json` after adding/changing bundled songs (then fill in title/composer/tags)
- `npm run notices` — regenerate `THIRD_PARTY_NOTICES.md` (the songs from the manifest, and every package the production build ships, with its licence text) after a bundled song or a dependency changes; `npm run notices:check` tells whether it's out of date. Not part of `check` (it builds); a unit test checks its song lines.

## Testing

Keep local test time small; the full e2e suite runs in CI.

1. **Unit tests.** While working, run only the related tests (`npm run test:unit:changed`, or `npx vitest related <files> --run`). Run the full `npm run check` once, before a PR (and whenever you call a task done).
2. **E2e tags.** Every functional spec test carries an area tag at the start of its title:
   - Areas: `@player`, `@library`, `@bookmarks`, `@looks`, `@loop`, `@welcome`, `@stats`, `@settings`, `@shortcuts`, `@playlists`, `@cages`, `@hands`, `@colours`, `@bench`, `@stages`, `@touch`, `@offline`, `@midi`, `@analysis`; others as areas arrive.
   - About 15 main-path tests also carry `@smoke` (a minute or two).
   - New specs and tests get a tag. When a new source folder appears, add it to the map in `scripts/e2e-affected.mjs`.
3. **During a milestone,** run only `npm run test:e2e:affected` locally. Never the full suite locally unless asked.
4. **Failures:**
   - Re-run only the failures: `npx playwright test --last-failed`.
   - Suspected flakes: `--last-failed --repeat-each=3`.
   - A failure only CI shows: reproduce it with `CI=1` (headless, so software WebGL) and `PW_CPU_THROTTLE=8` (or more), which slows each page's main thread to about a runner's speed.
   - Fix real failures. Never re-run the whole suite to confirm.
5. **CI:** the `check` job (`.github/workflows/ci.yml`: type-check, lint, unit tests, build) runs on every pull request and is the required check. The full e2e suite (`.github/workflows/e2e.yml`) runs on every pull request to main (a docs-only change skips it) and by hand (Actions → E2E → Run workflow). It isn't a required check yet:
   - On the production build, sharded across 4 runners, with 1 retry.
   - A test that passes on its retry doesn't fail the job; the job summary lists it under "Needed a retry" (see Flakes).
   - The visual, perf, range, webkit-touch and sheet projects never run in CI or automatically, only when a milestone asks.
6. **Before opening a PR:** `npm run check` and `npm run test:e2e:affected`. **After pushing:** read CI with `gh pr checks <n>` and fix real failures.
7. **No service worker in tests** (milestone 16): `playwright.config.ts` blocks them, and so do the measuring scripts; only `e2e/offline.spec.ts` allows them, on a server of its own (4190). The dev server never runs one: it answers `sw.js` with a worker that unregisters itself and deletes the app's caches, so a preview's worker left on the same origin is gone after one load. By hand: DevTools → Application → Service workers → Unregister, and Storage → Clear site data.
8. **Waits:** wait on state (an element gone, an attribute set, a still frame), never on a fixed sleep for an animation or timer. The expect timeout (10 s) is a safety net for loads under parallel load, not a reason to wait.
   - **New tests that check animation or timing use a pinned clock from the start:** `page.clock`, or `?capture=1`'s fixed steps for the engine. Never frames sampled in real time, two clock readings compared, or a box measured before the layout has settled.
   - After an edit, wait until it's stored (`readStore`) before a reload, unless the test is about exactly that.
9. **Flakes:**
   - Every CI run lists the tests that needed a retry, with their first failure, in the E2E workflow's job summary. Read it after a push.
   - **A test that flakes twice** gets the `@quarantine` tag, in its title beside its area tag. It then runs only in the `quarantine` job, which doesn't block merging. Run those tests locally with `PW_QUARANTINE=1`.
   - **Quarantined tests are fixed in a batch once there are three,** between milestones, not during one. The fix takes the tag off and runs the test 20 times in CI mode with `--retries=0`.
   - **Exception:** a flake that might be an app bug (lost data, wrong saved state) is looked at right away.

## Performance work

The rule (details in `docs/performance.md`):

- **Every iteration:** the fast loop, `npm run perf:fast`, under 10 minutes: exact counters, GPU pixels within the measured noise, a can-fail check, one tiny exact case on software WebGL, the smoke benchmark on strong and weak-cpu.
- **Once, before a PR:** full validation (the long pixel cases, the Floor, the standard suite). Never in the fast loop: anything that renders at seconds per frame.
- **Full validation runs on a clean build of the exact commit being merged,** and the report records that commit id. A run on any other build (a stale `dist/`, files swapped in and back, uncommitted changes) doesn't count.
- Every visual test of a perf change must be shown to fail when the change is deliberately broken.
- Leave the PC alone during benchmark runs, and repeat a run before judging a change.
- **Run the benchmark before and after any renderer change** (`npm run bench:render`, or the fast loop's smoke benchmark), on the same build type and tier, and put both in the report.
- **Every new visual feature needs a fallback at each quality level** (Ultra, High, Balanced, Lite, Minimal; brief decision 136): say what each level draws, in `QUALITY_LEVELS` / `fallbackFill` or the feature's own switch, and check it at Minimal on software WebGL. A look must still read at Minimal.
- **The budgets** (tiers in `docs/milestones/m11-performance.md`), judged by percentiles and dropped frames, not average fps:

  | Tier       | Device                                     | Budget                                                        |
  | ---------- | ------------------------------------------ | ------------------------------------------------------------- |
  | Strong     | desktop with a discrete GPU                | 60 fps, p99 < 20 ms, all effects                              |
  | Mainstream | 2019+ laptop (Iris / UHD 620, Apple M1)    | 60 fps at the default quality, p95 < 17 ms                    |
  | Weak       | 2015–2018 laptop, iPad 6th gen, Chromebook | steady 30 fps or better at Auto, p95 < 34 ms, < 1 % dropped   |
  | Floor      | no GPU (SwiftShader), CPU 4×               | steady 30 fps at Minimal at 1280×720, input-to-paint < 100 ms |

  During playback: no app-attributed main-thread task over 50 ms apart from GC, and no note dropped or late under a 500 ms stall (decision 137; the Galaxy Tab S4 is a "loads and plays" floor, not a target).

- **CI guards counts, not frame times:** the `counters` job checks triangles, instances and draw calls at fixed positions against `e2e/counters.json`, exactly. A change that moves them on purpose writes them again (`UPDATE_COUNTERS=1 npx playwright test --project=counters`) and commits the file. Frame times are judged only on real hardware; the CI benchmark is report only.

## Stack

Vite, Vue 3 (`<script setup>` + Composition API), TypeScript (strict), Pinia, Vue Router (hash history), Three.js, Vitest, Playwright. Later milestones add `@tonejs/midi`, `smplr`, Dexie. Web MIDI goes through our own adapter (`src/io/midi/`, brief decision 142), not a library. Do not add other dependencies without asking.

## Architecture rules

```
src/
  core/     pure TS: song model, MIDI import, bar map, transport, practice config, stats
  audio/    sampler output, MIDI out, per-hand routing
  engine/   Three.js scene: highway, notes, keyboard, effects
  data/     Dexie database + repositories
  io/       devices: the Web MIDI adapter
  ui/       Vue components, views, Pinia stores, router
```

- `core/` has **no** imports from Vue, Three.js, the DOM, or Web Audio. It must be unit-testable in Node.
- The **audio clock is the master timeline**. The engine reads the transport's song position each frame; it never drives timing.
- The engine is **not reactive**: no Vue refs/reactive around Three.js objects. Vue talks to the engine through a small imperative API (e.g. `engine.setSong()`, `engine.dispose()`).
- Note events flow through one event bus (note on/off); audio, MIDI out, and visuals subscribe. Keep this seam — MIDI input will plug in later.
- All seek/loop/pre-roll math is in bars and beats via the bar map, never raw seconds in UI code.
- Dispose Three.js geometries, materials, and textures when they are replaced or unmounted.

## Design rules

Permanent. Check every new UI against them, on every platform and form factor.

1. **The protected zone** (brief decision 131): the highway from the hit line up through the near look-ahead (at least the next two bars), across the keyboard's width, plus the keyboard itself.
   - While practising (playing or paused), no controls, toasts, pop-ups, sheets, hints, tooltips, menus or animated UI may appear there.
   - UI goes in the top band above the far end of the highway, in the side gutters, or on a full page that replaces the playfield (never an overlay). Toasts appear in the top band.
   - Exception: listening / playlist mode.
   - Every full page uses the shared shell (brief decision 133): `AppPage` (opened over anything) or `RoutePage` (a route), with `PageLayout` inside; the × sits in the same spot on every page and Esc closes it as the topmost layer.
2. **The playfield layer order** (brief decision 132): sixteen layers, bottom to top, from the highway's background to the screen effects. Every new playfield layer is placed in it, by `renderOrder` (`ORDER` in `src/engine/Engine.ts`, the highway's lines in `Highway.ts`) or by its pass.

## Code conventions

- One exported type, class, or component per file. File name matches the export.
- Vue components and classes: `PascalCase.vue` / `PascalCase.ts`. Function/utility modules: `camelCase.ts`.
- Named exports only (no default exports, except where Vue/Vite require them).
- No `any`. Prefer `readonly` data and pure functions in `core/`.
- Tests sit next to the code: `foo.ts` → `foo.spec.ts`.
- Comments explain _why_, not _what_.

## Milestones

The rules (also at the top of `docs/roadmap.md`, with the history):

1. **One goal per milestone.** Anything found along the way that isn't that goal becomes its own milestone or a roadmap item, unless it blocks the goal: then fix it and note it in the report. Phases only if the spec lists them at the start.
2. **A number is given when a milestone starts** (its spec is committed), and numbers are whole (no 9.5 or 11.6). Planned work is an ordered list of names, without numbers.
3. **Fixes after a merge** are `fix(mN)` PRs, where N is the milestone whose work introduced the bug, where known; otherwise the current milestone.
4. **Small fixes found together go out together:** one PR, with each fix's milestone named in its description (rule 3 still decides the numbers), not one PR per fix.
5. **The roadmap's history table is updated once per milestone, by that milestone's own branch:** it adds rows for everything merged since the last update. Fix PRs don't touch `docs/roadmap.md`.
6. **Before asking for a merge, update the PR's title and description to cover the whole milestone,** not only its first round: the squash commit takes them.

## Working rules

- **Never cancel the latest run on a pull request's head commit.** Let it finish, or push again: a cancelled run leaves the head commit without a passing required check, and the PR can't merge (#59 needed an admin merge).
- For anything touching more than one file: plan first, then implement.
- Every `core/` change ships with unit tests.
- A note's hand comes only from `handOf(note)` (`src/core/hands`); nothing reads channels for hands (the debug page excepted).
- When detection or a split method gives different results, bump `DETECTOR_VERSION` (`src/core/hands/DETECTOR_VERSION.ts`): detections are then computed again in the background. The player's roles and flips stay.
- Whenever `SongFacts` gains or changes a field, bump `FACTS_VERSION` (`src/core/library/FACTS_VERSION.ts`) and run `npm run songs:manifest`. Stored uploads with older facts are then recomputed in the background on the next load; never rely on a Dexie upgrade to refresh facts.
- Definition of done: `npm run check` passes, `npm run build` passes, and for UI/visual changes you have viewed the result.
- Small, focused commits with conventional prefixes (`feat:`, `fix:`, `chore:`, `refactor:`, `test:`, `docs:`).
- Never edit `dist/`, `.idea/`, or lockfiles by hand.
- When a decision isn't covered by the brief, ask rather than guess, and propose an update to `docs/brief.md`.

## Reports

Whenever you stop for my review (after a plan is approved and built, after a fix, or when you're blocked), write or update a Markdown report at `docs/reports/<branch-name>.md` before replying, with `/` in the branch name replaced by `-` (e.g. `feat/m4-library` → `docs/reports/feat-m4-library.md`). Include:

- what was done and what changed (files/areas),
- decisions you made that weren't in the instructions,
- test and check results (pass/fail, counts, perf numbers),
- known issues and open questions,
- a short manual review checklist for me.

Keep earlier sections and append a dated section for each review round. Commit it with the work on the branch.

**Building from an approved mockup or prototype:** the report shows the build and the mockup side by side, at the same size and in the same state, and calls out every difference (or says there is none, with how it was checked: a pixel diff where possible).
