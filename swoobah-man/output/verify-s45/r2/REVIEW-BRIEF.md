# S45 SECOND-OPINION REVIEW BRIEF (2026-09-10; historical orchestrator attribution: claude-fable-5-1)

Folder: C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man  (git repo root is one level up; HEAD 7fc4b624, code HEAD = 9c565e80).
Scope = the SESSION 45 body of work: `git diff 9588e24f..HEAD -- boardxl.html js/boardxl.js js/xlplay.js _qa-lavabounce.mjs tools/s41/_probe-s44.mjs tools/s45/` (22 files, +2861/-134).
Read first: HANDOFF.md lines 181-251 (SESSION 45 CLOSE brief, incl. §1 verification order items 1-8) and output/verify-s45/VERDICT-S45.md (the previous verifier's verdict on the round-3 tree; v5 = 9c565e80 since addressed A and D but is UNVERIFIED).

## Your role
When this brief is reused, route this full primary review to `opus` per `~/.claude/agents/AGENTS.md` §1. Afterward, dispatch a separate `fable` targeted diff-only second opinion; the launcher owns native/fleet mapping and no automatic substitution is allowed.

Senior engineer review of correctness, robustness, missed edge cases, and simpler/more solid approaches. NOT style. NOT rewrites for taste.
Output = a RANKED list of concrete improvements. Each item MUST have:
  - id (A1, A2, ...), severity (blocking / high / medium / low)
  - file(s) + line(s)
  - what is wrong or fragile (with the evidence: quoted code, or a command you ran + its output)
  - the concrete change
  - expected gain (frame-time, correctness, pixel law, gate strength) and the risk
  - how it must be verified after the change (which gate / instrument / md5)
Also state explicitly, per HANDOFF §1 item 8: js/xlround.js and js/xlmath.js are untouched in this diff (verify with git diff --stat 9588e24f..HEAD -- js/xlround.js js/xlmath.js).

## Known items to rule on (do not just repeat them; confirm/refute with your own reading)
1. boardxl.html fix 1: rAF keeps running id, end-of-tick is the only decider. Is there any remaining path to 2 ticks/vsync (sync() cancel path, pinDrift, visibility change, round restart)?
2. js/boardxl.js path-light layer v5: >=0.5 px rebuild rule, one-step-ahead prediction, KNOWN DEFECT F = slicesLast+2 (should be +1), <=2 ms slice budget, ImageBitmap/OffscreenCanvas source kinds, B.driftLive hook, direct path when pinned, phone follow-cam direct.
3. js/xlplay.js candidate A: sub-rect band mapping under rotate/squash/flip, s41LavaRim twin, the 1-LSB seam and the flipped-left 5% rim seam.
4. js/xlplay.js display-cache levers a/b/c: half-res rims, one-shot queue <=3 ms/paint (S41_DISP_SHOT_BUDGET_MS, syncBuilds must stay 0), width buckets floor(ln cw / ln 1.07), LRU + census counters.
5. js/xlplay.js resident touch: 3 of 12 big sheets per paint, 1x1 destination-over under the opaque plate. Is it pixel-neutral in every path (what if the plate is not opaque at that pixel, DPR, flip)? Is the touched set complete?
6. Gates: _qa-lavabounce.mjs restated floors, _probe-s44.mjs H, _qa-blink K5 (was red on round-3 because of the layer; v5 takes the direct path when drift is not live).
7. tools/s45/histogram.mjs, cache-breakdown.mjs, _spike-hunt.mjs, _visual-diff.mjs: do they measure what they claim (per-distinct-ts grouping, throttle check, our-time wrap, 57 Hz cadence handling)?

## Hard rules
- READ-ONLY. Do not edit any file under js/, boardxl.html, gates, or tools. Do not commit. Do not touch git state (no checkout, no stash).
- NO TIMING RUNS (no histogram.mjs, no _spike-hunt, no _qa-xl-play): another verifier may run concurrently and timing needs a quiet machine. You MAY run cheap deterministic checks: `git diff`, `git show`, node syntax checks (`node --check`), `node tools/s45/_visual-diff.mjs` is ALLOWED only if you start your own server on port 5195 (`node serve.mjs 5195`) and kill it after; prefer static reading.
- If you start any process, kill it before you finish and say so.
- Pixel laws: s38 dump md5 must stay 3162599807729f39773c3412faac84f4; any proposed change must state whether it can move a pixel on s38.
- If reusing this brief, write the full primary report to a new `output/verify-s45/r2/OPUS-REVIEW-S45.md` and return the ranked list in your final message. Do not overwrite `ASTRA-REVIEW-S45.md`; it records the verifier that actually ran in 2026-09-10.
