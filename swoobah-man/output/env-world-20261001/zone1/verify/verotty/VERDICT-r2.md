# VERDICT round 2: Zone 1 env-world, re-verification of the r2 frozen tree

Verifier: verotty, model claude-opus-5-5, 2026-10-02 04:00-04:23 UTC. Read and run only; nothing was edited. Paths below are relative to verotty/r2/ unless they say otherwise.

    VERIFY zone-1 env r2 (envworld.js 9309b9df, boardxl.html d561bc29, manifest 3c79f074) vs ACCEPTANCE.md AC1-AC11, round 2
      1. Acceptance  : PASS. All round-1 BLOCKER/MAJOR findings are closed and re-measured with my own tools. Art polish is partly improved, and the remaining items are MINOR.
      2. Regression  : PASS. The default URL hash equals my HEAD baseline (79d89410, 306/306 identical requests). The 1500-step trace is identical with env on and off, and the must-fail control diverges. Lanes: 0 px >2 L*.
      3. Security    : PASS. No new state reads, Math.random or wall clock. The new flowExclude assets fail closed.
      4. Performance : PASS (indicative). Same-page A/B delta: desktop +0.17 ms mean, phone -0.01 ms. Census unchanged (6.9 / 21.65 MiB). Env back pass 0.43-0.47 ms mean.
      FINDINGS: 0 BLOCKER, 0 MAJOR, 4 MINOR
      VERDICT: PASS (no BLOCKER, no MAJOR). The MISSING items listed below are not passed.
      NEXT: let artotty rule on the baked F-N1 fringe and the SN1 rim. Run a real-device check before shipping.

## md5 and servers

- r2 FROZEN-TREE-r2.md5: 118/118 OK before (04:00Z) and after (04:23Z).
- Protected files unchanged: xlplay 546b89d6, boardxl.js a22e946b, boardxl-map b1d51d8b.
- Own server: node serve.mjs 5460, PID 30496. Port was checked free first, and the served build was proven with curl md5: boardxl d561bc29, envworld 9309b9df, manifest 3c79f074. I killed my PID at the end and nothing else.
- The S45 QUIET-BOX marker was absent.

## Round-1 findings re-run with my own tools

| r1 finding | r2 result | Evidence |
|---|---|---|
| 1 BLOCKER: cobbles warped and torn by the flow | **CLOSED** | E.innerAlpha('P10') = 0 on all 1,431 sampled cobble-body pixels (S08 142, S10 386, S11 274, S12 333, S14 296); r1 had 147/386 on S10 at max 253 (ac5/innerAlpha-cobble-bodies.json). Cobble BODIES only (layer alpha, purple body pixels, eroded), 20 env times over 30 s at about 1.14 plate scale: 0 px >1 L* on all five with events off (max 0.4 L*). With events on, S12's body changes by up to 10.9 L* across all 830 of its px at once: that is the E1 warm flash (an additive spot centred at 2072,716) lighting the cobble, not displacement. S08 is 0 even with events on (ac5/body/, script in the run log). Rect-level changes with events off (S10 109 px, S14 48 px >3 L*) are the lava around the cobbles. With flow+events off, every rect is 0 (ac5/cobbles-*.json). Visual check: S10 at plate-ref and four times shows a still bank and no dragged sliver (ac5/S10-plateRef-then-all-*.png). |
| 2 MAJOR: manifest-404 half state | **CLOSED** | ac2/ac2-faults.json, 15 cases. Manifest 404, abort and 500 now go to the old board (failed = "HTTP 404" / "network error" / "500"). New cases also fail closed: flowExclude file 404 (S10.png) and garbage PNG (S14.png). Temporary mode appears only with ?envtemp=1. The control has 0 page errors and 0 console errors. |
| 3 MINOR: un-reduce pop | **CLOSED** | ac6/pin-*: drift pinned and env clock pinned at the same time T0. The reduced frame vs the first frame after un-reduce gives 0 px >12 levels in SN1, steam, FB, P03, P10 and S15 (max 9 on steam). The ramp then grows smoothly (T0+33/66/200). Entering reduced still snaps (1.8-5.7k px); the spec does not ask about that direction. A real-time version (ac6/rm-*) is confounded by the camera drift restarting, so the pinned test is the verdict. |
| 4 MINOR: F-N1 stem on lane | **CLOSED** | ac3/lane2-desktop-new.json (compositor screenshots, 605 env times over 36 s): 30/38,652 lane px >0.5 L*, 0 >2 L*, max 1.9 L* (r1: 8 px >2, max 3.1). Noise floor 0. Must-fail drift control: 6,844 px. |
| 5 MINOR: env clock paused in old mode | **CLOSED** | ac9/toggle-clock.txt: with real e keypresses, env minus play stays at a constant 173 ms through four toggles. __envSet works. The default page ignores e. |
| 6 MINOR art | **PARTLY CLOSED** | Bead row: sparks now launch staggered and peak at spread heights, so the apex reads as a loose cluster, not a row (look/E1-desktop-from10.4.png, from20.0.png). Stem kinks: gone; the stems bend smoothly from fixed roots and the caps stay rigid (art/sway-FN1-t6k-13k-x2.png, look/FN1-phone-new-15to22-2fps.png). SN1 rim: only slightly softer and still reads as an orange outline (art/SN1-r1-vs-r2-x3.png). F-N1 fringe: still there, see finding A. |
| 7 MINOR docs/dead code | **CLOSED** | FIXED_STONE_IDS and static-over are removed in the delta, and the flowExclude path replaces them. |

## Per-AC table (r2)

| AC | Verdict | Evidence |
|---|---|---|
| AC1 | PASS (desktop) | ac1/: base (HEAD 664c71f7 by interception) and test (d561bc29) both 79d894102ebdcd5b, repeatable, 306 identical sorted requests, 0 env requests, no script tag. Must-fail control ?env=new gives 881c9cc8. The phone hash is not provable (the untouched build is non-deterministic, r1). |
| AC2 | PASS | ac2/ac2-faults.json: 0 errors, and all 13 fault cases fail closed. |
| AC3 | PASS (gap: round settlement not observed) | ac3/play-trace.json: seeded, fixed dt, real keys; env off, env on and off again are identical over 1500 steps (46 cells, hunter seen, 35 dots). Walkability is equal. The must-fail control diverges on all 1500 steps. Lanes: 0 px >2 L*. grep: no state reads. |
| AC4 | PASS | drawFront is unchanged (steam, then sparks, unclipped). Sparks visible over lava in the E1 sheets. |
| AC5 | PASS | Cobbles are still (above). Flow, bubbles, E1 (dome, pop, staggered 3-6 sparks), stems bending under rigid caps and steam are all seen in the 1x videos. S15 bob was looked at only (MISSING measure). |
| AC6 | PASS | Pinned un-reduce test, above. |
| AC7 | PASS (indicative, non-quiet PC) | ac7/perf-ab.jsonl: desktop Δmean +0.17 ms (p95 +0.3), phone -0.01. Census 6.899 / 21.65 MiB, kept apart from s41. Back pass 0.43/0.47 ms mean, p95 1.1/1.2. Under screencast load, desktop new rAF mean was 7.84 vs old 5.84 ms (cap/*.log). |
| AC8 | PASS | grep envworld.js: nowMs is the only clock read (l.124, census timing); no Math.random; new consts are module-level (l.71-119). |
| AC9 | PASS | ac9/toggle-clock.txt. |
| AC10 | PASS (MINOR art note A) | The bank equals the plate on the cobble bodies. The ST2/ST3 repairs are unchanged from r1 (not discernible at game size). |
| AC11 | PASS (indicative; taste deferred to artotty) | cap/phone-new-1x.mp4 vs phone-old (1170x2532, 30.1 s real time) and cap/desktop-new-1x.mp4 vs desktop-old (1600x900, 30.0 s, matches wall clock 30.45 s): life visible within seconds while walking and standing, with quiet spots. |

## Findings (r2), ranked

A. **MINOR (art, asset): the orange fringe around the F-N1 caps and stems is baked into the layer PNGs.** The code change (glow scale 0.5 to 0.34, radius 0.7) does not remove it: with capGlow=0 the fringe is still there (art/FN1-glowOn-vs-glowOff-x2.png; FN1-cap2.png has 55 semi-alpha px around 211 opaque).
   - It reads as an emissive halo at phone size.
   - Fix: plateotty should tighten the cap and stem alpha edges, or artotty should accept the look as glow.

B. **MINOR (art, taste): SN1's hot rim still reads as an outline.** It is only slightly softer than in r1 (art/SN1-r1-vs-r2-x3.png). artotty to rule.

C. **MINOR (art): a band of still lava around the bank cobbles.** The flowExclude cut is 10 px dilated plus 3 px of feather, so the lava within about 10-13 plate px of the cobbles no longer flows. No seam or tear is visible (ac5/S10-plateRef-then-all-*.png). It is a deliberate consequence of the fix; artotty can judge whether it reads as dead lava at phone size.

D. **MINOR (spec gap): entering reduced motion snaps the flow, plants and SN1 to rest in one frame.** AC6 only covers switching back, which is now clean. Noted for completeness.

## Not verified (MISSING, not PASS)

- Round settlement with env on: no round settled in any run (phase stayed runup).
- A real phone and a 60 Hz display. All perf numbers are headless on a non-quiet PC.
- S15 bob/tilt/nudge amplitude and the event-flash L*: looked at only.
- Spark contrast in L* over the brightest vein: by eye only.
- AC1 phone pixel-hash equality, because the untouched build is non-deterministic on phone.
- I did not open or rely on the maker's own evidence files (cobble-check-*, fault-matrix, unreduce-check*, lane2-compositor-*, toggle9-clock, stills 08/09). Every claim above comes from my own runs.

## Artifacts

- Videos (real time, 1x): cap/desktop-new-1x.mp4, cap/desktop-old-1x.mp4, cap/phone-new-1x.mp4, cap/phone-old-1x.mp4, plus capture logs.
- Sheets: look/.
- Art stills: art/.
- Tools: ../tools/ (r1 harnesses plus vac2r2.cjs and vrm2.cjs).
