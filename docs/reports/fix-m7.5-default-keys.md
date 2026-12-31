# Review report — `fix/m7.5-default-keys` (fix(m7.5): a default key for every command)

## 2026-12-24 — Round 1

### What was done

| Command                | Key       |
| ---------------------- | --------- |
| Loop on/off            | `R`       |
| Back to bookmark       | `U`       |
| Loop start −1 / +1 bar | `Z` / `X` |
| Loop end −1 / +1 bar   | `Q` / `W` |

- **Defaults give way, for every command** (`effectiveBindings`): a default key the user has put on another command it would conflict with isn't in effect. It's back when that key is free. Before, the command listed first won. Nothing stored is migrated.
- **The reason is shown** in Settings → Shortcuts and on the cheat sheet: "R is used by Metronome" (`takenDefaults` in core, `takenLabel` in the settings store).
- **Back to bookmark drops a loop nudge still waiting.** Pressed within 400 ms of a nudge, it could be undone when the nudge landed.
- **The Loop button's hint shows its key.**
- **Brief:** decisions 80, 88, 89 and 92.

### Decisions I made that weren't in the instructions

1. **The reason also shows after Replace.** Replace stores "no key" for the command it takes from, so its "—" isn't a default giving way, but it looks the same. A key simply removed with × gets no reason. After Replace, freeing the key doesn't bring the default back by itself; the reset icon does, as before.
2. **It also shows when only one of two defaults gave way:** Tempo up keeps `+` and says "= is used by Stop".
3. **The panel's "Back to ⟨name⟩" button has the same nudge fix** as `U`; both now run the same code.
4. **A stored key equal to the new default** is dropped when the settings are read, so it doesn't count as changed.

### Test and check results

- `npm run check`: passes; 1,794 unit tests in 246 files. `npm run build`: passes.
- Affected e2e (the tags `test:e2e:affected` picks, on the production build, chromium and polish, run as two parallel halves): 301 of 301 passed, no retries.
- **Can fail:** with the give-way rule and the nudge fix taken out, both new e2e tests and two of the new unit tests fail.
- Viewed: Settings → Shortcuts and the cheat sheet at 390 × 844, Settings also at 1440 × 900, with several defaults given way. The cheat sheet's 1440 shot was caught mid-transition.

### Known issues

- Save as bookmark within 400 ms of a loop nudge doesn't wait for the nudge, so it may save the loop as it was before. Found by reading the code, not tried; it was there before, and isn't changed here: a separate small fix, #76.
- `Z` / `X` aren't neighbours on QWERTZ, nor `Q` / `W` or `Z` / `X` on AZERTY: keys follow the letter (decision 87).

### Manual review checklist

- [ ] On the player: `R` turns the loop on and off; `Q` `W` move its end, `Z` `X` its start; `U` goes back.
- [ ] `W`, then `U` at once: the loop doesn't come back.
- [ ] Settings → Shortcuts: put `R` on Metronome (Replace). Loop on/off shows "—" and "R is used by Metronome", on the cheat sheet (`?`) too.
- [ ] Shortcuts you changed before this branch still do what they did.

### Pull request text

**Title:** fix(m7.5): a default key for every command; defaults give way to the user's own keys

**Description:**

> **Changes how defaults behave for every command.** A default key now gives way when the user has put that key on another command it would conflict with, and is back when the key is free. Before, the command listed first won, so a new default could take a key somebody chose. Stored shortcuts need no migration.
>
> - **Default keys for the six commands that had none:** Loop on/off `R`, Back to bookmark `U`, Loop start −1 / +1 bar `Z` / `X`, Loop end −1 / +1 bar `Q` / `W`. The Loop button's hint shows its key.
> - **A missing default says why,** in Settings → Shortcuts and on the cheat sheet: "R is used by Metronome". Also after Replace, and when one of two defaults gave way.
> - **A stored key equal to the default** no longer counts as changed.
> - **Back to bookmark** (`U` and the panel's button) drops a loop nudge still waiting, which could land after going back.
> - Brief decisions 80, 88, 89 and 92.
>
> **Not fixed:** saving a bookmark within 400 ms of a loop nudge can save the loop from before the nudge; check every command that reads or changes the loop while a nudge is waiting. A separate small fix for later: #76.
>
> Tests: every command has a default; the give-way rule across scopes; the six keys and a user's own `R` surviving, end to end.
>
> 🤖 Generated with [Claude Code](https://claude.com/claude-code)
