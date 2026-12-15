# Milestone 17: MIDI input

## Round 1: the plan (2026-12-15, approved)

**Done:** the plan, `docs/milestones/m17-plan.md`, with mockups in `docs/design/m17/` and answers to the plan questions. No app code has changed.

The first session crashed about a minute into this round. The only file at risk was the uncommitted spec, which is now committed. The research was redone.

### What changed

- `docs/milestones/m17.md`: Matt's keyboard (Kawai NV10S, local echo off by default), and round 4's steps on the LG Gram over the LAN preview.
- `docs/milestones/m17-plan.md`, `docs/design/m17/` and this report: new.

### Findings

- **Timing:** `getOutputTimestamp()` already includes the output latency. Subtracting it again would shift every note by about 40 ms.
- **The border:** bloom washes it out on lit keys on five looks. Drawn over the finished frame, it reads on all 14.
- **About shows only the version,** so round 4 couldn't tell which build the Gram runs. The plan adds the commit.

### Decisions not in the instructions

- "Done when" now says the checks run on the Gram, not on Matt's PC.
- The mockups were built in a scratch copy of the app, not on this branch.

### Checks

- `npm run check`, the build and the e2e tests weren't run on this branch: only documents and images changed. The scratch copy type-checked and built.
- The screenshots are from desktop Chromium; the phone and tablet ones are emulated.

### Not checked yet

- Anything with a real MIDI device, and Web MIDI on the Gram with the flag.
- The border on software WebGL, and its cost per frame.
- Timing figures on any machine but this PC.

### For Matt to review

- [ ] Decisions A to G at the top of the plan.
- [ ] The border on every look (`looks-cyan.jpg`) and on a phone.
- [ ] You play on desktop, tablet and phone.
- [ ] The MIDI tab's sections and wording.
- [ ] Round 4's steps in the spec.
