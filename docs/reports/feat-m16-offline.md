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

## Round 2: the build (2026-12-15)

Round 1 was approved with three decisions:

- the hand-written worker, with no new dependency;
- the update line in both places;
- the device check is Matt's Android phone, with the iOS unknowns recorded as gaps.

It also added five requirements. Each is marked **(added 1–5)** below.

### What changed

**The worker** (`src/sw/serviceWorker.ts`; its own `tsconfig.sw.json`, with the WebWorker types and none of the DOM's):

- **Precache:**
  - **What's in it:** every file of the build plus the bundled songs, 170 files. Only the samples and `sw.js` itself are left out.
  - **Each file's content hash** (SHA-256, 16 hex digits) is written into `sw.js` by the build.
  - **On install:**
    - a file whose hash an older precache already holds is copied from it;
    - every other file is fetched with `cache: 'reload'` and checked against its hash.
  - **If a hash doesn't match, the install fails (added 1),** and the browser tries it again at the next start. A CDN still serving the last deploy's copy can never put two builds into one precache.
  - **All or nothing (added 2):**
    - the index is written last, so a cache without it is half-filled;
    - any failure deletes the new cache;
    - an install that finds a half-filled cache of its own name (cut off earlier) deletes it and starts again;
    - the new worker waits only once its cache is complete.
- **Navigations** in the scope are served the precached `index.html`, whatever the hash or query, so deep links work.
- **Samples:**
  - cache-first in `pm-samples-splendid-v1`, only what the browser asks for;
  - **only a complete 200 is kept (added 3).** An error or a 206 is passed on and not kept; a body cut off mid-download fails while it's read; a length different from `Content-Length` isn't kept. A sample that wasn't kept is fetched from the network next time;
  - samples fetched before the first worker took the page are added once the full piano has loaded: the page sends their list, and the worker fills in what's missing from the browser's HTTP cache.
- **On activation:**
  - every other build's precache is deleted, and every sample cache of another sample set;
  - the first worker claims the page that registered it (the same build). An update activates only on Reload, or once every window has closed.
- **`?sw=off`:** a page opened with it has every request passed straight through (the bench's network runs).
- **Size:** `sw.js` is 19 KB, 6.7 KB gzipped (the list is most of it).

**The build** (`build/serviceWorkerPlugin.ts`, in `vite.config.ts`):

- After the production build is written, it hashes the files and bundles the worker into `sw.js`. The worker's id is the hash of the list, so `sw.js` changes exactly when a file does.
- **The dev server** answers `sw.js` with a worker that removes itself:
  - it deletes the app's caches, unregisters, and reloads each window from the dev server;
  - checked: a preview's worker on the same port was gone after one dev load, with no caches left and the page no longer controlled;
  - the page also unregisters anything left, with one console line when it finds something.
  - Without this, a preview's worker kept serving its production build to the dev server, so the dev code never ran; I found it checking the spec's rule.

**The page** (`src/ui/stores/offlineStore.ts`, `src/ui/offline/`; registered from `main.ts` in production only):

- **Update detection:** it registers the worker and follows a new version's install. On an update it raises `updateReady`; a failed install is counted.
- **Update checks:** at each navigation (the browser's own), and when an installed app comes back into view, at most once an hour (an installed app is rarely navigated).
- **Reload:** the waiting worker takes over, then the page reloads once, only on the tap.
- **Once the full piano has loaded:**
  - the missing samples are filled in;
  - persistent storage is requested (spec item 7), as well as on the first upload.
- **Ready offline (added 4)** means:
  - this build's precache complete (the shell and the songs);
  - every one of this browser's 226 samples in the sample cache.

  Otherwise About says what's missing, for example "Not ready offline: 26 of 226 piano samples still to download".

**The UI, as approved in round 1:**

- **Welcome:** `UpdateCard` heads the right column while an update waits ("Update ready", one line, Reload), built like the install card.
- **Settings → About:** "A new version is ready." with Reload, then the offline line ("Ready offline · 23.8 MB stored", or what's missing).
- **The Library's storage line** adds the offline copy's share where Chrome gives it: "… 25 MB used, 23.8 MB of it kept offline".
- **Neither is on the player.**

  ![Welcome with an update waiting](feat-m16-offline/round2/update-welcome.png)
  ![About with an update waiting](feat-m16-offline/round2/update-about.png)

  These were taken from the update test, in the state it checks. The test serves silent stand-in samples, hence 9.5 MB stored instead of ~24 MB.

  **Against the mockups:** the same placement, words and button. The Welcome card's line is in the install card's smaller text size (`--text-sm`), where the mockup had `--text-md`. On the phone it falls after Start practising, as mocked.

**The bench:**

- **Per sample:** the piano counts whether each came from the worker's cache (a header the worker sets on what it keeps) or the network.
- **In each run:**
  - `startUp.samplesFrom` and `startUp.serviceWorker` (`serving`, `bypassed` or `none`);
  - a "samples from the offline cache" flag when any came from it;
  - a samples-suite cell's own `samplesFrom`.
- **On the desktop:** `bench:render` blocks the worker unless `--sw`.
- **Elsewhere:** the first-frame, clock-pause, sample-measure and inventory scripts block it too.
- **On a device:** `?sw=off`.
- `docs/performance.md` says how.

**Tests and tools:**

- **Playwright** blocks service workers for every project (`serviceWorkers: 'block'`). The offline tests allow them, on a server of their own (`e2e/offlineServer.ts`, port 4190). That server switches builds mid-test, logs every request, can serve a stale file, a 500 or a cut-off body, and serves silent samples.
- **The `@offline` tag** is in the e2e-affected map and CLAUDE.md.

**Docs:**

- **Brief decision 33:** offline as built.
- **CLAUDE.md:** no service worker in tests; how to clear one by hand.
- **The roadmap's Device validation entry:** "Offline on an iPhone", the five gaps from question 3, if an iPhone becomes available.

### The tests

**Unit** (`src/core/offline/`, 13 tests, plus 3 for the storage line):

- the content hash (a known SHA-256, and one byte changed);
- the install plan (copy against fetch);
- which caches are deleted;
- each request's route;
- what makes a sample complete;
- the Ready offline text.

**E2e** (`e2e/offline.spec.ts`, `@offline`, 4 tests, about 15 s together):

1. **After one visit online:**
   - **Online first:** it opens, takes an upload, and reaches Ready offline.
   - **Then offline,** each a fresh page load:
     - the library, by deep link, lists all 45 bundled songs and the upload;
     - the upload plays with the full piano;
     - the root opens the bundled song, which plays with all 226 samples from the cache (`samplesFrom.network` 0);
     - every settings tab opens, their chunks never loaded online;
     - About says Ready offline.
2. **An update while a song plays (added 5).** A second build differs in its version string (so `index.html` and the chunks differ) and in one changed song, with its id in the manifest.
   - **The CDN still serves the old song:** the install fails, no update is offered, and only the running build's precache is left.
   - **Once it catches up:** the update installs and waits. The song is still playing on the same page (a marker set before the deploy survives), from the old build.
   - **What it fetched:**
     - the changed files only: `index.html`, the changed chunks, the changed song and the songs' manifest;
     - no unchanged file;
     - no sample.
   - **The line:** Welcome's card and About's line both appear.
   - **Reload:**
     - the page reloads into the new build, with About showing its version;
     - the old precache is gone;
     - the sample cache holds the same 226 entries, and no sample was fetched.
3. **A sample that fails** (HTTP 500) **and one cut off mid-body:**
   - with the worker serving the page, 224 of 226 are cached and those two aren't;
   - with the faults gone, the next load caches them: Ready offline.
4. **Safari's format:** Chrome with Safari's user agent caches 226 `.m4a` files and no `.ogg`.

**Shown to fail with the protection broken** (each broken, built, run, restored):

- **With the hash check skipped:** the update test fails (`failedInstalls` stays 0: a stale file got in).
- **With a 500 kept:** the sample test fails (1 missing instead of 2).
- **With the "keep only whole" check disabled,** the cut-off case still passed: Chrome fails the read of a body shorter than its `Content-Length` before that check runs. So the check is a second line, and the e2e test shows the first.

### Against "Done when"

| Item                                                                                                                                   | Status                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| **Desktop Chrome offline:** the root and deep links, the library, a bundled song and an upload with the full piano, every settings tab | **met in the e2e test** (`context.setOffline(true)`, fresh loads). By hand with DevTools offline: for you to try in round 3 |
| **The installed app on your phone, in airplane mode**                                                                                  | round 3                                                                                                                     |
| **An update while practising:** not interrupted, the line appears, Reload switches, old caches gone                                    | **met in the e2e test**, with a second build served locally. By hand: round 3                                               |
| **The offline e2e test** (production build, online once, offline, reload, plays; no sound)                                             | **met:** 4 tests, silent samples, Chrome muted                                                                              |
| **`npm run check`; notices if a dependency is added**                                                                                  | passes (below); no dependency added, so the notices are unchanged                                                           |

### Checks

- **`npm run check`:** passes. 1,670 unit tests, 16 of them new; 0 errors, 17 warnings (as on `main`; the 4 new ones in `offline.spec.ts` fixed).
- **`npm run test:e2e:affected`** (`@smoke @player @bench @library @bookmarks @stats @settings @colours @welcome @offline`): 223 of 224 passed on the final run, chromium and polish.
  - **The first run had 131 failures,** all one bug of mine: with service workers blocked, Playwright's `register()` resolves to `undefined` rather than throwing, and the store read `.waiting` on it. Guarded; the failures all passed on the rerun.
  - **The one left:** `@player the app menu: icons name themselves on hover`, a hover's opacity read mid-transition under load. It passed 5 of 5 on its own and touches nothing this branch changed. Named here as a flake.
- **The offline tests on their own:** 4 passed (14.5 s).
- **No sound:** silent samples throughout, and Chrome muted.

### Decisions not in the instructions

- **The dev server's kill-switch worker,** after the check above found the page-side cleanup alone couldn't work.
- **Update checks when an installed app comes back into view,** at most hourly. Without them, an app left open on a phone would never see a deploy.
- **Samples fetched before the first worker took the page are filled in from the browser's HTTP cache** once the full piano has loaded. They were asked for, so this isn't fetching what the browser didn't request.
- **The offline copy's share in the Library's storage line** comes from Chrome's `usageDetails.caches`; other browsers show the total only.
- **The bench counts samples by a response header the worker sets,** not by resource timing: exact, and the same in every browser.

### Known issues and open questions

- **Other tabs of the old version** (rare): Reload in one tab activates the new worker, which deletes the old precache. Another tab still on the old version would then fail to load a lazy chunk it hasn't used yet; reloading it fixes it.
- **A half-filled cache from a cut-off install** is deleted at the next install's start. The e2e tests cover the failure path, not a browser killed mid-install.
- **Not checkable here, recorded as gaps:** the iOS items from question 3, now under Device validation in the roadmap.

### Manual review checklist (round 2)

- [ ] **Offline on the desktop:**
  1. `npm run build && npm run preview`, open `http://localhost:4173/pianomeister-online/`.
  2. Let the full piano load; About says Ready offline.
  3. DevTools → Network → Offline; reload.
  4. Check the root, `#/library` and a song, each with the full piano, and every settings tab.
- [ ] **An update while playing:**
  1. Play a song.
  2. Change something, `npm run build` again, and wait (or reload once in another tab).
  3. The Welcome card and About's line appear, playback goes on, and Reload switches.
- [ ] **The phone (round 3):** the installed app in airplane mode.
- [ ] **The Welcome card and About's line** against the mockups.

## Round 3: device checks and close-out (2026-12-15)

Served on the LAN from a scratch server (not in the repo): build A is `a9dd9c3`, build B is the same commit as version `0.0.0-update-check` with one changed song (33 files differ). Every request is logged with the device's address, so the server side of each check is confirmed from the log.

### Desktop Chrome, offline (by hand: passed)

- **Matt:** after one online visit with the full piano, DevTools → Network → Offline: the root ✓, `#/library` with 45 songs ✓, a bundled song with the full piano ✓, an upload played ✓, every settings tab ✓, About "Ready offline" ✓.
- **The log:** the online visit fetched all 173 non-sample files (the 170 precached, `sw.js`, the manifest, the root) and all 226 `.ogg` samples. After it, no page, chunk, song or sample was requested. The only later requests were Chrome's own: `sw.js` update checks on navigation (5) and the installability check's three icons (9), which DevTools' Offline doesn't cover.

### Samples downloaded twice on a first visit (left for now; Matt, round 3)

- **What:** on each first visit the log shows more sample requests than samples: 330 and 409 for 226 files.
- **Why:** the page starts loading the piano before the worker controls it, so those fetches skip the worker. The worker's catch-up (`fill-samples`) then fetches each sample the cache misses.
- **Why it's cheap on the real site:** the catch-up calls `fetch(new Request(url))` with no options, so it uses the default cache mode. Only the precache install uses `cache: 'reload'` (`src/sw/serviceWorker.ts`). GitHub Pages sends samples with `Cache-Control: max-age=600` and an ETag, checked with `curl -I` on the deployed site. So a repeat within 10 minutes comes from Chrome's disk cache, and a later one is a 304. The LAN server sends `no-cache` and no ETag, so there the repeats were real downloads.
- **Follow-up:** a roadmap line (Other ideas, "Milestone 16 on the deployed site") to check it after the merge: in the Network panel, the repeats should show "(disk cache)".

### The installed app on the phone (moved to the deployed site, after the merge)

- **What happened:** with the Chrome flag "Insecure origins treated as secure" set for `http://192.168.2.30:4173`, the phone loaded the app and its worker. The log shows `sw.js`, the manifest and all 226 samples, with no errors. But Chrome offered only a shortcut, not Install.
- **Why:** the app is installable. On `localhost`, Chromium reports no installability or manifest errors, and the worker controls the page. Chrome won't install from an http origin that is only treated as secure by the flag.
- **Decided (Matt):** no USB forwarding. Part b runs on the phone against `https://mwmckenzie.github.io/pianomeister-online/` after the deploy: install, one online visit until About says Ready offline, then airplane mode, a cold start and the same checks. Anything that fails there becomes a `fix(m16)` PR. It's on the roadmap under Other ideas, "Milestone 16 on the deployed site".

### The update while practising, by hand (passed)

- **Served:** build B was switched in while a song played in desktop Chrome on build A.
- **The install:** Chrome found B at its next check, 4 s after the switch. The install fetched exactly the 32 files that differ between the builds, plus `sw.js`, and no samples. All were 200s; the file lists were compared.
- **Matt:**
  - the song kept playing ✓;
  - Settings → About showed the update line ✓;
  - Reload switched to version `0.0.0-update-check` ✓.
- **Welcome's card, not shown on the first try; not reproduced:**
  - **The repeat:** I served build A again as a new update and Matt clicked Update in DevTools. He then opened Home from the left rail before Reload, and the card showed ✓.
  - **In Chromium:** the card shows after an update from Home in the left rail and from `#/welcome`, at 1280, 1600 and 1920 wide.
  - **Why it isn't a bug in the card:** Welcome and About read the same flag (`offlineStore.updateReady`), and About showed the line.
  - **Likely cause:** Welcome was opened after Reload, or before the install had finished.

### Against "Done when" (at the merge)

| Item                                                                                                                                   | Status                                                                                                     |
| -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| **Desktop Chrome offline:** the root and deep links, the library, a bundled song and an upload with the full piano, every settings tab | **met:** the e2e test, and by hand (above); the log shows no app request while offline                     |
| **The installed app on your phone, in airplane mode**                                                                                  | **on the deployed site after the merge** (Matt's decision); any failure there is a `fix(m16)` PR           |
| **An update while practising:** not interrupted, the line appears, Reload switches, old caches gone                                    | **met:** the e2e test (old caches gone, samples kept), and by hand (above): only the changed files fetched |
| **The offline e2e test** (production build, online once, offline, reload, plays; no sound)                                             | **met:** 4 tests, silent samples, Chrome muted                                                             |
| **`npm run check`; notices if a dependency is added**                                                                                  | passes; no dependency added                                                                                |

### Checks

- **CI on `a9dd9c3`:** `check`, `counters` and `bench` passed, and the e2e shards passed 350 tests, none flaky. The app-menu hover test passed too.
- **This round** changes only docs. `npm run check` passes: 1,670 unit tests (224 files), 0 errors, 17 warnings (as in round 2).

### Manual review checklist (after the deploy)

- [x] **The phone, b** (passed, "After the deploy" below): install from `https://mwmckenzie.github.io/pianomeister-online/`, wait until About says Ready offline, then airplane mode with Wi-Fi off, swipe the app away, cold start, and check the root, the library, a bundled song and an upload with the full piano, every settings tab, and About.
- [x] **The double download** (measured instead, "After the deploy" below): in a fresh desktop profile on the deployed site, DevTools → Network: the repeated sample requests show "(disk cache)".
- [x] **Remove the Chrome flag on the phone** (done): `chrome://flags` → "Insecure origins treated as secure": clear the address and set it back to Default.

## After the deploy (2026-12-15)

### The first-visit sample download, measured on the live site: no double download

- **Why measured:** Matt's DevTools check was inconclusive, because the page's Network panel doesn't show the worker's own fetches.
- **The run:**
  - **Where:** `https://mwmckenzie.github.io/pianomeister-online/` at the merge commit `7ad5c5c`, live build `2fbf3f6f30b5232d`.
  - **The browser:** a fresh, muted headless Chromium profile with service workers allowed.
  - **The record:** CDP Network on the page, and on the service worker. The worker was auto-attached over a DevTools socket and paused at start until its Network was on, so none of its fetches were missed.
  - **When:** loaded until About's condition held (Ready offline after 9.2 s), plus 5 s for any catch-up still in flight.
  - **Script and data:** kept outside the repo.
- **The requests** (452 sample requests for 226 samples, all 200, none failed):

  | From                                                          | Requests | Over the network | From the HTTP cache |
  | ------------------------------------------------------------- | -------- | ---------------- | ------------------- |
  | The page, before the worker controlled it                     | 41       | 41               | 0                   |
  | The page, through the worker                                  | 185      | 0 (the worker's) | —                   |
  | The worker, for those 185                                     | 185      | 185              | 0                   |
  | The worker's catch-up, for the 41 the page fetched on its own | 41       | 0                | 41 (all 41)         |

- **Over the network:** each of the 226 samples once and none twice. **19,945,169 bytes (19.0 MiB)**: 4.2 MB from the page, 15.7 MB from the worker.
- **The repeats:** the 41 catch-up fetches are exactly the samples the page loaded before the worker took it, and all 41 came from the HTTP cache with no bytes on the network. Round 3's reading holds: the default cache mode and GitHub Pages' `max-age=600` with an ETag make the repeat free.
- **Verdict:** about 19 MB, so no `fix(m16)` PR.

### The installed app on the phone, offline (Matt, by hand: passed)

- **Where:** `https://mwmckenzie.github.io/pianomeister-online/`, installed on Matt's Android phone.
- **How:** one online visit, then airplane mode with Wi-Fi off and a cold start.
- **Passed:**
  - the library ✓;
  - a bundled song ✓;
  - an upload ✓;
  - every settings tab ✓;
  - About's Ready offline ✓.
- **Left open:** this closes the last "Done when" item; milestone 16's goal is met in a tab and as the installed app. One thing is still open: on the next deploy, does Welcome's "Update ready" card show while the new version waits? Round 3 missed it once and didn't reproduce it. It stays on the roadmap under "Milestone 16 on the deployed site".
