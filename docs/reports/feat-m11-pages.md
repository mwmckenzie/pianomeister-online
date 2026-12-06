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

## Round 2, 2026-12-06: the build

The plan was approved with ten changes; answers to the four questions: drop the Home buttons, × goes back to where you came from, "the pills" are "‹ Player" and Home, Welcome takes the pages' blur and dim.

### What changed

- **The shell**
  - **One frame for every page** (`--page-frame-*` and `.page-frame` in `base.css`): 1200 px centred with 32 px around it. `AppPage` (Settings, picker, shortcuts) no longer takes a width; a narrower page passes its content width to `PageLayout` (Settings 980 px, its colour editor the full frame, shortcuts 1100 px).
  - **`PageLayout`:** the × is absolutely placed at the frame's top right, in its own box (the button isn't `IconButton`'s root, so scoped styles missed it at first); every header row is at least the ×'s 44 px from the same 18 px top, so titles line up with it; titles at 22 px (`--text-2xl`); a `title` slot (the Library's tabs; the title stays a hidden heading) and `title-testid`.
  - **`RoutePage` (new):** a page that is a route, `AppPage`'s twin: the last-frame snapshot or the live scene behind, dimmed 80 % over a 12 px blur (92 %, no blur, with blur off), Esc as the topmost layer. Replaces the five copies of the backdrop code.
  - **`goBack` (new, `src/ui/router`):** × and Esc go back to where the page was opened from; opened from a link, to the player. Unit-tested.
  - **Gone:** "‹ Player" and Home on every page; `HomeLink.vue`.
- **Library, Bookmarks, Playlists**
  - The tabs are the title: 22 px, current bright with an accent underline, the others dim. A tab (and Ctrl+Tab) replaces the page in history, so × leaves all three at once.
  - Library list: no box around it (it was the listbox's focus ring; keyboard focus now shows as an accent bar on the selected row) and no tinted header band (only the rows scroll, so the header needs no fill).
  - Library details: Play, Bookmarks / Add to playlist… in the bookmark footer's two-column grid.
  - Bookmark details: "Pre-roll sound" labels the Muted/Quiet control; Pre-roll sound and Metronome have their label above the control with the reset at the right, like Tempo, so Metronome's three modes fit one line level with its label. The scrolling part ends at the footer's divider.
  - Playlists: "⋯" is the standard button (no white ring); Look is a label and the standard select.
- **Stats:** no tiles or cards; every row on one six-column grid (headlines 1 each, minutes 4 + top songs 2, the bottom row 2 + 2 + 2), so all column dividers line up.
- **Review hands:** on the shell; × (`review-back`) and Esc back to the Library on its song, asking first about unsaved changes as before. Voices without cards, parted by dividers; "Phrase look-ahead · recommended" on one line from the left (side column 320 px).
- **Loop editor:** no "‹ Player", Home or panel card (the panel is a column parted by a divider); its header and × sit on the page frame, the roll keeps the full width; Right hand / Left hand use the app's checkbox (`ToggleField`); the zoom was already the app's `SegmentedControl`. Esc closes it (it didn't before).
- **Benchmark:** a full page on the shell over the live scene instead of a card over the HUD; Esc while a run goes still cancels it.
- **About:** the Benchmark link in the app's link style.
- **Welcome:** no cards; the right column parted by a divider, its sections by dividers; the left column starts at the frame's content edge (never closer than 96 px, clear of the icon menu), the right column and profile chip end where a page's × does; the scene blurred 12 px and dimmed 80 %.
- **Right column and left rail (item 10):** `HudToggle` holds its own text left of the icon: the status at rest ("bars 1–4"), "Loop · bars 1–4" on hover or focus, the bare name when off; no separate hint. The text is the button's accessible name (the left rail's names too); the shortcut is shown on hover and given as `aria-keyshortcuts`. `vZoneGuard` now clears its mark once the control is neither hovered nor focused, so a status hidden during a hover over the protected zone comes back; a hidden text stays the accessible name (opacity 0, not `visibility: hidden`).

### Side by side

Prototype (approved) left, build right, both at 1440 × 900 with the same data: `docs/milestones/m11-phase1e/side-by-side/<page>.jpg`; the build alone in `build/`. The right column's text: `docs/milestones/m11-phase1e/hud/` (off at rest and hovered; on at rest and hovered, each toggle).

**Measured on every page (× centre | title centre, at 1440 × 900):** Library, Bookmarks, Playlists, Stats, Review hands, loop editor, benchmark: × 1254,72 | title 142,72. Settings/About: × 1254,72 | title 480,72 (its content is narrower). Welcome has no ×; its profile chip ends at the same right edge.

**Every difference from the prototypes** (checked by eye on each sheet; no pixel diff, since the prototypes were restyled pages and the changes below are intended):

| Page | Differences | Why |
| --- | --- | --- |
| Library | tabs at 22 px with an underline; no box around the list, no header band; selected row marked by a left accent bar; details buttons in two columns | review items 1, 2, 6 |
| Bookmarks | tabs; "Pre-roll sound" label; Pre-roll sound and Metronome as label-above blocks | items 1, 5 |
| Playlists | tabs; "⋯" standard button; Look as label + standard select | items 1, 9 |
| Stats | dividers on one six-column grid (the bottom row's dividers now under the top ones) | item 8 |
| Loop editor | header on the page frame (title from 20 px to 142 px from the left at 1440); app checkboxes; title 22 px | items 3, 7 |
| Review hands | voices without cards; select on one line, left-aligned; side column 320 px | item 4 |
| Benchmark | none beyond the frame's × position | — |
| About | × at the frame's corner instead of the 980 px content's | item 3 |
| Welcome | none | — |

### Decisions not in the instructions

- **Titles at 22 px everywhere** (Settings' size), as item 1 called 22 px "the other page titles".
- **× tooltips sit to the ×'s left,** over no control.
- **The Library's focus ring:** removed per item 2; keyboard focus on the list shows as the selected row's accent bar instead.
- **The loop editor opened from the bookmark manager** now closes back to it (× goes back to where you came from); "Load in player" still goes to the player.
- **The left rail's text is its accessible name too** ("Same treatment for the left icon rail"), with `aria-keyshortcuts` for the key; the hover look is unchanged there (its names never overlapped).
- **The metronome's status shows at rest only in pre-roll mode,** as before; on hover "Metronome · on" or "Metronome · pre-roll".

### Tests

- **New e2e:** `pages.spec.ts` (5 tests: × and Esc go back where they came from, the tabs leave together, Esc closes a tooltip before the page, the × in the same spot on every page, Settings included); `hudLabels.spec.ts` (no hover text overlaps another text in the right column, each toggle off and on, and the accessible names). **Can it fail?** With the name printed over its own status (the old bug), it fails: "Playback options / C".
- **Updated e2e:** the old buttons' test ids (`back-to-player`, `home-link`), the backdrop's (`page-backdrop`), accessible names instead of `aria-label`s, the method label, the loop editor's × going back to the bookmark manager.
- **Unit:** `goBack.spec.ts` (2).
- **"Note names on and off" flake:** its own commit; 8 of 8.
