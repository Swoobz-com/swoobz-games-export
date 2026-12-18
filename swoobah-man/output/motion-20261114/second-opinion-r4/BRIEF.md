# BRIEF diff-only second opinion on Swoobah Man round 4 (impact + sound)

## 1. Context
Swoobah Man is a real-money canvas maze chase (thief, ghosts, a warden that may strike for real or feint) with a DOM HUD. Round 4 adds impact effects (camera punch, cash-out hold and flare, warden light dim), twelve sound cue counters and a synthesised sound bank with a SOUND switch. The first pass (four independent verifier runs) is done. You are the second half of the dual check: you read the diff and say what the first pass rationalised past. You do not open the repo beyond the files named here, you do not run anything, you do not redesign.

## 2. What to read (all under `C:/Users/Erstr/swoobz-work/m4/`)
- The diff, complete, verified round-3 BASE to the round-4 copy CA: `second-opinion-r4/r4-full.diff` (548 lines: `boardxl.html` 9 hunks, `js/boardxl.js` 7, `js/envworld.js` 1, `js/xlplay.js` 16, new file `js/xlsfx.js`).
- First-pass verdicts: `verify-r4b/VERDICT-A.md` (integrity and canvas, before repair 4e), `verify-r4c/VERDICT-C.md` (logic and canvas after 4e), `verify-r4b/VERDICT-B.md` and `verify-r4d/VERDICT-D.md` (sound and HUD).
- You may open a file of the copy under test only to read context around a hunk: `C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man/`.

## 3. The acceptance criteria, quoted exactly as given to the makers
1. "Presentation only. `js/xlmath.js` (bfa9be3d), `js/xlround.js` (974f4c02), `js/round.js` (b39ecb7b) stay byte-identical. No new timer, random or wall clock feeding game state. No logic may read `cn`, `fx`, punch or sound state."
2. "RG-C5: sound functions keep zero parameters; nothing scales with stake, win, streak or session. No particles, no loss jingle."
3. "Integrity: a fake and a real warden approach stay indistinguishable until the reveal frame in every channel you touch."
4. "Weight: `?env=new` stays under 10,485,760 B on the wire."
5. Sound: no AudioContext before a user gesture, none while sound is off; a cue sounds on the frame the picture shows it; output peak at or below -6 dBFS.
6. Reduced motion: no camera punch and no cash-out hold.

## 4. Invariants of code the diff calls but does not show
- `impAfterUpdate()` (`js/xlplay.js:7778`) is called once per update at `js/xlplay.js:4892`, after every logic write of that frame. It writes only `imp.*`, `fx.dimPath`, `fx.dimLantern` and cue counters.
- `fx` is the paint-effects object: written by `js/xlplay.js`, read by paint code only (`js/boardxl.js:1026` path lights, `:1265` lanterns, `js/envworld.js:1987` cave lanterns).
- `cn` holds the twelve cue counters. Eight rise in `impAfterUpdate`; `commit`, `rope`, `power` and `dot` rise inline in logic handlers (`js/xlplay.js:4188` and three more). `cn.commit` is read at `js/xlplay.js:7764` and `:7770` to scope a punch to its round (presentation).
- `play.hunter` is the logic's warden object; the presentation only reads it. The logic knows a real catch about 38 frames before the reveal frame.
- `prefersReducedMotion()` (`js/boardxl.js:1194`) and `prefersReducedMotionXL()` already existed before round 4.
- `M.beforeDraw()` (`js/xlmobile.js`, unchanged) runs the phone camera follow before `B.draw`; `B.unpunch()` (`js/boardxl.js:267`) restores the un-punched view before it.

## 5. Already settled or already accepted: do not re-open, unless the diff contradicts it
- Logic frame hashes CA = BASE (part C: 246,038 of 248,564 frames; the rest is one phone round split by the harness start clock, 0 differences on re-run; must-fail control works).
- Fake = real in the data channels (punch, dim envelope, lantern factor, flare, cue counters) until the reveal frame; canvas pixels proven on the default page only.
- Known and going to the owner as open points, not round-4 defects: `fx.dimPath` has no guard like the lantern (seen only with manual stepping); flare, vignette and warden dim are not gated by reduced motion; sound is on by default; in a real catch the thief stops walking from the first approach frame while in a fake it keeps walking (`js/xlplay.js:4839`, already in BASE); gate `_qa-warden-shadow` is red on W1/W2/W4 in BASE as well; the test seams `__ctx` and `__punchAlways` ship.

## 6. Task
For each criterion in section 3: AGREE or DISAGREE with the first pass, with the hunk (file and diff line) that carries your reason. Look hardest for:
- any path by which presentation state (`cn`, `fx`, `imp`, punch, sound, `localStorage`, the AudioContext clock) can reach game state, a money value, or the timing of a logic update;
- any value in the new code that differs between a fake and a real approach before the reveal frame (including sound: which cue could fire in one and not the other);
- anything in `js/xlsfx.js` that takes its level, pitch, length or count from a game value;
- an AudioContext created or resumed outside a user gesture; a listener or timer that leaks;
- a hunk that the verdicts never mention.

## 7. Output
Reply only (you write no files): overall AGREE or DISAGREE; a table of the six criteria with AGREE / DISAGREE and the hunk reference; findings ranked BLOCKER / MAJOR / MINOR / INFO, each with file and line and one sentence on why the first pass missed it; and the hunks you could not judge from the diff alone.
