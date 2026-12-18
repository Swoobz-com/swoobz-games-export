# VERIFY-ENGINE-R2-fable - S45 r2 engine fixes, ROUND 2 (claude-fable-5-1, 2026-09-10, port 5198; 5199 for the drift NEW server)

Artifact: uncommitted working tree on HEAD 7fc4b624. md5 now: js/xlplay.js 18650781923c1e7ad875167239c99625 (round 1 was 1ad3f8a1...), js/boardxl.js 2794c9e5cc6b1e88540739c7e7005cb1 (UNCHANGED since round 1), boardxl.html 664c71f7c01baa3ae811117a88405097 (unchanged since round 1). node --check clean, CR count 0. Money modules: git diff --stat js/xlround.js js/xlmath.js package.json is EMPTY.
Did NOT read VERIFY-ENGINE-R2-astra.md. Did NOT run the histogram matrix, _qa-xl-play, _qa-blink, rim-flip or ghost-trace (not in the R2 brief; their round-1 results stand on an unchanged boardxl.js, but xlplay.js did change so they are NOT re-proven here).
HEAD reference for the drift run = git archive HEAD extracted to a temp folder fable-r2-head (no checkout touched); deleted after the run.

## 1. Exception path re-derived from the NEW diff (js/xlplay.js, working-tree line numbers)
- 5742 s41DispPaintDepth += 1; 5743-5745 at depth 1 reset deadline/attempted/paintMs; 5746 try { ... } 5787 finally { 5788 depth -= 1; 5789-5791 at depth 0 reset deadline + attempted }. The round-1 MAJOR (decrement outside finally) is CLOSED: any throw in touchResident/drawGhosts/drawRope/drawPlayer/drawHunter leaves depth 0 and deadline 0.
- 1808 early return if queue empty or s41DispDraining; 1813 draining = true; 1839-1845 finally { draining = false; slice accounting }. Draining guard is exception-safe.
- 1821 splice(q, 2) claims the pair BEFORE the build; 1824 attempted = true (per PAINT now, reset only at depth 1/0 in draw); 1825 s41DispBuildShot; 1826-1831 catch restores the exact pair with splice(q, 0, rec, d) and rethrows; 1832-1835 finally records build ms.
- 1851-1866 s41DispBuildShot: building -= 1 / built += 1 / oneShotSync += 1 moved to 1865, AFTER drawCopy + prove + exportSprite + copyLanded. A throw in s41DispDrawCopy (1852) therefore leaves the record counted as building exactly once and the pair back on the queue; the clean retry decrements once. No double decrement.
- Residual (MINOR, dev-only): 1797-1800 the ?shotsync=on control claims and builds outside the try; a throw there loses the pair and leaves building +1. Nothing in the game sets it.
- Residual (MINOR): a throw AFTER 1859 d.img = c (inside exportSprite/copyLanded) is restored and retried; the retry redraws + re-exports the same record; correct, one extra build.

## 2. Throw-once test (my own: output/verify-s45/r2/_fable-r2b-throwonce.mjs)
CanvasRenderingContext2D.prototype.drawImage patched to throw ONCE when the stack contains s41DispDrawCopy; viewport 1600 -> 1450 so one-shots queue at an uncached bucket. Census = __castS41().dispCache.
Live rAF page (the throw propagates through P.draw -> paint -> tick finally):
  before {"depth":0,"draining":false,"building":0,"queued":0,"built":170,"sync":0,"oneShotSync":44}
  atThrow {"depth":1,"draining":true,"building":11,"queued":10,"built":170}
  after 25 paints {"depth":0,"draining":false,"building":0,"queued":0,"built":203,"sync":0,"oneShotSync":77} pageerrors total 1 [fable throw-once inside s41DispDrawCopy]
Pinned + manual page (sync() paints; the throw surfaces in the puppeteer evaluate, 0 page errors):
  before {"depth":0,"draining":false,"building":0,"queued":0,"built":148,"sync":0,"oneShotSync":22}
  atThrow {"depth":1,"draining":true,"building":11,"queued":10,"built":148}
  afterThrow (setTimeout 0) {"depth":0,"draining":false,"building":11,"queued":11,"built":148}  <- pair restored, building NOT double-decremented, depth/draining released
  after 25 paints {"depth":0,"draining":false,"building":0,"queued":0,"built":159,"sync":0,"oneShotSync":33} pageerrors 0
Counter drift: built delta == oneShotSync delta in both runs (33 / 11); syncBuilds stays 0; building returns to 0. PASS.

## 3. Runs
- PORT_XL=5198 node tools/s41/_probe-s41.mjs dump s38 fable-r2b -> canvas 1568x746 idle-stable=true, pageerrors: 0; md5 output/live-s41/px-fable-r2b.bin = 3162599807729f39773c3412faac84f4 == px-HEAD.bin. LAW HOLDS.
- PORT_XL=5198 node tools/s41/_probe-s44.mjs -> GREEN - S44 engine evidence complete, pageerrors 0; H: built 148 -> 170 == 22 one-shot records, oneShotAsync 0, building 0; cache total 19.42 MB.
- node tools/s45/_probe-ticks.mjs s41 5198 -> perFrame 1 in all 12 seconds (callbacks == vsyncs 140-172/s), dots 5 -> 72.
- HEAD_PORT=5198 NEW_PORT=5199 CASTS=s38 node tools/s45/_visual-diff.mjs drift (HEAD_DIR = git-archive of HEAD; tree boardxl.js == NEW confirmed by the tool) ->
  steps drawn by blit 299 / direct 2, signed error on blit frames min -0.4756 max 0.4835 (|e| <= 0.5 px bound); 47 builds completed in 47 slices; direct-while-drift steps 2; uploadInFrame 0; bitmaps arrived 46; errAtSwap within +-0.2529; rebuild ms (1x) median 0.7 max 1.5; pageerrors 0.
  Direct rows: [0 ms, direct, -6.9057] and [50 ms, direct, -6.7606] = the documented startup skip (first two paints after driftLive true; boardxl.js 895 slopeKnown false on the first live frame). Direct steps EXCLUDING startup: 0 of 299 = 0.00 % (R2 bound 1 %). NB every build in this run took 1 slice, so the 2-slice/late-adopt residual seen in round 1 (1 step at 150 ms) was not exercised; the R2 bound covers it either way.
  Builder drift.json backed up (md5 53dfdcef9b65360212032662b9fc4025) and restored byte-identical; my copy = output/verify-s45/r2/_drift-fable-r2b.json.
- Ports 5198/5199 verified free before and after every run; my serve.mjs PID 42608 verified by CommandLine before taskkill.

## Axes
1. Acceptance  : PASS - R1 exception safety proven by the throw-once test (depth/draining/building/queued all 0 after 25 paints, both live and pinned); R2 restated item-3 criterion met: direct excl. startup 0/299 (<= 1 %), blit |e| max 0.4835 <= 0.5, uploadInFrame 0, direct frames are the direct path by construction (boardxl.js 912-931).
2. Regression  : PASS - s38 md5 3162599807729f39773c3412faac84f4 == law; _probe-s44 GREEN pageerrors 0; _probe-ticks s41 perFrame 1.00 x 12 s; drift pageerrors 0. Not re-run this round: _qa-blink / rim-flip / ghost-trace (boardxl.js unchanged since round 1 where they were GREEN; xlplay.js changed only in draw()/drain/buildShot counters).
3. Security    : PASS - no Math.random/eval/require/fetch/localStorage/new Function in the added lines; money modules and package.json untouched; ?shotsync=on read once, default false.
4. Performance : PASS (by construction, no histogram per brief) - one shared deadline per paint (attempted is per paint now, so the second ghost pass cannot add a second over-deadline build); drain finally-accounted; a throw leaves no stale depth so the drain never goes permanently silent (the round-1 silent-degradation path is closed).

## FINDINGS (ranked)
- [MINOR] js/xlplay.js:1797-1800 dev-only ?shotsync=on claims + builds outside the drain try/catch: a throw there loses the pair (building stays +1). Not reachable in the game. Fix if wanted: wrap in the same try { } catch { push back }.
- [MINOR] _probe-s41 dump writes output/live-s41/px-fable-r2b.{bin,json} (untracked, my evidence). _qa-blink outputs from round 1 still sit modified in the working tree (git checkout -- output/blink-s38 before commit unless a re-record is intended).
- [NOTE] The round-2 drift run built every layer in 1 slice; the 2-slice origin-step residual (round 1: 1 step) remains possible and is inside the restated 1 % bound.

VERDICT: PASS (0 BLOCKER, 0 MAJOR, 2 MINOR)
NEXT: orchestrator merges on astra agreement; then the full gate set on a quiet machine (_qa-blink, rim-flip, ghost-trace, play gate, histogram matrix) against the merged tree.
