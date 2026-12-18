# KEY POSES v2 + ROUGH MOVING-PROOF PLAN · THIEF + CYAN (S47 track A, expressive cast)

Author: animotty (claude-opus-5-5), 2026-09-24. This is a spec only. Nothing here was rendered, rigged or wired.
Routing: Jev picked animotty at 1.00. The model choice came back at low confidence (0.34; opus-5-5 0.50 / sonnet-5 0.48), so the
policy default applies: claude-opus-5-5 → `jev-routing-round2b.json`.
Design Jev calls made in this run (jev-1.13.0, logged here because they informed the calls marked ⚖ below):
- side-walk fix: `natural_arm_and_tone` 0.99, confidence 0.98.
- share fix: `keep_sway_add_part_motion` 1.00, confidence 1.00.
- cyan size: `live_blender_ghost` 0.47 / `equal_to_thief` 0.33 / `peer_below_thief` 0.19 / `s41_current` 0.01, confidence 0.29.
  That confidence is low, so it is advisory only. It does lean 0.80 toward "at least the thief's size". See §2.

**Relation to v1.** `KEY-POSES-THIEF-CYAN.md` is unchanged and remains the base. v2 lists only what changes. Every v1 table that is
not repeated here stands as written. The exceptions are v1 Part C (replaced by §5 and §6 here) and v1 O-8 "no crossfades"
(replaced by §5).
Inputs read: v1 · `poseboards/BUILD-LOG.txt` + boards · `poseboards-verify/VERDICT.md` + c3/c4/c5 · `USER-ANSWERS-2026-09-24.md` ·
`docs/S47-A-EXPRESSIVE-CAST-BRIEF.md` · `docs/S47-ALIVE-BRIEF.md` A0 · `js/xlplay.js` constants.
New measurements (my own script, alpha > 128, frame 0 of the 128 box × the drawn radius):
- live thief `player/walk_D`: **2.03 tiles**
- live warden `hunter/walk_D`: **2.29 tiles**
- live cyan `ghosts-small/cyan_D/L/R/U`: **2.04 / 2.18 / 2.18 / 2.24 tiles**
- `WALK_CELLS_PER_CYCLE` = 4 in the engine today, which gives a 556 ms cycle at 7.2 c/s.

---

## 0 · Two framing rules for v2 (they apply to every row below)

**0.1 Diagnostics versus defects** (user direction 1).

DIAGNOSTICS: reported, never gated, never "fixed" by adding motion.
- Must-read pixel rows (the ≥ 2.0 px line).
- Silhouette Hausdorff distance between keys.
- Whole-body share.
- "Top moves N px".

Readability is judged on the moving proof (§6), over the full cycle, including stubs, cloak, internal shading and eyes.
Where a gate and a natural performance disagree, v2 keeps the natural performance and says so (marked **NAT**).

DEFECTS: hard; gateotty fails any of these.
- **Tears:** holes ≤ 0.5 game px²; no hidden or cut edge on the outline; 0 px of eye outside the head; 0 px² of pupil off the eye white.
- **Ground:** the lowest alpha row is never more than 0.5 game px below the ground line.
- **Clipping:** no sprite clipped by its bake cell.
- **Size:** each figure's rest height equals its pinned height (§2).
- **Input:** the thief's first-response frame is the input frame (§5, §6.5).
- **Rules:** RG-C5; no legs.

**0.2 One board scale for both figures.** 1 tile = 27.5 board px (the s41 contract). The in-game drawn size for BOTH figures is
**0.818 game px per board px = 22.5 game px per tile**, so the thief's 55 board px is drawn 45 px tall.
- The v1 note "cyan 1 board px = 1 game px" is withdrawn. That note is why the verifier found 11 extra cyan fails.
- Cyan rig units stay as in v1 (S46: 2 rig units = 1 v1 cyan board px at 44.4 tall). At export they are multiplied by
  `CYAN_EXPORT_SCALE = pinned height in board px ÷ 44.4`, so every v1 cyan value scales with the figure.
- rigotty confirms the median in-game `cellPx` on the proof crop of the real plate and prints it on the proof. If it is not
  22.5, both figures move together; they never move separately.

---

## 1 · CHANGE LOG: every verifier item → fix, or a reasoned rejection

Owners: **A** = this spec (animotty) · **R** = rigotty · **P** = plateotty (in flight now) · **C** = codotty · **G** = gateotty.

### 1a · VERDICT backlog 1–11
| # | verifier item | v2 decision | where |
|---|---|---|---|
| 1 | cyan full-eye plates (openness 0.29 → ≥ 0.85) | **FIX (P, in flight).** v2 designs for the new eye: a white ellipse, a round pupil and a separate lid. The expression table gives lid, lid tilt, pupil position, pupil scale and eye scale per key pose, as a function of the action. The heavy-lidded look is never a held state. | §4.1 |
| 2 | cyan hem tucks above the body cut | **FIX, both halves.** P extends the body under the hem as a safety fill. R clamps each hem-6 up-key so the hem stays the lowest edge of the silhouette (a ghost's hem IS its bottom; the fill must never become the outline). The launch whip moves from "up" to "flare out" so the read survives the clamp. | §4.3 |
| 3 | thief side walk W1 ≈ W3 (HD 0.61), asks for an out-of-phase hood nod + side-only asymmetry | **REJECT the nod and the asymmetry (NAT ⚖).** In profile, a walker's two step extremes are mirror twins by nature; a real side walk reads through the near arm and the near/far tone, not the outline. **FIX instead:** the near stub swings ±18 (was ±12) as a real arm swing, the regraded far cloak stays ≥ 15 % darker, and the per-step hood nod (twice per cycle, in phase with the dip) is kept. Judged in motion over the full cycle (§6). | §3.1 |
| 4 | whole-body share: sway ±1.0 → ±0.5, tilt ±1° → 0; cyan hover ±1.0 → ±0.6 | **REJECT the cuts (NAT ⚖).** A legless figure's step IS a weight shift, and a ghost's float IS a whole-body bob; removing them makes both stiff. **FIX the part side instead:** the thief's front/back stubs become an alternating foreshortened arm swing (§3.1). The share is expected near 0.6 and is accepted as a diagnostic. The cyan float is unchanged. | §3.1 |
| 5 | thief hem below the ground (−3.9 / −3.6 / −2.0 px) | **FIX (hard defect).** The walk dip becomes squash about the base. Side leans pivot on the supporting hem corner. R runs a ground post-pass. | §3.2 |
| 6 | cyan idle 4 keys = one shape; asks for a hem trail ×2 + an arm-bump lift | **PARTLY REJECT (NAT).** The idle is the calm base (Tim approved the S46 idle as the start). Its life now comes from the new eyes (blinks, gaze up at you) and the scan/perk incidentals. The hem trail stays. An arm-nub follow-through needs new bones (the S46 rig has none), so it is deferred to polish after the proof. | §4.1 |
| 7 | re-key knife-edge / refuted rows | **Taken where the bigger pose is the better pose; rejected where it only clears the line.** Taken: X1 duck, X2 side hood + near hem, Q1 back corners, S2 back hem, I1 / K3 akimbo stub. Rejected: A2a hood +1.5° (a round-top row, per the verifier's own ruling). | §3.3 |
| 8 | thief back collar flap (22.6 px²) | **FIX (P, back-collar repaint in flight).** No pose change. G re-measures the flap in the back hood-tilt poses. | — |
| 9 | thief stub root in the tug (notch 7.6 px², fill 33 px²) | **FIX (P, full-teardrop stubs 0–180° in flight).** With the full root, v1's "stub above cloak f4–f26" draw order comes back (maker change 4 is reverted). Fallback if the socket still shows: keep the maker's under-cloak order. | §3.4 |
| 10 | hood-tug B2 covers 0 px of the eyes (needs ~11 px of hood drop) | **REDESIGN (A).** An 11 px drop would sink the head into the body, which is unnatural. The tug now reads as *hiding in the hood*: the brim comes down 2 px, and the eyes drop and narrow inside the bowl, with the stub on the brim. The "eyes half covered" row is deleted. | §3.4 |
| 11 | cyan taunt overflows the cell by 3.04 px | **FIX (C).** Every cyan bake cell gets top headroom (+4 game px at the chosen size). Do **not** cap the hop: the hop is the taunt. | §4.3 |

### 1b · Verifier rulings, refutations, checks
| item | v2 decision |
|---|---|
| Board-scale ruling | **FIXED**, §0.2. One scale. |
| Round-top rows (thief hood top I1, cyan scan lean) | **ACCEPTED.** These rows become diagnostics. The hood-top read is carried by the visor and stub; the scan read by eyes + face slide. No bigger angles. |
| Side-skin gaze rows (F0 S, T1 S, U2 S) | **RESTATED.** With the new eye plates, side pupils are keyed from the eye centre. The native +3.0 offset no longer exists (P: if the side eye keeps a baked forward pupil, R subtracts it). |
| Tear bound | **ADOPTED** as hard, §0.1. |
| Distinctness (HD ≥ 2.0 and blob ≥ 4 px) | **DIAGNOSTIC.** It is measured between a clip's strongest pose and the NEIGHBOURING STATE (X2 vs walk, X2 vs idle), not between two keys 83 ms apart inside one motion (X1 ↔ X2). |
| R1 hem "snap" was a tuck | → backlog 2. |
| R2 scan tilt 1.59 px | Diagnostic. The scan now reads by the eyes and a bigger face slide (§4.2). |
| R3 akimbo "outside the plate outline" | Wording restated ("stub tip visibly outside the body outline", diagnostic). The angles go up because a hand on the hip should show (§3.3). |
| R4 S2 back hem · R5 X2 side · R6 Q1 back · R9 X1 vs W1 | Re-keyed, §3.3. |
| R7 X3 back hem 1.97 | Diagnostic, no change. |
| R8 Q0-U gaze 1.49 · T-f reversal has no row | Diagnostic. Q0 is a ≤ 139 ms gaze lead. The front↔back reversal reads by the view swap itself (the face appears or vanishes). |
| R10 holes 0.65 px² (front parting floor) | Defect → P (under-robe inpaint, v1 F2). Plateotty's thief regrade must keep the under-robe ≥ 3 px wider than the maximum parting. |
| C4 expression range | → §4.1. |
| C5 "live" label | **FIXED in the boards (R):** the live default cyan is the Blender ghost (`ghosts-small`, 2.04–2.24 tiles); s41 is the `?cast=s41` path only; S46 is approved but not wired. |
| C6 whole-body share | Diagnostic, backlog 4. |

### 1c · Maker deviations (BUILD-LOG "changes from the spec") and v1 objections
| item | v2 |
|---|---|
| M1 stub pivots from plateotty · M2 A2a/A2b back anatomical mirror · M3 W4 back cloaks flare out · M5 side near stub above the hood in the tug · M6 no far stub in side · M7 cyan taunt side face +1.0 | **ACCEPTED** as spec. |
| M4 tug stub under the cloak | **REVERTED** once the full-teardrop root lands (backlog 9). |
| v1 O-1 walk 556 → 694 ms | **OPEN → decided by the proof.** Both lengths are rendered side by side (§6.2). The game designer rules after watching them. |
| v1 O-8 "no crossfades" | **REPLACED** by the transition table (§5). |
| v1 Part C | **REPLACED** by §5 and §6. |

---

## 2 · CYAN SIZE: options, what each means, recommendation (Tim decides)

All options are shown at the one board scale (22.5 game px per tile). Heights are rest bbox heights.

| option | tiles | game px | vs thief (2.03) | vs warden (2.29) | proportion law (A0 i) |
|---|---|---|---|---|---|
| **s41 / S46 rig today** | 1.64 | 37 | 0.81× | 0.72× | Warden looms ✓. But the ghost reads as the player's pet, not its equal, and its eyes, now the main expression carrier, are the smallest they could be. Players today see a ghost ~20 % bigger, so this would shrink cyan silently. |
| **live Blender ghost** | 2.04–2.24 (by view) | 46–50 | 1.00–1.10× | 0.89–0.98× | Its height changes with facing (a 10 % pop on every turn), and in U it is as tall as the warden (2.24 vs 2.29): the warden does not loom. ✗ |
| **peer below the thief** | 1.85 | 42 | 0.91× | 0.81× | Law holds on all three counts. The ghost is a clear opponent; the thief stays the biggest friendly shape. |
| **equal to the thief** | 2.00 | 45 | 0.99× | 0.87× | Pac-Man canon (ghosts are the player's size). It matches what players see today in the D view. The warden looms by only 1.15×, and that margin must hold when the warden gets his own rig. |

**Recommendation: 2.00 tiles, the same in every view** (55 board px, `CYAN_EXPORT_SCALE` = 55 ÷ 44.4 = 1.239).
- It keeps the size players already know (no silent shrink) and the Pac-Man parity between hunter-ghosts and the player.
- It fixes the live ghost's height pop between views.
- It draws the new eyes 24 % larger (linear) than s41.
- Jev leaned the same way (0.80 on "at least thief size", low confidence).

Consequences:
- **(a) Pin the height table now.** The other three ghosts inherit 2.00 ± 0.03 tiles (peers). Pin the warden's minimum at
  ≥ 2.30 (≥ 1.15× a ghost) as an input to his track. If Tim wants the warden to loom harder, the ghost option drops to 1.85, not the warden up.
- **(b) Width.** Cyan at 2.00 tall is ~1.8 tiles wide against the thief's 1.63; the round dome makes a ghost read wider. This is
  presentation only, since collision is cell-based.
- **(c) Cache.** Cyan cells grow 1.24² = 1.54× in pixels, so codotty measures against S45's 12 MiB per figure. Fallback if refused: 1.85.
- **(d) No silent shrink.** The export gate FAILS any cyan sheet whose rest bbox differs from the pinned height by more than
  0.03 tiles in any view.

If Tim has not decided when the proof renders, the proof uses 2.00 and is labelled **SIZE PROPOSED, NOT DECIDED**. It also ships the
size card (§6.4).

---

## 3 · THIEF: changed tables only (absolute values in board px, v1 conventions; unlisted cells = v1)

### 3.1 Walk: alternating arm swing (backlog 3 + 4)
The stubs are the arms. The arm opposite the stepping cloak half swings FORWARD. In the front view (travel toward the camera),
forward = toward the camera = bigger and swung out. In the back view it is the reverse. In the side view only the near stub is
built (M6), so its swing is the side view's alternation.

| key | front | side (near stub only) | back |
|---|---|---|---|
| W1 (E_R: cloak-R out, left arm fwd) | stub-L **r +10 · s 1.10,1.10** [tip 2.4 out, bigger] · stub-R **r +2 · s 0.92,0.92** [tucked, smaller] | near stub **rf −18** [tip 3.4 fwd] (own −20 at f1) | stub-L (screen-left) **r −2 · s 0.92,0.92** · stub-R (screen-right) **r +10 · s 1.10,1.10** [tip out] |
| W2 (passing) | both **r 0 · s 1,1** | near stub **rf 0** | both **r 0 · s 1,1** |
| W3 (E_L) | stub-R **r −10 · s 1.10,1.10** · stub-L **r −2 · s 0.92,0.92** | near stub **rf +18** [tip 3.4 back] (own +20 at f9) | stub-L **r −10 · s 1.10** · stub-R **r +2 · s 0.92** |
| W4 (passing) | both **r 0 · s 1,1** | near stub **rf 0** | both **r 0 · s 1,1** |

- Trail: the stubs peak 43 ms (1 f) after the body, as v1. Body sway ±1.0 and tilt ±1° are **kept (NAT)**. Hood, cloak and hood-tip keys stay as v1.
- Side view: the near cloak panel (the plate) and the far cloak (the ×0.85 copy) keep v1's opposite swing. The regrade's form shadow
  must keep the far panel ≥ 15 % darker in luminance, so the leading corner visibly changes tone at W1 vs W3. G reports this as a diagnostic.
- Stub scale is foreshortening, not squash: ≤ ±10 %, uniform, about the stub pivot.

### 3.2 Ground contact (backlog 5, all thief clips, all views)
1. **The dip is squash about the base.** Replace every body `t y < 0` that comes from a walk dip with `s y` about the root (the ground).
   - W1/W3: `t 0,−0.8` becomes **`t (x as v1),0 · s 1.01,0.985`** (top −0.8).
   - W2/W4 keep **`t 0,+0.8`**: the hem lifts 0.8 at passing and lands at the extreme, which is a step contact rhythm.
   - The same rule applies to the stop brace X1 (`t 0,−0.5` → `s 1.02,0.96`) and the celebrate dip K1 (its t y moves into s y).
2. **Side-view lean pivots on the supporting hem corner.** For any body rf, add body `t y = +12 · sin|rf|`.
   - rf +3 → +0.63
   - rf +6 (S1) → +1.25
   - rf −3 (X1) → +0.63
3. **R ground post-pass.** After keying, measure the lowest alpha row per cell. If it is more than 0.5 game px below ground:
   - raise body t y by the overshoot, up to 1.5 board px;
   - beyond that, reduce the offending hem/cloak rotation instead, and log it with the pose name. T-e Q1 side (−3.9) is the expected case.

### 3.3 Re-keys taken (backlog 7; each is the better pose, not just a bigger number)
| pose | view | v1 | v2 | why it is better |
|---|---|---|---|---|
| I1 idle | F / B | stub-R r −15 / +15 | **r −20 / +20** | A hand on the hip must show, or it is not akimbo. |
| K3 celebrate | F | stub-R r −20 | **r −26** | The smug "too easy" elbow-out. |
| S2 start | B | cloak-R/hem r −1.5/−1 · cloak-L +1.5/+1 | **−3/−2 · +3/+2** | The follow-through past rest must read from behind too. |
| X1 stop | F / B | hood t 0,−1.5 / t 0,−1.0 | **t 0,−2.3 / t 0,−1.8** | The skid duck is the "whoa" beat. |
| X2 stop | S | hood rf +7 · near cloak rf −8 | **hood rf +9 · near cloak rf −10 [hem 4.7 fwd] · far cloak rf −10** | The hood and cloak are thrown past the braced body. Ground post-pass applies. |
| Q1 turn T-c | B | cloaks r −6 / −6 → Q2 +2.5 | **r −8 / −8 → Q2 +3.2** | The cloak swings wide on the outside of the corner. |
Rejected: A2a hood +1.5° (round-top ruling; the peek already reads by lean, visor and counter-stub).

### 3.4 Idle-break B "hood-tug" → "hide in the hood" (backlog 9 + 10)
Read: *"anyone watching?"*, the sneaky version. Stub-L pulls the brim down 2 px, and the eyes sink and narrow inside the bowl
(front room below the eyes is 3.5 px; side is 0.4 px). B1 (reach) is unchanged. B3 now springs up from −2.0 instead of −3.5.

| part | B2 f12 → hold f22 · front | side | back |
|---|---|---|---|
| hood | **t 0,−2.0 · r −3** | **t 0,−2.0 · rf +5** | **t 0,−2.0 · r +3** |
| visor | **v +1.0,−2.5 · h 0.55**. Moving hold: v x +1.0 → +2.0 by f22 (the eyes slide, peeking). One squint h 0.55 → 0.35 → 0.55 over f17–f19, `stepped`. | **v 0,−0.4 · h 0.5** | — |
| stub-L | **r +112 · t −1,+2.0** (tip stays on the lowered brim) | **rf −132 · tf 0,+1.5** | **r −112 · t +1,+2.0** |
| draw order | stub-L ABOVE cloak-L f4–f26 (v1, restored), provided the full-teardrop root is in | near stub above the hood (M5) | stub above the back cloak f4–f26 |
Other parts as v1 B2. B3: hood t 0,+0.8 (a spring of 2.8 px from B2). Check row (diagnostic): eyes 2.5 lower and 45 % narrower
under a lowered brim with the stub on it.

---

## 4 · CYAN: changed tables only

### 4.1 Expression per key pose (new eye plates; replaces every v1 `lids` / `eye` / `pupils` cell)
Parameters, per eye:
- **`lid`** = upper-lid coverage (0 = fully open; P's plate is ≥ 0.85 open at lid 0).
- **`tilt`** = lid angle. + raises the inner corner (hopeful / eager); − lowers it (focus / effort). Keep it within ±8° and inside the eye clip.
  If P's lid cannot rotate, set tilt to 0 and log it.
- **`p`** = pupil position as a FRACTION of the pupil's free travel inside the white (x, y ∈ [−1, 1], +y up). This keeps the pupil on the white by construction.
- **`ps`** = pupil scale.
- **`eye`** = eye scale (sX, sY when they differ).

Classes: **WIDE** = lid 0 and eye ≥ 1.05 · **OPEN** = lid ≤ 0.20 · **HALF** = 0.20–0.50 · **SQUINT** > 0.50.
HALF and SQUINT are allowed only as anticipations of ≤ 3 frames, or as a blink.
Side view: the same lid, tilt, ps and eye values; pupils x = travel direction; the face stays within its forward room of +1.0. Back view: no face.

| state · key | read | lid | tilt | p (x, y) | ps | eye |
|---|---|---|---|---|---|---|
| idle base C1–C4 | curious, calm, looking at you | 0.15 (breath 0.10–0.20) | 0 | 0, +0.4 | 1.00 | 1.00 |
| idle blink | | 0 → 1 → 0 over 5 f (167 ms), `stepped` close | 0 | hold | 1.00 | 1.00 |
| scan SC1 (anticipation) | "hm?" | 0.35 | −4 | 0, 0 | 0.90 | 1.00 |
| scan SC2a / SC2b | "what's that?" | 0.05 | +4 | ∓0.9, +0.1 | 1.00 | 1.03 |
| scan SC3 | back to you | 0.15 | 0 | 0, +0.4 | 1.00 | 1.00 |
| perk P1 (crouch) | gathering | 0.45 | 0 | 0, −0.2 | 0.90 | 0.97 |
| perk P2 (snap f11.5) | "ooh!" | **0** | +6 | 0, +0.6 | **1.15** | **1.08** |
| perk P3 | pleased | 0.12 | +3 | 0, +0.4 | 1.05 | 1.00 |
| float F0 / F2 | "wheee", eager | 0.08 | +2 | travel lead 0.6 | 1.05 | 1.00 |
| float F1 (low) / F3 (peak) | the eyes ride the squash | 0.08 | +2 | travel lead 0.6 | 1.05 | 1.03,0.95 / 0.98,1.04 |
| start T1 / T2 | "go!" | 0 / 0.05 | 0 | travel 0.9 (`stepped` on T1) | 1.10 | 1.06 / 1.03 |
| stop B1 (brake) | effort | 0.40 | −5 | travel 1.0 | 0.95 | 1.00 |
| stop B2 | the eyes carry on | 0.20 | 0 | travel 1.0 (+ the v1 face −1.0) | 1.00 | 1.00 |
| stop B3 | "hehe" at you | 0.05 | +5 | 0, +0.5 | 1.10 | 1.04 |
| turn N1 | eyes first | 0.05 | 0 | new heading 1.0 (`stepped`, half a frame early) | 1.00 | 1.00 |
| turn N2 / N3 | pivot / rebound | 0.15 / 0.08 | 0 / +2 | new heading 0.8 / travel lead 0.6 | 1.00 / 1.05 | 1.02,0.92 / 1.00 |
| taunt U1 | wind-up | 0.50 | −4 | on the thief 0.8 | 1.00 | 1.00 |
| taunt hops | "look!" | 0 | +6 | on the thief 0.9 | 1.15 | 1.08 |
| taunt U2 (hold f21–f33) | "look at me!" | **0** | **+8** | on the thief 0.9 (moving hold: y 0 → +0.15) | **1.20** → 1.15 | **1.10** |
| taunt U3 | recovery | 0.12 | +2 | travel lead 0.6 | 1.05 | 1.00 |

- The v1 lid rest of 0.14 is withdrawn; lid 0.14 on the crescent plate was the sleepy look.
- The s41 blink overlay is re-rendered for the new lid and plays in the idle base only, as v1 Part D.
- Taunt aim is quantised to the thief's screen SIDE (RG-C5, as v1).

### 4.2 Scan face slide (R2 / NAT)
SC2a / SC2b face `t base ∓ 0.8` → **`t base ∓ 2.0`** (front room ±2.9), with the highlight counter-shifted ±0.6.
Looking to the side turns the face on the dome, like a head turn. The lean stays ±4° as a secondary move.

### 4.3 Hem and cell (backlog 2 + 11)
- **Hem rule:** the hem bottom is the lowest edge of the silhouette in every cell. R clamps any hem-6 up-key to the value where the
  hem bottom meets P's extended body bottom. The expected values replace v1's +2.0 / +1.5 with ≤ +0.8 at T2 F/B, B2 B and B1 B.
- **Start T2 whip moves outward:** hem-6 **t 0,+0.8** plus **wave-root s 1.08,1** (the skirt flares on launch instead of lifting).
- **Stop B2** gets the same treatment: wave-root s 1.06,1.
- **Cell headroom:** every cyan bake cell gets +4 game px at the top at 2.00 tiles (C sizes the cell; the draw anchor is unchanged). The hop is not capped.

### 4.4 Float phase (needed for §5)
- The cyan float phase runs continuously on distance, `(g.step + g.prog) / 1.5`, as the engine's own ghost walk does. The origin resets
  only at a move edge; v1's resets at the end of turn and taunt are withdrawn.
- A ghost starts on a cell and turns on cell centres, so a turn clip (entered 67 ms = 0.24 squares early) always starts at one of
  exactly **three** float phases: **0.172, 0.506, 0.839**.
- The taunt is 1250 ms = 4.5 squares = exactly 3 float cycles. Entered on a seam, it exits on a seam.

---

## 5 · TRANSITIONS: one choice per boundary (replaces v1 O-8)

**What the current pipeline supports.** The engine blits BAKED cells; there is no skeleton at runtime.
- **(a) pose swap:** supported today. The engine switches sheet or frame on the frame the state changes. No double contour. It needs a matched frame, or a strong pose that is meant to pop.
- **(b) authored transition clip:** supported today as one more baked clip. start, stop, turn and idle-break already are this. Each costs cache frames.
- **(c) skeletal mix:** NOT available at runtime. In Spine it interpolates bones inside ONE skeleton, so it never shows two outlines.
  To use it here, it is BAKED: R renders the mixed frames as short variant clips (Spine AnimationState mix, or lerped keys),
  and C picks the variant by (from-state, phase bucket). Presentation only.
- **(x) runtime alpha cross-fade:** the only runtime blend the engine has (the warden loom). It is allowed only between sheets that register
  pixel for pixel, and never across a pose change, because that is where the double contour comes from.

**Input law.** A (c) mix never touches the input-response bones:
- thief: body, hood, visor (the root is never keyed);
- cyan: body, hover, pupils.

These cut to the new pose at 100 % on the input frame. Only the soft bones mix: hood-tip, cloak hems, stubs, hem chain.
The mix weights of the NEW pose on frames 0 / 1 / 2 are **0.5 / 0.8 / 1.0** (ease-out), so nothing lags the input by a frame.

| # | boundary | type | why |
|---|---|---|---|
| T1 | thief idle ↔ idle, idle → idle-break, break → idle, start → walk, turn → walk, stop → idle, celebrate → idle | (a) matched | The frames are identical by construction. **New:** the idle clock origin resets at the end of the stop (C memo), so stop f6 = I1 = idle f0. The v1 `play.clockMs` idle clock would pop up to 1.9 px here. |
| T2 | thief idle → start (input) | (a) strong-pose swap into (b) the start clip | S1 is the response. Any blend from idle would delay the visible response. |
| T3 | thief idle-break A → start (input) | (a) swap | The hood pops back ≤ 5 px. It reads as "caught looking". |
| T4 | thief idle-break B hold → start (input) | **(c) soft-bone mix, 1 variant** (from B2) | A plain cut teleports stub-L ~15 px from the brim to the side, which is a glitch, not a gag. Body, hood and visor cut; the stub and hems swing down over 3 f. The proof renders (a) next to (c) to decide. |
| T5 | thief walk → turn (turn cell) | Q0 visor lead (a runtime layer offset, ≤ 139 ms, not a blend), then (a) view swap into (b) the turn clip | The view swap hides the phase reset. |
| T6 | thief walk → stop (release) | **(c) soft-bone mix, 4 variants** (phase buckets W1–W4, nearest) | X1 (body/hood/visor) is on the release frame at 100 %. Hood-tip, hems and stubs start from where the walk left them and swing into X2, which is real follow-through instead of a cloak pop. The proof renders (a) next to (c). |
| T7 | thief turn → stop, start → stop, turn → turn | (a) | Rare, fast. The newest strong pose wins. |
| T8 | thief walk / idle → celebrate (cash-out) | (a) swap into K1 | The dip is the strong beat. RG-C5: the same clip for every cash-out. |
| T9 | cyan idle ↔ scan / perk, float ↔ float, float → taunt (at a seam), taunt → float | (a) matched | Seams by construction (§4.4). |
| T10 | cyan idle → start, float → stop | (a) strong-pose swap | T1 / B1 are strong squash poses. |
| T11 | cyan float → turn (T − 67 ms) | **(c) hover carry, 3 variants** (the three entry phases, §4.4) | The v1 cut pops the hover by up to 2.5 px (F1 ↔ F3). Baked with the float on track 0 and the turn (no hover keys) on track 1, so the bob continues through the turn. The pupils still snap `stepped`, and that is the read. |
| T12 | cyan junction during a taunt | (a) view swap at the same cell index | As v1. The taunt continues. |
| T13 | anything → hit / strike / spook / caught (outside this proof) | (a) | Reactions outrank everything. |

Cache cost of the (c) variants: thief T6 4 × 6 f × 3 views = 72, T4 5 f × 3 = 15; cyan T11 3 × 7 × 3 = 63 (replacing 21).
If C's budget refuses, the fallback is (a), and the proof already shows what that costs.

---

## 6 · ROUGH MOVING PROOF (rigotty renders next; animotty judges; fine polish waits for it)

### 6.1 Common set-up
- **Background:** the real plate `characterpacman/board-plate-XL.png`, a crop of a real lane section near the board centre (R picks the
  lane that fits the path below and prints its cells). Characters stand on the lane's cell centres; the root is the lane midpoint, as the engine does it.
- **Camera:** fixed (no follow). The crop covers the path plus 1 cell of margin.
  - **1×** at the one board scale (22.5 game px per tile, the truth).
  - **3×** rendered natively at 3× (clean, not upscaled), for judging detail.
- **Player emulation:** frame selection exactly as the engine does it.
  - The walk frame is `floor(phase × 16)`, phase by distance.
  - Clips play at their own fps from entry (thief 24, cyan 30).
  - Output is 60 fps, so the held frames are the engine's.
- **Engine layers:** the contact shadow ON (it is the ground-contact read). Every v1 Part D switch-off applied. No spotlight, rim or FX.
- **Deliverables:** in `output/cast-expressive-20260924/proof-rough-r1/`:
  - per strip: `<name>-1x.webm` + `.mp4`, `<name>-3x.webm` + `.mp4`, and a contact strip PNG;
  - `PROOF.html` with side-by-side playback, loop, 0.25× speed and frame step;
  - labels in the frame: the state name, and ▲ on input frames.

### 6.2 THIEF: two lanes side by side, the same script, the same travel speed (7.2 c/s)
Lane A walks at **694 ms** (5 cells per cycle, v1 O-1). Lane B walks at **556 ms** (4 cells per cycle, the engine today). The poses are
identical; only the distance-to-phase mapping differs. That makes the dip 2.9 Hz vs 3.6 Hz and 43.4 vs 34.7 ms per walk frame.
Optional lane C: the live sheet (`player/walk_*`) on the same path with today's engine effects, for old-versus-new.

| # | state | view | duration | boundary into it |
|---|---|---|---|---|
| 1 | idle | D | 1125 ms (1 cycle) | — |
| 2 | ▲ input L: start overlay on the walk | L | 208 ms (inside #3) | T2 (a) |
| 3 | walk L, **10 cells** | L | 1389 ms | matched (A: 2.0 cycles · B: 2.5 cycles) |
| 4 | Q0 visor lead over the last 139 ms of #3, then **turn L→D** at the corner cell | D | 250 ms (inside #5) | T5 |
| 5 | walk D, **6 cells** | D | 833 ms | matched |
| 6 | ▲ release: **stop** | D | 250 ms | T6 **(c)**. Lane A and B both use (c); the (a) version is in strip I-8. |
| 7 | idle | D | 1125 ms | T1 (clock reset) |
| 8 | ▲ cash-out: **celebrate** E = D | D→L→U→R→D | 1250 ms | T8 |
| 9 | idle | D | 563 ms (half cycle, end) | matched |
Total ≈ 6.5 s. Path: 10 straight cells, a corner, 6 cells. If the plate has no such lane near the centre, use ≥ 8 + corner + ≥ 5 and print the counts.

### 6.3 CYAN: one lane (at the size from §2)
| # | state | view | duration | boundary into it |
|---|---|---|---|---|
| 1 | idle base with the **perk insert** forced on cycle 1 | F | 1700 ms | — |
| 2 | start (travel R) | S | 167 ms (inside #3) | T10 |
| 3 | float R, **6 squares** | S | 1667 ms | matched |
| 4 | **turn R→D** (the entry phase is whichever of the three §4.4 falls out) | F | 233 ms | T11 **(c)** |
| 5 | float D, 3 squares | F | 833 ms | matched |
| 6 | **taunt** (thief placed screen-right, out of frame) | F | 1250 ms (4.5 squares) | at a seam, matched |
| 7 | float D, 1.5 squares | F | 417 ms | matched |
| 8 | **stop** | F | 200 ms | T10 |
| 9 | idle base | F | 850 ms (half cycle, end) | matched |
Total ≈ 7.1 s. The taunt comes before the stop because a taunt only happens while travelling (v1 D7), which is the true game order.
Path: 6 squares, a corner, then ≥ 9 squares. If the lane is shorter, put a second corner inside the taunt and let it play as I-14.
Optional lane B: the live Blender ghost on the same path.

### 6.4 Size card (a still, 1× and 3×)
A rest line-up on the plate, left to right: the warden (live, 2.29), the thief (new rig, 2.00), then cyan at 1.64 / 1.85 / 2.00, and the
live Blender cyan (D and U). Heights are printed under each figure in tiles and game px. This is the picture Tim decides §2 from.

### 6.5 Interruption strips (each ≤ 2 s, 1× + 3×, same camera; the input frame ▲ and the first changed frame are printed and must be the same frame)
| id | case | transition | render |
|---|---|---|---|
| I-1 | thief input at idle I2 (inhale top) | T2 | (a) |
| I-2 | thief input during idle-break B hold (f15) | T4 | **(a) and (c) side by side** |
| I-3 | thief input during idle-break A peek hold (f9) | T3 | (a) |
| I-4 | thief turn with the walk at W3 on the turn cell | T5 | (a) |
| I-5 | thief second turn within 250 ms | T7 | (a) |
| I-6 | thief stop at turn f2 | T7 | (a) |
| I-7 | thief release at start f2 | T7 | (a) |
| I-8 | thief stop from walk W2 (the worst bucket: cloaks crossing) | T6 | **(a) and (c) side by side** |
| I-9 | thief cash-out while walking L at W2 | T8 | (a) |
| I-10 | cyan start during the scan hold | T10 | (a) |
| I-11 | cyan turn at each entry phase (0.172 / 0.506 / 0.839) | T11 | **(a) and (c), 3 rows** |
| I-12 | cyan stop at turn f3 | T10 | (a) |
| I-13 | cyan float → stop at F3 (peak) | T10 | (a) |
| I-14 | cyan junction during a taunt | T12 | (a) |
Taunt suppression during the thief's hit is a state rule, not a picture; C verifies it in code.

### 6.6 What the proof is judged on (animotty + Tim; numbers are diagnostics)
1. Watched at 1× over ≥ 2 cycles: does the thief visibly step left-right (can you tell which side steps)? Is it one frame repeated? Does it limp?
2. **556 vs 694:** tempo and energy at the same speed. Watch whether 694 reads as gliding (2.5 cells per step on a 2-tile figure) and whether 556 reads as jittery (3.6 Hz dip).
3. Does every key pose survive at 1× (the S1 drag, X2 throw, K2 flare, K3 side-eye, cyan P2 "ooh", U2 "look at me")?
4. Cyan: does he look curious and enthusiastic in every state, with no sleepy face held anywhere?
5. Transitions: any double outline, pop or teleport? For I-2, I-8 and I-11: is (c) clearly better than (a), enough to pay its cache?
6. Control: every ▲ frame equals its first changed frame (hard).
7. Defects (hard, §0.1): ground, tears, clipping, size.

---

## 7 · Gameplay limits (unchanged, restated) and engine deltas

- **Limits.**
  - Thief input is never delayed: root never keyed, response on the input frame, (c) never on response bones.
  - RG-C5: celebrate by entry facing only, taunt aim by screen side only; no clip reads a stake, win, streak or balance.
  - No legs.
  - The engine switch-off list per clip is **v1 Part D, unchanged**. Every transition variant (T4, T6, T11) inherits the row of the clip it enters.
- **Engine deltas for C** (presentation only, behind the flag).
  - (1) Reset the thief idle clock origin at the end of the stop.
  - (2) Cyan float phase continuous on distance; reset only at a move edge (v1 D1 is amended).
  - (3) Transition-variant lookup by (from-state, phase bucket) for T4, T6, T11.
  - (4) Cyan bake-cell headroom +4 game px.
  - (5) The cyan pinned-height export gate (§2 d).
  - (6) `WALK_CELLS_PER_CYCLE` for the new thief set stays a per-set constant, 4 or 5 after the ruling (§6.2).

## 8 · Open for Tim
1. Cyan size (§2): recommendation 2.00 tiles; the size card shows all options.
2. Walk tempo, 556 vs 694 ms (§6.2), after watching the proof.
3. After the proof: keep (c) for T4 / T6 / T11, or accept the cuts and save the cache.
