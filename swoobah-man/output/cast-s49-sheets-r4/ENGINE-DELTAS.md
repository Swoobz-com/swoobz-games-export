# ENGINE DELTAS · S49 sheets r4 (for codotty; spec only, no engine code in this round)

rigotty (claude-opus-5-5), 2026-09-28. The source is spec v5.1 D3 (`KEY-POSES-THIEF-CYAN-v5.1-DELTA.md` `c4bde996…`), which replaces one line of v5 §4.1.
The only change to what the engine plays is at the I-18 release. r4 adds **0 cells** for it, and every cell it uses already exists in r3 and r4.
Everything else in spec v5 §10 (E-11 / E-12 / E-13) stands.

## Rule (a): release during a walking hit (I-18)

v5 §4.1 said: "release while walking: `hit` (front) at the same n". That line is **replaced** by:

1. **On the release frame** (the input frame, X14), the engine ends the `move_hit` carrier and draws the ordinary stop of the **travel view**:
   `move_out_wN`, where N is the T6 (c) bucket of the current `move_hit` wf, which is the same rule as a plain-walk release.
   **Call the same bucket function as the plain-walk release.** The emulator computes `['w1','w2','w3','w4'][round(wf / 4) % 4]` with
   Python round-half-even, which resolves the ties like this: wf 0,1,2,15,14 → w1 · 3,4,5 → w2 · 6,7,8,9,10 → w3 · 11,12,13 → w4.
   JS `Math.round` sends the ties wf 2 / 6 / 10 / 14 to the other neighbour. Whichever tie rule the engine already uses for plain walk,
   the hit release must use the same one: H-20 compares the two releases at the same wf.
   The facing stays the travel facing: no D memo and no front snap. The side R view is the flipped side.
2. The eyes open with the stop's first cell. This is the same stepped visor reopen the walking exit already uses. D4 softens it: `move_hit` visor h is now 0.55, so the step is 0.45.
3. **For the rest of that hit window** (until 1250 ms after `hitAtMs`), no `hit` cell is drawn. A new input before 1250 ms plays the ordinary s49 start (`move_in`), not `move_hit`.
4. The engine hit flag still suppresses taunts and spooks until 1250 ms (P-5 unchanged).
5. Unchanged: the standing-hit input rule (`move_hit` at wf 0), the turn rule (`move_hit` in the new view from wf 0), the walking exit (first frame with t − hitAt ≥ 972 ms and wf ∈ {0, 8} → `move` at that wf) and E-13 priority.
6. **H-8 amended:** no LA, start, stop or turn overlay while a hit carrier shows. The release stop is drawn on the frame the carrier ends.
7. **X13 / RG-C5:** the selector reads only view and locomotion. It never reads stake, win, tik size, streak, balance or ghost id. Every hit plays the same cells.

The sheets carry this in `sheets.json`. The `hit` drive string reads "standing only (a walking-hit release never enters this record, v5.1 D3)". The `move_hit` drive string names rule (a) and the T6 (c) bucket.

## Reference implementation (emulator, not engine)
`tools/s49_sim.py` (`release_rule='a'`, the branch commented "r4 v5.1 D3 rule (a)"): on the release it sets `walkhit=False`, `hit_ended=True`, `mode='stop'`, and the stop n is `floor((k - stop_k) * 24 / 60)`. After 9 stop cells it goes to idle. `hit_ended` blocks the post-hit front hold and the `move_hit` re-entry on a new input.
The proof lanes play it: `proof/I-18*-{1,3}x.mp4` and the R3 | R4 lanes `proof/R3-R4-I-18-*-release-{1,3}x.mp4`. R3 = the old rule (hit front at the same n), R4 = rule (a).

## H-19 (HARD, new): how the lanes score it
The first changed cell is on the release frame, and it is `move_out_wN` of the travel view (T6 (c) bucket of the `move_hit` wf). After it there are 0 `hit` cells in the window, 0 view changes, and 0 X13 grep hits.
Measured on the I-18 strips (side, front, back) in `build/lanes-v5.json` → rows `H-19`, `H-8`, `H-9 / X14`, `X13`. The numbers are in BAKE-LOG.md § HARD table.

## Known TARGET residual of rule (a), for animotty (not an engine item)
H-20 (release pop ≤ plain-walk pop + 1.2 px) misses on the side view at wf 11–13 (+1.37..+1.70 px). The spec routes it back to animotty and pre-approves no cells.
