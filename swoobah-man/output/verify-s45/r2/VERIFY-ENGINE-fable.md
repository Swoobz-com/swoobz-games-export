# VERIFY-ENGINE-fable - S45 r2 engine fixes (claude-fable-5-1, 2026-09-10, port 5198)

Artifact: uncommitted git diff on js/xlplay.js (items 1, 4, 10, 12) + js/boardxl.js (items 3, 5) on repo HEAD 7fc4b624.
Working-tree md5: js/boardxl.js 2794c9e5cc6b1e88540739c7e7005cb1 / js/xlplay.js 1ad3f8a1def9bfa51ee7dfaa953e7f21 / boardxl.html 664c71f7c01baa3ae811117a88405097.
node --check clean on both; CR count 0 in both (LF law kept). git diff --stat -- js/xlround.js js/xlmath.js is empty (money untouched).
Did NOT read VERIFY-ENGINE-astra.md. Did NOT run the histogram matrix or _qa-xl-play (per brief).

## Runs (all on my own serve.mjs 5198, one at a time; PID 13704 verified by CommandLine "node.exe serve.mjs 5198" before kill; port free after)
1. PORT_XL=5198 node tools/s41/_probe-s41.mjs dump s38 fable-r2 -> "canvas 1568x746 idle-stable=true", "pageerrors: 0"; md5sum output/live-s41/px-fable-r2.bin = 3162599807729f39773c3412faac84f4 (= px-HEAD.bin). PIXEL LAW HOLDS.
2. node _qa-blink.mjs -> "5 ok - 0 failed" (K5: "identical at the same clock: true - differs 60 ms later: true"). NB this gate rewrites tracked output/blink-s38/*.png + REPORT.json; they now carry MY run.
3. PORT_XL=5198 node tools/s41/_probe-s44.mjs -> "GREEN - S44 engine evidence complete - pageerrors 0"; H: "built 148 -> 170 == 22 one-shot records appeared, oneShotAsync 0, building 0"; cache total 19.42 MB.
4. PORT_XL=5198 node tools/s41/_probe-rim-flip.mjs -> "GREEN - the rim lands on the lava-facing screen side in every facing - pageerrors 0".
5. node _qa-ghost-trace.mjs -> "6/6  GREEN".
6. node tools/s45/_probe-ticks.mjs s41 5198 -> perFrame 1 in all 12 seconds (callbacks == vsyncs, 167-185/s), dots 6 -> 57.
7. NEW_DIR=<working tree> CASTS=s38 node tools/s45/_visual-diff.mjs drift (HEAD_DIR = scratchpad/head; ports 5190/5191 free before and after) ->
   "steps drawn by blit 298 / direct 3, signed error on blit frames min -0.4756 max 0.4835 (|e| <= 0.5 px bound)";
   "47 builds completed in 48 slices (per build: [1,2,1,...])", "direct-while-drift steps 3", errAtSwap |max| 0.3943 (45 of 46 within +-0.253);
   uploadInFrame 0, bitmaps arrived 46, rebuild ms (1x) median 0.8 max 2.3; pageerrors 0.
   Direct steps in MY run (sweep rows [t, scale, lagBefore, lagAfter, builds, vx, vy, drew, err]):
   [0, .., 0,116,0,direct,-6.909], [50, .., 1,116,0,direct,-6.7639], [150, 0.48583, 0.1051, 0.1051, 2, 115, 0, direct, -0.1051] (an origin step 116->115 while the second build had not yet adopted; step 200 blits at -0.1054).
   The builder drift.json (md5 53dfdcef9b65360212032662b9fc4025) was backed up and restored byte-identical after my run; my copy is output/verify-s45/r2/_drift-fable.json.
8. My own probe output/verify-s45/r2/_fable-oneshot-probe.mjs (viewport stepped 1600->1100 so one-shots queue at new buckets):
   [shotsync=on] before {built:170, sync:44} after {built:290, building:0, queued:0, sync:110, oneShotSync:110} pageerrors 0 -> the must-fail control is REAL (syncBuilds rises).
   [default, pinned: __setManual(true) + pinDrift(0) => sync() paints synchronously] before {built:148, sync:0} after {built:268, building:0, queued:0, sync:0, oneShotSync:88, sliceMax:4.3, buildMax:2.9} pageerrors 0 -> the Astra-A1 re-entrant scenario no longer recurses (no RangeError, building 0, queue drained).
   [default, live] after {built:290, building:0, queued:0, sync:0, sliceMax:3.6, buildMax:1.7} pageerrors 0.

## Mechanisms re-derived from the diff
xlplay.js (items 1, 4, 10, 12):
- 1819 s41DispShotQueue.splice(q, 2) BEFORE 1821 s41DispBuildShot(rec, d); 1826 unproved pair pushed at the tail; 1810 left = length/2 + 1816 left -= 1 bounds one pass to the initial pairs so a requeued tail is never retried in the same pass. Claim-before-build: confirmed.
- 1806 early return when the queue is empty or s41DispDraining is set; 1811 set / 1829 finally release. Re-entrancy guard: confirmed, exception-safe.
- 1852 s41DispCopyLanded(rec, d, c, false) and 1961 repaint-gated needsPaint; the loop path 2006 passes true; exportSprite 3859 onload still calls needsPaint. No synchronous repaint from a one-shot completion: confirmed. Rim of a one-shot: 1958 s41RimSprite(c) runs its build synchronously at 4012 because a canvas has no decode - PRE-EXISTING, same in HEAD, now charged to the deadline; not a finding.
- 1808/1809/1814 one deadline per paint, set on first pass, honoured by the second; 5730 reset at paint depth 1, 5740/5774 reset at depth 0; 1823 attempts += 1 on every build so the first-build-always-runs overrun is per PASS (worst case two overruns per paint: measured sliceMax 4.3 ms vs the 3 ms budget). Confirmed.
- 1841 syncBuilds increments when s41DispInBlit or s41DispPaintDepth > 1; 1795-1798 ?shotsync=on builds inside the s41Display blit guard (2054-2056). Must-fail: confirmed by run 8.
- s38 path: every new line is under s41() (5719) or is a counter (5729/5773 depth) read by nothing on s38; s38 md5 unchanged (run 1).
boardxl.js (items 3, 5):
- 819 F = paintsLast[lightsSrc], 881 paintsLast[src] = frame - b.startFrame (measured, init 2 at 774); 822 scaleB = sC + dir * 0.5 * LAG/Pmax (centred). Confirmed; my errAtSwap sits at +-0.25 as the centring predicts.
- 862-866 bitmap promise: a superseded build closes its bitmap and returns; otherwise stages b.source/adoptAtFrame = frame + 1; 902 adopts at the next paint top for every kind. No leaked bitmap: confirmed.
- 878-880 adopt: previous old closed, old = cur only for bitmap/offbitmap, cur.held=false; 912 slot = cur if it holds, else old if it holds, else null; 920 old closed on the first hold of cur; 916-918 errAtSwap at first blit. Bounded to ONE retained ImageBitmap; canvas kinds unchanged (2-surface pool 800/809). Confirmed.
- 849 k mod 8 === 0 = every 4 lights (k counts pairs); 840 first-slice t0 = startAt so surfaceMs (826-827) is charged. Confirmed.
- 745-752 driftLive(false) resets lastScale/ds; 895 slopeKnown gates the start decision on the first live frame (no build from a fake ds jump). Confirmed.
- 692 lightsSrc fixed at load, so old.src.close() is always an ImageBitmap: no close() on a pool canvas.

## Ruling on the 4 direct steps (brief item 3)
- 0 ms and 50 ms: the documented startup skip (895 slopeKnown false on the first live frame -> no build; the first build starts on frame 2 and its bitmap adopts on frame 3). ACCEPTABLE, by construction, HEAD pixels. The harness should score directWhileDrift from step 2 onward, or the criterion should say "0 after the two reset frames".
- 8000 / 8100 ms (builder) and 150 ms (mine): the SAME mechanism, not a two-slice special case. F is a lagging measurement of a latency that varies 1..2 paints (a 2-slice build, or a createImageBitmap that resolves after the next paint), and the integer ORIGIN prediction (823 originFor(sC)) has zero tolerance, so whenever F is one paint off across an origin rounding step the fresh slot vx/vy mismatches for exactly one frame and old cannot help (its origin is the previous integer). The builder sweep shows it: step 160 direct with cur still the old slot (err -0.6108 = the 2-slice build adopting one paint late, paintsLast -> 2), step 162 direct with the NEW slot err 0.3924 (scale holds) but vy predicted for step 163 (view.y 0 -> 1 at step 163). Verdict: a real residual, NOT a wrong pixel, 0.3-0.7 % of drift frames at +1-2 ms each -> below any P95 lever. I rule it an ACCEPTED COST provided the acceptance criterion is restated (e.g. directWhileDrift <= 1 % of steps after step 2, |errAtSwap| <= 0.5, pageerrors 0). As WRITTEN in AGREED-LIST item 3 ("directWhileDrift 0") the criterion is NOT met, so I cannot PASS acceptance on the written spec; the orchestrator (or Tim) must restate it or ask for a third slot / dual-origin build, which I do not recommend now.

## Axes
1. Acceptance  : FAIL - items 1, 4, 5, 10, 12 land as specified and are proven (runs 1, 3, 8); item 3 lands but misses its written target "directWhileDrift 0" (3 in my run, 4 in the builder run; 2 startup + 1-2 origin-step residual). Restate the criterion or the item stays open.
2. Regression  : PASS - s38 md5 3162599807729f39773c3412faac84f4; _qa-blink "5 ok - 0 failed"; _probe-s44 "GREEN ... pageerrors 0"; _probe-rim-flip GREEN; _qa-ghost-trace "6/6 GREEN"; _probe-ticks s41 perFrame 1 x 12 s; drift |e| <= 0.4835 on 298 blit frames, pageerrors 0.
3. Security    : PASS - no Math.random/eval/require/fetch in the diff (grep), money modules untouched (empty diff-stat), no new dependency, ?shotsync=on read once at 1320, default false, nothing in the game sets it.
4. Performance : PASS (by construction; no histogram run per brief) - one-shot drain bounded to one 3 ms deadline per paint plus at most one overrun per pass (measured 4.3 ms max under pinned sync paints, 3.6 ms live); light slice budget checked every 4 lights with the surface cost charged; one retained ImageBitmap max.

## FINDINGS (ranked)
- [MAJOR] AGREED-LIST item 3 vs js/boardxl.js:895-908 + 823 - the "directWhileDrift 0" target is unreachable with a measured F and an integer origin (see ruling); the running code is correct and pixel-safe. FIX: restate the criterion (startup frames excluded, <= 1 % residual) in AGREED-LIST/HANDOFF and have _visual-diff report directAfterStep2 separately; do NOT add a third slot now.
- [MAJOR] js/xlplay.js:5728-5775 draw() - s41DispPaintDepth += 1 at 5729 with the decrement at 5739/5773 NOT in a finally: one exception anywhere in draw() (which the fix-2 tick() try/finally now survives) leaves depth >= 1 forever, so every later one-shot build counts as a syncBuild (false must-fail) and, because the deadline is only reset at depth 1 / depth 0, s41DispShotDeadline stays stale-positive and 1809 returns 0 on every paint: one-shots never drain again for the life of the page (silent perf degradation, s41 only; s38 unaffected). FIX: wrap the draw() body in try { ... } finally { depth -= 1; if (depth === 0) deadline = 0; } (pixel-neutral). Not reproduced live (no throw path found), rated on blast radius x silence.
- [MINOR] js/xlplay.js:1814 attempts > 0 restarts per pass, so the second drawGhosts pass may add one more build after the deadline (measured 4.3 ms vs 3 ms budget). FIX if wanted: carry attempts in the paint-scoped state like the deadline.
- [MINOR] _qa-blink.mjs rewrites tracked output/blink-s38/* on every run; the builder run and mine both sit in the working tree. Housekeeping: git checkout -- output/blink-s38 before commit unless a re-record is intended.
- [NOTE] one-shot rim bake (1958 -> 4012 build synchronous on a canvas) is pre-existing HEAD cost now inside the deadline; not a regression.

VERDICT: FAIL (blockers: none; 2 MAJOR - item-3 criterion not met as written; draw() depth/deadline not exception-safe)
NEXT: orchestrator restates the item-3 acceptance (startup excluded, <= 1 % residual) and sol adds the try/finally around draw(); then a fresh verify of those two lines only (s38 md5 + _probe-s44 + _fable-oneshot-probe.mjs) before merge.
