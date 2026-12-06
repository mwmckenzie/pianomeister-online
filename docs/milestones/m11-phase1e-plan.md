# Milestone 11 Phase 1e: every page on the shared page shell (plan)

Branch `feat/m11-pages`. Roadmap, milestone 11, Phase 1e.

## Screenshots

All at 1440 × 900, with the same two-week practice history and two playlists, Minuet in G loaded (B section):

- **Before:** `docs/milestones/m11-phase1e/before/`.
- **After (the prototypes):** `docs/milestones/m11-phase1e/after/`.

The prototypes are the real pages restyled in the browser by injected CSS. The × is copied from Settings' (size, colour, icon) and the title type from its `.page-title`. They show the look; layout details such as the editor's margins are settled in the build.

| Page           | Files              |
| -------------- | ------------------ |
| Library        | `library.jpg`      |
| Bookmarks      | `bookmarks.jpg`    |
| Playlists      | `playlists.jpg`    |
| Stats          | `stats.jpg`        |
| Loop editor    | `loop-editor.jpg`  |
| Review hands   | `review-hands.jpg` |
| Benchmark      | `bench.jpg`        |
| About          | `about.jpg`        |
| Home / Welcome | `welcome.jpg`      |

## One shell for route pages

Settings, the song picker and the shortcuts sheet open as dialogs (`AppPage`). The pages here are routes, so they get a route twin:

- **`RoutePage.vue` (new):** the same page as `AppPage` (centred at 1200 px with 32 px around it, `PageLayout` inside), as a route.
- **The scene behind:**
  - Under the player's own routes (loop editor, benchmark), the live scene, frozen as now.
  - For Library, Bookmarks, Playlists, Stats and Review hands, the last frame as now (`sceneSnapshot`).
  - Either way it's dimmed (80 %) and blurred (12 px) exactly as under `AppPage`. With blur off, it's dimmed to 92 %.
  - Today's five copies of the backdrop code (Library, Bookmarks, Playlists, Stats, Review hands) go into `RoutePage`.
- **No card:**
  - The glass `.window` and the glass tiles and panels go.
  - Columns are parted by 1 px dividers only.
  - The header is title, the page's own controls, then a round × (`PageLayout`).
  - A footer, where there is one, sits under a divider.
- **× and Esc:**
  - × closes the page.
  - Esc does the same as the topmost layer (the Esc rule): a tooltip, menu, popover, dialog or docked panel closes first, one per press.
  - On the Library pages, Esc in the search field clears it first only if that's what it does today; I'll check during the build and keep it.
- **Gone:**
  - the "‹ Player" and Home buttons on every page;
  - `HomeLink.vue`, then unused;
  - each page's own back/close button. The benchmark's "Close" and Review hands' "‹ Library" become the ×.

## Page by page

**Library, Bookmarks, Playlists**

- **The tabs:** Library | Bookmarks | Playlists become the page's title, in the title type. The current one is bright, the others dim. There's no pill track, and no separate title. Ctrl+Tab and the arrows between tabs are unchanged.
- **The header holds:**
  - Library: search, Upload MIDI, Export, Import, ×.
  - Bookmarks: search, ×.
  - Playlists: New playlist, Import, ×.
- **The columns** (filters | list | details) stay as they are, parted by dividers. The details' actions (Play…, Load in player…) stay under a divider.

**Stats**

- **The header:** title "Stats · Me", the range, the song, then Export CSV and the ×.
- **No tiles or cards:** the six headline figures and the five charts sit on the dimmed scene. Rows are parted by horizontal dividers, cells by vertical ones.

**Loop editor**

- **Gone:** "‹ Player", Home, and the right-hand panel's card.
- **The panel** becomes a column parted from the roll by a divider.
- **The header:** "Minuet in G · Overview", the zoom, the hands, then Play from bar N and the ×.
- **"Pills":** I read "the pills" as the two pill buttons ("‹ Player" and Home). The zoom stays a segmented control, as in Settings, and the bookmark lane's chips stay: they're content.
- **Layout:** it keeps its full width (the roll needs it), with the shell's margins.
- **× and Esc:** both go back to the player, as "‹ Player" does today.

**Review hands**

- **The header:** "Review hands" with the song under it, Reset to detected, Save, then the ×.
- **× and Esc:** back to the Library on this song, as "‹ Library" does today. With unsaved changes, it asks first, as today.
- **Kept:** the voice blocks and the note area keep their own backgrounds, because they're content: a list of voices and a chart.

**Benchmark**

- **Today:** a glass card over the live HUD, an overlay over the protected zone (design rule 1).
- **After:** a full page on the shell: "Benchmark", the setup and results, the ×. The HUD is hidden under it, as under the loop editor.
- **While a run is going:** the page steps aside for the scene, with today's small running note and Cancel in the top band. Esc cancels the run, as today.

**About** (a tab of Settings, already on the shell)

- **One change:** the Benchmark link gets the app's link style (primary colour, underline on hover) instead of the browser's default blue.

**Home / Welcome** keeps its own layout over the scene. Exactly what changes:

1. **No cards:**
   - Pick up where you left off, This week, Last 12 weeks and Listen lose their glass cards.
   - The right column is parted from the scene by a 1 px divider on its left, and its sections by 1 px dividers.
   - Resume keeps its primary button.
2. **Margins:**
   - The left column (date, greeting, resume, highlight, maybe next) starts at the page's content edge: the 1200 px page's left edge plus the header's 22 px. Today it's a fixed 96 px.
   - The right column ends at the page's right edge.
3. **Unchanged:**
   - the profile chip at the top right;
   - the greeting's size;
   - the icon menu on the left;
   - Enter to resume;
   - no × (it's the start screen, not a page over something).
4. **The scene:** today it's blurred 9 px, saturate 120 %, and dimmed (decision 93). It becomes the same 12 px blur and 80 % dim as the pages. I've only changed it in the prototype; say if you'd rather keep 9 px.

## Tests

- **E2e (new, one per page, area tags):** × closes and goes where it should, and Esc does the same. Esc with a tooltip or menu open closes only that first.
- **E2e (existing):** Updated for `back-to-player`, `home-link`, `review-back`, `bench-close` and `editor-back` becoming the ×. I'll keep test ids where they still fit (e.g. `page-close`).
- **The "note names on and off" flake:** its own commit. Compare the frames with `changedPixels` < 50, as its settle step does, instead of exactly.
- **Side by side:** each built page against its prototype at 1440 × 900, in the report, with a pixel diff where the layout matches.
- **Validation:**
  - fast loop while building: related unit tests and the affected e2e;
  - full validation once before the PR: `check`, the affected e2e, the long pixel cases, the Floor (`--preset=floor`) twice, and the standard suite.

## Docs

- **Brief:**
  - decisions 24, 26, 93, 97, 106 and 130, where they name "‹ Player", Home, cards or Close;
  - a line in decision 131: every page is on the shell.
- **CLAUDE.md:** design rule 1 already sends UI to full pages. One line points to `RoutePage` / `AppPage`.
- **Roadmap:** Phase 1e is marked done.

## Questions

1. **Home buttons:** drop them everywhere? Home stays on its key (`goHome`) and in the player's menu. Recommended: drop, since the × already leads back.
2. **Where × goes:** back to where you came from (Stats opened from Welcome returns to Welcome; a direct link returns to the player), or always the player? Recommended: back to where you came from.
3. **"The pills" in the loop editor:** the "‹ Player" and Home pill buttons, as above? Or the zoom control too?
4. **Welcome's scene:** 12 px / 80 % like the pages, or keep 9 px and saturate 120 %?
