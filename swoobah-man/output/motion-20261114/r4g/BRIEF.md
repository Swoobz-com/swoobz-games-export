# BRIEF round 4g: the SOUND switch acts only on a real user event (Jev d-20261120T105906-29a845)

## 1. Context
Swoobah Man is a real-money canvas maze chase with a DOM HUD. Round 4 (impact + sound) lives in a scratch copy and passed its independent checks. The last check found one way left to build an AudioContext without a real gesture: the SOUND switch. This is the final repair of round 4. You own this change; make it and nothing else.

Short paths:
- CA (the only place you edit): `C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man/`. md5 (first 8) before you start: boardxl.html 071e13a0, js/xlsfx.js b29c973e, js/xlplay.js e29286d1, js/boardxl.js 6be08aa2, js/envworld.js c39f2377, js/xlmobile.js 33d6eafb, js/xlmath.js bfa9be3d, js/xlround.js 974f4c02, js/round.js b39ecb7b. If they differ, stop and report.
- OUT = `C:/Users/Erstr/swoobz-work/m4/`. Your folder: `OUT/r4g/` (this brief is in it).
- The finding with raw output: `OUT/verify-r4f/VERDICT-F.md`, section "F5b MAJOR", and `OUT/verify-r4f/logs/f5b.log`.

## 2. Task
- **G1 trusted events only.** Today `sfxFlip()` (`boardxl.html:585`) runs for any click on `#sfxbtn` (listener at `:594`) and for any `keydown` with key `n` (`:651`). A script-dispatched `keydown n` or a programmatic `#sfxbtn.click()` therefore reaches `S.toggle()` -> `unlock()` and builds an AudioContext. Required: `sfxFlip` takes the event and does nothing unless `e.isTrusted` is true. Pass the event at both call sites. A scripted event must change nothing: no toggle, no stored preference, no `aria-pressed` change, no context.
- **G2 no repeat.** Holding N must toggle once, not at the key-repeat rate (each on/off closes and rebuilds a context). In the N key path ignore events with `e.repeat`.
- Expected size: about three changed lines in `boardxl.html`. `js/xlsfx.js` stays as it is unless G1 cannot be met without it; if you touch it, say why.

## 3. Constraints
- Presentation only. Every file except `boardxl.html` stays byte-identical. No logic change, no visual change, no new strings on screen.
- A real click, a real tap, Enter or Space on the focused switch, and a real N press must behave exactly as now.
- Never edit a gate, no git commit, no push, no package installs. Do not touch the worktree `C:/Users/Erstr/swoobz-work/swoobah-env-world/` or the preview on port 5470 (PID 29232).
- Servers already running and yours to use read-only, do not kill them: `127.0.0.1:5494` serves CA (and `/old/` = the files before 4f), `127.0.0.1:5496` serves the round-3 build. Start none of your own.
- Probes: copy `OUT/verify-r4f/tools/` to `OUT/r4g/tools/` and run them from there, with `OUT/r4g/data/` and `OUT/r4g/logs/` created first, so the verifier's evidence in `verify-r4f` is not overwritten. Read a probe before you run it. Write nothing under `verify-r4f`.
- If a long shell command fails with "unexpected EOF", put it in a script file and run that. No sleep above 2 s.
- This is an event-handler guard, not visual UI work, so the UI skill set does not apply.
- No sub-agents. Budget: about 60k tokens. A check you could not run is NOT PROVEN, never PASS.

## 4. Expected output
- `OUT/r4g/before/boardxl.html` (the file before your edit), the edited `boardxl.html` in CA, `OUT/r4g/delta.diff` (`diff -u` old -> new).
- `OUT/r4g/BUILD-LOG.md`: the change as file:line before -> after, each check below with its real output quoted, new md5 + size of `boardxl.html`.

## 5. Verification criterion (run once each; the lead re-runs 1 and reads the diff)
1. `f5b.mjs`: on the new file a scripted `keydown n` and `#sfxbtn.click()` give `made 0`, and `on` does not change, with sound stored on and stored off, both pages. (The current file gives `made 1` and `made 2`: `verify-r4f/logs/f5b.log` is the failing control.)
2. `f5.mjs`: the scripted batch still gives `made 0`; a real key press, a real mouse click and a real phone tap still give exactly one running context each.
3. `f3.mjs`: 4 of 4 cells still read `spaceToggles true noRound true balSame true enter true n true`.
4. The `c` rows of `d1abc.mjs` (first gesture on the switch by click, key N and phone tap): `off[made 0]`, `on[made 1 running]`, `play[playStart, playDot]`.
5. G2: with a real key held (two `keydown` events, the second with `repeat` true), sound toggles once.
6. md5 of the eight other files equals section 1.

End your reply with: Gedaan / Checks 1-6 (PASS, FAIL or NOT PROVEN with the numbers) / Niet gelukt of onzeker / Nieuwe md5. Claims without quoted tool output count as not done.
