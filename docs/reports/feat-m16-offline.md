# Milestone 16: Offline — report

Spec: `docs/milestones/m16.md`. Branch: `feat/m16-offline`.

## Round 1 — inventory and plan (2026-12-15)

### Summary

- **Every request is same-origin,** and none failed. Three kinds matter:
  - the build: 170 files, 3.0 MB raw, 1.05 MB gzipped;
  - the bundled songs: 46 files, 495 KB;
  - the samples: 226 files in one format, 19 MB as `.ogg` (Chrome) or 22.7 MB as `.m4a` (Safari).
- **A session already fetches every bundled song** (the background hand detection) but not every chunk: 19 chunks never load in an ordinary session.
- **A typical deploy changes 31–34 files:** about 0.9 MB raw, 0.3 MB gzipped. It never touches the samples, the songs, the fonts, or the `three` and `vue` chunks.
- **The proposal:**
  - **The worker:** a small hand-written service worker, with no new dependency.
  - **Precached:** the whole build and the songs.
  - **Samples:** cached as they are fetched, under a sample-set version.
  - **Updates:** a new version waits until the player taps Reload, or until the next start.
  - **Where it's announced:** a card on Welcome and a line in Settings → About.
  - **The bench:** says where its samples came from, and can bypass the worker.

### What was done

- **The spec and the roadmap.** The spec is committed. On the roadmap, milestone 16 is started in the plan and the planned list. Piano memory moved under Device validation, with the note "only if a current phone runs out of memory"; the planned list is renumbered.
- **`scripts/offline-inventory.mjs`** (new, measuring only; not part of `check`):
  - **The setup:** a production build served by `vite preview`, a fresh profile per browser.
  - **The session:** it loads the full piano, visits every route (Welcome, Library, Bookmarks, Playlists, Stats, the loop editor), opens every settings tab, and in Chromium plays the song for 4 s.
  - **No sound:** Playwright's Chromium is muted, and WebKit plays nothing.
  - **What it records:** each request's URL, kind, status, raw and gzipped size, and the build's file list.
  - **The output:** `test-results/offline/inventory.json`.
- **Builds of the last three commits on `main`,** compared file by file: the update size.
- **The mockups of the update line,** made from the app's own elements cloned in a production build. There's no new component yet. The screenshots are below.

### The inventory

**Chromium, one full session** (368 requests; the samples as `.ogg`):

| Kind                                             | Requests          | Raw      | Gzipped (what GitHub Pages sends) |
| ------------------------------------------------ | ----------------- | -------- | --------------------------------- |
| `index.html`                                     | 1                 | 4 KB     | 1 KB                              |
| JS and CSS chunks                                | 90                | 2,049 KB | 619 KB                            |
| Fonts (Inter Tight, latin)                       | 4                 | 88 KB    | 88 KB (woff2)                     |
| Bundled songs: `manifest.json` and 45 MIDI files | 47 (Minuet twice) | 498 KB   | 441 KB                            |
| Samples, `.ogg` only                             | 226               | 19.0 MB  | 19.0 MB                           |
| Outside origins                                  | 0                 |          |                                   |

**The build** (`test-results/bench/dist`, what a precache would hold):

| Kind                                                                             | Files   | Raw                                     |
| -------------------------------------------------------------------------------- | ------- | --------------------------------------- |
| Chunks                                                                           | 108     | 2,200 KB                                |
| Other assets: 8 font files (latin and latin-ext), `long-demo.mid` (Auto's probe) | 9       | 334 KB                                  |
| Icons, favicon, `manifest.webmanifest`                                           | 6       | 14 KB                                   |
| `index.html`                                                                     | 1       | 4 KB                                    |
| Songs                                                                            | 46      | 495 KB                                  |
| **Total, without the samples**                                                   | **170** | **3,046 KB; 1,050 KB gzipped**          |
| Samples, both formats (never precached)                                          | 452     | 42.7 MB: 19.0 MB `.ogg`, 22.7 MB `.m4a` |

The largest chunks are `three` (535 KB raw, 131 KB gzipped), the app's `index` (457 / 146), `vue` (301 / 93) and the hands worker (63 / 23).

**Not loaded in a full session, but needed offline:**

- **19 chunks, 219 KB:**
  - Review hands;
  - backup import and merge (`readArchive`, `buildArchive`, `planImport`, `planBackupMerge`, `remapLibraryDocument`, the profile collision dialog);
  - FXAA and SMAA (loaded only by those anti-aliasing settings);
  - the debug and bench pages;
  - the perf overlay;
  - the hands worker's main-thread fallback (`answerHandsRequest`).
- **`long-demo.mid`,** for Auto's probe, which didn't run in this session.
- **The latin-ext fonts,** loaded only for those characters.
- **The icons and the manifest:** headless Chromium doesn't fetch them.

This is why the spec's rule of precaching the whole build matters: a screen not visited online would otherwise be missing offline.

**WebKit** (Playwright's, on Windows) fetched the shell, 88 chunks, the fonts and the songs. It fetched **no samples at all**: the piano doesn't load there. So the Safari format can't be checked with it (see question 3).

### The tool

|                                                                        | Hand-written worker (proposed)                             | `vite-plugin-pwa` 2.0 (Workbox 7.4)                                                                                          | Workbox by hand                                                     |
| ---------------------------------------------------------------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| **New dependencies**                                                   | none                                                       | `vite-plugin-pwa` and `workbox-build` (37 build-time dependencies: Babel, Rollup, Terser…), plus `workbox-window` in the app | the runtime packages, plus a build step of our own for the manifest |
| **Licence**                                                            | ours                                                       | MIT                                                                                                                          | MIT                                                                 |
| **Vite 8**                                                             | nothing to check                                           | its peer range lists Vite 8                                                                                                  | nothing to check                                                    |
| **Size in the app**                                                    | the worker only, a few KB                                  | about 15–20 KB of Workbox runtime in the worker                                                                              | the same                                                            |
| **The update flow** (wait, a quiet line, Reload, never automatic)      | exactly as specified                                       | its `prompt` mode does this; the copy and the place are ours                                                                 | ours, on Workbox's lifecycle                                        |
| **The samples' rule** (one format, only what's fetched, a set version) | a cache-first route of ~20 lines                           | a runtime route, same idea                                                                                                   | the same                                                            |
| **The bench bypass**                                                   | a check of the page's URL in the worker                    | a custom plugin in the route                                                                                                 | the same                                                            |
| **GitHub Pages' base path**                                            | the scope set at registration                              | handled                                                                                                                      | ours                                                                |
| **The work**                                                           | ~200 lines; the precache diff and cleanup are ours to test | configuration; well-trodden                                                                                                  | between the two                                                     |

**Proposed: hand-written.**

- **No dependencies:** none to ask for, and none to add to the notices.
- **Full control:** of the two rules that matter most, never interrupting and never caching both formats.
- **Testable:** the logic that can go wrong fits in pure functions in `core/`, unit-tested:
  - which files to fetch on an update;
  - which caches to delete;
  - which requests to answer from where.
- **The risk** is the update lifecycle, which Workbox has already debugged. The e2e tests below cover it, including an update while a song plays.
- **The fallback:** if you'd rather not write it, `vite-plugin-pwa` in its `injectManifest` mode does the same with our own worker logic. That would be a dependency request.

**The build:** a small Vite plugin in `vite.config.ts`, production only.

- It writes `sw.js` next to `index.html` with the precache list: every emitted file and every `public/` file except the samples, each with a content hash.
- The worker is registered from `main.ts` only when `import.meta.env.PROD`, with scope `/pianomeister-online/`.

### The caching strategy

| Kind                                                                                        | Strategy                                                                        | Notes                                                                        |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| **`index.html`, every navigation** under the scope (any hash: `#/library`, a song's player) | **Precached**, served from the worker's own version                             | The app keeps running the version it started with; a deep link works offline |
| **Chunks, CSS, fonts, `long-demo.mid`**                                                     | **Precached**, all of them                                                      | Hashed names: a changed file is a new name                                   |
| **Icons, favicon, manifest**                                                                | **Precached**, with a content hash                                              | Fixed names                                                                  |
| **Bundled songs:** `manifest.json` and the 45 MIDI files                                    | **Precached**, with a content hash each (question 1)                            | A changed song is fetched again on update, an unchanged one never            |
| **Samples**                                                                                 | **Cache-first at runtime,** cache `samples-splendid-v1`, only the URL requested | Never precached. The cache name changes only when the sample set does        |
| **Anything else** (same-origin GETs not listed, non-GETs)                                   | **Network**, untouched                                                          | There's nothing else today                                                   |

**On an update:**

- **Install:** the new worker downloads only the files whose name or hash differ from the cache. It copies the rest from the old precache, so nothing is fetched twice.
- **Waiting:** the new worker waits, with no `skipWaiting` unless asked.
- **Activation** removes:
  - the old precache;
  - any sample cache under another version.

**Persistent storage:** `navigator.storage.persist()` once the full piano has loaded online, as well as on the first upload. The Library's storage line and About show the stored size: the precache plus samples, from `storage.estimate()`.

### The update flow

1. **A new deploy:** at the next navigation or app start, the browser fetches `sw.js` (never from the HTTP cache), finds it changed, and installs the new worker in the background. Nothing on the page changes.
2. **Installed:** the new worker waits. The page hears of it from the registration's `updatefound` and `statechange` events, and shows the update line.
3. **Reload:** the page asks the waiting worker to take over, waits for `controllerchange`, then reloads once. Only on the tap, never automatically.
4. **Without the tap,** the waiting worker takes over when every tab or window of the app has closed: the next start.
   - On a phone, the installed app may linger in the background. Its next real start is after it's been swiped away.
   - The line stays until then.

**Where the line goes: two placements, both outside the protected zone** (the player isn't on screen in either):

- **A: Welcome, a card first in the right column,** built like the install card (milestone 13): "Update ready", one line, Reload. On a phone it falls in the one column, after Start practising.
  - Welcome is where a session starts, so most players see it once.
  - It leaves no trace on the player.

  ![Welcome, desktop](feat-m16-offline/round1/update-welcome-desktop.png)
  ![Welcome, phone](feat-m16-offline/round1/update-welcome-phone.png)

- **B: Settings → About, under the version:** "A new version is ready.", Reload, and the offline status under it ("Ready offline · 23.8 MB stored", or what's missing).
  - Always reachable.
  - It's also where the offline status lives (spec item 6), so the two read together.

  ![About](feat-m16-offline/round1/update-about-desktop.png)

**Proposed: both.** Welcome carries the card while an update waits, and About always has the line and the status. Neither appears on the player, and there's no toast: a toast in the top band would be allowed by decision 131 but isn't quiet. The mockups are clones of the app's own elements (the week card's frame, an outline `AppButton`, About's text); round 2 builds them from the same components.

### How the bench reports cache use

- **Where the samples came from:** the bench's start-up block records `samplesFrom: { worker, network }`. These counts come from the resource timings: `workerStart > 0` with `transferSize === 0` means the worker served it from its cache.
- **Per cell:** the samples suite's second-pass cells record the same for the files they load again. The summary line and the comparison say "from cache" whenever any sample did.
- **Bypassing the worker:**
  - **On a device:** open the bench with `?sw=off`: `…/pianomeister-online/?sw=off#/bench`. The worker sees the page's URL for each request (`clients.get(clientId)`) and passes everything to the network.
  - **On the desktop:** `npm run bench:render` and every Playwright-driven script block service workers by default (`serviceWorkers: 'block'`), so desktop baselines stay network measurements. `--sw` allows the worker.
- **Baselines** say which they used (`swBypassed: true/false` in the run's notes).

### Development and ordinary tests: never a worker

- **Registration:** only in the production build (`import.meta.env.PROD`). The dev server, Vitest and the e2e runs never register.
- **The e2e runs** use the production preview, so `playwright.config.ts` sets `serviceWorkers: 'block'` for every project. The offline test alone opts in (`test.use({ serviceWorkers: 'allow' })`).
- **The dev server:** on start, the page unregisters any worker on its origin and deletes its caches, with one console line saying so.
  - The dev server (5173) and the preview (4173) are different origins, so a preview's worker can't serve the dev server.
  - The cleanup is for running the preview on the dev port, or `vite dev --host` on a LAN address that a preview used before.
- **The LAN tablet runs:** the tablet's Chrome treats `http://192.168.2.30:4173` as secure (the flag), so the worker registers there. Hence `?sw=off` for network baselines.

### Answers to the plan questions

1. **Precache the bundled songs.**
   - A first visit fetches all 45 anyway: the background hand detection did, in 498 KB.
   - Precaching guarantees them even if that pass is cut short.
   - Each song's content hash means an update fetches a song again only when it changed.
   - Cost: 495 KB, already downloaded today.
2. **The sample format: caching only what's fetched gives it for free; confirmed.**
   - The app picks one format per browser (`sampleFormat`: `.m4a` on Safari, else the first it can play, `.ogg` in Chrome).
   - In the Chromium session, 226 of 226 sample requests were `.ogg` and none `.m4a`.
   - The worker caches responses to requests only, never a list, so it can't cache both. A browser that changed format would add the other set without removing the first; the spec's "never both" holds for any one browser profile.
   - Round 2's test also runs a Chromium session with a Safari user agent. Chrome decodes AAC, so it takes the `.m4a` path, and the test checks that the cache holds `.m4a` only.
3. **iOS Safari as a home-screen app:**
   - **Quota is no issue,** from iOS 17:
     - an origin's quota is a share of the disk, about 60% for a browser app ([WebKit, "Updates to Storage Policy"](https://webkit.org/?p=14403); [MDN](https://developer.mozilla.org/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria));
     - a home-screen app gets the same quota as Safari;
     - 24 MB is far inside it. The 50 MiB Cache API limit of older posts is gone.
   - **Persistence:** granted by heuristics that favour home-screen apps. The 7-day limit on script-written storage doesn't apply to home-screen apps, though a WebKit bug report ([232302](https://bugs.webkit.org/show_bug.cgi?id=232302)) describes a case where it did; I couldn't confirm whether it's fixed. The app requests persistence anyway (spec item 7).
   - **The worker's lifetime:**
     - iOS stops the worker when idle and has no background fetch;
     - updates are found at launch and navigation, which this design relies on;
     - a waiting worker activates only once the app has been closed, not merely backgrounded.
   - **Checked without an iPhone:**
     - the `.m4a` path and its cache, in Chromium with Safari's user agent;
     - the quota reported by `storage.estimate()`;
     - the update flow, in Chromium and in Playwright's WebKit where it runs service workers.
   - **Not checked without one:**
     - real eviction under storage pressure;
     - whether persistence is granted;
     - decoding `.m4a` from the Cache API on iOS;
     - a cold start offline from the home screen;
     - when a backgrounded app really closes.

     These are by hand, if an iPhone is available. The "Done when" device is your phone.
4. **The update download, from builds of the last three commits on `main`:**
   - 408e058 → b07e956 (the licence PR): 31 of 620 files new or changed, 837 KB raw, **283 KB gzipped**.
   - b07e956 → 41d5937 (milestone 15): 34 files, 944 KB raw, **315 KB gzipped**.
   - Outside `assets/` only `index.html` changed: songs, samples, icons and fonts are untouched.
   - `three` and `vue` keep their names. Many small chunks change only because they import `index-<hash>.js`, whose name changes with every deploy, which keeps each update at around 30 files.
   - **Nothing forces the samples again:** they aren't in the precache, and their cache name holds a sample-set version, not the build's.
   - (A stable import map for `index` would trim the update further; not proposed, as the update is already small.)
5. **The update line:** A (Welcome) and B (About), screenshots above. Proposed: both.

### Decisions made that weren't in the instructions

- **A hand-written worker,** not a plugin: no new dependency (CLAUDE.md asks before adding one).
- **The update line in both places,** Welcome's card and About's line.
- **`?sw=off` for the bench on devices,** and service workers blocked by default in every Playwright run (e2e, bench, perf, sample-measure).
- **Persistence requested once the full piano has loaded,** with no prompt of our own: the browser decides.

### Against "Done when" (round 1: nothing built)

| Item                                                                                                                                                    | Status                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Desktop Chrome offline: opens at the root and deep links, lists the library, plays a bundled song and an upload with the full piano, every settings tab | not yet: round 2                                                              |
| The installed app on your phone, airplane mode                                                                                                          | not yet: round 3                                                              |
| An update while practising                                                                                                                              | not yet: round 2's e2e, round 3 by hand                                       |
| The offline e2e test                                                                                                                                    | not yet: round 2                                                              |
| `npm run check`                                                                                                                                         | passes (no app code changed); no new dependency, so the notices are unchanged |

### Checks

- **No app code changed:** only the roadmap, the spec, this report, the mockups and the measuring script.
- **`npm run check`:** passes. 1,654 unit tests, 0 errors, 17 warnings (as on `main`).
- **No sound:** Playwright's Chromium is muted, WebKit played nothing, and the mockups play nothing.

### Known issues and open questions

- **Question for you:** the hand-written worker, or `vite-plugin-pwa` (a dependency request)?
- **Question for you:** the update line in both places, or only one?
- **Is your phone Android or an iPhone?** It decides which of question 3's unknowns round 3 can check.
- **WebKit on Windows doesn't load the piano,** so Safari's sample path can't be measured here. Round 2 uses Chromium with Safari's user agent instead.

### Manual review checklist

- [ ] The inventory: nothing from outside, the 19 chunks a session doesn't load.
- [ ] The tool's trade-offs and the proposal.
- [ ] The strategy table, the update flow and its two placements (screenshots).
- [ ] The bench's cache reporting and `?sw=off`.
- [ ] The answers to the five questions.
- [ ] The roadmap: milestone 16 started; Piano memory under Device validation.
