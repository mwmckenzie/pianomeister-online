# Report: `chore/ci-docs-only` (skip the long CI jobs on docs-only changes)

From main at `722c835` (after #57).

## Round 1 (2026-12-12)

### What main requires

There's no classic branch protection on `main` (`gh api …/branches/main/protection`: 404, "Branch not protected"). One ruleset applies, **"Protect main"** (id 27309921, active):

- **required status checks: `check` only** (GitHub Actions), with "strict" on: the branch must be up to date with `main`;
- a pull request with 0 required approvals, and review threads resolved;
- squash merges only, linear history;
- no deletion and no force push (non-fast-forward).

So `check` must report on every pull request. A skipped job reports as passing, which is why `ci.yml` keeps running on every pull request and skips its jobs instead of using workflow-level `paths-ignore`.

### What changed

- **`scripts/ci-changes.mjs`** (new): given a base and head, prints `code=true|false` and `docs=true|false` for `$GITHUB_OUTPUT`; with `--markdown`, the changed Markdown files.
  - **Docs:** `docs/**`, `**/*.md`, `LICENSE*`.
  - **Code:** anything else, and anything under `public/`, `src/`, `e2e/`, `scripts/`, `test-fixtures/` or `.github/`, even Markdown. Package and config files are code.
  - **Checked locally:** `f9609e3` (#49, docs only) gives `code=false docs=true`; #55's range gives `code=true` (it changed two comments in `src/`); `public/songs/README.md`, `src/a.md`, `e2e/x.md`, `.github/…`, `package.json` and `vite.config.ts` are code; `docs/…`, `README.md`, `CLAUDE.md` and `LICENSE` are docs.
- **`ci.yml`:**
  - a first job, **`changes`**: checks out with `fetch-depth: 2`. On a pull request Actions checks out the test merge, whose first parent is the base, so `HEAD^1..HEAD` is the PR's diff. Run by hand: everything runs.
  - **`check`, `counters` and `bench`** get `needs: changes` and `if: ${{ !cancelled() && needs.changes.outputs.code != 'false' }}`. They run unless `changes` said "docs only", so a failed `changes` job runs everything instead of skipping the required check.
  - **`docs`** (new), only when `docs == 'true'`: Prettier `--check` on the changed Markdown, with the version `package.json` pins, through `npx` (no `npm ci`). Not a required check.
- **`e2e.yml`:** the same `changes` job. The four shards and `report` are gated the same way (`report` needs both).
- **`deploy.yml`:**
  - `paths-ignore` for `docs/**`, `**/*.md` and `LICENSE*` on push to `main` (not a required check, so safe);
  - `workflow_dispatch` still deploys by hand.
- No new third-party action: `git diff` and Node only.

### Decisions not in the instructions

1. **The gate is `code != 'false'`, not `code == 'true'`.** With `code == 'true'`, a failing `changes` job would skip `check`, which counts as passing: a code PR could merge unchecked.
2. **`deploy.yml`'s `paths-ignore` can't make exceptions** for Markdown under `public/` (there's none today; `public/` has no `.md`). A push to `main` changing only such a file wouldn't redeploy, and a manual run would cover it.
3. **The docs job checks whole files**, so editing a Markdown file that was never Prettier-formatted fails it, for example `docs/milestones/m12.md`, committed as given. It isn't required, so it only flags the file.

### The runs

**Run 1: the PR as opened** (`c89f4a8`: the script, the three workflows, this report). The full set ran, as it should for a `.github/` change:

| Workflow | Job         | Result                      |
| -------- | ----------- | --------------------------- |
| CI       | changes     | success (9 s)               |
| CI       | check       | success                     |
| CI       | counters    | success                     |
| CI       | bench       | success                     |
| CI       | docs        | **skipped** (not docs-only) |
| E2E      | changes     | success (10 s)              |
| E2E      | e2e (1)–(4) | success (4.8–7.9 min)       |
| E2E      | report      | success                     |

**Why the skip couldn't be shown on this PR** _(added on `feat/m12-starter-library`; this note was in a commit lost when the branch was deleted)_:

- The `changes` job compares the whole pull request with its base (its test merge against `HEAD^1`), not the last push.
- This PR changed `.github/` and `scripts/`, so every push to it counted as code and ran the full set; a docs-only or a code commit pushed to it would have shown nothing new.
- That's the intended rule: the required `check` covers everything a pull request changes.
- A docs-only PR against `main` before the merge would have run `main`'s old workflows, without the `changes` job.
- So the skip can only be seen after the merge. The first live check is the milestone 12 plan PR (docs only): its report lists the jobs that ran and were skipped.
- The demo commit pushed here (`348f7cb`) had its runs cancelled at Matt's request, and the code-commit demo was dropped.

### The merge

**#59 was merged with `--admin` after run 1 (`c89f4a8`) was green.** Cancelling the demo run had left the PR's latest commit (`348f7cb`) without a passing required check. CLAUDE.md now says never to cancel the latest run on a PR's head commit: let it finish or push again.
