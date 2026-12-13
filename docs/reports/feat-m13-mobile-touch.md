# Report: `feat/m13-mobile-touch` (milestone 13, Mobile and touch)

## Round 1 (2026-12-13): the spec, the roadmap, and the touch audit

### What was done

- **The spec,** as given: `docs/milestones/m13.md`.
- **The roadmap** (rule 5, this branch's update):
  - the history gains milestone 12's row, with the goal "Starter library: 45 songs, beginner to advanced, with sources and licences", noting that its squash commit kept round 1's title by mistake; also #61, the fix after its deploy;
  - the plan table: milestone 12 done, milestone 13 started;
  - "Starter library: our own arrangements" is out of the planned order and into Ideas, shelved, with a new idea beside it: practice pieces for the library (scales, studies, exercises);
  - "Two-pass sample loading", with the decoding note, is its own planned item, right after this milestone;
  - a new low-priority idea: the deploy runs `npm run check` again on code that passed CI on its PR, which is what failed after #60.
- **New process rule 6** (`CLAUDE.md` and the roadmap): before asking for a merge, update the PR's title and description to cover the whole milestone.
- **The audit:** `docs/milestones/m13-audit.md`, with contact sheets in `docs/design/m13/audit/` (14 JPEGs, 5.7 MB):
  - 35 states at 4 viewports (140 shots), touch emulated and muted;
  - 52 findings grouped by page and ranked;
  - the page shell;
  - a comparison with the six earlier mockups;
  - four open questions for the designs.

  No fixes proposed, as asked.

### Decisions not in the instructions

- **Viewports:** the spec's sizes taken as the whole screen. Pixel ratios assumed: 3.5 for the phone (a 1440 px-wide panel at 412 CSS px) and 2 for the Tab S4. Chrome's own bars take roughly 60–120 px more on the real devices; the audit says so where it matters.
- **Data:** the visual tests' practice history, plus two playlists, so the pages are populated. Quality pinned to Lite, as the functional tests, since layout doesn't depend on the level.
- **Every step taps,** so "can't tap it" is tested, not inferred. The DOM measurements decide reachable, scroll to reach, covered or cut off, with a fixed layer's clipping handled.
- **"Home" and "Welcome":** taken as Home with a history and Welcome on a first run (both `WelcomeView`).
- **The audit script isn't committed** (a docs-only round). It's in `test-results/audit-m13/` (gitignored); I suggest adding it as an e2e project in the first code round, so the same audit can be rerun after each fix.
- **Hover, right-click and keyboard-only features** came from a code review, since screenshots can't show them; each item cites its `file:line`.

### Checks

- **Docs only:** no code changed; `npm run build` ran only to serve the audit.
- **The audit:** 140 of 140 states ran. Two artefacts of the script are named in the appendix (the listening menu tap, and the Review page's focus stand-ins).
- **Prettier:** `docs/roadmap.md` and `docs/milestones/m13.md` pass.

### Known issues and open questions

- **Four questions for the designs** are at the end of the audit:
  1. Home and Welcome as full pages or not;
  2. the loop editor and the overview strip on narrow screens;
  3. bottom navigation or today's tabs and app menu;
  4. the phone keyboard's range.
- **Not tested here:** the real devices, and Safari or WebKit (the iPad's sticky hover after a tap). The audit is Chromium's touch emulation.

### Manual review checklist

- [ ] Look at the phone portrait sheets first: `docs/design/m13/audit/phone-portrait-*.jpg`.
- [ ] Check the headline and the unreachable (U) findings against your phone.
- [ ] Read the mockups beside today: `mockups-phone.jpg`, `mockups-tablet.jpg`.
- [ ] Answer the four open questions before the designs.
- [ ] The roadmap changes and rule 6 read as you wanted.
