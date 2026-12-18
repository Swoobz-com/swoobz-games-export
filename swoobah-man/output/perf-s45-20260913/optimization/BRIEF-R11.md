# S45 perf patch — builder round 11 brief (2026-09-15)

HEAD 35e7a62a. Uncommitted: js/xlplay.js md5 MUST be 08b20f4b3d329d407c2ad43c670c8510 at start (else STOP);
tools/s45/_probe-dispagree.mjs, tools/s45/_evict-cancel-r10.mjs (untracked), REVISIT-BOUND.md. Escalation: SIXTH
attempt on the s41 display-cache class, `opus` tier, stated. Bounded: every item below has a fix named by the verifier.

## Verdict of record: verify-r10/VERDICT.md — FAIL 1 blocker 3 majors. The DESIGN is CONFIRMED: the scratch (direct)
path is max |Δ| 0 against an independent one-pass reference over all 1719 cells of all 88 records; HEAD's chain was
median worst 96 / max 255 against that reference (HEAD's raster was the degraded one); the s41 delta is confined to
the two ghost sprites at margin 0, deterministic 17/17; the eye sees crisper body + a narrower, warmer rim, figure one
screen pixel to the right. s38 12/12 at 0 px, pin 17/17. Fable diff-only PASS-with-notes predicted the blocker.

## Fix list, in order
1. BLOCKER `js/xlplay.js:2290-2301` (record build, s41DispDrawCopy) vs `:1942-1957` (scratch). The record is drawn
   into a wide STRIP, the fallback into a lone CELL; 281/1719 cells ≥ 2 LSB (max 85); live board 46/79 paints break
   the law (max |Δ| 10). FIX (verifier): `s41DispDrawCopy` must draw `s41DispScratch(rec, i, cw, ch)` 1:1 into
   `i*cw` for every cell — ONE kernel, structurally identical; and the gate `_probe-dispagree.mjs` must iterate EVERY
   cell of every record (toggle `__s41DispOff` per frame index), not 12 keys. PASS = 1719/1719 cells max |Δ| ≤ 1
   (expect 0), live board 79/79 paints ≤ 1, all three must-fail controls still RED.
2. MAJOR `:2029` + `:2126` + `:2019` — decode rejection is TERMINAL: 31 injected rejections → oneShotQueued climbs
   to 31 and never drains, `building` stuck at 31 forever, scratch blits 7.2× over 60 s. FIX: on rejection, drop the
   record from the queue and clear `building`; retry on the next DEMAND (bounded, e.g. 3 attempts then mark
   decodeFailed and stay scratch); census counts `decodeRejected` and `decodeRetried`. PASS = same injection: queue
   drains, building returns to 0, scratch blits ≤ 1.5× baseline after the retries land.
3. MAJOR `:2393` — the rim is resampled per band/sprite/frame (screen drawImage 15–19 → 24–28/paint). The S44 law
   is bake-once. FIX: bake the rim ONCE per (sheet, cw) into a rim record built by the SAME scratch kernel (so the
   rim obeys the agreement law too: cached rim == direct rim ≤ 1 LSB), blit 1:1; per-frame flicker/bands stay as
   alpha/composite on the 1:1 blit, not as resamples. PASS = rim drawImage count back to ≤ HEAD's, `_qa-lavabounce`
   s38 5/0 + s41 5/0 with `--control=fill` RED, dispagree over rim cells ≤ 1, 60 consecutive frames of a walking
   ghost: rim temporally stable (no per-frame shimmer; measure per-frame rim ΔL* ≤ the flicker law's ±15 %).
4. MAJOR `:1469` + `:1927-1930` + docblock `:2368-2377` — on PHONE the cache holds 0 records and every ghost blit is
   the old fractional path, so "the blit never resamples" is false where the S45 answer 4 (phone source 2.5×, one
   source for both platforms) matters most. FIX: either let phone sizes above S41_DISP_MAX_RATIO take the scratch
   path (one resample into scratch, 1:1 blit — the law holds, cost = one scratch per draw, measure it), or raise the
   ratio so phone widths are cacheable; state the choice with phone-4x numbers (P95, scratchBlits/paint, cache MB).
   Fix the docblock to say exactly which paths resample.
5. MINORS: `tools/s45/_evict-cancel-test.mjs` crashes (ReferenceError s41DispRimLanded) → DELETE it and keep
   `_evict-cancel-r10.mjs` (boundary 6 amended); `cache-breakdown.mjs:185-188` remove the rim wait (you MAY edit it
   this round, it is the gate owner's one-line fix); `_probe-s44` restate its 3 assertions exactly as VERDICT.md item 7
   lists; add REVISIT-BOUND.md to the full diff (it is untracked); census evictions-by-cause; `:2085` demandLeft
   restored on throw; `:3911` `cancelled` param removed; violet per-size 1.062 MB vs the 1 MB target — report, do not
   chase; 9c banded in vsyncs is the gate owner's, note only.

## Laws
No wall time in any decision that selects a record, sheet, or image-vs-null for a paintable frame. s38 pinned
(cam0 md5 3162599807729f39773c3412faac84f4 every rep; s38 has NO display cache). Agreement ≤ 1 LSB on EVERY cell,
both arms, both casts, rim included. Cache ≤ 60 MiB Table D PASS. paintDepth 0/0/0 on forced throws.
Edit ONLY js/xlplay.js, the four tools named (dispagree, evict-cancel-r10, cache-breakdown, _probe-s44), and
REVISIT-BOUND.md. Never commit. Proof only under optimization/proof-r11/. The play gate writes into output/xlplay/:
if you run it, `git checkout -- output/xlplay/XLPLAY-*.png` afterwards and delete the control-*.txt it leaves.
One server, ports ≥ 5200, hygiene, kill own PID, gates sequential.

## Deliverables
`diff/task-only-r11.diff` (sha256; reverse-apply → 08b20f4b…), `diff/full-vs-head-r11.diff` from the repo root
against 35e7a62a INCLUDING the tool changes and REVISIT-BOUND.md, final md5, `BUILD-LOG-R11.md`, proof-r11/ with:
dispagree ALL cells both casts, the decode-reject injection before/after, rim drawImage counts + 60-frame rim
stability, phone-4x numbers, s38 pin, ghostpath 24+24, cell 111 NEW vs HEAD 17 reps (expected: the same 12-frame
ghost-only delta as r10, or smaller — any NEW frame outside the two ghost rects is a defect), cache-breakdown, forced
throws 7 sites, blink, ticks, lavabounce both casts, evict-cancel-r10, updated for-tim crops if the raster moved
again. State the ONE commit "S45 perf 3-5/6" hunk list plus the boundary-6 amendment.
