# Report: `feat/m11-pages` (milestone 11 Phase 1e)

## Round 1, 2026-12-06: plan and prototypes

**Done:** the plan, `docs/milestones/m11-phase1e-plan.md`, with before and after screenshots of every page at 1440 × 900 in `docs/milestones/m11-phase1e/`. No app code changed yet.

**How the prototypes were made:**

- A throwaway spec, kept out of the repo, restyled the real pages in the browser with injected CSS.
- The × and the title type were copied from Settings' page, so they match the shell exactly.
- Each page's mock-up styles are removed before the next page. Hash routes keep the document, so they would otherwise carry over.

**Decisions not in the instructions (each proposed in the plan):**

- **A `RoutePage` for route pages**, the twin of `AppPage`. It holds the five copies of the backdrop code.
- **The Library | Bookmarks | Playlists tabs** read as the page's title.
- **Review hands' voice blocks and note area** keep their backgrounds, as content.
- **The benchmark becomes a full page;** it was an overlay over the protected zone.
- **Welcome loses its cards,** aligns to the page margins and gets the pages' blur and dim.

**Found on the way:**

- **The benchmark page today** is a 1000 px glass card over the live HUD and highway: an overlay in the protected zone (design rule 1).
- **On the Library pages,** Esc does nothing today.

**Questions:** four, at the end of the plan. They cover the Home buttons, where × goes, "the pills" in the loop editor, and Welcome's blur.

**Review**

- [ ] The nine before/after pairs.
- [ ] The Welcome list ("exactly what changes").
- [ ] The four questions.
