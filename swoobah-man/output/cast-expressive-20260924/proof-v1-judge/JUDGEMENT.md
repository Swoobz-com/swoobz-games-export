# ROUGH MOVING PROOF v1: independent motion judgement (animotty, claude-opus-5-5, 2026-09-24)

**Verdict: NEEDS A ROUND.** The direction is right. The front views, the start, the celebration's closing smirk and cyan's
eye acting beat the live sheets. But the thief's side view looks like a sliding block, and that is half of all maze travel.
The thief's "want" and the first beat of its cash-out are invisible, and cyan shows curiosity but no enthusiasm.
Four of the defects come from my own spec (see §6).

Method: I extracted frames with ffmpeg from `video/*-1x.mp4` (the player's view) and `*-3x.mp4`, cropped them to track the
root per panel, and measured with a background-difference mask (game px²) and row kymographs. I also read the three
supplied contact strips (I-2, I-8, I-11) plus all the other I-strips. Supporting sheets: `sheet1-thief-walk-1x-cycle.png` (one
full cycle, A/B/LIVE side + A/B front, 1x pixels ×2), `sheet2-thief-cashout-3x.png`, `sheet3-cyan-faces-3x.png`. The scratch frames were deleted.
Jev was asked AFTER my judgement and given only my observations, so it echoes them and is not an independent check:
verdict NEEDS_A_ROUND 1.00 (conf 0.99), tempo 556 ms 0.99 (conf 0.98), side step visible noul 0.18 (`jev-verdict.json`).

## 1. Thief walk: 694 vs 556 ms at the same speed
**556 ms reads better.** It has more energy, and it has cleaner cadence:
- At 7.2 cells/s, 694 ms means 2.5 cells (56 px) per step on a 45 px figure. Together with the upright body, that reads as
  gliding. 556 gives 3.6 steps/s. For a sneaky scurrier that is the minimum, not "jittery". The front-walk cloak sway reads
  livelier at 556 on the 1x sheet.
- Cadence on 60 Hz: 694 ms (24 poses/s) gives 2-3-3-2 holds, an uneven 3:2 judder you can see in the hem kymograph. 556 ms
  gives even 2-frame holds with one 3-frame hold per half cycle. 556 is also `WALK_CELLS_PER_CYCLE = 4` today, so no engine change.
- **Is the left-right step visible over the full cycle at 1x?** In the **front** walk, yes: the cloak halves swing, the
  centre parting opens and closes, and the body sways. Silhouette varying over a cycle is 33 % of the union. In the **side**
  walk, **no, at either tempo.** Over a cycle the figure is an upright block leaning 2-3° (measured: −1.9…−3.4°). The face is
  the 2 px visor sliver, and only the near stub nudges. W1 and W3 are profile mirror twins (1.0 px outline), so step 1 and
  step 2 look the same. The live side sheet sits at +14° silhouette tilt with a swept-back hood tip and reads as travel;
  the new one does not. Tempo cannot fix this. It is the #1 backlog item.

## 2. Personality without labels
**Thief (mischievous/agile): partly.**
- Works: the celebration's closing pose (k325-361, sheet2) is a one-sided smirk with a head tilt, the best "I got away with
  it" read in the proof. The drag-launch start (k68-74) visibly leans and launches. The turn swaps to the front face
  on the turn frame, and it snaps like a Pac-Man corner. Idle-break B (the wave) is charming at 3×.
- Dead or mechanical:
  - The side walk (§1).
  - The "want" visor lead before a turn: 0.01 px² change, invisible (I-4 k47-54, I-6 k30-37). The thief never
    visibly *thinks* ahead.
  - Cash-out: nothing changes for 4 frames (67 ms; k284-287 xor ≤2 px²), then a slow squint-crouch. The spin then holds the
    **back view for ~290 ms** (f8-f14), so the payoff beat is spent faceless.
  - From a walk (I-9), the first 7 celebrate frames are side poses you cannot tell apart from the walk.
  - The stop is one pose change and then a hold (k201-209 identical). The brake does not read at 1x.
  - The front idle is a static generic smile (9 % silhouette variation over 1.1 s). It is not sly.

**Cyan (curious/enthusiastic): curious yes, enthusiastic no.**
- Works: the perk (k20→30, lids to fully open, sheet3) is instant curiosity. The eye lead toward travel on the input frame
  (I-10 k20, I-11 k8) makes cyan visibly *want* the next square, which is the best thinking beat in the proof. The float bob reads.
- Dead or off-register:
  - The mouth is the **same small "o" in every frame**, which reads as surprised or worried, never gleeful.
  - Every stop drops **heavy lids** (I-12 k57-61, I-13 k74-78, I-14 k105-109, main k352-356), which read as grumpy or
    disapproving rather than "whoa, brake".
  - The taunt opens on a lowered-brow sneer (k256-262).
  - The dome barely deforms, so all of the feeling sits in the eyes.
  - The blink (k380) empties the face into two dark rings at 3×; at 1x it is fine.
  - The perk and taunt eyes rise above the dome outline (k30/40/286). At 1x that reads as a cartoon eye-pop, which is fine
    if intended. Artotty should confirm it is on-model.

## 3. Transitions and interruptions (I-1..I-14)
- **Input delay: none.** Every input, release, turn and cash-out row changes the picture on the input frame (selfcheck,
  and my masks agree: start xor 327 px² on k68, stop 181-268 px² on the release frame). The only perceived delay is the
  cash-out's first 67 ms (a *reaction* delay, not a control delay; backlog #2).
- **Double contours: none, and none are possible.** Every frame is a single-pose render. The (c) variants mix bones, not
  images. **Pops:** the side↔front view swaps on the turn frame read as intended snaps. Cyan's turn has a 4 px
  squash-rebound inside one pose step (f3→f4, all variants). It reads as a "boing"; keep it but check it in the game.
  I found no unintended pop.
- **(a) vs (c):**
  - **I-2 (break → start): (c).** The raised wave-stub follows through down over 2 frames while the body launches on k38.
    That reads as follow-through, not lag. (a) makes the stub vanish.
  - **I-8 (walk → stop): (c), narrowly.** Both cut on the release frame. (c) adds a second visible beat at k+3 (134 vs 67 px²):
    the cloak keeps travelling after the body brakes. That is the settle the stop is missing (backlog #6).
  - **I-11 (cyan turn): (c).** (a) leaves a 1.0-1.7 px hover step at entry and exit, which (c) removes. At 1x the
    difference is about 1 px, so the stakes are low. (c) costs nothing and keeps the float continuous.

## 4. Old vs new on the same path
**Better:**
- The front views: a clear face and cyan eyes, warm orange, and a clean edge instead of the live sheets' dashed white fringe.
- The start and the celebration end pose.
- Cyan's eye acting: the live ghost has googly eyes and no acting.
- Sizes are matched: thief 44.7 px, cyan at 2.00 t = 45 px, live cyan 46 px. Nothing is lost in size.

**Worse:**
- **The thief side view.** The live sheet shows a readable visor and eye plus a swept hood that reads speed. The new one is
  an upright, near-faceless block. Silhouette change per frame is about the same (xor 34-37 new vs 40 live), so the new walk
  is not calmer. It carries no travel attitude.
- **Cyan contrast on the dark lava board.** The new pale teal with a dark outline separates less than the live
  white-rimmed sprite. That is an art call, routed to artotty and plateotty, not a motion defect.

## 5. Backlog, ranked (≤8)
| # | Item | Owner | Expected visible effect at 1x |
|---|---|---|---|
| 1 | **Side view needs a travel attitude and a face.** Hold a constant forward lean of 8-10° (attitude, not wobble) and sweep the hood tip back as a trailing mass. Break the profile mirror: the near-side step is big (near stub pumps ±20°, near hem kicks) and the far step is small, so step 1 ≠ step 2. | animotty spec → rigotty keys | Left/right travel reads "sneaking forward" and the step alternates visibly, as it does in the front view today |
| 2 | **Side visor opens to show one cyan eye** (≥3 px at 1x; today 2.3 px at native) | plateotty art | The thief keeps its face and its intent on half of all travel |
| 3 | **Cash-out hits on frame 0.** Frame 0 is a strong take (squash about 8 % plus happy squint). The spin passes through side/back in ≤2 poses per view (today back ≈290 ms), and the saved time goes to the front smirk hold. From a walk, start in the front view. | animotty spec → rigotty keys | The reward beat lands instantly and the payoff is spent facing the player |
| 4 | **The "want" becomes visible.** On the want frame the head/visor cheats a quarter-turn toward the new direction (side: face peeks toward the camera; front: eyes shift). Drop the invisible baked visor offset. | animotty spec → rigotty keys | The thief visibly decides before each corner |
| 5 | **Cyan mouth set:** grin (perk peak, taunt), small "o" (curious), flat (brake). Held shapes, never chatter. | plateotty art → rigotty swaps | Enthusiasm reads. Today every frame is "oh no" |
| 6 | **Cyan stop = "whoa", not grumpy.** Squash about 6 % into the brake, eyes widen, then a quick blink on the settle. Taunt opens on a gleeful squint-smile, not a sneer. | animotty spec → rigotty keys | Stops read as momentum; cyan stays on-register |
| 7 | **Thief stop gets its settle.** Use (c) for walk→stop, plus a 3-pose cloak overshoot and a face beat (eyes widen, then glance back). | rigotty keys (spec exists as (c)) | The brake reads instead of a cut into a hold |
| 8 | **Walk tempo 556 ms, 694 dropped.** Adopt (c) for I-2/I-8/I-11 as the per-case rule. Give the front idle one sly beat per break cycle (eye-shift plus the celebration's smirk face, art already exists). | game-designer ruling; codotty: no engine change (already 4 cells/cycle); rigotty keys (idle) | Even 60 Hz cadence; idle stops reading as a generic smile |

## 6. Where my own spec is the problem
- **v1 A2.4 made the side W1/W3 "equal halves" mirror twins.** A profile of a symmetric stride cannot show left-right,
  so rigotty built exactly what I specced. Item 1 replaces it with a near/far asymmetry.
- **v2 extended "no bigger angles" to the side travel lean (rf +3).** The user banned *extra wobble*. A constant lean is
  attitude, not wobble. I over-applied the ruling.
- **v2 Q0 put the "want" on a visor I had measured myself as 2.3 px wide (v1 l.92).** It was designed to be invisible.
- **The cyan spec keyed eyes and lids only:** no mouth, and the "brake lids" read was my choice. The celebration's long back
  view is also from my spin table.

## 7. Scope notes
- The object judged is the baked proof video (it IS the proof), not a running build. So the aliveness-director was not
  called: no running game, no 60 fps or reduced-motion gate to measure yet. Those gates are due at game integration.
- No talking: not applicable (rig mouths, no video clips); item 5 must stay held shapes.
- RG-C5: the cash-out reaction is identical every time. That is unchanged by this backlog.
