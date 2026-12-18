# FABLE CHECK OF ASTRA-REVIEW-S45 (claude-fable-5-1, 2026-09-10, round 2)

Tree: repo HEAD 7fc4b624, code HEAD 9c565e80. md5 js/boardxl.js 8db2cc3d0b28121761db3cc8e50d3f6d, js/xlplay.js 53b211af7e2e47a8a53f323d8ec63ac4, boardxl.html bbb2bf05bc99a8759dbe42f1ef1d11a2, _qa-lavabounce.mjs 7046873e5048b5e6397ca8f98a38ff16. git diff --stat HEAD on js/ boardxl.html _qa-lavabounce.mjs tools/ is empty. node --check clean on xlplay.js, boardxl.js, histogram.mjs, _spike-hunt.mjs, _visual-diff.mjs, cache-breakdown.mjs, _qa-lavabounce.mjs. Astra's "_probe-s44.mjs" lives at tools/s41/_probe-s44.mjs (not the root).

Method: READ-ONLY, static only. Every ruling cites the lines I read. Astra's reproduction NUMBERS (nested 13, swapErrorPx -0.59, 3.2 ms, 54/66 MB, 16.7 vs 33.4) were NOT re-run; I re-derived the MECHANISMS from source and say where the numbers cannot follow from it.

## Per-item rulings

### A1 (Astra BLOCKER) - re-entrant one-shot drain. Ruling: REAL. Fix: accepted, MODIFIED.
Chain, re-derived:
- js/xlplay.js:1794 `var done = s41DispBuildShot(rec, d);` then :1797 `if (done) { s41DispShotQueue.splice(q, 2); n += 1; }` - the entry is removed AFTER the build returns.
- :1817 `s41DispCopyLanded(rec, d, c);` -> :1925 `if (needsPaint) needsPaint();` (synchronous).
- boardxl.html:435 `P.init({ paint: function () { sync(); } });` -> :299-305 sync(): `if (live()) { ...return; } if (raf) cancelAnimationFrame(raf); raf = 0; ... paint();` - when live() is false the paint is SYNCHRONOUS.
- paint() :268 `if (showMarks) P.draw(ctx);` -> js/xlplay.js:5702 drawGhosts(ctx, 'idle') -> housekeeping :5681-5685 `if (s41DispShotQueue.length) s41DispDrainShots(S41_DISP_SHOT_BUDGET_MS);` -> the same entry is still at index q with d.ready true -> built again. No re-entrancy guard exists (grep inDraw|painting|reentr over xlplay.js + boardxl.html: nothing).
- Counter drift confirmed: :1815 `s41DispBuilding -= 1; s41DispBuilt += 1;` runs once per nested level while :1836 incremented once.
Where I disagree with Astra: from the source the recursion has NO terminator - every nested drain starts with n = 0 (:1787) so :1789 `if (n > 0 && ...) break;` never fires on first entry, and d.ready stays true. In a real browser the outcome is a RangeError (stack overflow) unwinding through drawGhosts (skipping ctx.restore() at :5686), not a clean "13 nested paints". Astra's 13 is a property of its harness, not of the code. When the outermost frame is tick() this also triggers Fable-A1 (frozen loop, see Rulings). Reachability needs: s41 cast, lever b on (default: :1530 `if (s41LeversArg === null) return true;`), a loop shown at a new bucket (:1748), and a drain while live() is false (manual + pinned, e.g. _qa-lavabounce.mjs:224 `__setManual(true); window.pinDrift(0)`; _qa-blink.mjs:78). VERDICT-S45 ran those green on the identical xlplay.js, so either the combination did not arise in those runs or it was masked - I cannot tell statically; the defect is real either way.
Fix as modified: (1) in s41DispDrainShots splice/claim the entry BEFORE calling s41DispBuildShot (re-insert at q if the build returns false), (2) an s41DispDraining flag that makes a nested s41DispDrainShots return 0, (3) in s41DispCopyLanded request the paint via the existing async path (the exportSprite onload already calls needsPaint at :3821, so the synchronous :1925 call is redundant for the one-shot case). s38 pixel law: this code is behind s41() (:5681) - unreachable on s38.

### A2 (Astra MAJOR) - histogram gate contract. Ruling: REAL. Fix: accepted as written.
- tools/s45/histogram.mjs:377 `passVsyncOneVsyncJitter: vsyncStats.p95 <= 17.5, pass: vsyncStats.p95 <= 17.5` while :45 `GATE_MS = 16.7`.
- :422 verdict = PASS at <= GATE_MS, PASS* at <= 17.5, else FAIL; :430 prints "every valid run has P95 <= 16.7 ms" whenever anyFail is false - a PASS* table gets the 16.7 sentence. Confirmed.
- :419 "not run" rows set neither anyFail nor anyInvalid. Confirmed.
- :381 `result.valid = c.rate === 1 ? true : result.throttleCheck.ratio >= 2.5;` - throttleCheckAfter (:328), result.errors (:266 pageerror push), collectorDropped (:363) are recorded, not used. Confirmed.
- :339 `if (d > PAUSE_MS) { pauses.push(...); continue; }` and :351 `if (dv <= PAUSE_MS)` drop gaps over 250 ms from both P95s. Confirmed. Same finding as FABLE-REVIEW A3.

### A3 (Astra MAJOR) - server-ownership by basename, _visual-diff defaults. Ruling: REAL (modified fix).
- histogram.mjs:90-93 `const folder = GAME...split('/').pop(); ... const ours = /serve\.mjs/.test(cl) && cl.toLowerCase().includes(folder);` - matches any serve.mjs whose command line contains "swoobah-man" anywhere. _spike-hunt.mjs:59-62 identical.
- Worse than Astra states: histogram.mjs:97 spawns `['serve.mjs', String(PORT)]` with cwd GAME - the command line is "node serve.mjs 5188", no folder in it, so the OWN leaked histogram server would be refused (:95 throw), not recognised. _spike-hunt.mjs:65 spawns the absolute path and says why in its comment.
- _visual-diff.mjs:27 hard-coded SCR scratchpad path as the default HEAD_DIR/NEW_DIR; :382 prints "(must equal NEW)" with no comparison; :30 PORTS = { head: 5190, new: 5191 } fixed. Confirmed. histogram.mjs:41 PORT IS env-overridable (PORT_XL), so "fixed ports" holds only for _visual-diff.
Fix: spawn with the absolute serve.mjs path and match the normalised absolute GAME path; assert the md5 in _visual-diff. Hygiene-law item, low blast, cheap.

### A4 (Astra MAJOR) - F prediction, adopt discards old, slice granularity. Ruling: REAL for prediction + slice/alloc; RISKY for "keep old source until replacement holds" on the canvas kinds.
- js/boardxl.js:803 `var F = lightLayer.slicesLast + 2;` and :878 same. Confirmed at both sites.
- Correct F, re-derived (Astra and the HANDOFF "+1" are both wrong; FABLE-REVIEW A2 is right): the start decision :877-882 and the first slice :885 run in the SAME paint N; with slicesLast = k the last slice is paint N+k-1; bitmap kind: :842 `createImageBitmap(b.cv).then(adopt)` resolves between paints, first blit at N+k; canvas kinds: :844/846 `adoptAtFrame = lightLayer.frame + 1` = N+k, adopted at :875 BEFORE the :886 slotHolds test in that same paint, first blit at N+k too. Paints-to-first-blit = k = slicesLast for every kind; +2 overshoots by two ds steps, +1 still by one. Side note: :859 `errAtSwap.push(lanePmax * (view.scale - b.rec.scaleB))` is read at adopt time, i.e. against the PREVIOUS paint's view.scale for the bitmap kind - it under-reports the error at the actual first blit by one ds.
- adopt() :853-855: `var old = lightLayer.cur; if (old && old.src && old.src.close && ...) old.src.close(); lightLayer.cur = {...}` - unconditional, no slotHolds check. Confirmed. The replacement's fitness is only tested afterwards at :886. Mechanism real; Astra's -0.59/-0.60 not re-derived.
- RISK of the proposed "keep old until new holds": buildSurface() :784 `want = (canvas|offscreen) ? 2 : 1` and :792-793 picks the surface that is not lightLayer.cur.src. With THREE live surfaces (old cur, new pending-but-not-holding, next build) the pool of 2 hands the next build the pending one, so the pending source is drawn over while it may still be adopted. Safe for bitmap/offbitmap (ImageBitmaps, closed on discard); for canvas/offscreen grow the pool to 3 or restrict the change to the bitmap kinds. Pixel law: :867 requires driftIsLive and boardxl.html:304 sets driftLive(false) on every still paint, so the pinned s38 dump md5 cannot move whatever is done here.
- Slice check: :828 `k += 2;` :829 `if ((k & 15) === 0)` = every 8 LIGHTS (k indexes pairs). Astra right, FABLE-REVIEW's "every 16 lights" wrong. buildSurface (full-canvas clearRect :795 or resize :794) runs in startBuild :808, outside the sliceMs timer that starts at :820. Confirmed.
- "reset after discontinuities" = FABLE-REVIEW A7 (:870 `ds = lastScale ? view.scale - lastScale : 0` only inside the live branch). Agreed, same item.

### A5 (Astra MAJOR) - one-shot budget per drain / failed attempts uncharged / H lacks syncBuilds===0. Ruling: budget parts REAL; the H part UNNECESSARY.
- The housekeeping :5678-5685 sits inside drawGhosts(ctx, layer), and draw() calls it twice per paint: :5702 drawGhosts(ctx, 'idle') and :5720 drawGhosts(ctx, 'strike') (also twice under layersOff, :5697-5698). So s41DispDrainShots(3) and s41DispDrain(6) each run twice a paint: up to 6 ms plus the "first build always runs" overrun (:1789 `n > 0 &&`). Confirmed.
- :1797 `n += 1` only when done; an unproved build (:1809-1811 retry path) leaves n = 0 so the deadline never applies across consecutive failed attempts. Confirmed.
- tools/s41/_probe-s44.mjs H predicate (`census2.built - census.built === lazyBuilt && census2.building === 0 && census2.oneShotAsync === 0 && keysSame`) has no syncBuilds term - true. BUT adding it proves nothing: s41DispInBlit is true only at js/xlplay.js:2018-2020 around s41Display(rec, s); s41Display reaches s41DispQueueShot/s41DispStart(..., true) which returns at :1837 `if (queued) return d;` and never s41DispBuildShot; the only caller of s41DispBuildShot is s41DispDrainShots (:1794) from the housekeeping. :1807 `if (s41DispInBlit) s41DispSyncBuilds += 1;` is unreachable, so the counter is 0 by construction (FABLE-REVIEW A5). A vacuous assertion in H is a false sense of proof; a must-fail control (?levers=bsync) is the honest version.

### A6 (Astra MAJOR) - LB4 guards widened, words unchanged. Ruling: REAL. Fix: accepted (the "name it honestly / get Tim's acceptance" branch; restoring the guards is a Tim call).
- _qa-lavabounce.mjs:164 `const LB4_B_GUARD = -0.5, LB4_HUE_GUARD = -3.0;   // S45: were 0.0 / -0.5`. :451-453 assertion text "its warmth does not reverse (b* >= -0.5, a guard) and its hue does not turn away from the ember (>= -3 deg, a guard)" - a negative bound contradicts "does not reverse". :145-152 header labels it "A FINDING, NOT A FLOOR" honestly. Same finding as FABLE-REVIEW A4. Lever (a) is Tim's ruling #5 (HANDOFF:184 "unseen by him"), so leaving s41 red vs accepting the softened rim is his decision; the assertion wording is the engineer's to fix now.

### A7 (Astra MAJOR) - cache-breakdown budget on the pre-play population. Ruling: REAL. Fix: accepted as written.
- tools/s45/cache-breakdown.mjs:144 `res.built = await page.evaluate(readRecords);` before :149 startRound(); :334 `const A = tableA(res.built);` feeds :235 underBudget and :366 the UNDER/OVER sentence, both on the pre-play set; :178 res.afterPlay and :363 "After N s play: X MB" are printed beside, not judged. Confirmed.
- :245 `const hit = d.used > res.play.clock0;` vs js/xlplay.js:1829 `used: play.clockMs` at creation (and :1750 on a hit) - a record created during play reads "touched" without a blit. Confirmed.
- :319 `allMatch: rows.every((r) => r.match)` - empty rows gives true; no coverage requirement. Confirmed.
- Astra's 54/66 MB not re-derived; the HANDOFF's "19.6 MB desktop / 58.8 projected < 60" rests on Table A and is therefore a pre-play number.

### A8 (Astra MINOR) - spike-hunt P95 per callback, offscreen firstDraw, zipped arrays. Ruling: REAL-BUT-DEFER (diagnostic tool; post-fix-1 cb/vsync about 1).
- _spike-hunt.mjs:303 `const dt = raw.ts[i] - raw.ts[i - 1]; if (dt < 250) d.push(dt);` per callback, not per distinct ts. Confirmed.
- :87-88 and :102 add to H.firstDrawn whether or not off (:97) - an offscreen first draw (display-cache copy, light-layer surface) hides the later on-screen first draw, which is the very per-canvas decode the touch exists for (js/xlplay.js:3763). Confirmed and, for this tool, the more important half.
- histogram.mjs:307 `LL.buildAt.map((t, i) => [t, LL.buildMs[i]])`: buildAt pushed at start (boardxl.js:814), buildMs only at completion (:838); an abort at :826 desynchronises the indices. Confirmed.

### A9 (Astra MINOR) - resident touch 64x64 not 1x1. Ruling: REAL-BUT-DEFER for the doc reconcile; Astra's "do not shrink to 1x1" is the SAFER stance vs FABLE-REVIEW A6.
- js/xlplay.js:3779 `TOUCH_SRC = 256, TOUCH_DST = 64`; :3805 `drawImage(im, 0, 0, min(256,w), min(256,h), 0, 0, 64, 64)`; comment :3773-3775 says both "a 1x1 draw" and "one 256 box at the paint's own scale each"; HANDOFF:194 says "1x1". Docs inconsistent; code consistent with the "same cache entry the paint uses" claim at :3779.
- Pixel-neutrality: :3797 destination-over under boardxl.js:925-926 `ctx.fillStyle = BEZEL; ctx.fillRect(0, 0, cw, ch);` - holds for every current caller that paints B.draw first (boardxl.html:266-268, tools/s41/_probe-s44.mjs:88-89, cache-breakdown :187). touchResident(ctx) at :5691 precedes the layersOff check at :5696 (FABLE-REVIEW A6 correct). Shrinking to 1x1 without re-running the spike hunt could re-open the 60-200 ms rope spikes if Chrome keys the decoded entry by scale - unproven either way; Astra's caution stands.

## Rulings section
- rAF fix 1 KEEP: agree (boardxl.html:280-306 traced; no second chain found). MISSING from the 8 Astra scenarios: FABLE-REVIEW A1 - tick() :297 `raf = live() ? requestAnimationFrame(tick) : 0;` is the only reassignment; a throw in P.update (:290) or paint() (:296) leaves raf holding the id of the callback that already ran; sync() :300 tests `if (!raf)` and returns. Recovery only when a live()-false sync runs (:301-302 cancel + raf = 0: tab hide/show, D key, pinDrift) - so "permanently" is slightly overstated (it is "until the next still paint"), but a normal player never triggers one. Combined with the Astra A1 RangeError this is the failure shape of the s41 page. A try/finally around the tick body with the :297 line in the finally is pixel-neutral and keeps fix 1 intact. REAL, accept.
- Candidate A + rim twin KEEP, width buckets KEEP (js/xlplay.js:1758-1763 logic agrees with FABLE-REVIEW), blink K5 direct-path-when-pinned (boardxl.js:867 requires driftIsLive; boardxl.html:293/304): agree. Astra 512-case / max-err numbers not re-run.
- Fable A2 (F = slicesLast): CONFIRMED by the trace under A4; Astra and the HANDOFF "+1" under-correct.
- Fable A5 (uploadInFrame zero by construction): CONFIRMED: bitmap kind :857 bmpFrame = frame at adopt between paints, :872 frame++ before :887 `bmpFrame === frame`; canvas kinds bmpFrame = frame - 1. Never equal.
- Fable A6 (touch before layersOff, 64x64): CONFIRMED (A9 above); the 1x1 proposal rated RISKY.
- Fable missed Astra A1 entirely; Astra A1 is the highest-value item of both reviews.

## Summary table
| item | ruling | reason | change accepted as written? |
|---|---|---|---|
| A1 | REAL | splice after build (1797) + sync CopyLanded to needsPaint (1925) + synchronous sync() paint when !live() (html 301-305); unbounded recursion, not 13 | modified (claim before build + drain guard + drop the sync needsPaint for one-shots) |
| A2 | REAL | gate.pass 17.5 vs GATE_MS 16.7 (377/45), summary text 430, not-run rows 419, validity 381 ignores errors/after-check/dropped, pauses dropped 339/351 | yes |
| A3 | REAL | includes(basename) 90-93; histogram spawns relative serve.mjs (97) so cannot even recognise its own; _visual-diff 27/30/382 | modified (absolute spawn + absolute match) |
| A4 | REAL / RISKY | +2 at 803 and 878 (correct is slicesLast, not +1); adopt 853-855 unconditional; 8-light check 828-829; keep-old fix unsafe with the 2-surface pool 784/792 for canvas kinds | modified (measure F; keep-old only for bitmap kinds or pool of 3) |
| A5 | REAL (budget) / UNNECESSARY (H) | drain runs in both drawGhosts passes 5702+5720; n counts successes only 1797; syncBuilds unreachable 1807/2018-2020 | modified (one deadline per paint, charge failures; must-fail control instead of a vacuous H term) |
| A6 | REAL | guards -0.5/-3.0 at 164 vs words 451-453 | yes (either branch; wording now, guard restore = Tim) |
| A7 | REAL | tableA(res.built) 144/334, used-at-creation 1829 vs 245, rows.every on empty 319 | yes |
| A8 | REAL-BUT-DEFER | per-callback dt 303; offscreen first-draw poisoning 87/102; buildAt/buildMs zip 307 vs 814/838 | yes, later |
| A9 | REAL-BUT-DEFER | 64x64 at 3779/3805, HANDOFF 194 says 1x1; neutral via BEZEL fill 925-926 | yes (docs); Fable 1x1 = RISKY |
| rulings | KEEP all | agree; add Fable A1 try/finally to fix 1 | modified |

Not done: no timing/gate/browser run; Astra harness numbers unverified; nothing under js/, boardxl.html, gates or tools touched; no git state changed.
