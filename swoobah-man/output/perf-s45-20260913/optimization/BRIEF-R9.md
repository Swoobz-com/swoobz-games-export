# S45 perf patch — builder round 9 brief (2026-09-14)

HEAD 01c3068a. Working tree UNCOMMITTED; `js/xlplay.js` md5 at start MUST be 08361acccca8fbdf52b8dd41af4fb515.
boardxl.js / boardxl.html: do not touch. Escalation: FOURTH attempt on the one-shot display-cache class, `opus` tier,
stated in the orchestrator report. This round is SMALL: one bounded code fix + documentation defects. Do not
refactor anything else.

## Verdict of record: verify-r8/VERDICT.md — FAIL, 0 blockers, 2 majors (both outside the r8 delta).
CLOSED and to stay closed (all with the verifier's own controls): the r7 blocker (eviction on the paint-ordinal
clock, lattice-invariant over K=0..16, 30 paints over 24 ms vs 2358 ms byte-identical); cell 111 NEW vs HEAD 456
comparisons 0 px NO floor; s38 pin 76/76; identical pair 408/408; ghostpath 1 raster/1 disp on all 12 keys for
s41, s38, HEAD; item 2 d.img gate; warm 12/12 + give-up; throws paintDepth 0 on 7 sites; cache 58.446 MiB;
_qa-lavabounce now 5/0 GREEN; all gates. The builder's r8 outlier = the pre-existing s38 warden ±1 class
(326–357 px, max |Δ| 1, bbox [1000,307]–[1039,345]), reproduced byte-for-byte by paintshift.mjs at K=2.

## MAJOR 1 — the one-shot BUILD BUDGET is selection (`js/xlplay.js:1935-1967`, deadline :1936/:1937, loop check
:1942 → :1887 → :2238). It reads performance.now() and decides whether a queued one-shot has an image when a paint
asks. Constructed by the verifier (`verify-r8/primary/budgetstall.mjs`, growing clock offset): cyan `turn` at width
38, cam3750-f88, `disp [38,35]` → `disp null` = the DIRECT blit = the round-7 blocker's own frame and record.
Dependence is on sustained machine speed (a constant offset is a no-op; 10 loads at 6x agree), not per-load
jitter — which is why every pixel instrument that warms first (`__s41DispWarm`) is blind to it.
FIX (verifier's direction): build a queued one-shot SYNCHRONOUSLY on the paint that asks for it (the demand path
at :1887), so `disp` never reads null for a record that is queued; the budget may still size PREWARM work by wall
time, because prewarm cannot change which record a paint gets. No wall time may decide the image-or-null answer of
a demanded lookup. Keep the 1 s / 250 ms retain constants. Keep cache ≤ 60 MiB (a synchronous build on demand
must not raise the projection; measure). Keep paintDepth/exception safety: a synchronous build inside the paint
must be inside the existing try/finally and must not throw (guard as touchResident is guarded).
PASS CONDITION: `node output/perf-s45-20260913/verify-r8/primary/budgetstall.mjs` with `PLAYMS=250` → cam3750-f88
keeps `disp [38,35]` under the stall (r8 control: null). Plus the frame-time cost of the synchronous build on the
demanding paint measured at desktop-4x (report max ms added; if > 2 ms on any paint, slice it or say so).

## MAJOR 2 — documentation (`optimization/REVISIT-BOUND.md` + the source docblock). Fix all:
(a) §1 calls 1.83 s "measured DIRECTLY" while §2.1 labels it derived; 1.7 s was the observation. Make §1 say so.
(b) §3.1 2176 draws ÷ §4 4.02 draws/paint ≈ 541 touched paints; §3.2 says 420. Reconcile against
    verify-r8/primary (the verifier's own run: 8.54 draws/paint, windows 2, P50 cadence 34.2 ms, revisit medians
    45.9–50.0 ms) and state which run each number comes from.
(c) §3.2 hard-codes windows = 3; §3.1 says it adapts (and it did: windows 2 on the verifier's run). Fix the text.
(d) `js/xlplay.js:3988-3989` docblock: "no wall-clock cliff at 64 ms exists" stated absolutely → hedge to "not
    observed within 15 s on one desktop machine at 4x; phone unmeasured". Line refs inside the note (:3934, :3935,
    :3981, :3993) are pre-r8 → :3982, :3991, :4033-4034; the source's own ":4017" → ":4005" (re-check after your edit).
(e) `optimization/diff/full-vs-head-r8.diff:681`: the 4th path lacks the `swoobah-man/` prefix. Regenerate the full
    diff from the REPO ROOT so `git apply` works, as `full-vs-head-r9.diff`.

## Rules
Edit ONLY js/xlplay.js and REVISIT-BOUND.md. No wall time in any decision that selects WHICH record/sheet a paint
gets. s38 md5 3162599807729f39773c3412faac84f4 every rep. One server at a time, ports ≥ 5200, hygiene, kill own PID,
gates sequential. Never commit. Do NOT write into verify-r7/ or verify-r8/ (round 8's reused harnesses overwrote 31
round-7 artifacts — copy any harness you reuse into optimization/proof-r9/ and set its output path there).

## Deliverables
`diff/task-only-r9.diff` (sha256; reverse-apply → 08361acc…), `diff/full-vs-head-r9.diff` from the repo root,
final md5, `BUILD-LOG-R9.md` (per item file:line, proof numbers with folder, residuals), proof under
`optimization/proof-r9/`: budgetstall PLAYMS=250 result, ghostpath ≥24 loads s41 + s38 (1 raster/1 disp all 12
keys), s38 md5 per load, cache-breakdown, forced throws paintDepth 0, _probe-s44, _qa-blink, _probe-ticks,
_evict-cancel, histogram desktop-4x-s38 one cell (report display Hz; spikes in scope).
