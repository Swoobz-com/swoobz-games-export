# SWOOBAH MAN · CAST PERFORMANCE BIBLE (S47 track A v2, phase 2)

Author: game-designer, 2026-09-24. Governing brief: `docs/S47-A-EXPRESSIVE-CAST-BRIEF.md`. Plan: `docs/S47-A-EXPRESSIVE-CAST-PLAN.md` § 1.
Design text only. Phase 3 (pose boards at 45 px and at 4×) checks every claim in this file before anything is in-betweened.

## 0 · Ground truth this bible is built on (verified in `js/xlplay.js`, 2026-09-24)

| fact | value | source |
|---|---|---|
| thief speed, control | 7.2 cells/s; moves on the input frame; `play.want` = the queued turn, taken at the next cell (≤ 139 ms away) | `PLAYER_SPEED_CELLS_PER_S`, play state |
| thief walk phase | distance-driven, 4 squares per cycle → 556 ms cycle, 278 ms per step | JUDGE-ANIMOTTY § 1 |
| thief clips | hit / celebrate / idle_break each `CLIP_MS` 1250; hit outranks celebrate outranks idle_break; idle_break after 2600 ms parked, then every 4800 ms | `playerClip()` |
| thief celebrate | fires on `cashout` with no Buster only (rope or CAP 5000x) | `case 'cashout'` |
| power pellet | NOT a rung, no ladder move, no effect on ghosts; pellet law: it just vanishes, no pickup animation | `eatPowerPellet`, ALIVE-BRIEF § 0 |
| ghost speed, pauses | 3.6 cells/s = 278 ms per square; the walker picks a direction at every junction and only stops on a strike | `updateGhosts`, S44 note |
| ghost sprint (= "power") | the tik chase at 28 cells/s; loop period 500 ms today, one constant for all four | `TIK_RUN_CELLS_PER_S`, `GHOST_SPRINT_LOOP_MS` |
| ghost strike | contact holds 180 ms (`TIK_STRIKE_MS`) inside a 500 ms clip; the recovery plays while it walks away | `GHOST_STRIKE_CLIP_MS` |
| ghost taunt / spook | taunt 1250 ms on ~1 square in 23 (step hash); spook 1000 ms within 1 square of the thief, 5200 ms cooldown; both play WHILE the ghost keeps travelling | `GHOST_TAUNT_*`, `GHOST_SPOOK_*` |
| warden stages | step 62 ms (16 cells/s). Script A: approach 620 ms (10 steps, shared by fake and real) → beat: lunge (real) or withdraw (fake). Script B (1 in 4): approach → search 350 ms (shared) → fake withdraw / real approach2 → lunge | `HUNTER_*`, Script B block |
| warden clips | lunge stage 62 ms, clip 750 ms runs on into caught; caught loop 2000 ms; withdraw stage 434 ms, clip 700 ms; path precomputed (`h.path`) | `hunterClip()`, `hunterSegment()` |
| hard fairness rule | fake and real Busters must be indistinguishable up to the beat (Tim 2026-08-27: "ze mogen niet te onderscheiden zijn") | Script B block |

Rigs (after the rebuild, all 2D Spine cutouts): ghosts 20 bones (root, hover, lean, body, wave-root, face, eye-L/R,
pupil-L/R, lid-L/R, mouth, highlight, hem-1..6), float only. Thief: body, cloak-L, cloak-R, hood, visor, stub-L, stub-R.
Warden: hood, shoulder mass, visor band, hem. No legs, feet or new limbs anywhere; the warden has no arms, so everything he does is driven by his shoulders.

### 0.1 Cast-wide laws (apply to every cell below)
- **RG-C5.** Celebrate, hit, spook, caught and every other reaction are ONE clip each, identical for every stake,
  win size (1.00x cash-out and the CAP 5000x play the same celebrate), tik size, streak and balance. No tiers, no
  intensity parameter, and no clip input reads round money.
- **Direct control.** Nothing plays before the thief's first displacement frame. For the player, anticipation
  becomes drag: the body goes first and the soft parts trail behind it (D2).
- **Gameplay position.** Every clip is a pose on the entity's own cell. The sprite root never leads or lags the
  gameplay position; overshoot lives in soft parts (cloak, hood, hem, face bone) only. Hit radii are unchanged.
- **No vibration.** Nervousness and excitement come from holds and hitches, never from tremor. Every repeated
  oscillation stays ≤ 3 Hz (period ≥ 334 ms), and so does any luminance change (flash law). This retires the old "trillen" power note.
- **Motion-sickness law.** The camera never moves. All motion stays inside the figure's own box.
- **45 px read.** Each state's "must read" is a silhouette change (lean, stretch, roll, a part leaving the outline)
  or a gaze change (pupil/visor shift ≥ 2 px, lid covering ≥ half the eye, visor narrowed to ≤ half height). The
  mouth is never the one thing that must read.
- **Proportion law (A0 i).** Squash and stretch preserve volume. The largest stretch in the cast is violet's
  spook at 15 %, and it is used nowhere else. The four ghosts stay peers; loom stays inside the warden's own height class (≤ +8 %).
- **No doubling.** Engine squash, lean, breath, junction squash, coil (180 ms) and settle (220 ms) go to 0 for every clip that carries its own version.
- **Every view.** Key tables are authored per view (front, side, back; side mirrored for L/R). The thief's side
  walk must reach a half-cycle energy ratio of 0.85–1.15 (the V1/V2 limp lesson).
- **Holds.** Every one-shot action has at least one hold ≥ 150 ms. Exempt: transition clips under 250 ms, locomotion
  loops (a hold there reads as a stutter; violet's 150 ms hitch is the deliberate exception) and ghost strikes, whose
  contact hold is capped by the 180 ms `TIK_STRIKE_MS` budget (only white's reaches 150).

## 1 · The six characters

Base beat = the rhythm unit each figure's clips are built from. Ghost float loops are distance-driven, so the
beat is fixed by the number of squares per loop at 3.6 cells/s (278 ms per square).

### THIEF (the player)
- **Essence:** a pickpocket who thinks nobody has noticed yet.
- **Wants:** to sweep the board clean and get out before anyone looks.
- **Base beat:** 278 ms, an even two-beat tick-tock (L, R): one step at 7.2 cells/s over the 4-square cycle.
- **Posture:** weight on stage-right; cloak-R hangs 1 px lower; hood tip trails and tilts 4° against the weight; visor sits 1 px off-centre toward travel.
- **Signature:** **the cloak swish.** Stub-R sweeps cloak-R back and out like a cape while the visor narrows to a
  slit. Body part: arm stub + one cloak half. Direction: horizontal, backward.
- **Gaze:** the visor is the whole face. It leads turns from `play.want` (up to 139 ms before the body), slides
  toward the nearest danger when the figure stands still, narrows to a slit for smugness and pain, and never widens past its rest size (surprise is not its register).
- **Never:** wind up before moving; hop both cloak halves together (that is the rejected S36 one-pulse hup); bob
  more than the S36 ceiling (3.5 px peak-to-peak per cycle); attack; look smug on a hit; get a different reaction for a bigger win.

### WARDEN (the Buster, the danger)
- **Essence:** a jailer who does not hurry because he does not need to.
- **Wants:** to put his weight on the thief and keep it there.
- **Base beat:** 310 ms plant-and-hold (5 steps × 62 ms): the weight lands on the accent, then holds for 60 % of the beat.
- **Posture:** shoulder mass carried 3° low on his left, hood pitched 5° forward, hem hanging dead straight at rest.
- **Signature:** **the roll-and-plant under a level visor.** The shoulder mass rolls onto one side and lands while the
  visor band stays dead level and aimed, counter-rotating the roll like a turret. Body part: shoulder mass. Direction: lateral roll plus a downward plant.
- **Gaze:** the visor band locks on the thief and leads his turns by 2 steps (124 ms), reading only squares
  up to `path[n]` and never the beat square. It narrows to half height when he looms, sweeps only in search, and looks away only at the end of a withdraw.
- **Never:** bounce or hop; fidget; let the visor wander while hunting; move differently for a fake and a real Buster
  before the beat; gloat, nod or celebrate over a bust (the bust is a loss for the player; he is dominant, not mocking).

### CYAN (ghost)
- **Essence:** a puppy that just found the ball.
- **Wants:** to be where the action is, right now.
- **Base beat:** 417 ms spring (1.5 squares): a drop, then a rise with a 1 px overshoot.
- **Posture:** upright with the face bone 1 px high in the body, lids open at 80–100 %, and the hem short and springy (lag 120 ms).
- **Signature:** **the perk-up.** The face bone jumps +2 px, the lids snap fully open and the hem flicks down. Body part: face + lids. Direction: UP.
- **Gaze:** the pupils lead travel by 2 px and arrive first on every turn (frame 0). They scan left and right when
  nothing happens and lock on the thief in taunts. The S46 idle strip reads as heavy-lidded; cyan's lids open, and the dreamy lid belongs to white.
- **Never:** droop; lean away; look backward (violet's move); hold any pose longer than 500 ms.

### VIOLET (ghost)
- **Essence:** the one who checks twice before crossing the street.
- **Wants:** to get this over with without being noticed.
- **Base beat:** 833 ms creep-and-hitch (3 squares): 683 ms drift, then a 150 ms pose hitch.
- **Posture:** leans back 3° against travel, hem tucked narrow (−4 % width), lids at 60 %.
- **Signature:** **the side-peek.** The face bone slides 2 px to the body's edge, the pupils cut backward and the
  body leans the other way. Body part: face + pupils against a counter-lean. Direction: SIDEWAYS and BACKWARD.
- **Gaze:** a short lead (pupils move at frame 0, the body at 80 ms), then one glance back per loop. It never holds eye contact with the thief for longer than 200 ms.
- **Never:** spring upward with an overshoot (cyan's move); roll or spin (pink's); tremble (D7); come to a full stop of the root (the walker never pauses).

### PINK (ghost)
- **Essence:** the class clown who knows you are watching.
- **Wants:** attention, from the thief and from you.
- **Base beat:** 694 ms swing (2.5 squares), long-short 463 + 231: a syncopated "da-DUM".
- **Posture:** never upright. Tilted 10° to one side at rest, one lid at 70 % (a lazy wink), hem flared on the tilted side.
- **Signature:** **the twirl.** A full in-plane roll (around the view axis, hem swinging round like a skirt) ending
  in a cocked, winking hold. Body part: whole-body roll + one lid. Direction: ROTATION in the picture plane.
- **Gaze:** the pupils stick to the thief when it is within 6 squares, so pink often looks where it is not going. Its lids are asymmetric in every state.
- **Never:** a symmetric pose held longer than one beat; cower or droop; roll at every junction (the full roll is kept for the taunt, so it stays special).

### WHITE (ghost)
- **Essence:** a sleepwalker who wakes up furious for exactly one second.
- **Wants:** to be left alone to drift. It will do its job, loudly, and then go back to sleep.
- **Base beat:** 1667 ms swell (6 squares), with bursts ≤ 100 ms that happen only on events.
- **Posture:** sits low (−3 %), hem pooled wide (+6 %), lids at 40 %, pupils drifting up and away.
- **Signature:** **the melt.** The body sinks, the hem spreads outward and the lids sag over 2 s, until the
  figure jolts. Body part: hem + lids. Direction: DOWN and OUTWARD.
- **Gaze:** lags instead of leading. The pupils trail travel (back and up) and reach a new direction after the body.
  They snap full-open only in bursts.
- **Never:** fidget outside a burst; burst more than once per clip; burst ambiently (bursts happen only on sprint, strike, spook, taunt and the idle nod-off); spring-bob.

Signature separation: thief = arm stub + cloak, backward; warden = shoulder mass, lateral roll + plant; cyan =
face/lids, up; violet = face/pupils, sideways-back with a counter-lean; pink = in-plane roll; white = hem/lids,
down-outward. The thief's celebrate turn is a turn about the VERTICAL axis made by swapping views; pink's roll is IN-PLANE. The two never meet.

## 2 · Per-character action sheets

Tempo = key times in ms from the clip start. "45 px" = the one thing that must read on the board.

### THIEF
| state | intent | verb | tempo / keys | 45 px | event · budget |
|---|---|---|---|---|---|
| idle | "nobody's looking… yet" | hip-rest | 1112 ms loop (the engine's 0.9 Hz breath moved into the clip); weight shifts stage-right, the hood tip drifts 2 px against it | asymmetric outline: hood tip off-axis, one cloak half lower | parked; loops until idle-break |
| move | "grab it before they notice" | L-R step | 556 ms cycle = two 278 ms steps. The cloak halves swing opposite (bottom corners alternate ≥ 2 px), the stubs counter-swing, the body yaws ±4° and sways ±1.5 px sideways; two equal vertical dips, ≤ 3.5 px peak-to-peak in total; the hood lags 100 ms | the hem outline tipping L then R | distance-driven, 4 sq/cycle; keyed per view; side half-cycle ratio 0.85–1.15 |
| start | "go" | drag-launch | frame 0 is already travelling: body leans 6° into travel while cloak and hood trail; they catch up at 80–160 ms with 1 px overshoot | forward lean, hood tip trailing | input frame, 0 ms delay; overlay ≤ 200 ms |
| stop | "whoa" | skid-settle | the body stops exactly on the cell; cloak and hood swing 2 px past it and settle by 240 ms (replaces the engine's 240 ms overshoot) | hood and hem overshooting forward | blocked or released; 240 ms |
| turn | "that way" | visor-first cut | the visor slides ≥ 2 px toward `play.want` up to 139 ms early; the body snaps round on the cell; the cloak swings wide on the outside of the corner, lag 120 ms | visor off-centre before the body turns | queued turn; lead ≤ 139 ms; the follow-through is additive and the next turn replaces it |
| power | "ooh, shiny" | pocket-flick | 400 ms overlay: stub-R to chest 0–120, visor slit 120–270 (hold 150), release 270–400; the step keeps going underneath | stub crossing the body outline + visor slit | power-pellet event; no speed change; **GATED on Q1** |
| idle-break | "anyone watching?" | A double-peek · B hood-tug | 1250 ms. A: hood and visor lean out left 0–250, hold to 500, cross right 500–700, hold to 950, return by 1250. B: stub-L to the hood tip 0–300, tugs the hood over the visor 300–500, the visor peeks from under it 500–900 (hold), release by 1250 | A: hood tip ≥ 4 px outside the axis each side; B: stub above the shoulder line, visor half covered | 2600 ms parked, then every 4800 ms; A/B alternate on the parked count (a pure function of parked time) |
| hit | "ow, hey!" | wince-and-shake-off | CUT in. 0–120: hood snaps back, body compresses 10 %, visor narrows to a slit (a single dip, no strobe). 120–420: hold the recoil (300 ms). 420–1140: two hood shakes of 360 ms (2.8 Hz). 1140–1250: hand back. An upper-body track over locomotion: the step never stops | hood tip snapping back + visor slit | tik contact; `CLIP_MS` 1250; engine `ALIVE_HIT_SQUASH` cut to what the clip does not carry; **identical for every tik (RG-C5)** |
| celebrate | "too easy" | swish-turn + over-the-shoulder | 0–150 dip, visor narrows; 150–450 half-turn by view swap front → side → back while the **cloak swish** fires; 450–600 back-view hold with the cloak flared; 600–1050 side view, visor slit glancing back at the camera, stub on the hip (hold 450); 1050–1250 settle to front | back-turned silhouette with a flared cloak, then a side profile with the visor at the edge | cash-out, 1250 ms; **one clip for 1.00x and for CAP 5000x (RG-C5)** |

### WARDEN
| state | intent | verb | tempo / keys | 45 px | event · budget |
|---|---|---|---|---|---|
| idle | "I can wait" | shoulder-settle | 1818 ms loop (his 0.55 Hz breath moved into the clip); the shoulder mass sinks 2 % onto his left and re-settles; the visor sweeps 3 px once every 2nd cycle | lopsided shoulder line | off-board only (sheet, lobby, round-end hold); he never stands idle on the board |
| move | "you are mine" | roll-and-plant | 310 ms per plant: the shoulders roll 5° onto one side, land with a 60 ms dip and hold for the rest of the beat; the visor stays level and aimed; the hem swings 124 ms behind | shoulder line tilting under a level visor | approach 620 ms = 2 plants; walk sheet at 62 ms/step |
| start | "move" | shoulder shove-off | 180 ms: the shoulder mass drops 4 %, then drives forward; the hood trails by 60 ms | forward-pitched shoulder block | approach2 / lunge leg start (replaces the engine's 180 ms coil) |
| stop | "here" | plant + hem swing-past | 220 ms: the body plants, the hem swings 2 px forward past the base and settles; no bounce | hem forward of the base | plant for search (replaces the engine's 220 ms settle) |
| turn | "there" | visor-led pivot | the visor slides toward `path[i+2]` 124 ms before the corner; the shoulders pivot in the corner step (62 ms); the hem lags 124 ms | visor band off-centre before the body turns | precomputed path; the lead never reads past `path[n]` (no leak of the beat) |
| loom (+ coil) | "closer" | bears down, then coils | ramps over the last 6 cells (372 ms, by lane distance): the shoulders rise 4 % and pitch forward 8°, and the visor narrows to half height. **COIL** in the last 3 steps (186 ms): the shoulder mass pulls back 6 % and lowers. This is the readable wind-up | the forward wedge, then the pull-back | approach (A) and approach2 (B real); **played by fake and real alike in script A** (D3); outside the 62 ms lunge stage |
| search | "where are you" | visor sweep | 350 ms: the visor slides to one side 0–120, the body follows 60–200, hold 200–350 (150 ms) | visor ≥ 3 px off-centre with the body lagging | script B search square, keyed on `h.t`, identical fake/real; then NOBODY HERE |
| lunge | "got you" | shoulder-drive release | stage frame 0 IS the thrown pose (CUT, no blend): shoulders 10 % forward, visor stretched to a streak. Impact 62–150 (the head of caught): compress 8 %, hem whips forward. Hold 150–450; settle 450–750 into caught | forward-thrown wedge on the first stage frame | lunge stage 62 ms; the clip runs 750 ms into caught |
| withdraw | "…this time" | stubborn back-off | 0–150: the visor stays locked on the thief while the body starts back (hold). 150–300: the shoulders turn away heavily. 300–400: the visor snaps away last | body going one way, visor the other | fake withdraw stage 434 ms; beat done by 400 (clip 700, tail unseen) |
| caught | "stay" | slow press | 2000 ms loop: the shoulders rise 0–900, press down 900–1100, hold 1100–2000 (900 ms); the visor is held low and level on the thief; no nod, no gloat | the shoulder line lowering over the thief | loops while on the thief; **identical for every bust and every stake (RG-C5)** |

### CYAN
| state | intent | verb | tempo / keys | 45 px | event · budget |
|---|---|---|---|---|---|
| idle | "what's that?" | scan-and-perk | 1700 ms loop (the approved S46 bands, unchanged); pupils left (hold 400), then right (hold 400) every 2nd cycle; a **perk-up** every 3rd cycle, with a 60 ms overshoot | pupils ≥ 2 px at the eye edge; perk lifts the top outline | standing (round start, around a tik) + sheet |
| float | "wheee" | spring-bob | 417 ms loop (1.5 sq): squash 5 % at the low, stretch 5 % + 1 px overshoot on the rise; the hem trails 120 ms; the pupils lead travel by 2 px | vertical stretch rhythm + pupils forward | distance-driven at 3.6 c/s |
| start / stop / turn | "go / oops / over there" | launch-stretch / boing / eyes-snap bounce | start 150: stretch 8 % toward travel, hem snaps back. Stop 210: face and hem overshoot 2 px forward, one bounce back. Turn 160: the pupils jump to the new direction at frame 0, and the body squashes 8 % at the pivot at 60 ms | stretch direction; pupils first | turn at every junction (≤ 250 ms, under 1 square); start/stop at round start and around a tik |
| power (sprint) | "catch you!" | rocket-stretch | the pose lands on frame 0: stretched 12 % along travel, lids wide, pupils forward, hem straight back; a 334 ms loop flutters the hem only | long stretch along travel | tik chase at 28 c/s (often < 400 ms, hence the frame-0 pose) |
| taunt | "look at me!" | bounce-for-attention | 1250: the face slides 2 px toward the thief; hops 0–200 and 200–400; big-eyed hold 400–900 (500 ms); settle 900–1250 | two vertical pops + pupils on the thief | step hash 1/23; plays while travelling (≈ 4.5 squares) |
| strike | "tag!" | pounce | pupils up + squash 0–40; the slam lands at 60 (stretched down onto the thief); hold 60–180; spring rebound 180–500 while leaving | downward stretch wedge at contact | contact inside `TIK_STRIKE_MS` 180; CUT in |
| spook | "whoa, cool!" | pop-up delight | jump-stretch 12 % 0–150; hold 150–300; two grinning bounces 300–1000 | tall pop, pupils wide | within 1 sq, 1000 ms, 5200 ms cooldown |

### VIOLET
| state | intent | verb | tempo / keys | 45 px | event · budget |
|---|---|---|---|---|---|
| idle | "is someone behind me?" | wary check-back | 2080 ms loop: a slow sway; every 2nd cycle the **side-peek** (face 2 px to the edge, pupils back, hold 200) | face off-centre, pupils at the eye edge | standing + sheet |
| float | "quietly, quietly" | creep-and-hitch | 833 ms loop (3 sq): drift 683, then a hitch of 150 (pose hold: lean back 4°, hem stops trailing); one glance back per loop | backward lean on the hitch | distance-driven; the root never stops |
| start / stop / turn | "do I have to? / wait / which way?" | reluctant leave / early brake / double-check | start 320: the body goes while the face stays back 2 px and catches up at 220. Stop 260: leans back 6° on arrival 0–100, holds to 260. Turn 230: pupils left 0–80, right 80–160, then the new direction; the body follows at 160 | backward lean; pupils flicking to both sides | as cyan; turn ≤ 250 ms |
| power (sprint) | "sorry, sorry" | flinching dash | the pose on frame 0: leans 10° forward with the face turned 2 px away, lids at 30 %, hem tucked tight; 450 ms loop | forward lean, face averted | tik chase |
| taunt | "…boo?" | peekaboo | 1250: the face drops 3 px and the lids close 0–300; the eye on the thief's side opens 300–700 (hold); a timid puff (+6 % width) 700–850; lean away 850–1250 | eyes closed, then one eye; the puff | step hash 1/23, while travelling |
| strike | "I'm sorry!" | eyes-shut bump | lids shut at 0; lurch; contact at 110 (short 6 % stretch); hold 110–180; recoil 10° away 180–350; one-eye peek 350–500 | closed eyes + lean away after contact | contact inside 180 ms; CUT in |
| spook | "AAH!" | big startle, frozen | jolt 0–80: stretched 15 % tall (the cast maximum), hem flared to full width, pupils small. Frozen hold 80–480 (400 ms). Drops and shrinks 8 % 480–700; side glance 700–1000 | the tallest silhouette in the cast, frozen | within 1 sq, 1000 ms |

### PINK
| state | intent | verb | tempo / keys | 45 px | event · budget |
|---|---|---|---|---|---|
| idle | "bored now" | hip-cock rock | 1388 ms loop (long-short 926 + 462): held at a 10° tilt, rocking +10°/−4°; one lid at 70 % | tilted outline, never upright | standing + sheet |
| float | "make way" | swagger roll | 694 ms loop (2.5 sq, 463 + 231): rolls +10°/−4°, the hem flicks like a skirt on the short beat; the pupils stay on the thief within 6 sq | asymmetric tilt alternation | distance-driven |
| start / stop / turn | "bye / ta-da / this way, darling" | flounce / pose-stop / carve | start 170: a 20° in-plane spin and back. Stop 300: stops at a 12° tilt and holds 150. Turn 200: rolls 30° into the corner and comes out on the far side | roll angle | turn ≤ 250 ms |
| power (sprint) | "bet you can't dodge" | corkscrew dash | the pose on frame 0: rolled 25° and stretched 10 %, one lid shut, hem segments offset in alternating directions; 347 ms loop | rolled stretch | tik chase |
| taunt | "nyah" | twirl-and-wink | 1250: wind back 0–150; a full 360° in-plane roll 150–550 (the **signature**); cocked hold 550–1000 (tilt 15°, one lid down, pupils on the thief); settle by 1250 | the full roll | step hash 1/23, while travelling |
| strike | "oops, my hip" | hip-check | turns side-on with a 20° roll 0–40; contact with its side at 90; hold 90–180; half-roll flip away 180–500 | side-first tilted contact | contact inside 180 ms; CUT in |
| spook | "excuse me?!" | offended double-take | tilts away 0–100; asymmetric lids 100–300 (hold); snaps back to the thief 300–400; "hmph" turn-away (face to the far side, 15° tilt away) 400–700 (hold); settle by 1000 | tilt away + face averted | within 1 sq, 1000 ms |

### WHITE
| state | intent | verb | tempo / keys | 45 px | event · budget |
|---|---|---|---|---|---|
| idle | "five more minutes" | melt + nod-off jolt | 3333 ms loop: the **melt** (sinks 3 % over 2000, hem pools +6 %, lids at 40 %); every 3rd cycle it droops further, jolts upright in 100 ms with the lids wide for 300 ms, then melts again | wide, low, pooled outline; the jolt | standing + sheet |
| float | "la la la" | long drift | 1667 ms loop (6 sq): a long S-sway of ±4° and a full hem wave down all 6 segments; the pupils TRAIL travel (2 px back and up) | slow, wide hem wave; pupils behind | distance-driven |
| start / stop / turn | "mm? / oh / eventually" | delayed drift-off / glide-past / lazy arc | start 400: face and hem lag 200 ms behind the moving root. Stop 450: face and hem overshoot 3 px and drift back. Turn 250: a 6° lean, the hem swings round slowly, and the pupils arrive LAST, at 200 | hem trailing far behind; pupils late | turn core 250 ms; start/stop can be cut short by a turn |
| power (sprint) | "WHO WOKE ME" | rude-awakening dash | the snap on frame 0: lids fully open (the only full-open lids while moving), stretched flat 15 % along travel, mouth O; a slow 500 ms hem flap | stretched outline + open eyes | tik chase |
| taunt | "*yawn*… BOO!" | yawn-then-boo | 1250: slow yawn 0–700 (stretch up 8 %, lids close); BOO 700–800 (widen 10 %, lids open, pupils on the thief); hold 800–1000; melt 1000–1250 | tall-thin, then suddenly wide | step hash 1/23, while travelling |
| strike | "HUP" | belly-flop | lids snap open 0–20; flop lands at 30 (squash 12 %); hold 30–180 (150); drifts away with the lids already sinking 180–500 | flat pancake silhouette on contact | contact inside 180 ms, the fastest in the cast; CUT in |
| spook | "…huh? WAH!" | delayed double-take | 0–350 nothing: keeps drifting while the pupils turn slowly to the thief; burst 350–450 straight up (stretch 12 %, lids full, hem fans); hold 450–700; sink 700–1000 | the late jump | within 1 sq, 1000 ms |

## 3 · The 6 × 8 matrix (verb · tempo)

Slot order follows brief § 4. The thief never attacks (slot 6 is empty by design). Ghosts have no ending state
(slot 8 is empty). The warden has no sprint and no hit: his slot 4 is loom (his intensified move) and brief slot 8's
pair is split, with withdraw in 7 and caught in 8, so every state has its own cell.

| | 1 idle | 2 move | 3 start / stop / turn | 4 sprint / power | 5 taunt / search / break | 6 attack / lunge | 7 hit / spook / withdraw | 8 celebrate / caught |
|---|---|---|---|---|---|---|---|---|
| thief | hip-rest · 1112 loop | L-R step · 278 step / 556 cycle | drag-launch / skid-settle / visor-first cut · 0 delay + 160 / 240 / lead ≤ 139 + 120 | pocket-flick · 400 one-shot, hold 150 | double-peek / hood-tug · 1250 at 2600 + 4800 | (none) | wince-and-shake-off · 120 snap, 300 hold, 2 × 360 shakes | swish-turn + over-the-shoulder · 1250, hold 450 |
| warden | shoulder-settle · 1818 loop | roll-and-plant · 310 per plant | shove-off / plant + swing-past / visor-led pivot · 180 / 220 / lead 124 + 62 | bears down + coil · 372 ramp, 186 coil | visor sweep · 350, hold 150 | shoulder-drive release · pose at 0, impact 62–150, clip 750 | stubborn back-off · 434, visor lock 150, done by 400 | slow press · 2000 loop, hold 900 |
| cyan | scan-and-perk · 1700 loop | spring-bob · 417 loop | launch-stretch / boing / eyes-snap bounce · 150 / 210 / 160 | rocket-stretch · pose at 0, 334 loop | bounce-for-attention · 1250, 2 hops by 400, hold 500 | pounce · contact 60, hold to 180, clip 500 | pop-up delight · accent 0–150, hold to 300, clip 1000 | (none) |
| violet | wary check-back · 2080 loop | creep-and-hitch · 833 loop, hitch 150 | reluctant leave / early brake / double-check · 320 / 260 / 230 | flinching dash · pose at 0, 450 loop | peekaboo · 1250, eyes shut to 300 | eyes-shut bump · contact 110, clip 500 | big startle, frozen · jolt 0–80, hold to 480, clip 1000 | (none) |
| pink | hip-cock rock · 1388 loop | swagger roll · 694 loop | flounce / pose-stop / carve · 170 / 300 / 200 | corkscrew dash · pose at 0, 347 loop | twirl-and-wink · 1250, 360° roll 150–550 | hip-check · contact 90, clip 500 | offended double-take · tilt 0–100, re-look 300, clip 1000 | (none) |
| white | melt + nod-off jolt · 3333 loop | long drift · 1667 loop | delayed drift-off / glide-past / lazy arc · 400 / 450 / 250 | rude-awakening dash · pose at 0, 500 loop | yawn-then-boo · 1250, burst at 700 | belly-flop · contact 30, hold 150, clip 500 | delayed double-take · burst at 350, clip 1000 | (none) |

### 3.1 Uniqueness check
**Method:** every filled cell was split into (verb, tempo) by a script over this table and compared pairwise: 55
cells, counting each of the three start/stop/turn sub-states separately. This is a lookup, not a judgement, so it was done by exact string comparison and not through Jev.

**Result: 0 cells share verb + tempo. 0 cells share a verb.** Some cells share a clip length that the engine fixes.
In every one of those cases the verb AND the internal accent timing differ:
- 1250 ms (6 cells: thief idle-break, thief celebrate, four ghost taunts). The accents differ: hops by 400 /
  eyes shut to 300 / roll 150–550 / burst at 700 / peeks with holds at 250–500 and 700–950 / half-turn at 150–450.
- 1000 ms (4 ghost spooks). Accent onsets: cyan 0 (hold 150), violet 0 (jolt 80, frozen 400), pink 0 (a tilt,
  not a stretch), white 350. Cyan and violet both start at 0, but they differ in verb, in the hold (150 vs 400) and in the silhouette (a bounce vs a frozen 15 % stretch).
- 500 ms (4 ghost strikes). Contact at 30 / 60 / 90 / 110 ms.
- Near-equal loops, all with different verbs: cyan idle 1700 vs white float 1667; cyan spring 417 vs violet dash 450.

**Collisions found in my own first draft and fixed before finishing:**
1. The four ghost strikes all used the same skeleton (squash 0–40, slam 40–120, hold to 180). Fixed by staggering
   contact to 30 / 60 / 90 / 110 ms, so the sleepiest ghost hits first (white) and the most reluctant hits last (violet).
2. The cyan and violet spooks both accented at 0–150 with a hold to 400. Fixed: cyan releases at 300 into bounces, violet freezes to 480.
3. Violet's sprint loop was 417 ms, the same as cyan's float beat. Moved to 450 ms.
4. The script's first pass found four transitions sharing an exact ms value with another figure's transition
   (240 thief skid / violet turn; 180 warden shove / pink flounce; 220 warden plant / cyan boing; 300 violet start / pink
   pose-stop). The verbs already differed. The warden's 180 and 220 and the thief's 240 are engine-fixed, so the ghost
   side moved: violet turn 230, pink flounce 170, cyan boing 210 (200 would meet pink's carve), violet start 320. Re-run: no tempo string is shared either.
5. The first white turn draft was 350 ms, longer than one square (278 ms at 3.6 c/s), so the next junction could
   cut it. It is now a 250 ms core, with the hem tail running on in the float as follow-through.

## 4 · Direction calls (where the brief and the roles pull apart)

- **D1 · Thief step vs the S36 glide.** The 2026-09-24 brief closes question W in favour of the left-right
  alternation. The risk is Tim's S36 rejection of a bouncy trot ("te derpy, te veel bounce"). So the alternation
  lives on the LATERAL axis (cloak halves, stubs, yaw, hip sway), and the vertical stays under the S36 ceiling as
  two small equal dips. The cloak halves swing; they are never keyed like legs. Every view gets its own keys, with the side view gated on 0.85–1.15.
- **D2 · Anticipation for the player becomes drag.** A true wind-up would delay input. Every thief "preparation" is
  a trailing soft part after the body has already moved, plus the only real lead the game offers: the visor reading `play.want`.
- **D3 · A readable warden wind-up that cannot become a tell.** The 62 ms lunge stage cannot hold a wind-up, and
  anything in the approach plays for fakes too, because script A's approach is shared. So the coil (the last 186 ms
  of the approach) plays on EVERY script-A Buster: the real one releases it into the lunge, and the fake one lets it
  out into its stubborn back-off. Readability and fairness then come from the same beat. The visor turn-lead reads the path only up to `path[n]`, never the beat square.
- **D4 · A heavy warden at 16 cells/s.** His speed is fixed. Weight comes from the plant accent, the 60 % hold, the
  level visor and the hem lag, not from slowness.
- **D5 · Nervous violet still chases and strikes.** Its reluctance lives in the face and lids (face averted, eyes
  shut), never in the timing. Contact still lands inside 180 ms (at 110), and the sprint speed is untouched. The tik must never look dodgeable, and violet's never does.
- **D6 · Dreamy white still sprints at 28 c/s and strikes in 180 ms.** Its bursts ARE those events. Dreaminess
  stays in idle and float, so the sleepiest ghost lands the fastest blow (30 ms). That contrast is the comedy the brief asks for.
- **D7 · Ghost actions never stop the root.** Taunts and spooks play while the ghost keeps travelling (a taunt
  covers about 4.5 squares), so every ghost action is an overlay on a moving root. Violet's "hesitation" is a pose hold, not a stop.
- **D8 · Cyan's lids.** The approved S46 idle keeps its motion bands, but cyan's lids open to 80–100 %. The brief
  bans one sleepy face across all states, and the drowsy lid is white's identity. Tim sees this on the phase-3 pose board before anything is built.
- **D9 · Taunts are hash-driven, not reactions to money.** A taunt aims at the thief's position only, never at the HUD.
- **D10 · Engine hand-offs this bible creates (codotty/verotty, not the user):** per-ghost sprint loop periods
  (today one constant, 500 ms); per-ghost squares-per-loop for float; the visor reading `play.want` and `path[i+2]`;
  engine squash, lean, breath, junction, coil and settle zeroed per clip; `_qa-breath-phase` re-scoped, because
  per-figure periods make peaks drift into each other; a ruling on whether action lids (violet's strike, white's yawn) count under the "never two closed together" blink law; the cache cost of each clip set against 12 MiB per figure.

## 5 · Open questions for the user (max 5)

1. **Thief "power".** The power pellet has no mechanic, and the pellet law bans a pickup animation. Should the
   thief get the 400 ms pocket-flick on the pellet event (a character reaction only; the pellet still just vanishes),
   or should the state be dropped? My recommendation is to drop it: a "powered-up" look for a pellet that does nothing is a false signal.
2. **The shared coil (D3).** Do you accept that the warden's wind-up plays on every script-A Buster, fakes
   included? It is the only way it can be readable without telling the player the outcome.
3. **No taunt on a blow.** Should ghost taunts be suppressed during the thief's 1250 ms hit window, so that no ghost
   ever appears to laugh at a tik? This is a presentation-only engine change.
4. **Thief on a bust.** Today the thief has no reaction when the Buster lands; the bust is the warden's picture
   alone. Add one thief "caught" beat (identical for every bust), or keep it his?
5. **Violet's eyes-shut strike (D5).** Is it all right for one ghost to look reluctant at the moment it taxes you,
   or should all four look fully committed at contact?
