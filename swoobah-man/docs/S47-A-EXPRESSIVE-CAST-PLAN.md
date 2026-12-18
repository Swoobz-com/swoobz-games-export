# S47 track A v2: EXPRESSIVE CAST, execution plan (orchestrator, 2026-09-24)

Brief (verbatim): `docs/S47-A-EXPRESSIVE-CAST-BRIEF.md`. Audit data: `output/cast-expressive-20260924/audit/`
(`rigid_audit.py` → `rigid-audit.json`). Reference sheet: `output/motion-overview-20260924/SWOOBAH-CAST-MOTIONS.html`.
Earlier rig test: `output/rig-compare-thief/JUDGE-ANIMOTTY.md`.

## 0 · Phase 1 audit: what is measured (known) and what is not yet (open)

### 0.1 What the game uses (from `js/xlplay.js`)
| figure | sheets in the game | rig / parts / face control | the engine adds on top |
|---|---|---|---|
| thief | `assets/player` walk 12 fr × 4 dirs, `player-clips` idle_break 30 / hit 72 / celebrate 30 | trellis GLB, ONE fused mesh, animated at the ROOT only (hover, squash, tilt, emissive pulse); no skeleton, `hem=None`; the face is an emissive visor in the texture, with no face control | start squash 6 % 140 ms, stop overshoot 240 ms, lean 5°, idle breath 0.9 Hz 3 %, hit recoil 20 % 420 ms + flash 0.55, idle_break after 2.6 s then every 4.8 s |
| warden | `assets/hunter` walk, `hunter-loom` (the SAME model rendered pitched 13°), `hunter-clips` search 30 / lunge 60 / caught 30 / withdraw 30 | GLB, root-only keys; the visor band is emissive | coil 10 % 180 ms, settle 220 ms, lean 7°, breath 0.55 Hz, loom mix by lane distance (6 cells) + visor glow pulse 1.6 Hz |
| 4 ghosts | `ghosts-small/<c>_<dir>` walk 12 fr, `ghost-clips/<c>/<clip>/small_*` taunt 30 / sprint 12 / strike 24 / spook 48 | ONE ghost.glb recoloured four times; hem shape key; pupils baked in the texture | engine-drawn blink lids (per-frame eye boxes), turn lean 12° + stretch 6 %, junction squash 12 % / stretch 8 %, breath phase offsets |
| cyan, violet s41 | `assets/cast-s41/<c>` idle 30 / move 24 / move_in 3 / move_out 3 / power 12 / turn 3 / blink 3, front/side/back, behind `?cast=s41` | Spine, 20 bones: root, hover, lean, body, wave-root, face, eye-L/R, **pupil-L/R, lid-L/R, mouth**, highlight, hem-1..6 | s41 path: blink clock (3.2/4.0 s), walk cycle 2 tiles, rim light |
| cyan S46 | `output/spine-s46/cyan/idle-*` 51 fr = 1.70 s, matte, NOT wired | the same 20-bone rig; hem 6 bands baked physics | none (not wired) |

### 0.2 Measured on the sheets (known)
- **The four live ghosts move identically.** For each of the five clips (float, taunt, sprint, strike, spook), the
  front-view curves of height, width and vertical position correlate at **r = 1.000** between every pair of colours.
  They are one animation in four colours; silhouette change matches to three decimals.
- **The live walks are mainly whole-body motion.** A single rotate + scale + translate of frame 1 explains
  **84 %** of the thief walk's silhouette change (front 84 %, side 83 %), the warden walk 64 % front / 80 % side,
  the loom 67 % / 82 %, and the ghost sprint side view 85 %. Vertical bob is 7–8 % of the figure's height in every walk.
- **s41 moves little, and front == side.** idle / move change the silhouette 6–9 % (live walks 12–13 %). start /
  stop / turn are 3 frames with 1–4 % height change. power-stand (raw 0.04) moves LESS than move, so it has no
  posture of its own. For cyan, the front and side sheets of idle and power are the same motion (identical numbers).
  Cyan and violet do differ (idle 0.064 against 0.090).
- **S46 idle is subtle.** The silhouette changes 4 %, bob 0.5 % of the height. It is articulated (almost nothing is
  whole-body), but at game size it reads as calm, not as character.
- **Thief visor:** the loop seam jumps −8.8 / −7.2 / −8.4 against ≤ 1.6 elsewhere (animotty, 2026-09-23).
- Not usable: the tilt number from the moments. Round shapes flip the principal axis, so it is left out.

### 0.3 Not yet measured (open, part of phase 1b)
- **Behaviour in the running game:** an in-game capture (60 fps, desktop + phone portrait) of each state, to see
  how engine squash / lean / breath stack on top of the sheet. Planned as phase 1b (animotty, read-only).
- Which gameplay event starts each clip, and how much time it gets: the warden's lunge stage is 62 ms, withdraw 434 ms, and the strike covers 180 ms (TIK_STRIKE_MS). Codotty maps them in phase 1b.

### 0.4 Action matrix
| character | action | current problem (measured / seen) | wanted performance | adjustment |
|---|---|---|---|---|
| thief | idle | no idle of its own: walk frame 1 + engine breath of the whole block | mischievous: weight on one side, looks around curiously, visor "winks" | new idle + 2 incidental gestures (peek left/right, shrug) |
| thief | move | 84 % whole-body, bob 8 %, one hop | clear left-right step: cloak halves alternate, stubs swing opposite, hood lags | parts rig (cloak L/R, hood, visor, stubs); engine squash + lean off for this clip |
| thief | start / stop / turn | only engine squash 6 % + lean 5 %, identical for every direction | push-off with the cloak left behind; brake with follow-through; head first into a corner | own move_in / move_out / turn, anticipation ≤ 1 frame before the translation starts |
| thief | hit | 3 s clip + engine squash 20 % + flash on top: doubled | hard hit pose, visor flicker, shake-off recovery | new clip, engine recoil scaled down to what the clip does not carry |
| thief | celebrate | whole-body bounce 27 % | smug: spin, a pose held for a moment, visor wink | new clip, SAME for every win (RG-C5) |
| warden | move | 64–80 % whole-body | heavy: weight shifts per step, visor aimed forward | parts rig (hood, shoulder mass, visor band, hem) |
| warden | loom | the same model pitched 13°, whole-body tilt | leans in and zooms in on the thief, visor narrows | loom as a pose layer on the rig, not a second sheet |
| warden | search | whole-body, no direction | aimed gaze: visor leads, body follows, pauses | new clip; head/visor as a separate bone |
| warden | lunge | stage is 62 ms, the wind-up does not fit | readable wind-up (pull back), punch, solid recovery | wind-up in the preceding approach stage, lunge on the event |
| warden | caught / withdraw | "one slow bob" / whole-body | dominant closer / stubborn retreat | new clips |
| 4 ghosts | float | r = 1.000 between colours, pupils fixed | each its own float: cyan springy, violet hesitant, pink spinning, white slow long waves | Spine rig per ghost (s41 parts route) with its own key table |
| 4 ghosts | taunt / strike / spook | identical, eyes do nothing | cyan enthusiastic, violet big startle, pink cheeky asymmetric, white calm then a sudden burst | per ghost its own clip + gaze/lids/mouth in the action |
| cyan / violet s41 | start / stop / turn | 3 frames, 1–4 %, invisible | visible response to acceleration and direction | longer clips (±6–10 frames), with gaze leading |
| cyan / violet s41 | power | moves less than move, no posture | different intent: chasing, eyes narrowed, hem streaming | new pose set |

## 1 · Phase 2: personality bible (text, no CPU load)
Owner: game-designer + animotty (claude-opus-5-5), then `CAST-PERFORMANCE-BIBLE.md` per character: tempo (beat in ms),
base posture, signature gesture, gaze behaviour, what the character WANTS in each state, and what it may NEVER do
(against sameness). Keeps the roles: thief = player, warden = the danger, ghosts = peers of equal size.
Gate: the bible, not the renders, carries the difference first. Six characters × eight actions in one table, and no two
cells may share the same verb + tempo.

## 2 · Phase 3: key poses BEFORE smoothing
Per action three poses (wind-up / main action / recovery), as STILL pose boards at game size (45 px) and at 4×.
The user sees these boards before anything is in-betweened. Method: `keyframe-animation` skill (key tables with
ms, easing, holds). Pose readability is checked at 45 px as a silhouette (black fill). Direction must read without the face.

## 3 · Phase 4+5: proof on thief + cyan
- **Cyan:** S46 rig (20 bones, face control) → idle (S46 as the base, + gaze scanning + a springy accent), move,
  move_in, move_out, turn, taunt (enthusiastic), front/side/back. Maker rigotty, verifier gateotty, judge animotty.
- **Thief:** needs a rig first. **Recommendation: 2D Spine cutout** from the four existing view plates
  (`assets/skins/thief/views`, front/left/back/right 512) with parts: cloak L/R, hood, visor, two stubs, body. The
  same route and engine path as the ghosts, with face control (visor = eye). The hidden areas behind the cloak halves
  are filled by inpaintotty. Alternative: bones on the GLB in Blender. The rig test showed that fused AI meshes limp
  and crease (V1/V2), so not preferred.
- Demo: one continuous sequence per figure (idle → start → move → turn → stop → action → idle), rendered at game
  size and at 4×, old next to new.
- Loop: poses/timing → animotty judge → fix, until the difference is obvious at once. Then the user decides go/no-go.

## 4 · Phase 6: the rest of the cast
Violet → pink → white → warden, each with its own bible performance on the same quality bar. Pink and white first
get a Spine rig through the s41 parts route (plateotty + inpaintotty), and the warden gets the same cutout route as the thief.

## 5 · Integration (codotty, behind a flag until approved, e.g. `?cast=s49`)
- Direct control: movement starts on the input frame; a wind-up is at most a pose overlay, never a delay.
- Visuals on the gameplay position: the sprite root stays on the entity cell; hit radius unchanged.
- Events: clip starts on the event that already exists (tik, lunge stage, celebrate on the settle). Wind-ups that
  do not fit in the stage move to the stage before it.
- Per-action transitions: crossfade 100–150 ms for idle ↔ move, CUT for hit/strike (a strong pose must not be blended away).
- **No doubling:** engine squash, lean, breath and junction squash go to 0 for any clip that carries its own
  (precedent: PLAYER_BOB_FRAC 0.09 → 0 in S32).
- Check: every direction, seamless loops (seam ≤ normal step), no blinking highlights (visor seam), clipping, 3 Hz law.
- **Performance and S45:** more clips/frames = more cache bytes. The S45 budget is 12 MiB per figure (72 MiB desktop).
  Every new clip set is measured against it (`cache-breakdown.mjs`, histogram).
- Calm variations independent: idle gestures on their own clock per figure (golden-ratio phases, as with blink).
- Supporting effects (dust, sparks) only AFTER the character animation convinces on its own.

## 6 · Acceptance (measurable, per brief)
| criterion | measurement | pass |
|---|---|---|
| actions readable without labels | blind test: jesse (fresh player) + a Jev `choice` over the action names on unlabelled GIFs at game size | ≥ 90 % correct per character |
| own personality | cross-character correlation of the silhouette curves per shared action | r < 0.6 (now 1.000) |
| body parts cooperate | whole-body share of the walk / float | < 50 % (thief now 84 %) |
| follow-through | lag of cloak / hem / hood relative to the body | 80–160 ms, measured |
| expression readable at 45 px | gaze shift of the pupil/visor at board size | ≥ 2 px, direction correct in the blind test |
| rest vs energy | per character at least 1 hold ≥ 150 ms per action + calm idle | present in the key table |
| playable | input → first displacement frame | 0 frames of delay |
| engine | s38 md5, play gate 72/72, S45 budget, RG-C5, 3 Hz | green |
Deliverables: plan (this file), animations, updated character sheet with old/new, a short capture in the real game.

## 7 · Team and verification
Makers: rigotty (Spine), plateotty + inpaintotty (parts, hidden areas), codotty (engine wiring). Judges: animotty
(motion), game-designer (personality), jesse (readability). Verifiers: gateotty (rig numbers), verotty (engine), fable
diff-only. Jev routing logged before every dispatch. Rule 2: no substitution on quota/429.

## 8 · Order against S45 and the recorded order (OPEN for the user)
Recorded: S45 → C → B → A. Tim's rule: no new build before S45 is green. This brief moves A to the front.
Phases 1b–3 (audit capture, bible, pose boards) touch no product file; phases 4+ render heavily (CPU) and would
spoil the S45 round 20 measurements if they ran at the same time. Engine wiring touches `js/xlplay.js`,
which S45 has uncommitted (round 19): wiring only after the S45 commit.
