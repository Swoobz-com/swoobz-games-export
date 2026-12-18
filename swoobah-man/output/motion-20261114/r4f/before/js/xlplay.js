/* SWOOBAH MAN XL — THE PLAY LAYER. window.SwoobahXLPlay
 *
 * The first thing that MOVES on Tim's board. js/boardxl.js draws the plate, the
 * path lights and the dots; js/xlround.js owns the money and every decision in
 * a round; this file is the third piece — it walks a player around the lanes,
 * hands the round "a dot was eaten", and draws the three things that are on the
 * board but are not the board.
 *
 * ── PLACEHOLDER ART. THREE COLOURED CIRCLES, ON PURPOSE ────────────────────
 *
 * Tim: "kan je 1 speler neerzetten als rondje gekleurd en touw ook en hunter
 * ook maak het voor nu gewoon rondjes en daarna bouw alle engine dingen in".
 * The engine comes first and the assets come after, so the player, the rope and
 * the hunter are circles. They are NOT a sketch of the final art and no part of
 * the engine below depends on their shape.
 *
 * WHEN THE REAL ASSETS ARRIVE, THIS IS THE WHOLE LIST OF THINGS TO CHANGE:
 *
 *   1  the ART CONSTANTS block below — every colour, radius and alpha of the
 *      three circles is in it and nowhere else;
 *   2  drawPlayer(), drawRope() and drawHunter() — three self-contained
 *      functions, each handed a canvas point and a size in pixels. Swap the
 *      body of each for a sprite blit and nothing else in this file moves;
 *   3  nothing else. The movement, the eating, the stall handling, the rope
 *      grab, the relight and the Buster beat are all independent of what is
 *      drawn, and the gate _qa-xl-play.mjs measures them through the numbers,
 *      not through the pixels.
 *
 * The MOTION constants (speed, the Buster's approach length) are in the same
 * block because they are presentation too, but they are listed separately: a
 * sprite swap must not change them, and RG-C5 requires them to be constants.
 *
 * ── ART LANDED: THE ROPE (2026-08-28). THE OTHER TWO ARE STILL CIRCLES ─────
 *
 * Tim approved the rope, so drawRope() now blits his art — the landed frame of
 * `rope-hang-alpha-graded2.webm`, plus the blank CASHOUT plaque with the word
 * rendered here in Geist, plus the appendix's warm-yellow glow. THE HUNTER IS
 * UNCHANGED and is still a deliberate placeholder circle: no asset for it
 * exists on disk yet (Tim: one character first).
 *
 * ── ART LANDED: THE PLAYER (2026-09-03/04, SESSION 31) ──────────────────────
 *
 * drawPlayer() blits the map-style ball from the four walk sheets in
 * assets/player/ — lit at load with the dead rope's own light, hovering over
 * a dropped contact shadow — and falls back to the volt disc until every lit
 * sheet is in. The whole contract is at the PLAYER_ART_* constants.
 *
 * That put the first and only asset machinery in this file into the ART LOADER
 * below. It is deliberately the same shape as js/boardxl.js's plate loader —
 * `new Image()`, a ready flag, an `onerror` that NAMES THE FILE — and it has
 * one extra rule this file needs and that one does not: EVERY DRAW FALLS BACK
 * TO THE CIRCLE WHILE THE ASSET IS NOT READY. A board that draws nothing is a
 * board that lies about where the rope is.
 *
 * ── ⚠ THE HUNTER RULE — the load-bearing requirement of this file ──────────
 *
 * SPEC-XL-ROUND section 5 and HANDOFF section 7b: the round module emits a real
 * Buster and a fake one as the SAME event, one boolean apart
 * ({type:'buster', fake, dot}). The boolean is in the payload, so THIS layer
 * knows from frame one — and the moment a player can read the difference, the
 * real Buster stops being frightening. Indistinguishability can only be built
 * and gated where the pixels are, and that is here.
 *
 * So this file is written so that the two cannot diverge by accident:
 *
 *   • The hunter's spawn square, path, speed, colour and size are derived from
 *     PUBLIC data only: the event's `dot`, the player's SQUARE, the board, and
 *     the bytes of `audit.serverSeedHashHex` — which is published at commit,
 *     costs no draw from the tape and is different in every round. Not from
 *     `fake`, and not from anything sealed.
 *   • `fake` is written once, into a field named __sealedFake, and read in
 *     exactly ONE place — resolveHunter(), which cannot run before the approach
 *     has finished. The gate greps this file and fails if the identifier
 *     appears anywhere else.
 *   • THE WORLD HOLDS WHILE A BUSTER CLOSES. The player stops, the dots stop
 *     being eaten and the meter stops moving, for a real one and a fake one
 *     alike. That is not decoration: a real Buster settles the round the
 *     instant it is emitted, so a player who kept walking would see the dots
 *     stop vanishing and the meter drop to 0.00x while the "fake" was still
 *     approaching. Holding the world is what removes that tell, and it makes a
 *     fake scare cost something — it stops you dead — which is the point.
 *   • Nothing in the approach reads round.phase. The HUD renders from a
 *     snapshot taken when the Buster spawned, so a settled round cannot leak
 *     through the meter or through the rope's colour.
 *
 * The only permitted difference is the ending: the shared walk stops on the
 * square NEXT TO you, and there the boolean is read for the first time — a real
 * one takes the last step onto your square and the round is over; a fake one
 * gives up on that square and walks back out the way it came. _qa-xl-play.mjs
 * section 6 proves it the only way it can be proved: the same seed, played
 * twice, with the hunter's per-frame positions compared byte for byte.
 *
 * ── ⚠ THE HUNTER WALKS. TIM'S RULING, 2026-08-26 ──────────────────────────
 *
 * Tim, verbatim: "de hunter mag ook alleen maar op het bord spawnen en door de
 * map lopen — die vliegen". The HUNTER is OF THE MAZE: it appears on a lane
 * square that is on the board and walks the lanes to you, bound by exactly the
 * walkability the player has — it may take the tunnel, and it may not cross
 * lava, cut a corner or step off the plate. The MONSTERS (the tik) are the ones
 * that FLY, and they are the asset round's job, not this file's.
 *
 * That makes the two threat classes different in MOVEMENT GRAMMAR and not only
 * in skin, which is what protects the money design's best moment: a fake Buster
 * must read as THE death approaching, never as one more monster drifting past.
 *
 * It also closes the last open item on the old hunter (HANDOFF section 6.5):
 * the approach used to come from `dot x golden angle`, so the Buster on dot 33
 * arrived from the same side in every round that has ever been played. The
 * spawn square is now indexed out of the PUBLIC `serverSeedHashHex` — per round
 * different, per dot different, no draw taken, nothing leaked, and byte-
 * identical for a fake and a real by construction, because the seal is not one
 * of its inputs.
 *
 * ── ONE RESIDUAL TELL, STATED HONESTLY ────────────────────────────────────
 * A run-up death on dot 10 EXACTLY is the one case this layer cannot make
 * identical. The round emits the Buster before that dot's rope-drop check, so
 * on that one dot the rope never falls, while a fake on dot 10 leaves it
 * falling. It is not exploitable — the world is held, so there is nothing to
 * do with the knowledge — and it is rare: the death dot is drawn with weight
 * w(k)=k over 1..40, so dot 10 carries 10/820 of the 4% of rounds that die in
 * the run-up, about 5 rounds in ten thousand. Closing it would mean drawing a
 * rope this layer was never told about, which is worse: a picture that is not
 * the round. It is written down instead.
 *
 * ── RG-C5 ─────────────────────────────────────────────────────────────────
 * Every timing, rate, colour, radius and threshold below is a module constant.
 * Nothing drawn or timed here varies with the balance, the stake, the streak,
 * the session length or the clock. In particular THE HUNTER'S SPEED AND PATH DO
 * NOT VARY WITH THE WIN SIZE — which is the RG-C5 line and the hunter rule at
 * the same time.
 *
 * ── What this file does NOT do ────────────────────────────────────────────
 * It computes no money. Every payout, every rung and every outcome comes from
 * js/xlround.js, which is the authority; this layer is a renderer for decisions
 * that have already been made. It never writes a field of the round state — the
 * only exception is the harness seam at the bottom, which exists for the gate
 * and refuses to do anything a caller could not do by playing.
 */
(function (root) {
  'use strict';

  var B = root.SwoobahBoardXL;
  if (!B) throw new Error('swoobah-xlplay: js/boardxl.js must load first');
  var RD = root.SwoobahXLRound;
  if (!RD) throw new Error('swoobah-xlplay: js/xlround.js must load first');
  var XL = root.SwoobahXL;
  if (!XL) throw new Error('swoobah-xlplay: js/xlmath.js must load first');

  var COLS = B.MOVE.cols, ROWS = B.MOVE.rows;
  var TAU = 6.283185307179586;

  /* ═════════════════════════════════════════════════════════════════════════
   * ART CONSTANTS — the placeholder circles. THIS BLOCK IS THE ASSET SWAP.
   *
   * The three hues are the shipped Swoobz triad (docs/PALETTE.md section 2):
   * volt = the player, blood = danger, gold = value. They were chosen against
   * what is already on this board — pale cyan path lights, gold dots, orange
   * lava — so each circle carries a dark rim and a bright core and none of them
   * can dissolve into the stone. _qa-xl-play.mjs measures every one of these as
   * ink on the canvas, not as a constant that was used.
   * ═════════════════════════════════════════════════════════════════════════ */

  /* THE PLAYER — volt.
   *
   * ── HOW BIG, AND WHY THAT NUMBER ──────────────────────────────────────
   * The movement grid is 57 squares across a board whose PAINTED corridors are
   * about three squares wide, so "one cell" is not "one corridor" here and a
   * radius chosen against the cell reads as a speck against the picture. At
   * 0.70 the disc is 1.4 squares across — five times the radius of a dot, about
   * half the painted corridor, and unmistakable at the size the board is
   * actually looked at.
   *
   * The ceiling is set by the DOT ON THE NEXT SQUARE. A pellet is drawn
   * levitating 0.235 squares above its own centre, which puts the nearest
   * neighbouring pellet 1.027 squares away; a player whose rim reaches past
   * about 0.91 squares starts covering it, and then a dot that is still on the
   * board cannot be seen to be there. 0.70 + 0.08 of rim leaves 1.9px of
   * daylight at a 1600px viewport, which _qa-xl-play.mjs measures every run by
   * counting all 470 pellets with the player parked beside one. */
  /* ⚠ RE-MEASURED 2026-09-03 (SESSION 31), WHEN THE CIRCLE BECAME A SPRITE.
   * This was '#00f0ff' — the volt the placeholder disc was filled with, and
   * therefore exactly the ink _qa-xl-play.mjs 1a found at 0.50..0.85r. The
   * player now paints its own ink there (the basalt-and-magma ball below), so
   * the constant follows the paint, the same way ROPE_DEAD_STROKE did on
   * 2026-08-28: 1a asks that the object's ink be within 55 of THIS number, so
   * it is a recorded measurement and not a preference — CHANGE THE SHEETS AND
   * THIS HAS TO BE RE-MEASURED, which is what 1a going red would be telling
   * you. Measured on cell [24,23] at 1600x900, parked, facing D, frame 0, on
   * the annulus 0.50..0.85 of PLAYER_RADIUS_CELLS around the sprite's DRAWN
   * centre (the square's centre lifted by PLAYER_ART_LIFT_CELLS).
   *
   * ⚠ RE-MEASURED AGAIN 2026-09-04 (SESSION 31, round 2), WHEN THE SHEETS WERE
   * LIT. The raw sheet measured 72,33,49 there against stone at 80,47,63 — a
   * 1.18:1 ratio, 1a red, the same defect the rope shipped with on 08-28
   * (1.05:1) and the same one S27 found on raw basalt (1.36:1): the ball IS the
   * plate's material and vanishes at the 18-21px it is drawn at. The sheets are
   * now screened with PLAYER_ART_LIGHT at load (see there), and this is what
   * the LIT ball measures on the same annulus: the D facing at [24,23], frame
   * 0, parked, which is what 1a samples. Simulated off the sheet before the
   * run at 127,106,127 (D), 137,118,134 (U), 144,118,142 (L/R) on the plate
   * under [1,27]; the value below is the browser's own, off _qa-xl-play.mjs
   * 1a on 2026-09-04: ink 124,103,124 against board 80,47,63, 2.25:1, covering
   * 98.4% of the 569px footprint.
   * The volt itself did not leave: it is PLAYER_PLACEHOLDER_FILL, and it still
   * paints the fallback disc, unchanged, until all four sheets have landed. */
  /* S37d - RE-MEASURED OFF THE NEW CAST, the fourth time this declaration has followed the art
   * (S32, S35, S36, now). It draws NOTHING: the placeholder disc before the sheets load is the
   * only thing that reads it, and its whole job is to make play-gate 1a go red when the drawn
   * ink moves more than 55 away from what this file claims the thief is. It did: the cast
   * builder's thief moved dE00 7.4 and 1a measured 51.7 from '#b48f60' - inside the ceiling, but
   * with 3.3 units of room on a number that shifts with the walk phase, i.e. one pose away from
   * a red that would have meant nothing. Measured drawn annulus ink: rgb(133,134,115). */
  var PLAYER_FILL = '#9a9b88';   // S37i: was '#b48f60'. RE-MEASURED off the drawn annulus ink rgb(154,155,137)
                                 // after the cast re-cut; 1a had drifted to 36.5 of its 55 ceiling, i.e. two thirds
                                 // of the way to a red that would have meant nothing. Draws nothing (the pre-load
                                 // placeholder disc is its only reader); its whole job is to notice when the art moves.
                                 // before. Nothing draws this — it is the colour the engine SAYS the thief is, and gate 1a
                                 // fails when the drawing drifts more than 55 units from it. The S35 gloss + warm key moved
                                 // his annulus ink to _qa-xl-play 1a rgb(180,143,96) (was rgb(172,102,50) = the old #ac6632,
                                 // 62.2 away), and _qa-player-art 6a to D rgb(171,141,98) / U 207,127,68 / L 182,111,66 /
                                 // R 180,113,68. Against the GRADED lane he now reads 2.70:1 (was 3.21:1 on the raw plate —
                                 // the plate got lighter, L 0.197 -> 0.275, which costs contrast on every character).
  var PLAYER_PLACEHOLDER_FILL = '#00f0ff';   // the volt disc, drawn until the sheets load
  var PLAYER_CORE = '#eafeff';
  var PLAYER_RIM = 'rgba(4,10,16,0.88)';
  var PLAYER_RADIUS_CELLS = 0.70;
  var PLAYER_RIM_CELLS = 0.08;
  var PLAYER_CORE_FRAC = 0.34;
  var PLAYER_IDLE_ALPHA = 0.55;         // bet-entry: present, but plainly not playing

  /* ── THE PLAYER'S REAL ART (2026-09-03, SESSION 31) ─────────────────────────────────
   *
   * Four sprite sheets, one per facing, built from the map-style character Tim
   * approved at 0.91 (HANDOFF SESSION 30 §30c/§30d): a hovering ball of basalt
   * cobbles with magma grout, purple sunglasses, NO FEET. Each sheet is a 6x5
   * grid of 30 frames, 256x256 per frame, the figure fitted so
   * max(common w,h) = 221 and centred PER DIRECTION — all thirty frames of one
   * facing share one bbox, so the bob baked into the sheet is real motion and
   * nothing here re-centres a frame. Frame 0 is the rest pose.
   * assets/player/manifest.json is the record of those numbers; the ones the
   * draw needs are repeated here as constants so the paint cannot depend on a
   * fetch that has not landed.
   *
   * THE DRAW CONTRACT (the same grammar as js/castdraw.js, the reference):
   *   - the 128 box (S35, was 256) is drawn 2 * PLAYER_ART_RADIUS_CELLS squares across. The
   *     HIT radius, PLAYER_RADIUS_CELLS (0.70), is untouched: it is what the
   *     gates, the dot budget and the pellet-daylight ceiling are built on.
   *   - the ball hovers: its box centre sits PLAYER_ART_LIFT_CELLS above the
   *     square it stands on, plus an engine bob of PLAYER_BOB_FRAC of the
   *     drawn radius at PLAYER_WALK_HZ while walking. Parked = lift only.
   *   - a contact shadow in the board's own pellet grammar (rx 0.62 / ry 0.26
   *     of a square), tightening as the ball rises, centred
   *     PLAYER_SHADOW_DROP_CELLS (0 since S46: ON the square, the point where
   *     dots are eaten) below the square it stands on; the body stands above
   *     it with its hem just over the shadow — see the two constants.
   *   - every sheet is LIT once at load — a screen of PLAYER_ART_LIGHT — and the
   *     lit copy is what is drawn; see PLAYER_ART_LIGHT for why.
   *   - the sheet frame is Math.floor(walkCells / WALK_CELLS_PER_CYCLE * frames) % frames while
   *     walking (S35: the phase is TRAVEL, not the clock) and frame 0 while parked. Facing follows
   *     play.dir and is KEPT when parked.
   *   - until all four sheets have loaded the volt disc is drawn exactly as
   *     before, rim, fill and core.
   *
   * RG-C5: every number below is a module constant. The ONLY thing the paint
   * varies with is the walk phase (play.clockMs, the layer's own presentation
   * clock) and the facing — never balance, stake, streak, session length or a
   * wall clock, and never the seal: a fake Buster and a real one hold the
   * player in the same pose on the same frame. */
  var PLAYER_ART_SRC = {
    U: 'assets/player/walk_U.png', D: 'assets/player/walk_D.png',
    L: 'assets/player/walk_L.png', R: 'assets/player/walk_R.png',
  };
  var PLAYER_ART_KEYS = ['U', 'D', 'L', 'R'];
  /* S35 · A3 — 256 -> 128. The thief was drawn at 62.9 px from a 256 box and the warden at 67.2 from
   * the same: a 4x high-quality box-filtered downscale, which destroys every internal edge before it
   * reaches the screen and is exactly why the thief read as a featureless cone in the S35 contact
   * strips while the ghosts (1.8x from a 128 box) stayed crisp. It also cost 4x the texture for
   * nothing. At 128 the thief is 2.04x and the warden 1.78x, both inside A3's 2.2x ceiling. Every
   * sheet in both families — walk, loom and every clip — is rebuilt on the same box and the same
   * shared bbox, and the *_ART_RADIUS_CELLS below absorb the change so the VISIBLE size is
   * unchanged (the arithmetic is in each SHARED-BBOX.json). */
  var PLAYER_ART_BOX = 128;             // one frame's box in the sheet, px (manifest.box)
  var PLAYER_ART_COLS = 6;              // frames per sheet row (manifest.cols)
  var PLAYER_ART_FRAMES = 12;           // WALK frames per facing (manifest.frames). S35: the walk is
                                        // 12 keys of a cycle with real amplitude instead of 30 of a
                                        // 1.4 px one — the clips keep their own counts, below.
  var PLAYER_ART_FPS = 24;              // LEGACY, kept only because the camera gate prints it: since S35
                                        // nothing plays at a fixed fps. The walk phase is distance
                                        // (WALK_CELLS_PER_CYCLE) and every clip plays frames/durationMs.
  /* ── S35 · OPTION E — THE WALK PHASE IS DRIVEN BY DISTANCE, NOT BY THE CLOCK ─────────────────
   * Every walker used to play the same 1.25 s sheet cycle regardless of how fast it was going:
   * measured S35, the thief covers 8.98 squares per cycle, a ghost 4.50, the warden 20.13. A walk
   * whose cadence has nothing to do with its speed is the definition of a sliding blob, and the
   * four ghosts on one shared clock were in perfect lockstep on top of it.
   * The phase is now "one cycle every WALK_CELLS_PER_CYCLE squares travelled", read off state each
   * walker already owns and that _qa-ghost-trace / 13k already cover:
   *   thief   play.walkCells, accumulated inside stepMovement (see its own comment)
   *   ghosts  g.step + g.prog — a monotone square counter plus the time into the current square
   *   warden  h.t / HUNTER_STEP_MS — his speed is constant, so his distance IS his own clock, and
   *           reading h.t and nothing else is what keeps 13k's fake-vs-real byte-identity true.
   * At 2.0 squares a cycle: the thief runs 3.6 cycles/s, a ghost 1.8, the warden 8.1 — so both the
   * cadence AND the effective sheet frame rate scale with speed for free, and a walker that has
   * stopped holds its pose.
   *
   * ── S36 · HALF THE FREQUENCY ────────────────────────────────────────────────────────────────
   * Tim, on the S35 gait: "elke stap ziet er nu een beetje te derpy uit, te veel bounce up op alle
   * characters; kunnen we een soort meer inktvis-achtige in-het-water motion hebben — beetje
   * hetzelfde wat hij nu doet maar slomer en minder vaak." The SHEET answers the bounce (one squid
   * pulse per cycle instead of two footfalls, half the vertical travel — the GLIDE_* block in
   * tools/blender-cast.py); this constant answers "minder vaak". 2.0 -> 4.0 squares a cycle halves
   * every walker's cadence: the thief 3.6 -> 1.8 cycles/s, a ghost 1.8 -> 0.9, and — with his own
   * constant below — the warden 8.1 -> 2.0. Nothing about the walker's SPEED changes; this is the
   * sheet's phase and nothing else. */
  var WALK_CELLS_PER_CYCLE = 4.0;       // squares travelled per full walk cycle (S35: 2.0)
  /* The warden is the exception, and he has to be: his speed is 1000/HUNTER_STEP_MS = 16.1 squares
   * a second, four and a half times the thief's, so the SHARED constant would pulse him at 4.0
   * cycles/s — 48 sheet frames a second, a strobe on a 60 Hz panel and the exact "te vaak" Tim was
   * looking at. He is also the heavy one: 8.0 squares a cycle puts him at 2.0 pulses/s, slower than
   * the thief in absolute terms, which is what a big body in water should read as. */
  var HUNTER_WALK_CELLS_PER_CYCLE = 8.0;
  var WALK_CELLS_WRAP = 1024;           // walkCells is kept inside this (a multiple of the cycle, so
                                        // the phase is continuous across the wrap) — a float that
                                        // grows for an hour loses the low bits the phase lives in
  var PLAYER_ART_FIT_FRAC = 111 / 128;  // the sprite fills this much of its box (manifest.fit / box): its base sits at +FIT/2 of the box below the centre
  /* S35 · 1.64 -> 1.6326, and the VISIBLE SIZE IS UNCHANGED. What must stay constant is
   * scale * 2R / BOX, the squares of board one 512-render pixel is drawn across:
   *     old  (221/428) * (2 * 1.64   / 256) = 0.00661580
   *     new  (111/428) * (2 * 1.6326 / 128) = 0.00661580
   * The thief's shared bbox is unchanged at side 428 (the new walk fits inside the box idle_break's
   * hop already set), so only the box and the fit moved. */
  var PLAYER_ART_RADIUS_CELLS = 1.6479; // DRAWN radius of the 128 BOX (assets/player-clips/SHARED-BBOX.json).
                                        // S35 material pass: the gloss rim + the higher bloom (0.40 -> 0.62; blender-post
                                        // extends ALPHA under the bloom) grew the union over all four thief sets from
                                        // [93,5,415,433] side 428 to [91,0,415,432] side 432, so the radius follows the
                                        // documented arithmetic — hold scale * 2R / BOX constant:
                                        //   old (111/428) * (2 * 1.6326 / 128) = 0.00661580
                                        //   new (111/432) * (2 * 1.6479 / 128) = 0.00661580
  var PLAYER_ART_LIFT_CELLS = 1.500;    // the hover: box centre this many squares above the cell.
                                        // S46 (2026-11-13, Tim: variant C) 0.320 -> 1.500, together with
                                        // PLAYER_SHADOW_DROP_CELLS 1.18 -> 0: the shadow moves ONTO the square (where the
                                        // dots are eaten) and the body moves up by the same 1.18, so the approved hover
                                        // between hem and shadow is unchanged. Derived off the sprite's own numbers:
                                        //   base line (fit bottom) below box centre = FIT * R = 111/128 * 1.6479 = 1.4290
                                        //   S35 gap base -> shadow centre = 1.18 - (1.4290 - 0.320)              = 0.0710
                                        //   lift = 1.4290 + 0.0710 - drop(0)                                    = 1.5000
                                        // so the base line sits at -0.071 (0.071 above the square) and the ellipse spans
                                        // -0.26..+0.26 around the square; the walk sheets' hem (alpha > 0.75) lands 0.16-0.52
                                        // above the shadow centre by facing and frame, the same numbers as before the move.
                                        // S35: 0.34 -> 0.320, MEASURED, not assumed — the thief's f0 top/bottom/mid rows in
                                        // the new 128 tile against the same rows in the old 256 tile agree on a 0.020-square
                                        // correction (see the SHARED-BBOX note).
  var PLAYER_WALK_HZ = 2.6;             // engine bob cadence while walking (castdraw WALK_HZ)
  var PLAYER_BOB_FRAC = 0.0;            // bob amplitude as a fraction of the drawn radius (0.09 -> 0 S32: the Blender sheets carry the hover; two stacked oscillations read as jitter)
  var PLAYER_SHADOW_RX_CELLS = 0.62;    // contact shadow half-width, in squares (pellet grammar)
  var PLAYER_SHADOW_RY_CELLS = 0.26;    // contact shadow half-height, in squares
  var PLAYER_SHADOW_FILL = 'rgba(0,0,0,0.42)';
  var PLAYER_SHADOW_RISE_SHRINK = 0.35; // the shadow scales by (1 - 0.35 * rise)
  var PLAYER_FACING_AT_SPAWN = 'D';     // toward the camera until the first step

  /* THE COLD LIGHT ON THE BALL (2026-09-04, SESSION 31 round 2).
   *
   * The generated ball is the plate's own material — dark basalt cobbles, magma
   * grout — and the verifier's 1a run put its ink at 72,33,49 on stone at
   * 80,47,63: 1.18:1, against a 2.0 floor that was never loosened. It is the
   * rope's defect of 2026-08-28 to the digit (1.05:1 then) and it has the same
   * answer, for the same reason: "beautiful at plate resolution and it
   * DISAPPEARS at the 14-21px a square is actually drawn at. So the engine
   * lights it." Every sheet is screened ONCE, when it lands, with the SAME
   * light the dead rope wears (ROPE_DEAD_LIGHT is '#8e9ab4'), through the same
   * litCanvas + exportSprite path — a screen because it lifts the darks far
   * harder than the brights, so the cobbles separate from the stone while the
   * grout and the purple glasses keep their hue (a flat wash made the rope
   * "pale plastic"). Measured off the sheets before the run, D facing on the
   * gate's annulus: 0.42 (the rope's alpha) leaves D at 1.83; 0.56 is the
   * first alpha to put D at 2.3 on flat stone; 0.58 is that with a step of
   * margin, and reads U 2.65 / L 2.75 / R 2.70 on the plate under [1,27].
   * Set the alpha to 0 and the raw sheet is drawn — and 1a goes red, which is
   * the gate saying the ball cannot be seen. That is a Tim decision to make
   * with the picture in front of him, not a threshold to move. */
  var PLAYER_ART_LIGHT = '#8e9ab4';     // the dead rope's own moonlight — one light for the plate's material
  var PLAYER_ART_LIGHT_ALPHA = 0;       // screen strength; 0 = the raw sheet
  /* 0.46 → 0 (SESSION 32, 2026-09-05): the player is now THE LITTLE THIEF — a bright
   * warm-orange cloak with a cyan visor, rendered in Blender (tools/blender-cast.py)
   * with its own key + warm under-light baked into the sheet. It is not the plate's
   * material any more, so the moonlight screen that lifted the dark lava ball over
   * the 2.0 floor is not needed: the raw sheet clears 1a on its own colour. */
  /* 0.58 → 0.46 (SESSION 31, orchestrator): the shipped sheets in assets/player are
   * PRE-LIT in the file — a crust-only gamma 0.5 (tools/relight-sheets.py; saturated
   * pixels, i.e. the magma grout and the purple glasses, are left alone) — so the
   * screen can be weaker and the grout stays orange instead of pink. Measured with the
   * gate's annulus on the sheets: gamma 0.5 + 0.46 reads U 3.2 / D 2.4 / L,R 3.2 by the
   * proxy, which over-reads the real gate by ~0.2 on D (builder's 0.58: proxy 2.46,
   * gate 2.25). The raw sheets are kept in assets/player-raw/. */

  /* WHERE THE SHADOW SITS — S46 (2026-11-13): ON THE SQUARE. Tim, on the vertical lanes: the thief
   * did not pass over the dots. The drop was 1.18, so the ellipse — the picture's "where he
   * stands" — was 1.18 squares below the square where a dot is eaten, and walking up or down a
   * lane the dot vanished more than a square away from it (measured 1.27-1.43 squares at the eat
   * frame, output/thief-anchor-20261113/before). Tim chose variant C: the shadow's centre is the
   * logical square itself, and the body was lifted by the same 1.18 (PLAYER_ART_LIFT_CELLS
   * 0.320 -> 1.500), so hem, shadow and the foot-line relation below move together and nothing
   * about how he hovers changes. Why 0 and not the 0.10 of the mock: the dot hovers 0.18 +- 0.055
   * above its square, and at 0.10 the shadow-to-dot distance at the eat frame reaches 0.35
   * squares walking down; at 0 it stays at or under 0.25 both ways (measured at 8 ms steps).
   * The cost: the body now covers the dot of the square ABOVE him while he stands still, where
   * before it partly covered the one below.
   *
   * THE HISTORY BELOW (S31-S35) is why the drop used to be 1.18. Drawn ON the
   * square, as round 1 did, the ellipse was dead paint: the ball is 0.786
   * squares in radius (the 221 fit in the 256 box, at 0.91) and hovers only
   * 0.22, so its silhouette reaches 0.57 squares BELOW the square's centre and
   * covered every pixel of an ellipse that reaches 0.26 — 0 of 10021 ellipse
   * px visible under the D sheet in any of its 30 frames, measured off the
   * sheet alpha. js/castdraw.js, the reference grammar, centres its contact
   * shadow 0.30 squares below the square (contactShadow, `y + 0.30 * cell`);
   * at that drop 23% (D) / 30% (U) / 38% (L, R) of the ellipse shows under the
   * parked ball as a crescent, and 15-49% at the top of the bob. 0.30 is also
   * the most the pellet budget allows: the ellipse's lower edge lands at 0.56,
   * inside the ball's own 0.57 reach, and clear of the square below's dot,
   * whose top edge is at 0.625 at full drift (lift 0.18 + 0.055, radius 0.14).
   * 0.36 would touch it. */
  var PLAYER_SHADOW_DROP_CELLS = 0;     // S46 variant C: shadow centre ON the square (was 1.18); base line = -lift + FIT * R = -0.071
  /* ALIVENESS (S32, docs/ALIVENESS-MARIO-PARTY.md). Draw-time deformations of the sprite, never of the
   * walker: anticipation squash when a walk starts, an overshoot that settles when it stops, a lean into
   * the direction of travel, a slow breath when parked, a recoil when a tik lands. Every value is a
   * module constant and every phase is a function of play.clockMs or the walker's own state. */
  var ALIVE_START_MS = 140;             // anticipation: squash then stretch as the walk begins
  var ALIVE_STOP_MS = 240;              // settle: an overshoot that eases out when the walk ends
  /* S36 · 0.12 -> 0.06, and the LEAN deliberately left at 5. ALIVE_SQUASH was tuned against the S35
   * sheet, whose walk cycle changed the thief's drawn HEIGHT by 5.9 px; the glide sheet changes it by
   * 2.96, so unchanged it became the loudest thing on the board — 12 % of a 63 px sprite is 7.6 px
   * inside 140 ms, i.e. 2.6x the whole walk cycle's height change in a quarter of the time.
   * Photographed in a real render before the change (`output/motion-qc/glide-startstop-before-E1.png`,
   * frames 14-25): he visibly POPS up out of a squat as the walk begins, which is exactly the derp
   * the sheet had just lost. After (`glide-startstop.png` / `_look-start.png`): the height holds.
   * The lean was halved to 3 in the same pass and PUT BACK, because the camera gate said so and the
   * reason is worth writing down: 1a ("not a flat disc: 3 luminance clusters, smallest >= 5 % of the
   * body") went RED at 3 deg — L 0.036 / R 0.034 against 0.149 / 0.131 in S35. Measured on the SHEET
   * TILES themselves the S36 art is NOT flatter (worst smallest-cluster mass L 0.138 vs S35's 0.117,
   * D 0.102 vs 0.106), so what 1a lost was not shading: at 63 drawn px a chunk of that third cluster
   * is the DARK EDGE the lean's own rotation resamples into the sprite. Bisected — squash 0.06 with
   * lean 5 is 13/13 GREEN, squash 0.12 with lean 3 is red. The lean is a steady tilt while walking,
   * not a beat, so it is not what read as derp; the start squash was.
   * Presentation only; nothing here is money-relevant and none of it is read by the seal. */
  var ALIVE_SQUASH = 0.06;              // scale amplitude of the start/stop beats (S35: 0.12)
  var ALIVE_LEAN_DEG = 5;               // lean into the direction of travel while walking
  var ALIVE_BREATH_HZ = 0.9;            // idle breath
  var ALIVE_BREATH = 0.03;              // its amplitude

  /* ── S38c item 2 · THE IDLE PHASE OFFSETS ────────────────────────────────────────────────────
   * Tim, 2026-09-08: "Idle-fase-offsets voor thief en warden (ghosts hebben ze al). Kies offsets
   * die nooit met een ghost samenvallen."
   *
   * THE DEFECT, FIRST. The four ghosts have had per-ghost breath phases since S32 — ghost i
   * breathes at `+ i * GHOST_BREATH_PHASE_RAD` (1.7 rad), so they sit at 0 / 1.7 / 3.4 / 5.1.
   * The thief breathes at the SAME rate (ALIVE_BREATH_HZ 0.9) off the SAME clock (play.clockMs)
   * with phase ZERO — which is ghost 0's phase exactly. The thief and the green-teal ghost have
   * therefore been breathing in perfect lock-step, on every frame, for six sessions. That is the
   * thing this constant fixes; "the ghosts have them already" was true and the hero did not.
   *
   * THE UNITS are the ghosts' units: RADIANS added inside the sine, so all six phases are
   * comparable numbers on one line.
   *
   * THE METRIC, because "never coincide" needs a number. Rates differ (0.9 vs 0.55 Hz), so two
   * actors' peaks cannot be kept apart by a constant gap — they drift through each other. The
   * cast does repeat exactly: 1/0.9 = 10/9 s and 1/0.55 = 20/11 s have an exact LCM of 20 s, and
   * that 20 s window is the whole story. So: list every breath PEAK of all six actors inside one
   * 20 s window, take the smallest time gap between any two DIFFERENT actors' peaks, and choose
   * the two phases that MAXIMISE that smallest gap (a minimax — minimise the worst coincidence).
   * Solved by sweep over 14,400 phases: tools/../ the search is in the session record.
   *
   * THE ANSWER, and its honest limits (all figures in the 20 s window):
   *                                shipped        chosen
   *     worst coincidence, any pair  0.000 s   ->  0.047 s
   *     thief vs the four ghosts     0.000 s   ->  0.105 s      <- the real fix
   *     warden vs the four ghosts    0.025 s   ->  0.047 s
   *     thief vs warden              0.025 s   ->  0.050 s
   *     ghost vs ghost (untouched)   0.209 s       0.209 s
   * The ghost-to-ghost floor of 0.209 s is what "spaced" looks like on this board, and the warden
   * cannot be given it: at 0.55 Hz against 0.9 Hz, 0.047 s is the BEST any phase can do over 20 s.
   * The warden's separation is a RATE problem, not a phase problem — if Tim wants him as clearly
   * spaced as the ghosts are from each other, the thing to change is HUNTER_BREATH_HZ, not this.
   *
   * WHY 5.6916 for the thief and not 0.85. Because the four ghost phases leave four gaps and only
   * one choice inside each; the widest gaps (1.7 rad) have midpoints 0.85 / 2.55 / 4.25 and each
   * would give the thief 0.150 s from every ghost — BETTER than the 0.105 s below. But every one
   * of them leaves the warden's own worst case at 0.025 s, so the minimax picks the narrow gap's
   * midpoint instead: (5.1 + 2*pi)/2 = 5.69159, which nearly doubles the WORST pair at the cost of
   * the thief's own margin. That is the declared metric doing its job, not an accident; if the
   * thief's margin matters more than the worst pair, 2.55 is the alternative and it is one edit.
   *
   * LAWS. Both are module constants. Neither is indexed by a seed, a wager, an outcome, a round
   * or an instance — the thief has one body and the warden has one, so a phase per ACTOR is a
   * phase per constant. 13k compares the warden's drawn footprint fake-vs-real at the same frame
   * of the same script: both traces run the same clock, so a constant added to the sine cancels. */
  var PLAYER_BREATH_PHASE = 5.6916;     // rad. Midpoint of the ghosts' narrow phase gap, (5.1 + 2pi)/2.
  var HUNTER_BREATH_PHASE = 4.6125;     // rad. The minimax optimum against the five fixed peak sets.

  /** THE breath, for all six actors and for the probe that measures them. One expression with one
   *  clock, so a phase table read off `__breath()` is the phase table the paint used — an
   *  instrument that re-derives the formula proves its own arithmetic, not the build. */
  function breathSine(hz, phase) { return Math.sin(play.clockMs / 1000 * hz * TAU + phase); }
  var ALIVE_HIT_MS = 420;               // the recoil after a tik lands on the player
  var ALIVE_HIT_SQUASH = 0.20;
  /* S35 · D1 — THE HIT FLASH IS A BAKED SHEET, NOT A source-atop RECTANGLE.
   * It used to be `globalCompositeOperation = 'source-atop'` + a fillRect over the sprite's box.
   * The board canvas is fully OPAQUE, so `source-atop` does not clip to the sprite at all — it
   * clips to the DESTINATION's alpha, which is 1 everywhere — and what a player saw on every tik
   * was a pale rotated SQUARE flashing over the board for 120 ms (photographed S35,
   * output/motion-qc/zoom-thief-idle.png frames 29-33; docs/MOTION-QC-S35.md §3 D1).
   * The fix uses the pipe this file already owns: litSprite bakes a white-hot copy of each sheet
   * ONCE at load, through the same 'source-atop' fill applied to the SHEET (whose alpha IS the
   * character's shape), and the paint blits that copy's tile over the normal tile at
   * `alpha * hitFlash * ALIVE_HIT_FLASH_ALPHA`. Identical arithmetic to the intended wash, on the
   * character's own alpha by construction, and nothing per-frame is composited. */
  var ALIVE_HIT_FLASH_RGB = '#fff0dc';  // the 255,240,220 of the old rgba() literal
  var ALIVE_HIT_FLASH_ALPHA = 0.55;     // and its 0.55
  /* THE SPOTLIGHT (E5): a soft warm ring on the square under the player, pulsing at 1 Hz — the Mario Party
   * "active character" mark. Under the shadow, over the board. Constants; phase from play.clockMs. */
  var SPOT_HZ = 1.0;
  var SPOT_R_CELLS = 0.78;
  var SPOT_RGB = '255,190,110';
  var SPOT_ALPHA_MIN = 0.10, SPOT_ALPHA_MAX = 0.26;
  /* THE CLIPS (R1/R2, Blender: tools/blender-clips.py). Same sheet contract as the walk. */
  var PLAYER_CLIPS = ['idle_break', 'hit', 'celebrate'];
  /* S35 D1: which clip sheets also get a white-hot copy baked. `hitFlash` is non-zero only for the
   * 120 ms after play.hitAtMs, and playerClip() puts 'hit' FIRST in priority for the whole CLIP_MS
   * that follows — so 'hit' is the only clip that can ever be on screen under the flash, and the
   * walk sheet is the only other thing (it shows if the clips have not loaded yet). Baking the
   * other two would be 8 sheets of texture nothing can reach. */
  var PLAYER_HOT_CLIPS = ['hit'];
  /* ── S35 · OPTION B — EVERY CLIP PLAYS AT frames / durationMs, NOT AT A GLOBAL 24 ────────────
   * The clips that STROBE were re-keyed at 48 fps over the same duration (tools/blender-clips.py
   * --frames, a pure time-scale of the same key values: the endpoints re-render byte-identically,
   * so every anchor law still holds). A global PLAYER_ART_FPS cannot play a 60-frame clip and a
   * 30-frame one over the same 1250 ms, so each clip carries its own frame count and the playback
   * rate is derived — the pattern the warden's stage-length playback already used, generalised.
   * `thief hit` 30 -> 72 (57.6 fps over CLIP_MS 1250). 60 was rendered and measured first: its worst
   * adjacent silhouette step was 13.8 %, just over A2's 12 %, and 72 is the last count whose every
   * frame still lands on its own refresh of a 60 Hz panel (75 refreshes in 1250 ms) — past that the
   * display, not the sheet, sets what a player sees. Nothing else in this family was re-keyed. */
  var PLAYER_CLIP_FRAMES = { idle_break: 30, hit: 72, celebrate: 30 };
  /** The frame a one-shot of `frames` frames is on `t` ms into a `span` ms beat. The last frame is
   *  HELD, never wrapped: it is the pose the clip hands over in. */
  function clipFrame(frames, t, span) {
    return Math.max(0, Math.min(frames - 1, Math.floor(t / span * frames)));
  }
  var PLAYER_CLIP_SRC = function (clip, k) { return 'assets/player-clips/' + clip + '/walk_' + k + '.png'; };
  var IDLE_FIRST_MS = 2600;             // standing still this long before the first look-around
  var IDLE_BREAK_EVERY_MS = 4800;       // and then one every this often
  var CLIP_MS = 1250;                   // 30 frames at 24 fps

  /* THE ROPE — gold when it can take you, dead steel when it cannot.
   * The two states are drawn with DIFFERENT INK AT THE SAME PIXELS: the annulus
   * at ROPE_RING_FRAC of the radius carries the steel stroke when dead and the
   * gold body when live, so the gate can measure one ring in both states and
   * compare like with like. Tim's whole ruling is that you see it early and can
   * position yourself, so "dead" has to be legible as an object AND obviously
   * inert. */
  /* 0.55, and the ceiling here is tighter than the player's: the rope hangs on
   * the ring and its GRAB SQUARE is one step away, with that square's pellet
   * levitating TOWARDS the rope — 0.765 squares, not 1.027. The solid body stays
   * inside that; only the translucent halo reaches over it, and gold over gold
   * still reads as a dot. */
  var ROPE_RADIUS_CELLS = 0.55;
  var ROPE_RING_FRAC = 0.72;
  /* ⚠ RE-MEASURED 2026-08-28, WHEN THE CIRCLE BECAME A SPRITE. This was
   * '#767f92' — the stroke the placeholder ring was drawn in, and therefore
   * exactly the ink the gate found at 0.62..0.82r. The dead rope now paints its
   * own ink there, so the constant follows the paint rather than the other way
   * round: 113,90,109 measured on the seed-11 cell and 117,95,114 on seed 70's,
   * which is Tim's basalt under ROPE_DEAD_LIGHT. _qa-xl-play.mjs 1b asks that
   * the object's ink be within 55 of THIS number, so it is now a recorded
   * measurement and not a preference — CHANGE THE SPRITE OR THE LIGHT AND THIS
   * HAS TO BE RE-MEASURED, which is precisely what 1b going red would be
   * telling you. It still paints: it is the fallback ring's stroke below.
   * (121,85,106 and 124,89,111 as re-measured after the light became a screen.) */
  /* S37f - FOLLOWS THE PAINT, as the note above requires. The rope builder's warm-stone sheet
   * moved the drawn annulus to rgb(141,100,76) and 1b read 30.4 away from '#7f5d66' - inside the
   * 55 ceiling, but this constant's whole job is to notice when the art moves, and it had. */
  var ROPE_DEAD_STROKE = '#775343';   // S38: was '#8d644c'. Re-measured, as the note above requires, and re-measured a SECOND time when 1b moved off the fixed annulus onto the rope's own ink mask — which is the point of the note: this constant follows whatever 1b actually samples. Through the ink mask the S38 dead rope reads (119.6, 83.1, 67.2) (_predict-rope-gates.py run38). The interim annulus value was (115.5, 83.5, 71.8) — barely different, because the pegs darkened at the same time the daylight stopped diluting, and the two nearly cancelled. S37f: was '#7f5d66'. S37: the moon came off (ROPE_DEAD_LIGHT_ALPHA 0.40 -> 0) and the coil got a contact shadow, so 1b's annulus re-measured (127,93,102) — the constant follows the paint, exactly as the note above requires. Was '#9a93aa' (S32, the same annulus under the 0.40 screen, 154,147,170); '#7a576c' for the S28 braid
  var ROPE_DEAD_FILL = 'rgba(9,11,16,0.72)';
  var ROPE_DEAD_WIDTH_FRAC = 0.34;
  /* S37 · THE ROPE IGNITES, IT DOES NOT TURN INTO A UI ICON.
   * `#ffd166` / `#fffbe8` were a HUD gold — the only yellow in the world, and the four brightest
   * pixels on a board whose one light source is magma. The live family is now the map's own ember,
   * MEASURED off characterpacman/board-plate-XL.png rather than picked: the lava stencil
   * (H<=45, S>=0.45, L>=0.20, 682,420 px) has median hue 8.1 deg, and its hottest decile — the seam
   * cores, which is what an ignited object should read as — averages #fb5d0a at hue 19.8, its top
   * 0.5 % #f6712c at hue 19.0. `#ff7a33` is that hue at full chroma (L* 66.1, b* 59.9); `#ffb070`
   * is the pale end of the same family (L* 78.2, b* 44.1) and replaces the near-white core. */
  var ROPE_LIVE_FILL = '#ff7a33';       // S37: was '#ffd166' — the lava seam's own hue (19 deg), measured
  /* S37b: was the literal '#ffb070' (and '#fffbe8' before that). It is now ROPE_LIVE_FILL itself.
   * Two reasons, one of each kind. GATE: this disc is opaque and 0.34r wide, i.e. wider than 7b's
   * own 0.30r core sample, so 7b measures THIS AND ONLY THIS — and a constant the `deadrope`
   * control cannot reach was carrying the whole assertion. ART: a pale disc a shade lighter than
   * everything around it is what made the live rope read as a flat lozenge with a hot dot in it;
   * the coil's hole should glow with the rope's own ember, not with a second, paler one.
   * Measured consequence: 7b normal goes 7.6:1 -> 5.2:1 (floor 3.0), and under the control it
   * collapses to 2.17:1 — red, at every ignite alpha. */
  var ROPE_LIVE_CORE = ROPE_LIVE_FILL;
  /* S37b · THE LIVE FAMILY NOW HAS ONE SOURCE, AND THAT IS A GATE FIX AS MUCH AS AN ART ONE.
   *
   * The live rope is drawn from four things: the tinted sheet, this HALO under it, the CORE disc
   * over it, and the appendix glow. Three of the four were hand-written copies of the same ember,
   * so `_qa-xl-play.mjs`'s `deadrope` control — which poisons ROPE_LIVE_FILL and nothing else —
   * only ever reached ONE of them. That was survivable while the tint was 0.84 (the sheet WAS the
   * live rope). With the live state rendered instead of painted, ROPE_LIVE_IGNITE_ALPHA drops to
   * 0.30 and the control loses its grip: measured off the sheets, at 0.30 a poisoned ROPE_LIVE_FILL
   * leaves the CORE disc still #ffb070 and 7b reads 7.6:1 — green, on a rope that is being drawn in
   * the dead colour. That is the exact defect class this project has banked twice.
   *
   * So the halo AND the core are derived here. Poison ROPE_LIVE_FILL and the whole live
   * presentation goes grey, which is what the control's sentence has always claimed to test.
   * The halo's value is byte-identical to the literal it replaces. */
  function ropeLiveRGBA(a) {
    return 'rgba(' + parseInt(ROPE_LIVE_FILL.slice(1, 3), 16) + ',' +
                     parseInt(ROPE_LIVE_FILL.slice(3, 5), 16) + ',' +
                     parseInt(ROPE_LIVE_FILL.slice(5, 7), 16) + ',' + a + ')';
  }
  var ROPE_LIVE_HALO = ropeLiveRGBA(0.42);
  var ROPE_LIVE_HALO_EDGE = ropeLiveRGBA(0);        // the same ember, faded out
  var ROPE_LIVE_HALO_FRAC = 1.40;
  var ROPE_LIVE_CORE_FRAC = 0.34;

  /* ── THE ROPE'S REAL ART (2026-08-28) ────────────────────────────────────
   *
   * Tim's approved rope: style C, basalt+ember, "it should be a hanging rope".
   * The file is ONE FRAME of `output/rope-preview/rope-hang-alpha-graded2.webm`
   * — its LAST frame, the landed pose — cropped to its own alpha box.
   *
   * ⚠ WHY A STILL AND NOT THE CLIP. Three independent reasons, any one of them
   * decisive:
   *   1  boardxl.html's frame loop EXISTS ONLY WHILE SOMETHING IS MOVING, and
   *      _qa-xl-play.mjs counts requestAnimationFrame calls to prove it stops.
   *      A <video> layer would show whatever frame the decoder happened to be
   *      on when the loop last painted, and would jump when it woke up.
   *   2  the gate drives the page in MANUAL mode (`__setManual(true)` + an
   *      explicit repaint), so a decoder running on wall-clock time makes every
   *      ink sample in sections 1 and 7 non-reproducible.
   *   3  the gate serves the tree from its own in-process server whose MIME
   *      table has no `.webm` (`_qa-xl-play.mjs:277`), and that file is not
   *      ours to edit.
   * It is also what the art was BUILT for: the clip's end_image is the anchor,
   * "so the clip's last frame IS the landed pose the engine freezes on"
   * (HANDOFF, SESSION 24 section 2b).
   *
   * THE GEOMETRY. The sprite is measured, not guessed, and it is measured in
   * FRACTIONS OF THE FILE rather than in its pixels: the file is cropped to the
   * rope's own alpha box, so the coil spans the full width and its centre sits
   * at 0.4985 across and 0.8688 down. Stated that way a re-export at another
   * resolution needs no constant changed here — which is not hypothetical, the
   * file was re-exported once already (see ROPE_ART_SRC's own size).
   *
   * The coil is drawn ROPE_ART_COIL_CELLS wide, centred on the appendix square,
   * and the shaft runs OUT of the board (see outwardAt()). That width is capped
   * by the same rule ROPE_RADIUS_CELLS is capped by: THE NEAREST PELLET IS 0.778
   * SQUARES AWAY (measured over all 154 LEGAL_ROPE cells), and a dot that is
   * still on the board must be visible. At 1.35 the coil reaches 0.52 squares
   * back towards the board and 0.675 to each side — 0.26 and 0.32 of a square of
   * daylight to the nearest pellet centre.
   *
   * ⚠ AND THE FILES ARE SHIPPED AT THE SIZE THEY ARE DRAWN AT, not at the size
   * they were generated at. The first cut shipped the 344x1056 rope and the
   * 1774x671 plaque straight from the render — 6.2MB of texture to paint an
   * object 28px wide — and _qa-xl-play.mjs 13k, which compares the hunter's
   * footprint byte for byte between two runs, went red on a ~65-unit difference
   * in the BOARD PLATE's own stone, in a region no code here draws. Two 4K-ish
   * textures are enough to make the browser evict and re-scale the 2752x1536
   * plate mid-run, and the plate comes back filtered slightly differently. It is
   * a real defect and not a gate quirk: it is the whole board flickering by a
   * shade the first time a rope is on screen. */
  /* S32 (2026-09-05): THE ROPE IS TWO SHEETS from the Blender rig (tools/blender-props.py,
   * assets/rope/manifest.json): `drop.png` plays ONCE from the rope-drop event, then `hang.png`
   * loops. Both share one bbox so the ANCHOR sits at the same tile fraction in every frame; that
   * fraction is measured by build-props.py, not guessed. The frame index is a function of
   * play.clockMs and play.ropeDropAtMs only (13k: same picture two runs).
   *
   * S38 · WHAT THE SHEETS NOW DRAW. Not a coil. A slack span between two basalt pegs driven into
   * the apron at different DEPTHS (so the line crosses the lane at an angle), with the tail beyond
   * the far peg flaked in two passes on the stone under it and daylight between the span and the
   * pile. `drop.png` is that rope being paid out: every point of the cord has its own landing time,
   * early at the pegs and late at the free end, so it whips down instead of arriving rigid; the
   * pegs never move in either clip because they were driven in before the rope was thrown.
   * `hang.png` sways the SPAN only, zero at both pegs, so hang frame 0 is the drop's last frame
   * exactly. Silhouette-tested at 30 px and 17 px before any material was chosen
   * (output/rope-s38/silhouette-*.png; the S37 coil is in there as the control and reads as a key). */
  var ROPE_ART_DROP_SRC = 'assets/rope/drop.png';
  var ROPE_ART_HANG_SRC = 'assets/rope/hang.png';
  /* S37b · THE LIVE PAIR. The same two clips rendered again from the same blend, camera and rig
   * with the seam ignited and a warm lamp inside the pile (tools/blender-props.py S38_ROPE_LIVE).
   * Same bbox, same scale, same anchor fractions, and alpha copied from the dead pair frame for
   * frame, so the footprint is identical and nothing moves when the rope catches. */
  var ROPE_ART_DROP_LIVE_SRC = 'assets/rope/drop-live.png';
  var ROPE_ART_HANG_LIVE_SRC = 'assets/rope/hang-live.png';
  var ROPE_ART_BOX = 256;                 // one frame's box in the sheet (manifest.box)
  var ROPE_ART_COLS = 6;
  var ROPE_ART_FRAMES = 30;
  var ROPE_ART_FPS = 24;
  /* S38 · THE THREE NUMBERS THE SHEET AND THE ENGINE HAVE TO AGREE ON, and the only writer of
   * all three is tools/build-props.py (it regex-replaces these lines from assets/rope/manifest.json
   * after every render). Edit them by hand and drawRope anchors a new sheet with an old fraction.
   *
   * The object is no longer a COIL — taste-guardian rejected the coil at the close of S37 ("a
   * shaded coil reads as a vessel: teapot at 4x, padlock at 17 px") and S38 rebuilt it as a slack
   * span between two basalt pegs with the tail flaked on the stone under it. The CONSTANT NAMES are
   * kept because their MEANING is unchanged and renaming them would touch the gate, the manifest
   * and this file at once for nothing: `..._COIL_CELLS` is and always was "how wide the object's
   * own ink is drawn, in squares", and `..._COIL_TILE_FRAC` "what fraction of the 256 tile that
   * ink occupies". Only the object inside them changed. */
  var ROPE_ART_ANCHOR_X_FRAC = 0.4969;    // the anchor — the belly of the middle pass — as a fraction of the TILE (manifest.anchor_tile_frac)
  var ROPE_ART_ANCHOR_Y_FRAC = 0.6318;
  var ROPE_ART_COIL_TILE_FRAC = 0.7293;   // how much of the tile's width the object's ink spans (manifest.coil_width_tile_frac)
  /* how wide the object's INK is drawn, in squares. STAYS 1.35, and the pellet reasoning behind it
   * is unchanged BECAUSE THE FOOTPRINT DID NOT GROW: the nearest pellet is 0.778 squares away
   * (measured over all 154 LEGAL_ROPE cells) and the S38 object's opaque ink reaches 0.660 squares
   * to each side and 0.504 below the anchor, against the S37 coil's 0.675 and the contact shadow's
   * 0.615 — narrower on both axes than the object gate 4a is already green on. Upward it is the
   * S28 law that binds and tools/build-props.py now measures it on all 120 shipped frames rather
   * than on one: 0 opaque px above 0.778 squares, and 0 opaque px inside any of the FOUR pellet
   * discs (0.14 squares at 0.778 up, down, left and right — the sprite does not rotate, so all
   * four have to be clear at once). Tried 1.80 pushed 0.30 outward (S32) — the gate's core and
   * annulus sit 0.11 squares apart around the CELL centre, so any offset breaks one of them. */
  var ROPE_ART_COIL_CELLS = 1.35;
  var ROPE_ART_OUT_CELLS = 0.0;         // the object's centre offset along outwardAt(); must stay 0 (see above)
  /* S37 · HOW MUCH OF THE BOARD'S PLANE THE ROPE SPRITE TAKES. 0 = none, 1 = the full planeAxes()
   * basis. It is 0, and that is not a retreat from fix 4b — it is the measurement fix 4b was
   * missing.
   *
   * `planeAxes` is normalised on |ex| and then applies ey/|ex|. Measured on this board's own
   * homography at eight cells: |ey|/|ex| runs 1.01 (top edge) → 1.59 (bottom edge), with a shear of
   * under 1°. That ratio is NOT the plate's camera. It is the 57×29 MOVEMENT grid's own cell
   * aspect: 57 columns span ~2000 plate px and 29 rows span ~1260, so one row is simply taller on
   * screen than one column is wide. Feeding it to ctx.transform STRETCHES a sprite vertically by up
   * to 1.6× — the opposite of foreshortening.
   *
   * And the rope sheet does not want foreshortening applied to it anyway: assets/rope/*.png is
   * rendered from Tim's LOCKED cast camera at 35° elevation, so a coil built in Blender as a true
   * circle already arrives on this page as an ellipse at sin 35° = 0.574. The perspective is in the
   * render, the way it is for every other actor in the cast. Doing it twice — once in Blender, once
   * here, in the wrong direction — is what the coil would pay for.
   *
   * It stays a constant rather than a deleted branch because the CASHOUT plaque next to it is a
   * flat quad this file draws itself, in square units, with no camera of its own: that one genuinely
   * needs the board's plane, and the two must not be confused again. */
  var ROPE_ART_PLANE_FOLLOW = 0;
  /* S37 · the rope's contact shadow — the thief's constants, the coil's own footprint */
  /* S37f - THE SHADOW FOLLOWS THE COIL, AND THE COIL MOVED AGAIN.
   *
   * The rope builder's new prop re-synced the whole tile (ANCHOR 0.4949/0.7847, COIL_TILE_FRAC
   * 0.3570, so one tile now spans 3.7815 cells instead of 2.730). Re-measured on the new sheets,
   * stable across the whole hang loop (f0/1/15/21/29): the coil's BASE sits +0.504 cells below the
   * anchor with a half-width of 0.687 -- his own coil-only figures are 0.489 and 0.672, and the
   * 0.015 difference is my softer alpha threshold picking up the edge. His numbers are used: he
   * owns the prop.
   *
   * THE ELLIPSE IS SHAPED BY TWO CONSTRAINTS THAT NEARLY MEET.
   *   - it must sit UNDER the coil's base, so its centre goes at 0.47 (the base, less a whisker)
   *   - its lower edge must stay above 0.638 cells, the neighbour-pellet ceiling MEASURED in S37e
   *     when drop 0.733 ate a dot and turned play-gate 3b red ("canvas 470 -> 455 (-15) - round
   *     dotsEaten +14"). The nearest pellet over all 154 LEGAL_ROPE cells is 0.778 away, radius
   *     0.14, so 0.778 - 0.14 = 0.638 and there is no arguing with it.
   * 0.47 + 0.145 = 0.615, which clears the dot by 0.023 cells. That forces a FLAT ellipse -- 0.145
   * against a walker's 0.26 -- and flat is also the fix for the second complaint: at 0.26 the
   * rope's shadow read as a hard black plinth at both scales. A coil is 0.5 cells of ink lying on
   * stone, not a body standing on it, and its shadow should be a smear, not a pedestal.
   *
   * RX IS *NOT* THE COIL'S FULL 0.672 FOOTPRINT, AND A GATE HAD TO TELL ME SO. I set it to the
   * measured coil half-width and play-gate 4a went red: "back over the same 12: 0 dots / 0 calls -
   * canvas 458 -> 457". Zero eaten by the round, one lost off the canvas. The rope DROPS on dot 10,
   * inside 4a's own out-and-back window, so the newly-landed shadow swallowed a pellet the round
   * never touched -- and it failed in all 16 control children too, which is how you tell a
   * baseline regression from a control's own damage.
   * THE PELLET BUDGET IS RADIAL, NOT VERTICAL. I had applied the 0.638 ceiling only downwards; the
   * 0.778-cell nearest-pellet figure is a DISTANCE in any direction, so growing rx 0.62 -> 0.672
   * reached a dot sideways while the vertical axis was still legal. rx goes back to 0.62 - the
   * widest value this board has ever proven safe, over every previously green run - which is 92 %
   * of the coil's real ink width and visually indistinguishable at 18 px per square. The vertical
   * reach is 0.615 against the last green run's 0.60, a change of 0.015.
   * The ALPHA and the ink stay PLAYER_SHADOW_FILL -- that part of the actors' rule is untouched. */
  var ROPE_SHADOW_DROP_CELLS = 0.47;    // S37f: 0.34 -> 0.47. Just under the coil's measured base (0.489)
  var ROPE_SHADOW_RX_CELLS = 0.62;      // S37f: 0.672 (the coil's ink) failed 4a laterally; 0.62 is the proven-safe width
  var ROPE_SHADOW_RY_CELLS = 0.145;     // 0.47 + 0.145 = 0.615, inside the 0.638 pellet ceiling; flat, so it reads as contact not plinth
  var ROPE_SHADOW_SIZE_FRAC = 1.0;      // PLAYER_SHADOW_RX_CELLS 0.62 ~ the coil's own half-width 0.675

  /* THE COLD LIGHT ON A DEAD ROPE, and the gold that replaces it.
   *
   * The generated rope is a dark object and the stone it lands on is darker:
   * measured on Tim's own approved composite (FULL-appendix-open.png) the rope
   * reads 71.8,44.2,60.6 against stone at 69.2,36.9,52.5 — a WCAG ratio of
   * 1.05:1. It is beautiful at plate resolution and it DISAPPEARS at the 14-21px
   * a square is actually drawn at. So the engine lights it, exactly as the three
   * circles were lit: cold and inert when the rope cannot take you, gold when it
   * can. The two sprites are built once and cached.
   *
   * ⚠ THE TWO LIGHTS BLEND DIFFERENTLY, AND THAT IS NOT A STYLE CHOICE.
   *   • DEAD is a SCREEN. A flat source-atop wash strong enough to lift the rope
   *     off the stone lifts its shadows and its ember veins by the same amount,
   *     and what came back looked like pale plastic — measured and looked at,
   *     2026-08-28. Screen lifts the darks far harder than the brights, so the
   *     rope separates from the stone and the veins stay hot.
   *   • LIVE is a source-atop TINT, and it has to stay one. `deadrope` poisons
   *     ROPE_LIVE_FILL to a cold grey and requires BOTH 7a and 7b to go red;
   *     7b's last clause is that the live ink is brighter than the dead ink, so
   *     a live pass that LIGHTENS whatever colour it is given would survive the
   *     poison and quietly disarm the control. A tint carries the poison. */
  var ROPE_DEAD_LIGHT = '#8e9ab4';      // moonlight on cold stone — not an accent
  /* S37 · 0.40 -> 0, for the same reason the warden's screen went (see HUNTER_ART_LIGHT_ALPHA):
   * `#8e9ab4` is a cool grey-lilac and there is no cool light in this world. The dead rope is the
   * basalt+ember prop as the prop builder rendered it. If gate 1b's 2.0:1 floor then fails, the
   * answer is the PROP getting a hotter ember seam, not a second moon here — and 1b has the same
   * arithmetic ceiling 1c has (the stone it lands on reads Lrel 0.0186, so a darker object can
   * never clear 2.0; the rope has to be the lighter of the pair). Measured numbers in the report. */
  var ROPE_DEAD_LIGHT_ALPHA = 0;      // S37: was 0.40. 0.42 -> 0.62 (S32): the Blender rope is a RING with the board showing through its centre; the screen lifted only rope pixels, so the dead annulus cleared the deadrope control's grey while the core (board) stayed dark for 7b
  /* HOW FAR THE EMBER GOES TOWARDS ROPE_LIVE_FILL. 0.78, not 0.72, because the
   * gate asks for >=100 colour units between the dead ink and the live ink at
   * the same pixels and 0.72 measured 111.4 — eleven units of room on a number
   * the board's own stone moves. At 0.78 it measures ~130. It is also the
   * constant the `deadrope` control leans on: with ROPE_LIVE_FILL poisoned to a
   * cold grey the live ink lands 35 units from the dead one and DARKER than it,
   * which is 7a and 7b red, both of them, as that control requires. */
  /* S37 · 0.90 -> 0.84. THE LIVE ROPE MUST READ AS THE SAME OBJECT IGNITING, not as a second
   * object swapped in: at 0.90 the tint had eaten 90 % of the prop's own basalt and ember and what
   * was left was a flat silhouette in one colour. The floor is 7a's >= 100 units between the dead
   * ink and the live ink at the same pixels; measured on this seed the dead ink is (139,103,107)
   * and the tint pulls towards (255,122,51), so the distance is very nearly linear in the alpha —
   * 112.3 at 0.90 gives 124.8 units per unit alpha, i.e. the floor is crossed at 0.801. 0.84 is
   * the lowest round step that keeps ~4 units of the room the note below asks for. */
  /* S37e - ⚠ 7a AND 7b ARE RED AGAINST THE ROPE SHEETS THAT LANDED AT 16:54, AND THE FIX IS NOT
   * THIS CONSTANT. The dead sheet is now exactly what the taste re-review asked for - measured on
   * its own annulus it went rgb(136,88,100) #875764 hue 344 (magenta-lilac) to rgb(131,93,71)
   * #835d47 hue 21.9 S 0.296 L 0.397, a warm desaturated stone. Good. But the LIVE sheet went the
   * other way: tools/blender-props.py now renders it with fibre '#8e2f0c', commented "deep ember:
   * DARKER than the seam, on purpose" - so the ignited rope is now DARKER than the inert one, and
   * both gates on this object measure exactly that gap.
   *
   * MEASURED off the new pair with the gate's own annulus (0.341-0.451 cells) and its own
   * formulae, before running anything:
   *     ignite   normal dist / ratio      deadrope control dist / ratio
   *      0.30       60.5  /  1.65x              13.3  /  1.10x      <- shipped; 7a needs >=100,
   *      0.45       74.8  /  1.86x              17.6  /  1.05x         7b needs >=2.20
   *      0.55       84.3  /  2.00x              23.3  /  1.02x
   *      0.65       93.9  /  2.16x              29.8  /  1.00x
   *      0.75      103.4  /  2.32x              36.8  /  0.97x      <- the first setting that
   *                                                                    clears both floors
   * The gate agrees with the model: at 0.30 it measured 58.2 against a predicted 60.5.
   *
   * 0.75 would clear both gates and it is the WRONG fix: this constant is a flat source-atop wash,
   * and at 0.75 it erases three quarters of the braid, the coil crossing and the drop's whole
   * build - which is the exact defect the rendered live pair was created to remove (S37b took it
   * DOWN from 0.84 to 0.30 for that reason). Turning it back up undoes the rope builder's pass to
   * satisfy a gate about brightness.
   *
   * THE DECISION IS THE LIVE SHEET'S, NOT THE ENGINE'S: an ignited rope brighter than an inert one
   * costs nothing artistically and fixes both gates at ignite 0.30. Left at 0.30 and reported. */
  /* S38 · 0.30 -> 0.36, AND THE REASON IS THE AIR UNDER THE SPAN.
   *
   * The S38 rope is a span between two basalt pegs with daylight under it, so its ink covers 89.6 %
   * of the gate's annulus where the S37 coil covered 97.4 %. 7a and 7b read the MEAN of that ring,
   * so both states are diluted by the missing 10 % and the DISTANCE between them shrinks with it:
   * at the S37 material and ignite 0.30 the prediction was 7a 101.8 against a floor of 100.
   * Swept on the shipped sheets with the gate's own geometry (_predict-rope-gates.py, calibrated
   * to reproduce the S37 run within 4 % on all five numbers):
   *       ignite 0.30 · sheet ×1.00   7a 101.8   7b 2.71   deadrope 73.6 / 1.83
   *       ignite 0.30 · sheet ×1.08   7a 109.1   7b 2.94   deadrope 84.7 / 2.01
   *       ignite 0.36 · sheet ×1.08   7a 110.6   7b 2.93   deadrope 77.2 / 1.89   <- shipped
   *       ignite 0.42 · sheet ×1.16   7a 117.8   7b 3.11   deadrope 79.2 / 1.92
   * The paragraph above still holds — the brightness is bought in the SHEET (tools/blender-props.py
   * S38_ROPE_LIVE, the S37 ember ×1.08), and this constant moves by six points only because the
   * `deadrope` control's grip on 7a IS this flat wash: at 0.30 with the brighter sheet the control
   * came back to 84.7, and 0.36 buys 7.5 points of control margin for 1.5 points of 7a. Past ~0.42
   * the wash starts painting the rendered braid out again, which is what S37b took it down for. */
  var ROPE_LIVE_IGNITE_ALPHA = 0.36;   // 0.78 -> 0.90 (S32) -> 0.84 (S37) -> 0.30 (S37b) -> 0.36 (S38). It used to be the thing that MADE the live rope, which is why it had to be near-opaque and why the live state was a flat ember lozenge with the braid and the coil crossing erased. The live state is now RENDERED (ROPE_ART_*_LIVE_SRC), so this is only the last nudge toward the declared ember — and the one thing that still makes the `deadrope` control bite on 7a. Predicted off the sheets with the gate's own annulus (0.341-0.451 cells) and its own distance formula: normal 127.4 apart at 0.30 (floor 100) against 131.2 at 0.00, and the control 82.9 (needs < 100) against 130.5 at 0.00. 0.20 is where the control stops biting (98.5); 0.30 is the highest value that still leaves 70 % of the rendered braid, and it is the value with margin on both sides.

  /* THE APPENDIX. Tim, 2026-08-27: "die square wordt opgelicht, gloeiend warm
   * met gele kleur." It is drawn UNDER the rope and only while the rope is live,
   * because the path onto it opens at 1.00x and not before. Every radius here is
   * inside the 0.778-square pellet budget above. */
  var APPENDIX_GLOW_CELLS = 0.66;       // the bloom's outer radius, in squares
  /* WIDER THAN THE COIL, so the lit stone frames it instead of hiding under it —
   * at 0.86 the coil covered the whole outline and Tim's lit square did not
   * read. Its inward edge sits 0.20 of a square clear of the nearest pellet. */
  var APPENDIX_SQUARE_CELLS = 1.15;     // the opened square itself
  /* S37c · THE LAST HUD GOLD IN THE ROPE'S NEIGHBOURHOOD, AND THE LAST LIVE SURFACE THE CONTROL
   * COULD NOT REACH. `rgba(255,209,102,...)` is `#ffd166` — the UI gold the whole S37 pass took off
   * the rope, still being painted UNDER the live rope out to 0.66 squares, i.e. across the entire
   * ring 7a and 7b sample. It was also the fourth hand-written copy of the live ember, so the
   * `deadrope` control (which poisons ROPE_LIVE_FILL and nothing else) left the appendix glowing
   * gold under a rope drawn in the dead colour. Both stops now come from ropeLiveRGBA at the SAME
   * alphas, so the opened square is lit by the same ember the rope ignites in and the poison
   * reaches every live surface without exception. Tim's ruling is unchanged — the square still
   * "wordt opgelicht, gloeiend warm" — it is the family that changed, from gold to magma. */
  var APPENDIX_GLOW_CORE = ropeLiveRGBA(0.42);
  var APPENDIX_GLOW_EDGE = ropeLiveRGBA(0);
  var APPENDIX_EDGE_FRAC = 0.075;       // its stroke width, as a fraction of a square

  /* THE CASHOUT SIGN. The plate is `sign-plate.png` — the blank stone plaque
   * `sign-alpha.png` (1774x671, the master, kept beside it) scaled to the size
   * it is actually drawn at, for the reason spelled out under ROPE_ART_SRC. The
   * WORD is rendered here, in Geist, by the engine. Tim's ruling: text is never
   * baked into generated art.
   *
   * It hangs OUTWARD, on the axis that runs from the appendix's one lane
   * neighbour through the appendix and off the board. That is not a taste
   * choice: the appendix is always a border square, so the outward half-plane
   * is the only direction that is provably pellet-free (measured: not one of the
   * 470 pellets lies outward of any of the 154 rope cells, at any distance,
   * within 1.6 squares of the axis), and a sign this size hung INWARD would sit
   * on the ring road's dots.
   *
   * IT BLINKS ONLY WHEN THE ROPE IS LIVE, and the blink is driven by
   * `view.ropeLive` and by nothing else — so while a Buster is closing it holds
   * on the frozen HUD snapshot along with everything else on this layer. The
   * period is a module constant indexed by nothing (RG-C5). */
  var SIGN_ART_SRC = 'output/rope-preview/sign-plate.png';
  var SIGN_FONT_SRC = 'output/font/geist.woff2';
  var SIGN_FONT_FAMILY = 'Geist';
  var SIGN_FONT_STACK = 'Geist, ui-sans-serif, system-ui, sans-serif';
  var SIGN_TEXT = 'CASHOUT';
  /* S37 · THE PLAQUE IS A CARVED BASALT PLATE, NOT A HUD PILL (fix 4b).
   * What shipped was a rounded rect with a hairline stroke, a webfont word in UI gold and
   * `ctx.shadowBlur` behind it, floating at a fixed SCREEN angle 2.15 squares off the board —
   * "the only typography inside the board" and, per both reviews, the clearest generic-AI tell on
   * the canvas. It is now a slab of the board's own stone lying IN the board's plane (planeAxes),
   * quarried out of the graded lane's family — `#612c41` is the lane's own measured shadow and
   * `#8a4a5e` its lit side, the two colours tools/map-grade.py put on every cobble — with the
   * word CUT INTO it: a darker groove offset one canvas pixel, then the ember face on top. No
   * blur, no stroke, no gold. There is no display face in boardxl.html (only Geist and Geist
   * Mono are loaded), so Geist stays and the treatment carries the change. */
  var SIGN_TEXT_FILL = '#ff9a52';       // S37: was '#ffd166' — the ember family the lava is lit in
  var SIGN_TEXT_GROOVE = '#3a1a20';     // the cut, one canvas pixel below the face
  var SIGN_TEXT_HOT = '#ffb070';        // the pulse: the pale end of the same ember, never a bloom
  var SIGN_PLATE_LIT = '#8a4a5e';       // the graded lane's lit stone
  var SIGN_PLATE_SHADOW = '#612c41';    // the graded lane's shadow stone (tools/map-grade.py)
  var SIGN_PLATE_RECESS = '#4a2333';    // the recessed panel the word is cut into
  var SIGN_PLATE_EMBER = 'rgba(255,122,51,0.55)';  // the lower lip catching the magma, as every cobble does
  var SIGN_H_CELLS = 1.25;              // the plate's height, in squares (the shipped plate's 1774x671 aspect at SIGN_W_CELLS)
  var SIGN_CORNER_CELLS = 0.16;
  var SIGN_PROJ_K = 100;                // local units per square inside the plane transform, so the font size stays a sane number of px
  /* S37e - THE PLAQUE IS ANCHORED TOO. The taste re-review's point is that the rope+plaque
   * assembly was the one thing on the board with nothing under it once the actors and the coil
   * had shadows. It takes the actors' OWN constants - PLAYER_SHADOW_FILL and
   * PLAYER_SHADOW_RY_CELLS - and its own width, the same way the coil's does.
   * STATED HONESTLY: the plaque hangs SIGN_OUT_CELLS clear of the board, so what this ellipse
   * falls on is painted scenery the engine knows nothing about. It is a GROUNDING device, not
   * a derived contact shadow, and it is inset to 0.85 of the plate's width so it reads as cast
   * rather than as a black bar ruled under the sign. */
  var SIGN_SHADOW_RX_FRAC = 0.85;       // of the plate's own half-width
  var SIGN_W_CELLS = 3.30;              // the plaque's width, in squares
  var SIGN_OUT_CELLS = 2.15;            // how far out its centre hangs
  var SIGN_TEXT_CY_FRAC = 0.44;         // the recessed panel's centre, of the plate's height
  var SIGN_TEXT_H_FRAC = 0.34;          // the cap height, of the plate's height
  var SIGN_TEXT_MAX_FRAC = 0.74;        // the widest the word may be, of the plate's width
  /* THE PLAQUE IS A STONE OBJECT AND THE WORD IS A LIGHT IN IT — so the stone
   * holds still and the WORD is what blinks. The first cut blinked the whole
   * plate and its floor sat below the dead alpha, which made a live sign
   * momentarily FAINTER than a dead one: the signal ran backwards. Every live
   * value below is now above every dead one. */
  var SIGN_PLATE_DEAD_ALPHA = 0.62;
  var SIGN_PLATE_LIVE_ALPHA = 1.00;
  var SIGN_WORD_DEAD_ALPHA = 0.42;      // present, readable, plainly not yet yours
  var SIGN_BLINK_MS = 1100;
  var SIGN_BLINK_FLOOR = 0.55;          // the dim end of the live pulse
  var SIGN_GLOW_FRAC = 0.55;            // S37: UNUSED — the word's warm bloom was ctx.shadowBlur, and a bloom behind a word is HUD chrome. Kept as the record of what was removed.

  /* THE HUNTER — blood. Same rim treatment as the player so it reads over the
   * orange lava as well as over the stone. */
  /* S36: `#6f606d` -> `#978384`. The DECLARED drawn colour = the warden's annulus ink off play-gate
   * 1c, and 1c fails it at more than 55 away. Nothing about his material changed this session, but
   * his walk cycle is now 8.0 squares long instead of 2.0, so the gate's fixed sampling instant lands
   * on a different phase of it and measures a different mean ink: rgb(140,125,131) -> rgb(151,131,132),
   * i.e. 46.8 -> 57.6 from the old declaration and RED. Same class as S35's PLAYER_FILL drift — a
   * declared-colour constant nothing draws still gates, and it is updated WITH the art. The
   * placeholder disc drawn before the sheets load is the only thing that reads it. */
  /* S37d - RE-MEASURED OFF THE NEW WARDEN. '#6d4a3c' was taken this session off the OLD brown-gold
   * sheet; the cast builder's obsidian warden is far darker and warmer at the ring, and 1c read
   * 29.6 away from it. Measured drawn annulus ink: rgb(138,81,56). Same class as PLAYER_FILL -
   * a declared colour nothing draws, whose only job is to notice when the art moves. */
  var HUNTER_FILL = '#9f5448';           // S37i: was '#914b3b'. RE-MEASURED off the drawn annulus ink rgb(159,84,72)
                                         // after the cast builder moved the warden's albedo off the lane hue for 1c.
                                         // Same class as PLAYER_FILL: a declared colour nothing draws, gated at <= 55.
  var HUNTER_PLACEHOLDER_FILL = '#ff5d5d';
  var HUNTER_CORE = '#ffe3e3';
  var HUNTER_RIM = 'rgba(16,2,4,0.88)';
  /* A shade bigger than the player, always — it is a constant, not a function
   * of the outcome, the rung or the win size, so it cannot become a tell. */
  var HUNTER_RADIUS_CELLS = 0.78;
  var HUNTER_RIM_CELLS = 0.09;
  var HUNTER_CORE_FRAC = 0.32;
  /* S32: THE OBSIDIAN WARDEN — the Buster's sheets (assets/hunter, Blender GLB cast, same 6x5/256/221
   * contract as the player). HUNTER_RADIUS_CELLS above stays the HIT radius; this is the DRAWN one,
   * bigger than the thief's 0.91 so he reads as THE danger. Frame and bob are functions of
   * play.clockMs only, facing of the walk segment only — the same numbers for a real and a fake
   * Buster, which is what 13k compares byte for byte. The light is the ball's moonlight screen at a
   * lower alpha: obsidian on dark stone is below the 2.0 floor without it (S32 §4b). */
  var HUNTER_ART_SRC = { U: 'assets/hunter/walk_U.png', D: 'assets/hunter/walk_D.png',
                         L: 'assets/hunter/walk_L.png', R: 'assets/hunter/walk_R.png' };
  /* S34 · A BOX RADIUS, NOT THE VISIBLE SIZE. The walk, the loom and the four clips are all built on
   * ONE bbox (assets/hunter-clips/SHARED-BBOX.json, the union 39,67,430,456 at scale 0.5652) so a clip
   * can cut in without the warden changing size — exactly the thief's precedent (the thief's own box
   * radius is 1.64 for a visible 1.25). The character fills 0.788 of its own tile instead of all of it,
   * so the drawn BOX grows by 0.7175/0.5652 = 1.2694 and the VISIBLE size is still Tim's 1.38 squares:
   * 1.752 x 0.5652 == 1.38 x 0.7175 == 0.990 to five places. */
  /* S35 · 1.752 -> 1.8736, and the VISIBLE SIZE IS UNCHANGED. The warden's shared bbox GREW — the
   * new walk's U reaches y = 36 where the old set's highest was 67 — so the union is [39,36,430,456],
   * side 391 -> 420, and the box was halved on top of that. The invariant is the same one:
   *     old  (221/391) * (2 * 1.752  / 256) = 0.00773673
   *     new  (111/420) * (2 * 1.8736 / 128) = 0.00773673
   * so he is still Tim's 1.38 squares on the board. */
  /* S37 · 1.9092 -> 1.9806, and the VISIBLE HEIGHT IS AGAIN UNCHANGED. The warden's mesh was widened
   * x1.45 on its own X and squared at the shoulders (tools/blender-cast.py s37_warden_silhouette),
   * and his clipped-white emissive rim went away, so his union moved on both axes: [39,36,430,456]
   * side 420 -> [34,62,478,506] side 444 (it is now WIDTH-dominated, by design). Same invariant:
   *     old  (111/420) * (2 * 1.8736 / 128) = 0.00773673
   *     S35  (111/428) * (2 * 1.9092 / 128) = 0.00773673
   *     new  (111/444) * (2 * 1.9806 / 128) = 0.00773673
   * so one SOURCE pixel is still the same number of screen pixels: his drawn HEIGHT is unchanged at
   * 62.4 px and only his WIDTH grows, 44.3 -> 67.3 px (a ghost is 54.9, so 0.81x -> 1.22x).
   * REQUIRED WITH THIS, and NOT done here: HUNTER_ART_LIFT_CELLS 0.440 -> 0.1595. The union's top
   * row moved 36 -> 62 in source px, so the body sits higher inside its tile; measured with
   * output/s35/lift.py on the shipped f0 tiles the correction is -0.2805 cells (top -0.2590,
   * bottom -0.2936, centroid -0.2890), i.e. 7.7 screen px of drop. */
  var HUNTER_ART_RADIUS_CELLS = 1.9806; // box radius; visible 1.38 (1.0 -> 1.2 -> 1.38, Tim S32).
                                        // S35 material pass: the union over all six warden sets went [39,36,430,456]
                                        // side 420 to [39,35,430,463] side 428 (the rim's alpha), same arithmetic:
                                        //   old (111/420) * (2 * 1.8736 / 128) = 0.00773673
                                        //   new (111/428) * (2 * 1.9092 / 128) = 0.00773673
  /* S37d · 0.440 -> 0.1595. The cast builder's warden sits HIGHER inside his own tile than the S36
   * one did — the union's top row moved 36 -> 62 in source px — so the shipped lift was dropping
   * him 7.7 screen px below the square he walks on and his feet no longer met his shadow.
   * MEASURED, not guessed, on the shipped f0 tiles (`output/s35/lift.py`): top -0.2590, bottom
   * -0.2936, centroid -0.2890, taken as -0.2805 cells. 0.440 - 0.2805 = 0.1595.
   * Verified on a real render, not just in arithmetic: _qa-player-art 4a/4b weigh the THIEF's
   * shadow, so the warden's is checked by eye in output/cohesion-s37d/warden-context-1x.png and by
   * 1c's coverage term (his footprint has to still be where the gate predicts it). */
  var HUNTER_ART_LIFT_CELLS = 0.1595;   // S37d: 0.440 -> 0.1595 (see above). S35: 0.345 -> 0.440, MEASURED the same way as the thief's — the warden's
                                        // box grew UPWARD (the union's top went 67 -> 36), which would have dropped
                                        // him down the lane; his f0 top/bottom/mid rows in the new tile put the
                                        // correction at 0.0935..0.0958 squares, and 0.440 holds him where he stood.
  var HUNTER_ART_BOB_FRAC = 0.0;        // the sheet hovers; see PLAYER_BOB_FRAC
  var HUNTER_ART_SHADOW_DROP_CELLS = 0.97;  // UNCHANGED by the shared box: his feet still land at +0.85 squares (measured, was 0.34 - 1.38*0.859)
  var HUNTER_ART_LIGHT = '#8e9ab4';
  /* S37 · 0.55 -> 0. THERE IS NO MOON IN THIS GAME.
   *
   * This screen is S31 work, from before the warden's sheets were lit in Blender: a 55 % wash of a
   * cool grey-lilac over every warden sheet (walk, loom and all four clips go through the SAME
   * alpha, buildHunterSprite / buildLoomSprite / buildHunterClipSprite). The map is lit from INSIDE
   * — every cobble carries a hot orange line on the edge facing a magma seam — and this was the one
   * constant painting a second, cool, external key onto the one character who is specced as
   * obsidian. Both cohesion reviews named it the largest single break in the product
   * (docs/COHESION-S37-reviewer.md §1(1), docs/COHESION-S37-taste.md REJECT-3).
   *
   * ⚠ AND IT WAS HOLDING GATE 1c UP, WHICH IS A GATE BUG, NOT A REASON TO KEEP IT. 1c asks for a
   * WCAG ratio >= 2.0 between the warden's ink and the board under him. WCAG is
   * (max+0.05)/(min+0.05) on relative luminance, and the graded lane the gate samples reads
   * Lrel 0.0496. For a DARKER object to clear 2.0 it would need Lrel <= (0.0496+0.05)/2 - 0.05 =
   * -0.0002 — negative, i.e. arithmetically impossible. The 2.0 floor can only ever be met by an
   * object LIGHTER than Lrel 0.149. So "the warden passes 1c from the dark side" cannot be built;
   * the floor forbids the obsidian warden by construction. See the report for the measured number
   * and the two honest ways out (a rim-aware read, or a floor stated in L* rather than WCAG). */
  var HUNTER_ART_LIGHT_ALPHA = 0;       // S37: was 0.55 (S31 pre-light). 0.72 read 3.66:1 once the warden was drawn at 1.2 cells (more body in the annulus); 0.55 kept the floor with margin    // 0.30 read 1.42:1 on the lane (gate 1c)
  var HUNTER_FACING_AT_SPAWN = 'D';

  /* ── R5 · THE LOOM (docs/ALIVENESS-MARIO-PARTY.md §2) ────────────────────────────────────────────
   * As the Buster closes on the player he LOOMS: the hood tilts forward and the visor brightens.
   *   the SHEET carries the tilt — assets/hunter-loom is the same wardenglb model rendered with the
   *     root pitched HUNTER_LOOM_PITCH_DEG forward about its own X axis (tools/blender-cast.py
   *     --pitch), posted through the SAME lift 1.3 / gamma 0.85 / bloom 0.55 the flat set went
   *     through, and cut on the flat set's OWN per-direction bbox (build-sheets --bbox-D/U/L/R), so
   *     the two sheets register 1:1 and the cross-fade cannot make the warden jump or resize;
   *   the ENGINE drives it — weight = 1 - laneDist(hunter -> player) / HUNTER_LOOM_CELLS, clamped.
   * ⚠ 13k: everything here is a function of the hunter's cell, the player's cell, and h.t (the
   * Buster's OWN clock) — never play.clockMs, never Math.random. The lane distance between a FAKE
   * and a REAL Buster is the same number by construction (they walk the same path from the same
   * square), so a fake and a real Buster still render byte-identically. */
  var HUNTER_LOOM_SRC = { U: 'assets/hunter-loom/walk_U.png', D: 'assets/hunter-loom/walk_D.png',
                          L: 'assets/hunter-loom/walk_L.png', R: 'assets/hunter-loom/walk_R.png' };
  var HUNTER_LOOM_PITCH_DEG = 13;       // the render pitch, recorded here so the sheet can be rebuilt from this file
  var HUNTER_LOOM_CELLS = 6;            // full loom when he is on the player, none at 6 lane squares out
  var HUNTER_LOOM_HARD = 0.995;         // above this the flat sheet is skipped entirely (no double-drawn alpha edge)
  /* THE VISOR GLOW: an additive blob on the red band, measured off the loom sheets (the hot
   * #ff2a1a pixels of every frame, output/blender/warden_loom/visor.png) as a fraction of the
   * 256 tile. U has NO visor — that is his back — so U gets no glow. */
  /* S35: re-derived, not re-measured — every shipped fraction was mapped back into the 512 render
   * through the OLD box (bbox 39,67,430,456, scale 0.5652, offsets 17/18 in a 256 tile) and forward
   * again through the NEW one (39,36,430,456, scale 0.264286, offsets 12/8 in a 128 tile), so the
   * blob sits on the same red band it was measured on. x barely moves; y moves because the box's
   * top edge did. */
  var HUNTER_LOOM_VISOR = { D: [0.4965, 0.6013], U: null, L: [0.2149, 0.4452], R: [0.7770, 0.4452] };
  var HUNTER_LOOM_GLOW_RGB = '255,42,26';   // the band's own emissive (#ff2a1a, tools/blender-glb-cast.py)
  var HUNTER_LOOM_GLOW_ALPHA = 0.40;        // at full loom, at the top of the pulse
  var HUNTER_LOOM_GLOW_R_CELLS = 0.430;     // the blob's radius as a fraction of the drawn box radius at full loom.
                                            // S35: 0.46 -> 0.430 because ra grew 1.8736/1.752 = 1.0694 with the box —
                                            // 0.46 / 1.0694 keeps the blob the same size on the board.
  var HUNTER_LOOM_PULSE_HZ = 1.6;           // on h.t, the Buster's own clock

  /* ── S34 · R6 — THE WARDEN'S OWN RIG ─────────────────────────────────────────────────────────
   * Four Blender clips on the same 6x5 / 256 / 221 contract as assets/hunter, keyed on wardenglb in
   * tools/blender-clips-warden.py and posted through the SAME pipe the flat and loom sheets went
   * through (--lift 1.3 --gamma 0.85 --bloom 0.55), built on the ONE shared bbox recorded in
   * assets/hunter-clips/SHARED-BBOX.json (walk + loom + all four clips), which is why
   * HUNTER_ART_RADIUS_CELLS below is a BOX radius and not the visible size.
   *
   * They are PAINT ONLY. The Buster's stages, timing, path, hit radii and money are untouched — in
   * particular the 'search' pause is real and load-bearing, and nothing here can move it.
   *
   * ⚠ 13k: every number below is read off h.stage and h.t (the Buster's OWN clock) and the two
   * squares. Never play.clockMs, never Date.now, never Math.random. 'search' plays for a fake and a
   * real alike and is keyed on h.t, so the two are identical by construction up to the turn; the
   * other three clips only exist AFTER it.
   *
   * The playback rates are the STAGE lengths, not 24 fps, because the stages are short:
   *   search    over HUNTER_SEARCH_MS (350 ms) — at 24 fps only 8 of the 30 frames would ever show
   *   lunge     starts with the lunge stage and RUNS ON into 'caught': the stage itself is one
   *             HUNTER_STEP_MS (62 ms), which is the coil and nothing more, so the reach and the
   *             impact land in the first quarter-second of 'caught', where the picture belongs
   *   caught    loops slowly for as long as he is standing on you
   *   withdraw  once at the head of the fake's retreat (the stage is HUNTER_WITHDRAW_CELLS steps =
   *             434 ms; the clip's whole beat is designed to be over by frame 17 of 30 at this rate)
   *             and then the walk sheet takes back over */
  var HUNTER_CLIPS = ['search', 'lunge', 'caught', 'withdraw'];
  /* S35 Option B: his own per-clip frame counts. `lunge` was re-keyed 30 -> 60 over the SAME
   * HUNTER_CLIP_LUNGE_MS (80 fps), a pure time-scale of the same keys — f0 and f-last re-render
   * byte-identically to the 30-frame set, so the seam `lunge last == caught f0` is untouched.
   * He already played his clips at STAGE length rather than 24 fps; this is the same idea with the
   * frame count no longer assumed to be PLAYER_ART_FRAMES. */
  var HUNTER_CLIP_FRAMES = { search: 30, lunge: 60, caught: 30, withdraw: 30 };
  var HUNTER_CLIP_SRC = function (clip, k) { return 'assets/hunter-clips/' + clip + '/walk_' + k + '.png'; };
  var HUNTER_CLIP_LUNGE_MS = 750;       // the lunge clip's own length; it spans the 62 ms stage and the head of 'caught'
  var HUNTER_CLIP_CAUGHT_MS = 2000;     // one slow menacing bob. He does not bounce.
  var HUNTER_CLIP_WITHDRAW_MS = 700;    // longer than the 434 ms stage on purpose: the beat reads, the tail is never seen

  /* ENGINE ALIVENESS ON h.t (docs/ALIVENESS-MARIO-PARTY.md E1/E2/E3/E4), composed ON TOP of whichever
   * sheet is playing. Heavy, slow, inevitable: half the thief's breath rate, a smaller lean, a harder
   * settle. All of it is a scale/rotate around the sprite's own base line — it moves no hit radius. */
  var HUNTER_ALIVE_START_MS = 180;      // the coil as he starts a leg ('approach2'/'lunge')
  var HUNTER_ALIVE_SETTLE_MS = 220;     // the hard settle when he plants for the search
  var HUNTER_ALIVE_SQUASH = 0.10;
  var HUNTER_ALIVE_LEAN_DEG = 7;        // into the direction of travel, at HUNTER_ALIVE_LEAN_REF and above
  var HUNTER_ALIVE_LEAN_REF = 16;       // squares/s; his own speed is 1000/HUNTER_STEP_MS = 16.1
  var HUNTER_BREATH_HZ = 0.55;          // vs the thief's 0.9 — he is heavier
  var HUNTER_BREATH = 0.03;
  /* his idle phase is HUNTER_BREATH_PHASE, next to PLAYER_BREATH_PHASE, where the derivation is */

  /* THE GHOSTS (S32, Tim: "voeg ook alle andere monsters toe"). Four flying ghosts from the
   * Blender cast (assets/ghosts-small, 128-box copies of assets/ghost-<colour> so the plate is not
   * pushed out of texture memory — S28's 13k lesson). They have NO entity in the round: the tik is a
   * money event in js/xlround.js, and Tim has not ruled how monsters take part. Until he does they
   * are AMBIENT — each flies a fixed rectangular round over the board, ignoring walls, its position a
   * pure function of play.clockMs (same in any two runs, indexed by nothing that pays). They are
   * drawn under the player and the hunter. To make them mean something, give them an entity; do not
   * hang money on this layer. */
  var GHOST_COLOURS = ['cyan', 'violet', 'pink', 'white'];
  var GHOST_ART_SRC = function (c, k) { return 'assets/ghosts-small/' + c + '_' + k + '.png'; };
  var GHOST_ART_BOX = 128;
  var GHOST_ART_FRAMES = 12;            // S35: the ghosts' walk was re-keyed with the same amplitude the
                                        // thief's and the warden's got (docs/MOTION-QC-S35.md §5b item 1)
                                        // and re-rendered at 12 frames. The shared bbox did NOT have to
                                        // move — the new walk's union is [29,30,483,479], inside the
                                        // shipped [18,36,494,497] — so GHOST_ART_RADIUS_CELLS stays 1.85.
  /* S34 R7: a BOX radius, not the visible size. The walk and all four ghost clips share ONE bbox
   * (assets/ghost-clips/SHARED-BBOX.json), because a clip that cuts in must not change the
   * character's size — the walk now fills 0.4643/0.6863 = 0.677 of the box, so 1.85 * 0.677 = 1.25
   * cells is still the ghost Tim sees. The thief's precedent is PLAYER_ART_RADIUS_CELLS 1.64. */
  /* S37 · 1.85 -> 1.8889, and the VISIBLE SIZE IS UNCHANGED. Two things made the ghost taller than
   * the shipped box: the eyes moved onto the CROWN so they read from behind (a sclera pressed onto
   * the -Y face is invisible from +Y by construction), and R became a real rendered direction. The
   * union over all twenty ghost sets x four facings is [20,0,491,486] AT EVERY ALPHA THRESHOLD
   * INCLUDING 128 — body, not bloom skirt — against a box that started at y=36, so the spook's apex
   * was losing 36 source px = 6.6 board px off its crown. The box is re-cut symmetric about x=256 at
   * side 486 and the radius follows the family's own invariant:
   *     old  (221/476) * (2 * 1.85   / 256) = 0.00671038
   *     new  (221/486) * (2 * 1.8889 / 256) = 0.00671038      i.e. R = C * 486 * 256 / (221 * 2)
   * so one SOURCE pixel is still the same number of screen pixels and the drawn ghost is unchanged
   * (measured on cyan walk f0, alpha > 128: 54.87 x 56.06 px -> 55.21 x 55.61 px, the +-0.4 being
   * build-sheets' integer tile rounding). No frame touches the tile's top row now; the spook's
   * highest is row 17. NB the box is [13,0,499,486] and not [10,0,502,486]: the latter is 492 wide,
   * which is side 492 and would be R 1.9122. */
  var GHOST_ART_RADIUS_CELLS = 1.8889;  // manifest.art_radius_cells
  var GHOST_ART_LIFT_CELLS = 0.5659;    // S37g: 0.42 -> 0.5659 — the ghost box top moved 36 -> 0 (side 486, [13,0,499,486]) so the body sits 0.1459 cells lower in its tile (output/s35/lift.py on cyan walk f0: top +0.1435 / bottom +0.1439 / centroid +0.1502); the VISIBLE hover stays Tim's 0.42. Was: a hover over the lane (S32: Tim — 'ze moeten gewoon lopen zoals in Pac-Man'; the S26 'monsters fly' now only describes the tik dive)
  var GHOST_SPEED_CELLS_PER_S = 3.6;    // half the player's 7.2: a walker you can outpace
  var GHOST_SEED = 0x5aab;              // the lane walk is a hash of (this, ghost, step) — indexed by nothing that pays
  /* S37 · ONE SHADOW RULE FOR EVERY ACTOR (docs/COHESION-S37-reviewer.md §1(4), fix 3).
   * The table that shipped was thief 0.42/1.0/1.18 · warden 0.42/1.2/0.97 · ghost 0.22/0.8/0.30,
   * and the ghost hovers GHOST_ART_LIFT_CELLS 0.42 squares off the lane — so its shadow was a
   * fainter, smaller ellipse drawn INSIDE its own body, which is why the thief stands on the board
   * and the ghosts float. Alpha and size now match the thief exactly (PLAYER_SHADOW_FILL is the
   * shared ink, so there is one number to change, not two).
   * THE DROP IS DERIVED, not copied. The ghost's drawn bottom sits at
   *   -LIFT + FIT * RADIUS = -0.42 + 0.771 * 1.85 = +1.006 squares below the cell centre
   * (0.771 is the WALK's own bbox bottom inside the shared 256 box: the union [18,36,494,497] maps
   * to a 214 px tile, the measured S35 walk union [29,30,483,479] ends 98.7 px below the box
   * centre). At 0.90 the ellipse's lower edge lands at 0.90 + PLAYER_SHADOW_RY_CELLS = 1.16, so
   * 0.15 squares of it show as a crescent under the body. The thief's crescent is 0.33 squares
   * (S37: base 1.109, edge 1.44; since S46 both sit 1.18 higher, at -0.071 and +0.26, the crescent
   * itself unchanged); matching him exactly would be 1.08 here, which reaches 1.34 squares
   * down — into the next square's levitating pellet. 0.90 is the reviewer's number and it is the
   * most the pellet budget allows for an actor that is already lifted. */
  var GHOST_SHADOW_ALPHA = 0.42;        // S37: 0.22 -> 0.42, the thief's
  var GHOST_SHADOW_SIZE_FRAC = 1.0;     // S37: 0.8 -> 1.0, the thief's
  var GHOST_SHADOW_DROP_CELLS = 0.90;   // S38: no longer drawn with — kept as the FALLBACK for
                                        // shadowDrop() and as the S37 value the derivation replaced.

  /* ── S38 · THE ONE SHADOW RULE, DERIVED FROM THE SHEETS ──────────────────────────────────────
   *
   * THE RULE, stated once for every actor: the contact ellipse's TOP EDGE sits on the sprite's
   * own FOOT LINE. That is what the thief has always had — his drawn body (L/R) ends 0.290 squares
   * ABOVE his square and his ellipse's top edge is at 0 - 0.26 = -0.260, +0.030 (until S46 the
   * same pair sat 1.18 lower: 0.890 and 0.920) — and it is why he stands on the board.
   *
   * WHAT WENT WRONG (S38 diagnosis, output/shadow-s38/diagnosis.md). The drop was a HAND
   * CONSTANT per actor, derived once and then left behind by every re-render:
   *   HUNTER_ART_SHADOW_DROP_CELLS 0.97 was derived in S32 as `0.34 - 1.38 * 0.859` — the S32
   *     lift and the VISIBLE radius — and its own comment says "UNCHANGED by the shared box".
   *     S37d then moved HUNTER_ART_LIFT_CELLS 0.440 -> 0.1595 and HUNTER_ART_RADIUS_CELLS
   *     1.9092 -> 1.9806, which drops his feet to 0.954 (L) / 0.970 (R) squares. His ellipse's
   *     top edge stayed at 0.658, i.e. 0.30 squares — 4.5 screen px — of it BEHIND his body,
   *     with only the faint bottom tip of the ellipse on the stone. That is the "floating
   *     warden": measured on the real render his contact band carried 0.321 of the ellipse
   *     where the thief's carries 0.711.
   *   GHOST_SHADOW_DROP_CELLS 0.90 was derived from `-0.42 + 0.771 * 1.85`, and BOTH of those
   *     numbers were superseded in S37g (lift 0.5659, radius 1.8889).
   *
   * THE FIX. The foot line is MEASURED off the shipped sheets by `tools/foot-lines.py` — alpha
   * > 0.75, eroded 2 px on the 128 tile, the MEDIAN over the set's frames (a shadow that bobbed
   * with the walk would read as a bug), per facing because the warden's silhouette genuinely
   * ends 0.39 squares lower in L/R than in U/D — and the engine derives the drop:
   *
   *     footCells = -LIFT + (2 * ART_FOOT_FRAC[set][facing] - 1) * RADIUS_CELLS
   *     drop      = footCells + RY * SIZE_FRAC          <- the top edge lands on the foot line
   *
   * ⚠ ONLY THE WALK SETS ARE IN THE TABLE, and a clip does not move the shadow. A contact
   * shadow marks the ground, and the taunt / spook / lunge / hit poses LEAVE the ground; letting
   * the clip's own foot line drive the ellipse would make the shadow jump every time a one-shot
   * fired. `tools/foot-lines.py` prints the clip rows for the record.
   *
   * ⚠ 13k. Pure function of the actor's FACING. No clock, no random, no read of the seal — a
   * fake Buster and a real one walk the same path, so they face the same way and draw the same
   * ellipse, byte for byte.
   *
   * ⚠ THE THIEF IS DELIBERATELY NOT WIRED TO THIS YET. PLAYER_SHADOW_DROP_CELLS 0 (S46: on the
   * square) is the rule to within 0.03 squares in L/R (his four facings U / D / L / R derive
   * -0.236 / -0.081 / -0.030 / -0.030 at lift 1.500; at the old 0.320 / 1.18 the same rule gave
   * 0.944 / 1.099 / 1.150 / 1.150, the identical offsets, because S46 moved both by 1.18), and
   * the camera gate's 4a/4b read the exported SCALAR `PLAYER_SHADOW_DROP_CELLS` and rebuild the
   * ellipse from it for all four facings — a per-facing thief needs `_qa-player-art.mjs`'s
   * pyBody() changed in the same commit, and that gate could not be run from this seat. The
   * table below carries his measured foot line so the swap is one line when it is. */
  /* @generated tools/foot-lines.py */
  var ART_FOOT_FRAC = {
    'ghost': {
      'D': 0.8086,
      'L': 0.8242,
      'R': 0.8164,
      'U': 0.8281
    },
    'hunter': {
      'D': 0.7031,
      'L': 0.7812,
      'R': 0.7852,
      'U': 0.6875
    },
    'player': {
      'D': 0.8516,
      'L': 0.8672,
      'R': 0.8672,
      'U': 0.8047
    }
  };

  /** The one shadow rule: the ellipse's top edge on the sprite's own foot line.
   *  `set` is a key of ART_FOOT_FRAC (always a WALK set — clips do not move the ground),
   *  `fallback` is the pre-S38 hand constant, used only if the table has no such row. */
  function shadowDrop(set, facing, lift, radius, ry, fallback) {
    var row = ART_FOOT_FRAC[set];
    var f = row ? row[facing] : null;
    if (typeof f !== 'number') return fallback;
    return (-lift + (2 * f - 1) * radius) + ry;
  }

  /* ══ S41 · THE SECOND SPRITE SET, CYAN ONLY ══════════════════════════════════════════════════
   *
   * A PORT of the never-committed S40 castset wiring (output/archive-s39-s40/engine-s40/, doc
   * ENGINE-S40-CASTSET.md) onto the S41 contract (output/spine-s41/cyan/README.md §2). The S40
   * design is not reinvented: root-on-the-lane-midpoint, scale = cellPx / 27.5, per-sheet fps out
   * of the manifest, engine-paced idle, distance-driven move, one shadow rule, the pre-baked ember
   * copy through litSprite. What is different is the scope — S41 ships ONE figure and it stands in
   * a cast of five, so ONLY ghost index 0 (cyan) takes this path and everything else on the board,
   * S38 ghosts included, is untouched.
   *
   * ⚠ THE FIRST LAW: with the switch OFF the board must be BYTE-IDENTICAL to HEAD. Every branch
   * below is taken after an `s41()` test; the S41 loader is never called while the switch is off
   * (an idle second sprite set is NOT a no-op — S28's 13k finding is that what is in the texture
   * cache changes how the board plate is rasterised); and not one shared constant is re-valued.
   * WALK_CELLS_PER_CYCLE, the *_ART_RADIUS/LIFT family, ART_FOOT_FRAC, GHOST_EYES and the rest all
   * keep their values and all still drive s38.
   *
   * THE BLINK. The rig authors `blink` on TRACK 1 — an overlay over idle/move — but a render sheet
   * cannot render just one track, so the shipped blink sheet is the WHOLE figure in the setup pose
   * and its three cells are identical. Blitting it whole over a bobbing idle would draw a second
   * body; substituting it would freeze the figure for 120 ms. So the engine overlays the blink
   * cell CLIPPED to the eyelid rect the installer measured off the rig's own eyes-setup.json — the
   * only region track 1 touches — and the S38 lid ellipse (drawGhostLids) does not draw for cyan.
   */
  var CAST_SET_DEFAULT = 's38';
  var castSet = CAST_SET_DEFAULT;
  var castVariant = null;               // null | 'gloss' | ... ; `?variant=<name>`, s41 only
  /* DEV ONLY, and only reachable from the URL or the export below: draw cyan on the bare plate —
   * no contact shadow, no lava bounce — so a capture can show the sprite's own pixels against the
   * board with none of the S38 layers on top. Default false; the s38 path never reads it. */
  var layersOff = false;
  /* DEV ONLY (`?rimfill=on`): bake the s41 warm copy as the OLD S38 FULL-BODY FILL instead of the
   * rim. It exists to give LB6 — the ceiling that stops a rim becoming a wash again — a real
   * must-fail: `_qa-lavabounce.mjs --cast=s41 --control=fill` loads the page with this on, and the
   * centre must then move far more than 3 L*. Read in exactly one place (s41RimSprite) and only at
   * BAKE time, so the shipped path cannot reach it. */
  var s41RimFill = false;
  /* DEV ONLY (`?disp=off`): serve every 2x blit from the one-resample SCRATCH instead of from a
   * retained record - the CONTROL for the smoothness round (bake alone vs bake + cache), and since
   * round 10 the FORCED-DIRECT arm of `tools/s45/_probe-dispagree.mjs`, which is why it must draw
   * the same pixels as the cache and not the old fractional-rect blit. Read in exactly one place
   * (s41Display); the geometry does not read it at all. Default false; s38 never reads it. */
  var s41DispOff = false;
  /* DEV ONLY (`?levers=off` | `?levers=<letters>`): the S45 cache levers (a) rim half-res, (b) lazy
   * one-shots, (c) width buckets — see the S45 note in the display-cache block. null = all on (the
   * shipped behaviour); 'off' = the S44 cache, for an A/B; 'ac' etc. = that subset. Read in exactly
   * one place (s41LeverOn, at the levers' declaration); the s38 path never reads it. */
  var s41LeversArg = null;
  /* DEV ONLY (`?shotsync=on`): the must-fail for the no-synchronous-one-shot rule. It makes
   * s41DispQueueShot claim and build the new record immediately, while s41Display's blit guard is
   * on, so `syncBuilds` must rise. Read in exactly one place; nothing in the game sets it. */
  var s41DispShotSyncControl = false;
  /* S45 round 17: gate-only display-cache mutants live in harness-served source, never
   * in product URL state. The shipped path carries no gate-only assignment or branch. */
  /* S42 finding 5 (perf): the QC record is built ONLY once an instrument has asked for it. It is a
   * measurement, read by nothing in the game, and it cost one object plus three arrays per cyan
   * frame. `__s41Drawn(i)` arms it; `?drawn=on` arms it before the first paint. DECLARED HERE, ABOVE
   * the URL parser that can set it — a `var` further down would hoist and then re-assign it false. */
  var s41DrawnOn = false;
  (function () {
    try {
      var q = root.location && root.location.search;
      if (q && /[?&]cast=s41\b/.test(q)) castSet = 's41';
      if (q) {
        var mv = /[?&]variant=([A-Za-z0-9_-]+)/.exec(q);
        if (mv) castVariant = mv[1];
        if (/[?&]layers=off\b/.test(q)) layersOff = true;
        if (/[?&]drawn=on\b/.test(q)) s41DrawnOn = true;
        if (/[?&]rimfill=on/.test(q)) s41RimFill = true;
        if (/[?&]disp=off\b/.test(q)) s41DispOff = true;
        if (/[?&]shotsync=on\b/.test(q)) s41DispShotSyncControl = true;
        var ml = /[?&]levers=([a-z]+)/.exec(q);
        if (ml) s41LeversArg = ml[1];
      }
    } catch (e) { /* no location (node, a worker): the defaults stand */ }
  })();
  function s41() { return castSet === 's41'; }
  /** The board scale the sheets were rendered at: 1 sheet px = 1 board px, tile = 27.5 board px.
   *  The INSTALLER writes this into the manifest (`tile_board_px`), so the draw path reads it from
   *  there and this constant is only the fallback for a page whose manifest has not landed yet.
   *  One number, one owner: a rig rendered at another tile size cannot silently disagree. */
  var S41_TILE_BOARD_PX = 27.5;
  function s41TileBoardPx() {
    var C = CS41(), m = C && C.manifest();
    return (m && m.tile_board_px) || S41_TILE_BOARD_PX;
  }
  /** ghost INDEX -> figure, and the index is PROVED from the S38 loader, not assumed:
   *  `GHOST_COLOURS = ['cyan', 'violet', 'pink', 'white']` (:1129) is what
   *  `art.ghost[GHOST_COLOURS[i]][g.dir]` (drawGhosts) blits and what `GHOST_ART_SRC(c, k)`
   *  fetches as `assets/ghosts-small/<colour>_<facing>.png`. So index 1 IS violet, by the same
   *  table the S38 sheets are loaded from — if that order ever changes, both sets move together.
   *  Indices 2 and 3 (pink, white) are not in this table and keep the whole S38 draw path,
   *  lid ellipse included. */
  var S41_GHOST_FIGURES = { 0: 'cyan', 1: 'violet' };
  /** THE BLINK PERIOD, per FIGURE. `BLINK_PERIOD_MS` (:4615) is the same schedule indexed by
   *  GHOST_COLOURS position, and these two must agree — they are checked against each other at
   *  load (see s41BlinkCheck) rather than one being silently derived from the other, because a
   *  figure that is later moved to a different lane index must keep ITS OWN blink rate. */
  var S41_BLINK_MS = { cyan: 3200, violet: 4000, pink: 4800, white: 3600 };
  /** PER FIGURE, so a later figure can be set to 1 without touching cyan. Replaces
   *  WALK_CELLS_PER_CYCLE for the s41 set only. README §2: move is exactly 2 tiles per loop. */
  var S41_WALK_TILES_PER_CYCLE = { cyan: 2, violet: 2 };
  /* ── S43 · THE LAVA BOUNCE ON AN OPAQUE SPRITE IS A RIM, NOT A FILL ───────────────────────
   * Tim, on the S42 live GIF: around frame 60 the bounce turned cyan's whole top brown-grey. The
   * S37 pass tiles three RECTANGULAR bands over the near two thirds of the box and blits a warm
   * copy into each, which on the S38 ghosts (small, soft-edged, low-chroma) reads as under-light
   * and on a 45-px opaque bell reads as a wash. His ruling: a RIM.
   *
   * The rim is built in TWO halves, and which half does what is the whole design:
   *   BAKED (once, per sheet, at load) — the EDGE MASK and the COLOUR BOUND. The warm copy's alpha
   *     is multiplied by a smoothstep that is 0 inside S41_RIM_INNER of the sprite's own radius
   *     (measured from the sprite's alpha CENTROID, per cell) and 1 at the silhouette, so the
   *     centre of the sprite receives no warm ink at all — which is what makes Tim's "body L* at
   *     the centre shifts <= 3 L*" true by construction rather than by tuning. The colour is moved
   *     toward the ember in Lab with the hue rotation CAPPED at S41_RIM_HUE_DEG and the chroma
   *     capped by S41_RIM_CHROMA_MUL/ADD, so cyan stays cyan.
   *   DRAWN (per frame) — the DIRECTION and the FLICKER, both reused from S37 unchanged: the same
   *     lavaBounceAt() proximity + direction, the same three bands collapsed onto the dominant
   *     axis, the same lavaBounceFlicker() multiplier (5aad383a). The bands now weight a rim
   *     instead of tiling a fill, which is "reuse the direction, replace the fill with an edge
   *     mask that fades inward".
   * Because the baked pixel IS the bounded destination colour, drawing it at any alpha <= 1 can
   * only interpolate between the body and that bound — the hue cap is an upper bound on what the
   * pass can ever do, not an average it happens to hit. */
  /* THE BAND IS MEASURED INWARD FROM THE SILHOUETTE, NOT OUTWARD FROM THE CENTROID, and that is a
   * correction the first cut earned. Tim's words are "outer ~30 % of the sprite's radius measured
   * from the sprite's centroid", which is exact for a disc — and cyan is a BELL. Its farthest
   * point from the centroid is a bottom hem corner, so a radial `r >= 0.70 R` shell is a thin
   * sliver that, everywhere except the corners, lands on the ANTI-ALIASED edge: measured, the
   * first cut moved 135 px of which NOT ONE was inside the body mask. A fringe, not a rim.
   * So the band is `distance to the outside <= S41_RIM_FRAC of the sprite's MEAN radius`, which
   * IS "the outer 30 %" for a disc and is the same 30 % of thickness everywhere on a bell. The
   * weight is full at the boundary and fades INWARD over S41_RIM_FADE band-widths. */
  var S41_RIM_FRAC = 0.30;              // band depth, as a fraction of the sprite's mean radius
  var S41_RIM_FADE = 1.8;               // ...and it fades to nothing by this many band depths in
  /* THE BAKE CAP IS 21, THE CONTRACT IS 25, AND THE GAP IS THE 8-BIT ROUNDING (S43 verify §6 #5).
   * The cap is applied in Lab and the result is then written as 8-bit sRGB; at chroma 8-24 one RGB
   * step is 2-15 deg of hue, so a bake capped AT 25 came back measured at p95 27.0 / p99 29.3 with
   * 21 % of opaque rim pixels past 25.5. Baking at 21 leaves the rounding its room and puts the
   * measured p95 back inside the contract. Re-measured with the verifier's own instrument,
   * output/verify-s42/_rim_analyse.py. */
  var S41_RIM_HUE_DEG = 21;             // BAKE cap; the contract Tim set is 25 AFTER rounding
  /* CHROMA IS NOT A WARMTH LEVER AT THIS HUE CAP — tried, measured, reverted. b* = C·sin(h), and
   * with h capped 21 deg off cyan's own -171.5 the rim's target sits at 167.5 deg where |cos| is
   * 0.98 and sin is 0.22: raising C amplifies the CYAN axis four times harder than the warm one.
   * Measured, C x1.30 -> x1.45: db* +0.3 -> -0.1 and the hue turned 5.5 deg AWAY from the ember.
   * The warmth a hue-capped rim on a cyan body can deliver is mostly in L*, and that is what the
   * gate measures. */
  var S41_RIM_CHROMA_MUL = 1.30;        // and the chroma bound, so a warm rim cannot go grey
  var S41_RIM_CHROMA_ADD = 14;          // ... or, for a near-neutral pixel, this much absolute
  var S41_RIM_CHROMA_MIN = 6;           // below this the body HAS no hue and the cap is vacuous
  var S41_RIM_DL = 14;                  // max L* lift on a rim pixel
  var S41_RIM_ALPHA = 0.85;             // the rim's own alpha, in place of LAVA_BOUNCE_ALPHA (0.45,
                                        // an alpha chosen for a FILL). It only ever touches the
                                        // outer 30 %, so the centre is unaffected at any value.
  var castS41Started = false;
  var s41Drawn = [];                    // per ghost index: what the paint last blitted (QC only)
  /* Scratch, reused every frame so the hot path allocates nothing (S42 finding 5). Neither escapes:
   * drawLavaBounce only reads the cell, and __ghostRect copies before it hands the rect out. */
  var s41CellScratch = [0, 0];
  /* -- S44 . THE DISPLAY-SIZE CACHE ---------------------------------------------------------
   * The rigs now bake at 2x (`scale` in the manifest). A 2x sheet blitted straight to a 0.60x
   * board is a 3.3:1 downscale done by the compositor on EVERY frame of EVERY figure; Tim's
   * smoothness round is about exactly that. So each sheet is resampled ONCE, per display size,
   * into a copy at the EXACT on-canvas size (cell_board x cellPx / 27.5, rounded to whole
   * pixels) with imageSmoothingEnabled + quality 'high', through the decode -> draw -> PROVE ->
   * exportSprite pipe (an Image at the blit, never a canvas: S28's 13k; a proven draw, never a
   * blank: S34's lilac square), and the paint blits it 1:1 at INTEGER coordinates - mirrored
   * blits included: the mirror pivot is chosen so the flipped rect lands on whole pixels too.
   *
   * SCALE 1 DOES NOT CACHE. Today's 1x sheets take exactly the HEAD blit (s41DispBlitW answers 0
   * before anything else happens), so the old captures stay the reference and a 1x figure is
   * byte-for-byte what it was. A 2x sheet NEVER takes that blit any more (round 10): with the cache
   * off, missing or still building it is served from the one-resample scratch at the same rect, so
   * `?disp=off` still separates the bake from the cache - in cost, not in pixels.
   *
   * AND NEITHER DOES A DISPLAY SIZE ABOVE HALF THE SOURCE CELL (S41_DISP_MAX_RATIO). Bilinear
   * sampling reads every source texel down to a 2:1 shrink and starts skipping texels - the
   * shimmer Tim's round is about - only below it; so the cache exists exactly for the sizes
   * where even the old 1x sheet was being shrunk. The desktop board (0.31 of a 2x cell) is in;
   * a DPR-2 phone (0.74) and a DPR-3 phone (1.12, an UPSCALE) are OUT OF THE CACHE, because a
   * copy there would be as big as or bigger than the sheet itself and buy no memory. S45 ROUND 11:
   * out of the CACHE is no longer out of the display PATH - they take one kernel resample per blit
   * and the same 1:1 integer blit the desktop takes (s41DispBlitW), so the raster is the same on
   * both platforms and only the retention differs (verify-r10 MAJOR 4).
   *
   * THE KEY IS THE DRIFT-FREE SIZE. `cellPx` varies across the board (the plate is in
   * perspective: 16.0-17.9 canvas px a tile on the desktop board), with the phone follow-cam's
   * zoom, and - by 0.5 % over 15 s - with the S38c camera breath. The first two are real sizes
   * and get real copies (the desktop board yields a handful of integer keys, not one per square).
   * The breath is not: keyed on the drifted size a square near a .5 boundary would flip between
   * two keys twice a cycle. So the key is cellPx x view.baseW / view.w, the size BEFORE the
   * drift - the rule boardxl's pellet and lantern caches already follow - and the sprite's
   * diameter holds while its position breathes with the board (0.18 px on a 36 px sprite).
   *
   * WHEN IT IS BUILT. Lazily on the first ask for a (sheet, size) - that frame falls back to the
   * direct scaled blit so a resize never shows a hole - AND, because a lazy miss means the board
   * has sizes this cache has not seen, the miss starts a record only while the shipped two-record set is incomplete; after that it
   * queues only its exact late cell for the off-paint slice. `__s41DispWarm()` may scan widths for
   * a harness, but the same shipped one-width-per-sheet / two-record-global caps still decide what
   * exists. WHEN IT IS REBUILT: never, for a size already built.
   *
   * CELL BY CELL, NOT ONE STRIP: a single downscale of a 40-cell strip lets the filter sample
   * across cell seams and bleeds the neighbouring pose into every frame's edge. Each cell is
   * resampled from its own source rect into its own destination rect - and since ROUND 11 into its
   * own one-cell CANVAS (s41DispKernel), because resampling into a strip is not the same operation
   * as resampling into a cell and the fallback resamples into a cell.
   * The rim is the sheet's own S43 bake through that same kernel at the same size (round 11; it is
   * no longer re-masked per display size), and the blink overlay's clip rect is scaled by the same
   * ratios, so nothing downstream sees the 2x. */
  var S41_DISP_MAX_RATIO = 0.5;         // cache only below this display/source cell ratio (see above)
  /* -- S45 . THE THREE CACHE LEVERS (Tim's ruling, 2026-09-10) ------------------------------
   * Measured before them (output/perf-s45/CACHE-BREAKDOWN-before-levers.md, desktop 1600x900): the
   * board's perspective spans 16 integer widths a figure (31..46 px), 20 sheets x 16 = 320 records
   * a figure, cyan 33.65 + violet 37.12 = 70.77 MB decoded RGBA, every figure-size 1.35-3.31 MB;
   * the rim copies were 41 % of it and only 24-25 of 320 records were touched in 10 s of play.
   * Budget: 60 MB desktop for SIX figures. `?levers=off` restores the S44 cache (an A/B, and the
   * s38 dump must not know the difference: the cache exists only for s41 records with scale > 1).
   *
   * (a) THE RIM AT HALF RESOLUTION - RETIRED IN ROUND 10 AND STILL RETIRED. The rim is on the record
   *     again since ROUND 11, but at the record's OWN size and built by the body's kernel, which is
   *     a different thing from what this lever did (half resolution, its own bake). `?levers=a`
   *     stays parseable and stays a no-op. Round 10's note, for the record:
   *     It baked the
   *     rim on the display copy (s41RimSprite) and held it at ceil(cellW/2) x ceil(cellH/2), so the
   *     rim a frame drew was a function of WHICH RECORD served it - and with the body already exact,
   *     that was the entire measured disagreement between the cached and the direct blit (every
   *     ghostpath key with a rim-bearing record differed, max |d| 4-58; every key without one was
   *     0 px). s41Blit now weights the sheet's own S43 bake at its own resolution on both paths, so
   *     the rim is the same pixels whatever the cache is doing, no record carries rim bytes, and no
   *     build bakes one. `?levers=a` is kept parseable and is now a no-op.
   * (b) ONE-SHOTS ARE BUILT LAZILY, IN A TIME-BUDGETED SLICE - NEVER INSIDE A BLIT. The board
   *     scan pre-warms LOOPS only (`rec.loop` from the manifest: idle / move / power). A one-shot
   *     (blink / turn / move_in / move_out, loop:false) gets its empty record when a paint actually
   *     ASKS for it at a width - S45 round 10 stopped queueing the figure's whole family on every
   *     width change, because with exact-width records that was 352 of 443 builds in a 20 s round,
   *     nearly all of them sheets that width never paints. The record goes on `s41DispShotQueue`
   *     and the source sheet's decode() is requested at once (off the
   *     main thread). The paint's housekeeping then drains the queue at <= S41_DISP_SHOT_BUDGET_MS
   *     of measured build work per paint (draw the cells -> prove the ink -> the canvas serves the
   *     blit from the next paint, the exported Image replaces it when it lands); an entry whose
   *     decode has not resolved waits, and the first build of a paint always runs (so a single
   *     build may overrun the budget by its own length, ~1-3 ms for 3 cells). THE BUDGET SIZES
   *     PREWARM ONLY (S45 round 9, verify-r8 MAJOR 1): a paint that actually ASKS for a queued
   *     record builds it there and then, in s41DispBuildDemanded, so no wall clock decides whether
   *     a demanded lookup has an image. Only a record whose source has not decoded yet still falls
   *     to the direct 2x path (the `-dispoff` cells prove that path holds 4x).
   *     A first cut built these SYNCHRONOUSLY on first use and cost 60-180 ms inside
   *     one frame at 4x CPU - the undecoded 2x sheet decoded inside drawImage (ROUND3.md 3b) - so
   *     the rule is now instrumented: `syncBuilds` in the census counts any record build that ran
   *     while a blit OR a nested/re-entrant paint was on the stack, and must read 0 - with ONE
   *     sanctioned exception, the demanded build above, which is gated on `d.ready` (so it can
   *     never be the 60-180 ms decode-inside-drawImage class) and is counted apart as `demandSync`.
   *     The dev-only `?shotsync=on` control claims and builds a shot that has NOT decoded inside
   *     s41Display, is not on the demand path, and still counts into `syncBuilds`, so the counter's
   *     must-fail is real. A one-shot miss never schedules the board scan: it is not evidence of an
   *     unseen size.
   * (c) WIDTHS COLLAPSED WITHIN 7 % - RETIRED IN ROUND 10, AND THE REASON IS THE LAW BELOW. Round 3
   *     mapped the requested width `cw` to a geometric bucket (ladder 1.07^b) and served it from the
   *     bucket's REFERENCE record, scaled by cw / refW - a shrink of up to 6.54 % INSIDE THE BLIT.
   *     That silently repealed the S44 rule three paragraphs up ("the paint blits it 1:1 at INTEGER
   *     coordinates"), and a blit that resamples cannot agree with any other blit of the same
   *     record: measured in this browser on the shipped sheets (proof-r10/kernel-probe.json), one
   *     resample (source -> 35) against two (source -> 36 -> 35) differs by up to 89/255 over ~600
   *     px, and the SAME two-step differs by up to 85/255 again depending only on whether the copy
   *     is still the build canvas or the exported Image (a PNG is unpremultiplied; a canvas is not,
   *     and Skia resamples them differently). At 1:1 both of those terms are 0 px, max 0 - measured,
   *     not argued. So the collapse is gone: RATIO IS 1, every requested width is its own record,
   *     and what bounds the population instead is the shipped one-width-per-sheet cap
   *     (S41_DISP_KEYS) plus the two-record global cap, both of which decide only HOW FAST a paint is,
   *     never WHAT it draws. `?levers=c` is kept parseable and is now a no-op.
   *
   * THE LAW (S45 round 10, verify-r9 blocker 1; round 11, verify-r10 blocker 1 + MAJORs 3 and 4).
   *
   * WHICH DRAWS RESAMPLE, EXACTLY - because round 10's one-line form ("THE BLIT NEVER RESAMPLES")
   * was measured false in two places and the honest statement is a list. S45 ROUND 12 restates the
   * last two entries, which verify-r11 finding 5 measured false AS WRITTEN on the phone:
   *   - `s41DispKernel` RESAMPLES, and it is the only resample on the DESKTOP path: one source
   *     cell (body or rim) -> one canvas at the integer display size, smoothing high. It runs once
   *     per cell of a record the first time that cell is asked for (round 12: cells fill lazily -
   *     see the note below), and once per blit that has no record cell to draw from.
   *   - a blit that draws FROM A RECORD CELL never resamples: the cell is already at (w, h) and
   *     goes down at an INTEGER destination, 1:1, bands included (integer sub-rects of a rim
   *     already at (w, h)). The same is true of the kernel pad when the cell is not resident.
   *   - a record is the kernel's own output assembled with 1:1 blits, so "cached" and "direct" are
   *     the same operation rather than two implementations of one sentence. Round 10 had two, and
   *     they disagreed by up to 85 LSB on 281 of 1719 cells.
   *   - a sheet at scale 1 is untouched HEAD code (cellBoard == cell, no resample to remove), and
   *     that is the only path left in this file with a FRACTIONAL destination rect.
   *   - THE PHONE IS THE ONE PLACE A SCREEN-CONTEXT RESAMPLE IS STILL SHIPPED, AND IT IS EXACTLY
   *     ONE DRAW (verify-r11 finding 10; round 11 wrote "the blit never resamples the body" here
   *     and that sentence was false on this platform). Every phone board width is above
   *     S41_DISP_MAX_RATIO, so `s41DispWants` refuses to retain a record and there is no second
   *     path to agree with. The BODY is then drawn by `s41Blit`'s uncacheable branch as ONE
   *     resample of the source cell, made on the SCREEN context, into the same INTEGER rect the
   *     desktop uses (`s41Blit`'s uncacheable branch; the `else` of `s41BlinkOverlay` is the same
   *     draw for the lid). NAMED, NOT NUMBERED: verify-r12 finding 8 found the round-11 line
   *     numbers `:2641`/`:2686` still sitting in this sentence after the round-12 rewrite had moved
   *     both sites (to `:2940`/`:3067` on that tree), which is the third round a line number cited
   *     from inside this file has been stale. The RIM
   *     on that platform does NOT resample on the screen context: it goes through the kernel
   *     (`s41DispRimScratch`) and the bands are integer 1:1 sub-rects of its output. Measured
   *     equal to the kernel's own raster at the phone's ratios (0 px, max 0, verify-r11 item 10);
   *     the choice is cost, not raster, and the pad form was measured slower on that platform
   *     (BUILD-LOG-R11 §4 / `proof-r11/histogram-padform-firstruns.txt`).
   *     A cached record is used ONLY when it is exactly the destination size (s41Blit checks
   *     d.cellW/d.cellH against the geometry and falls through if they ever disagree), and the
   *     destination rect is integer-rounded. The DIRECT fallback - a record not built yet, an
   *     un-decoded sheet, `?disp=off` - no longer draws the source cell at the fractional rect it
   *     used to (that was the round-9 blocker: 675 px at max |d| 173 on cyan `turn` 38x35, which is
   *     this file's integer-vs-fractional term, 569 px at max 195 in the kernel probe). It resamples
   *     the source cell ONCE into a reused scratch canvas at the SAME size the record would have,
   *     and blits THAT 1:1 into the SAME integer rect. Both paths are therefore one resample of the
   *     same source rect to the same size, composited at the same place, and they agree by
   *     construction; `tools/s45/_probe-dispagree.mjs` proves it on every ghostpath key of both
   *     casts, with a must-fail control. What this buys is bigger than the blocker: once the raster
   *     does not depend on WHICH path served it, no schedule, budget, eviction or cap can move a
   *     pixel, so all of those become pure perf knobs.
   *
   * S45 ROUND 12 - A RECORD IS A SPARSE STRIP: ITS CELLS FILL WHEN THEY ARE FIRST ASKED FOR
   * (verify-r11 blocker 1). Rounds 10 and 11 built a record ALL AT ONCE - `rec.frames` kernel cells
   * (about 27 on these sheets), a full-strip `getImageData` ink proof, a `toDataURL` PNG export,
   * then the same three again for the rim. With every width its own record (round 10) and a
   * four-slot per-sheet cap, a ONE-PIXEL width hop therefore cost a whole 40-cell rebuild, and the
   * verifier measured the result as the desktop-4x P95 itself: 7.19 record builds/s on an IDLE
   * board against HEAD's 0.40, 12.90 full-strip read-backs/s (0.43 Mpx/s), and a callback P95 of
   * 19.05 ms against HEAD's 14.5 with 3 of 6 reps over the 16.7 ms gate.
   * THE COST WAS NEVER THE RECORD, IT WAS THE 27 CELLS NOBODY ASKED FOR. A figure's width and its
   * animation frame advance TOGETHER (the ghost walks INTO a new perspective size), so at any one
   * width only a handful of a sheet's cells are ever painted. So:
   *   - a build now creates the strip canvas and fills ONE cell (the frame the paint wants, or 0),
   *     and PROVES THAT CELL - which is what the ink proof was always for (S34's lilac square: a
   *     strip drawn from an undecoded Image is a blank, and a cache would serve it for ever). One
   *     cell-sized `getImageData` (about 1.2 k px) replaces a whole-strip one (about 33 k px).
   *   - every other cell is filled by `s41DispCell` the first time a blit asks for it: ONE kernel
   *     call - the same call the direct path would have made for that same frame - plus a 1:1
   *     integer copy into the strip. A cell that is never painted is never drawn, never proved and
   *     never exported. `d.cells` is the per-cell mask and the blit checks it: A CELL THAT IS NOT
   *     FILLED IS NEVER DRAWN FROM. That is what keeps the law above true cell by cell.
   *   - THE PNG EXPORT IS GONE from this subsystem. The record IS its build canvas. A canvas at 1:1
   *     and the same strip exported as a PNG are the same pixels (the kernel probe's term B0: 0 px,
   *     max 0), so the law is untouched; what goes with the export is one `toDataURL` plus one
   *     image LOAD per build, which is the churn that pushed `_qa-lavabounce --cast=s41` past
   *     `networkidle0` in round 11. S28's 13k finding (an Image blit beats a canvas blit) was
   *     measured on a canvas built with `willReadFrequently`, which forces Chrome's software
   *     backing; the strip is no longer read back at all (the proof reads the kernel PAD, which is
   *     the surface that already carries that flag), so it stays a GPU-side surface.
   *   - ROUND 16 REMOVES THE PRODUCT BOARD SCAN. Actual demand creates at most the shipped two full
   *     records; subsequent exact cells queue to the bounded off-paint late pool. `__s41DispWarm`
   *     retains a harness-only scan, but it cannot bypass either shipped cap and fills only that
   *     shipped population for exhaustive agreement checks.
   *   - AND SINCE ROUND 13 THE FILL IS NOT IN THE PAINT AT ALL. A blit reads the cell mask and
   *     nothing else; an unfilled cell is drawn through the kernel (the same call, the same pixels)
   *     and marked for the off-paint slice. See the round-13 note above `s41DispCellReady`.
   * NONE OF THIS CAN MOVE A PIXEL, and that is the same argument as the cap's: a cell that is not
   * resident is drawn through the kernel at the same pixels, so WHEN a cell is filled is a cost
   * decision end to end. `s41DispRebuilt` counts the one thing that would SHOW the churn is back -
   * a (sheet, width) built a second time - and it is a DIAGNOSTIC that `tools/s41/_probe-s44.mjs` H
   * reports and gates at nothing (verify-r12 MAJOR 4: this sentence claimed H gated it at 0, while
   * H asserted a kernel-cost ceiling against a counter the same round had re-scoped). What H GATES
   * since round 13 is the rule the fill rests on: `fillsInPaint`, a lazy cell fill made with a
   * paint on the stack, must be 0 over the probe - which is RED on the round-12 tree by
   * construction, because every one of its fills was in a blit. */
  var S41_DISP_RIM_HALF_RES = false;               // (a) retired in round 10: the rim never lives on a record
  var S41_DISP_LAZY_ONESHOTS = s41LeverOn('b');    // (b)
  var S41_DISP_BUCKET_RATIO = 1;                   // (c) retired in round 10: every width is its own record
  var S41_DISP_SHOT_BUDGET_MS = 3;      // (b) build work the housekeeping may spend per paint on one-shots
  var s41DispShotQueue = [];            // (b) the pending one-shot records: [rec, d, rec, d, ...]
  var s41DispShotBucket = {};           // (b) per figure: the reference width its one-shots were last queued at
  var s41DispOneShotSync = 0;           // (b) one-shot records built in the budgeted slice (kept name: the probes read it)
  var s41DispOneShotAsync = 0;          // ... and the ones that fell to the async loop build (harness warm(true) only)
  var s41DispSyncBuilds = 0;            // (b) THE RULE: builds under a blit or nested paint - must be 0 (the ONE sanctioned exception is the demanded build below, which is counted apart)
  var s41DispInBlit = false;            // ... the flag the blit raises so a build can tell
  var s41DispDraining = false;          // ... a nested paint cannot re-enter the same queue drain
  var s41DispBlitSource = null;         // r19 item 6: the last s41Blit's body source ('record'|'late'|'direct')
  var s41DispDrawSource = [null, null, null, null];   // ... per ghost index, reset every top-level paint
  var s41DispPaintDepth = 0;            // ... 1 is the normal paint; >1 is the sync/re-entrant must-fail
  var s41DispShotDeadline = 0;          // ... one shared one-shot deadline across both ghost passes
  var s41DispShotAttempted = false;     // ... the first-build allowance belongs to the whole paint
  var s41DispShotPaintMs = 0;           // ... measured drain work accumulated across those passes
  var s41DispShotBuildMsMax = 0;        // (b) the longest single one-shot build, ms (instrument)
  var s41DispShotSliceMsMax = 0;        // (b) the longest per-paint slice, ms (instrument)
  var s41DispDemandSync = 0;            // (b) S45 r9: queued one-shots built ON the paint that demanded them (no wall clock in that answer)
  var s41DispDemandMsMax = 0;           // ... the longest such build, ms - the cost the fix adds to a demanding paint
  var s41DispDemandFailed = 0;          // ... demanded builds that came back unproved or threw: that frame still takes the direct blit
  var s41DispInDemandBuild = false;     // ... raised only around the demanded build, the sanctioned exception to the syncBuilds rule
  /* S45 round 10 (verify-r9 MAJOR 2 / finding 13): ONE demanded build a paint. The measured cost is
   * one full copy (2.5 ms at desktop-4x on the verifier's machine, and the same work as a prewarm
   * build), and before this cap a paint that asked for N queued one-shots paid N of them. The cap is
   * free of raster consequence BY THE LAW ABOVE - a record that is not built this paint is drawn
   * from the scratch at the same pixels - so it is a pure cost bound, not a selection. */
  var S41_DISP_DEMAND_PER_PAINT = 1;
  var s41DispDemandPaint = -1;          // ... the paint ordinal the budget below belongs to
  var s41DispDemandLeft = 0;            // ... demanded builds still allowed in that paint
  var s41DispDemandCapped = 0;          // ... demands refused by the cap (instrument: the frame took the scratch)
  var s41DispDecodeRejected = 0;        // (b) S45 r10 finding 5: source decodes that REJECTED - the record is dropped, not stranded
  /* S45 ROUND 11 (verify-r10 MAJOR 2) - A REJECTED DECODE IS NOT TERMINAL. Round 10 marked the
   * record unready and left it on the queue forever: the verifier injected 31 rejections and
   * measured `oneShotQueued` climbing 2 -> 31 and never draining, `building` stuck at 31 for the
   * life of the page (which silently disables every `building === 0` wait in this tree and in every
   * harness), and 7.2x the scratch blits over 60 s. decode() rejects under memory pressure, which
   * is the phone case. Now the rejection DROPS the record - off the queue, `building` released, no
   * entry left for a lookup to find - so the next DEMAND re-queues it and asks for the decode
   * again, bounded at S41_DISP_DECODE_TRIES per SHEET (a rejection is a property of the Image, not
   * of the width). After that the sheet is marked dead and never queued again: it draws from the
   * scratch at the same pixels, for ever, at no growth. */
  var S41_DISP_DECODE_TRIES = 3;        // rejections a sheet may collect before the ink proof takes over from decode()
  var s41DispDecodeOptional = 0;        // ... sheets now built without waiting for decode(), on the proof alone
  /* S45 round 11: a record whose BODY landed before its sheet's rim Image had decoded carries no rim
   * yet, and the blit rim-scratches at the same pixels meanwhile.
   * S45 ROUND 12 - THE DEFERRED-RIM QUEUE IS GONE, because the thing it deferred no longer exists.
   * Round 11 queued one whole-strip rim BAKE per paint; a rim strip now costs one cell at a time,
   * on the same lazy path as the body, so the catch-up IS the next blit that asks for that cell
   * (`s41DispRimCell`). `s41DispRimQueue` / `s41DispDrainRims` / `d.rimWanted` and the
   * `rimQueued` / `rimPerPaint` / `rimBakeMsMax` census fields went with it; `rimDeferred` stays and
   * still counts a blit that found no rim record to draw from. */
  var s41DispDecodeRetried = 0;         // ... rejections that left a retry available
  var s41DispDecodeDead = 0;            // ... sheets that used all of them up
  /* S45 ROUND 12 - THE RIM DECODE GETS THE BODY'S BOUNDED RETRY (verify-r11 finding 4). Round 11's
   * `dispRimAsked` was set before the ask and never cleared, so ONE rejection put that sheet on the
   * rim kernel for the life of the page - one resample per sprite per frame, which is the cost the
   * round-11 rim work existed to remove. A rejection now clears the ask so the next record that
   * wants a rim asks again, bounded at S41_DISP_DECODE_TRIES per SHEET (a rejection is a property
   * of the Image, not of the width); after that the sheet keeps the kernel for ever, at no growth
   * and at the same pixels. */
  var s41DispRimDecodeDead = 0;
  /* S45 ROUND 12 - THE LAZY CELL (see the note above the levers). `cellFills` / `rimCellFills` are
   * monotone counts of cells actually drawn into a record; `cellProofs` is the cell-sized ink proof
   * a BUILD makes (one per record, never per cell); `rebuilt` is the churn's own counter: a
   * (sheet, width) that this page has built before and is building again. */
  var s41DispCellFills = 0, s41DispRimCellFills = 0, s41DispCellProofs = 0, s41DispCellUnproved = 0;
  var s41DispRebuilt = 0, s41DispFillMsMax = 0;
  /* Which cell a build should fill and prove: THE FRAME THE PAINT IS ABOUT TO DRAW. `s41Blit` and
   * `s41BlinkOverlay` publish it just before they ask `s41Display` for a record, so the one cell a
   * build makes is the one that is wanted, rather than frame 0 and then the wanted one.
   * IT IS A GLOBAL, AND ON THE ASYNC PATH IT IS READ LATER THAN IT WAS WRITTEN, so the round-12
   * claim in this paragraph - "never of wall time" - was false and is withdrawn (verify-r12 finding
   * 6). A loop build runs in `decode().then`, so the cell it proves is whichever frame the LAST
   * blit published before that decode resolved. That is a wall-clock input to WHICH cell is filled
   * first, and to nothing else: what a cell CONTAINS is a function of the sheet, the frame and the
   * width alone, and a cell that is not filled is drawn through the same kernel at the same pixels.
   * The order is therefore a cost decision, exactly as the cap, the budget and the eviction clock
   * are, and `_probe-s44` H's forward / reversed / forward whole-canvas hashes are its gate. */
  var s41DispWantFrame = 0;
  function s41DispWantCell(rec, d) {
    var i = d && d.wantFrame !== undefined ? d.wantFrame : s41DispWantFrame;
    return (i >= 0 && i < rec.frames) ? i : 0;
  }
  /* S45 round 11 (verify-r10 MAJOR 3 / finding 10): the rim record, and evictions BY CAUSE. */
  var s41DispRimRecords = 0, s41DispRimUnproved = 0, s41DispRimDeferred = 0, s41DispRimDecodeRejected = 0;
  var s41DispEvictBy = { lru: 0, stale: 0, decode: 0, other: 0 };
  var s41DispGeomScratch = [0, 0, 0, 0, 0, 0];
  /* S45 round 10 - WHAT BOUNDS THE POPULATION NOW THAT EVERY WIDTH IS ITS OWN RECORD. The board's
   * perspective spans 16 integer widths a figure on the desktop plate, and prewarming all of them
   * for every sheet is 2.3x the collapsed population the 60 MB budget was measured against. Two
   * bounds, and NEITHER can change a raster (the law above): one retained width per sheet and
   * two retained records globally. A width outside them is drawn from the scratch and its exact
   * late cell is queued off-paint. */
  /* S45 ROUND 11 - THE POPULATION IS HALVED BECAUSE A RECORD NOW CARRIES ITS RIM AGAIN. Measured on
   * this tree: 15 s of play at KEYS 8 leaves 29.82 MB of records for two figures (r10, no rim:
   * 16.41), and the budget is 60 MB for SIX. The rim is ~45 % of a figure's record bytes, so the
   * two bounds below come down by the same factor and the population is the one the
   * 60 MB was measured against. NEITHER bound can move a pixel (the law): a width outside them is
   * drawn through the same kernel with no record behind it.
   *
   * S45 ROUND 12 - THE CAP STAYS AT 4, AND IT WAS MEASURED AT 4 / 8 / 12 / 24 BEFORE IT STAYED.
   * The obvious answer to the churn is to stop capping: the bigger the cap the fewer REBUILDS (a
   * (sheet, width) built a SECOND time - `s41DispRebuilt`), and lazy cells make a record cost only
   * what is painted, so a big cap is far cheaper than it used to be. It is still too expensive.
   * One idle board, 80 s, two figures, all four caps on this code
   * (proof-r12/churn-k4|k8|k12|k24-idle.json):
   *     KEYS  4  builds 7.62/s  rebuilds 5.47/s  LRU 493   7.8 MB =  3.9 a figure ->  23 MB  PASS
   *     KEYS  8  builds 4.40/s  rebuilds 2.26/s  LRU 204  18.7 MB =  9.3 a figure ->  56 MB  PASS*
   *     KEYS 12  builds 3.18/s  rebuilds 1.03/s  LRU  60  32.8 MB = 16.4 a figure ->  98 MB  FAIL
   *     KEYS 24  builds 2.70/s  rebuilds 0.60/s  LRU   0  36.5 MB = 18.2 a figure -> 109 MB  FAIL
   * (* 8 is under the line in an 80 s window that is still CLIMBING - 8.5 -> 18.7 MB across it - so
   * it is not a bound, it is a snapshot before the bound is reached.)
   * (Tim's budget, cache-breakdown.mjs: 60 MB desktop for SIX figures, the six-figure number
   * projected as the mean measured figure x 6.) And the cap is NOT what the desktop-4x P95 was
   * about: measured interleaved against HEAD on the same machine, the 24 tree is no faster than the
   * 4 tree (proof-r12/histogram-k24).
   * ROUND 15 changes the property: the retained set no longer evicts and rebuilds. Pair 1 measured
   * cap 4 at 37.98 MB projected but 22.44 in-paint off-screen draws/paint against HEAD 16.71.
   * With complete body+rim prewarm, cap 6 under the old all-sheet scan reached 67.11 MB projected
   * and was rejected. Round 15 therefore spends records only on DEMANDED sheets; Table D and the
   * five-pair relative A3 decide the larger per-active-sheet cap, never extrapolation. */
  var S41_DISP_KEYS = 1;                // shipped per-sheet retained width count
  var S41_DISP_RECORDS_MAX = 2, s41DispRecordsStarted = 0; // two visible s41 actors: one full record each
  function s41DispKeyCap() { return S41_DISP_KEYS; }
  var S41_DISP_RETAIN_MS = 250;         // unused prewarm tail (read as paints below, never as ms)
  var S41_DISP_DEMAND_RETAIN_MS = 1000;  // a requested reaction stays stable across the forward/reverse replay window
  var S41_DISP_EVICT_SWEEP_MS = 250;    // prune superseded one-shot families within a quarter-second OF PAINTS; never per blit
  /* S45 round 8 · THE EVICTION CLOCK IS THE PAINT ORDINAL, NOT THE WALL CLOCK (verify-r7 blocker 1).
   * The three windows above are the design intent in milliseconds; the sweep counts PAINTS, at the
   * nominal 60 Hz, because a rendered frame may not be a function of real elapsed time. Keyed on
   * performance.now() the same game state painted two different rasters on two loads of the same
   * trace: the cyan ghost's `turn` display copy at width 38 was swept on 3 of 36 loads right before
   * it was painted, the paint fell from the cached blit to the direct one, 657 px at max |d| 93. A
   * paint ordinal is part of the deterministic replay, so the retained population is the same on
   * every load - and unlike a longer retain window it changes the PROPERTY, not the rate. */
  var S41_DISP_NOMINAL_HZ = 60;
  var S41_DISP_RETAIN_PAINTS = Math.round(S41_DISP_RETAIN_MS * S41_DISP_NOMINAL_HZ / 1000);                // 15 paints
  var S41_DISP_DEMAND_RETAIN_PAINTS = Math.round(S41_DISP_DEMAND_RETAIN_MS * S41_DISP_NOMINAL_HZ / 1000);  // 60 paints
  var S41_DISP_EVICT_SWEEP_PAINTS = Math.round(S41_DISP_EVICT_SWEEP_MS * S41_DISP_NOMINAL_HZ / 1000);      // 15 paints
  /* ROUND 16: construction closes on the retained-set invariant, never on a measurement-shaped
   * timer. The shipped design retains exactly two full records globally (one width on each visible
   * s41 actor). Warm-up is complete only after both records have started, every async build has
   * settled, and their off-paint cell queue is empty. Halving the paint rate therefore changes
   * WHEN closure is reached, not WHETHER A1 reaches zero. Late exact-cell fills are a separate
   * bounded LRU and remain eligible after this full-record set closes. */
  function s41DispWarmStart() { /* retained-set state below owns closure */ }
  function s41DispRetainedSetComplete() {
    var C = CS41(), complete = 0;
    if (!C || s41DispRecordsStarted < S41_DISP_RECORDS_MAX) return false;
    var sh = C.__sheets(), fig, clip, skin, q;
    for (fig in sh) for (clip in sh[fig]) for (skin in sh[fig][clip]) {
      var rec = sh[fig][clip][skin], list = rec && rec.disp;
      for (q = 0; list && q < list.length; q++) {
        var d = list[q];
        if (!d || d.evicted || !d.img) continue;
        complete += 1;
        if ((d.filled || 0) < rec.frames) return false;
        /* A rim record is optional by design: an unproved/undecoded rim remains on the byte-identical
         * direct kernel and cannot keep full-record construction open for ever. */
      }
    }
    return complete >= S41_DISP_RECORDS_MAX;
  }
  function s41DispWarmComplete() {
    return s41DispRetainedSetComplete()
      && s41DispBuilding === 0
      && (!s41DispQueue || s41DispQueue.length === 0)
      && (!s41DispFillQueue || s41DispFillQueue.length === 0);
  }
  function s41DispWarmOpen() { return !s41DispWarmComplete(); }
  var S41_DISP_PER_PAINT = 6;           // queued pre-warm builds started per paint (spreads the work)
  var s41DispBuilding = 0;              // resamples in flight, for the probe and the harnesses
  var s41DispBuilt = 0;                 // ...and finished records still retained
  var s41DispBuiltEver = 0;              // monotone diagnostic: every finished build, including later eviction
  var s41DispQueue = [];                // the pre-warm work: [rec, cw, ch, rec, cw, ch, ...]
  var s41DispPaintSeq = 0;              // THE EVICTION CLOCK: top-level paints since load (draw(), depth 1)
  var s41DispEvictNextPaint = 0, s41DispEvictedBuckets = {}, s41DispEvictedRecords = 0, s41DispCancelledShots = 0, s41DispCancelledQueued = 0;
  var s41RectScratch = [0, 0, 0, 0];

  function CS41() { return root.SwoobahCastS41 || null; }
  /** Is S45 lever `letter` (a / b / c) on? null arg = all on; 'off' = none; else the letters given. */
  function s41LeverOn(letter) {
    if (s41LeversArg === null) return true;
    if (s41LeversArg === 'off') return false;
    return s41LeversArg.indexOf(letter) >= 0;
  }
  /** Is THIS figure's whole sheet set in and lit? Asked per figure, not per cast: cyan draws
   *  beside four S38 ghosts, so a half-loaded cyan falls back to its S38 sprite alone. */
  function s41Ready(fig) { var C = CS41(); return !!(C && C.figureReady(fig)); }
  /* THE MODULE IS INJECTED, NOT <script>-TAGGED, and that is a byte-identity finding, not tidiness.
   * A static <script src="js/castset-s41.js"> in boardxl.html loads nothing and draws nothing on
   * s38 — and it still moved 694 pixels of the ROPE COIL, at delta 1, in 2 of 8 s38 runs (0 of 6
   * on HEAD). One more resource in the graph shifts when the rope's lit sprite finishes decoding,
   * which is the S34 lilac-square hazard's quiet cousin: `drawImage` of a not-yet-decoded Image
   * rasterises differently. So the s38 resource graph is left exactly as HEAD had it and the
   * module arrives only once the switch is actually on. After this the s38 dump was byte-identical
   * in 8 of 8 runs. */
  var S41_MODULE_SRC = 'js/castset-s41.js';
  function s41Load() {
    if (castS41Started) return false;
    castS41Started = true;
    var start = function () {
      var C = CS41();
      if (!C) { console.error('swoobah-xlplay: ' + S41_MODULE_SRC + ' loaded but defined nothing'); return; }
      C.load({
        /* S42 finding D: name the figures the paint will ask for and the variant they resolve
         * through, so the loader fetches and lights ONLY those. A base page no longer downloads
         * the 14 gloss sheets it will never draw. */
        figures: s41BaseFigures(), variant: castVariant,
        rim: s41RimSprite,
        onProgress: function () { if (needsPaint) needsPaint(); },
      });
    };
    if (CS41()) { start(); return true; }
    if (!root.document || !root.document.head) return false;
    var sc = root.document.createElement('script');
    sc.src = S41_MODULE_SRC;
    sc.onload = start;
    sc.onerror = function () {
      console.error('swoobah-xlplay: could not load ' + S41_MODULE_SRC + ' — cyan stays on s38');
    };
    root.document.head.appendChild(sc);
    return true;
  }
  /** THE CACHE CENSUS: every display size built, its byte cost, and the total per figure. Bytes
   *  are the decoded RGBA footprint (w x h x 4), which is what the texture actually costs. */
  function s41DispCensus() {
    var C = CS41();
    var out = { figures: {}, totalBytes: 0, building: s41DispBuilding, built: s41DispBuilt,
                queued: s41DispQueue.length / 3, paintDepth: s41DispPaintDepth, draining: s41DispDraining,
                off: s41DispOff, keysCap: S41_DISP_KEYS, builtEver: s41DispBuiltEver,
                maxRatio: S41_DISP_MAX_RATIO, retainMs: S41_DISP_RETAIN_MS, demandRetainMs: S41_DISP_DEMAND_RETAIN_MS,
                /* S45 round 8: the eviction clock, in paints, and the same three windows in the
                 * unit the sweep actually compares (nominal 60 Hz) */
                paintSeq: s41DispPaintSeq, sweepPaints: S41_DISP_EVICT_SWEEP_PAINTS,
                retainPaints: S41_DISP_RETAIN_PAINTS, demandRetainPaints: S41_DISP_DEMAND_RETAIN_PAINTS,
                evictedRecords: s41DispEvictedRecords, cancelledShots: s41DispCancelledShots, cancelledQueued: s41DispCancelledQueued,
                /* S45 round 11 (verify-r10 finding 10): the same total, BY CAUSE - lru = the
                 * per-sheet hard cap, stale = the superseded one-shot family sweep, decode = a
                 * rejected source decode dropping its own record. */
                evictBy: { lru: s41DispEvictBy.lru, stale: s41DispEvictBy.stale,
                           decode: s41DispEvictBy.decode, other: s41DispEvictBy.other },
                /* S45: which levers this page runs, and how the one-shots' first uses were built */
                levers: { arg: s41LeversArg, rimHalf: S41_DISP_RIM_HALF_RES, lazyOneShots: S41_DISP_LAZY_ONESHOTS,
                          bucketRatio: S41_DISP_BUCKET_RATIO },
                oneShotSync: s41DispOneShotSync, oneShotAsync: s41DispOneShotAsync,
                syncBuilds: s41DispSyncBuilds, oneShotQueued: s41DispShotQueue.length / 2,
                /* S45 round 9: the DEMANDED build class, counted apart from syncBuilds (verify-r8 MAJOR 1)
                 * S45 round 10: its per-paint cap, the demands that cap refused, and the decode
                 * rejections that keep a record unready - all three gated by _probe-dispagree. */
                demandSync: s41DispDemandSync, demandFailed: s41DispDemandFailed,
                demandMsMax: Math.round(s41DispDemandMsMax * 100) / 100,
                demandPerPaint: S41_DISP_DEMAND_PER_PAINT, demandCapped: s41DispDemandCapped,
                decodeRejected: s41DispDecodeRejected,
                /* S45 round 11: the decode-rejection retry (MAJOR 2), the kernel's two callers
                 * counted apart (blocker 1: `scratchBlits` is the DIRECT path, `copyCells` is build
                 * work), and the rim record (MAJOR 3). */
                decodeRetried: s41DispDecodeRetried, decodeDead: s41DispDecodeDead,
                decodeOptional: s41DispDecodeOptional,
                decodeTries: S41_DISP_DECODE_TRIES, copyCells: s41DispCopyCells,
                rimRecords: s41DispRimRecords, rimUnproved: s41DispRimUnproved,
                rimDeferred: s41DispRimDeferred, rimDecodeRejected: s41DispRimDecodeRejected,
                rimScratchBlits: s41DispRimScratchBlits, rimCopyCells: s41DispRimCopyCells,
                rimDecodeDead: s41DispRimDecodeDead,
                /* S45 round 12: the lazy cell. `cellsFilled` / `cellsTotal` are the population's
                 * OCCUPANCY (how much of every retained strip has actually been drawn), `cellFills`
                 * / `rimCellFills` / `cellProofs` are monotone work counters, and `rebuilt` is the
                 * churn's own: a (sheet, width) built a second time. A record's BYTES are counted
                 * whole as soon as one cell of it is drawn, because a canvas allocates its whole
                 * backing store on the first draw - occupancy buys time, not memory. */
                cellFills: s41DispCellFills, rimCellFills: s41DispRimCellFills,
                cellProofs: s41DispCellProofs, cellUnproved: s41DispCellUnproved,
                rebuilt: s41DispRebuilt, fillMsMax: Math.round(s41DispFillMsMax * 100) / 100,
                /* S45 round 13: THE FILL IS OFF THE PAINT. `fillsInPaint` is the rule (a lazy fill
                 * made with a paint on the stack: must be 0, gated by `_probe-s44` H);
                 * `buildFillsInPaint` is the sanctioned class counted apart (a build's proving cell
                 * in the one-shot slice or the demanded build); `fillsOffPaint` / `fillSlices` /
                 * `fillSliceMsMax` are what the slices did; `fillQueued` is the pending entries a
                 * harness must wait on before it walks the population; `directCells` is the blits
                 * that took the kernel because their cell was not ready yet - the cost this design
                 * pays for taking the fill out of the frame, at the same pixels. */
                fillsInPaint: s41DispFillsInPaint, buildFillsInPaint: s41DispBuildFillsInPaint,
                fillsOffPaint: s41DispFillsOffPaint, fillSlices: s41DispFillSlices,
                fillQueued: s41DispFillQueue.length / 3, fillWants: s41DispFillWants,
                fillDropped: s41DispFillDropped, directCells: s41DispDirectCells,
                directBodyCells: s41DispDirectCells, directRimCells: s41DispDirectRimCells,
                fillSliceMsMax: Math.round(s41DispFillSliceMsMax * 100) / 100,
                fillSliceBudgetMs: S41_DISP_FILL_SLICE_MS, fillTimeoutMs: S41_DISP_FILL_TIMEOUT_MS,
                warmOpen: s41DispWarmOpen(), warmComplete: s41DispWarmComplete(),
                recordsStarted: s41DispRecordsStarted, recordsMax: S41_DISP_RECORDS_MAX,
                scratchBlits: s41DispScratchBlits,
                lateBytes: s41DispLateBytes, lateMb: Math.round(s41DispLateBytes / 1048576 * 100) / 100,
                lateMaxBytes: s41DispLateBudgetBytes(), lateReady: s41DispLateReady,
                recordBytesCached: s41DispRecordBytesCached,
                recordByteSheetWalkIters: s41DispRecordByteSheetWalkIters,
                recordByteWalkItersInPaint: s41DispRecordByteWalkItersInPaint,
                recordByteUpdates: s41DispRecordByteUpdates,
                recordBytesWalked: s41DispRecordBytesWalk(),
                latePending: s41DispLatePending, lateQueued: s41DispLateFillQueue.length,
                lateHits: s41DispLateHits, lateEvicted: s41DispLateEvicted,
                lateFillsOffPaint: s41DispLateFillsOffPaint,
                observedBytes: s41DispRecordBytes() + s41DispLateObservedBytes(),
                observedMb: Math.round((s41DispRecordBytes() + s41DispLateObservedBytes()) / 1048576 * 1000) / 1000,
                residentCells: s41DispResidentCells(),
                /* the two paint flags AS THEY READ RIGHT NOW. Between paints both must be false:
                 * `inBlit` proves s41Blit's try/finally never stranded the guard (verify-r9
                 * finding 8) and `inDemandBuild` proves the sanctioned exception was handed back
                 * (verify-r9 MAJOR 3) - the one regression that would silence `syncBuilds` without
                 * changing any other number. harness kind `demandstick` (tools/s45/_probe-dispagree.mjs) is the must-fail for the second. */
                inBlit: s41DispInBlit, inDemandBuild: s41DispInDemandBuild,
                shotBudgetMs: S41_DISP_SHOT_BUDGET_MS, shotBuildMsMax: Math.round(s41DispShotBuildMsMax * 100) / 100,
                shotSliceMsMax: Math.round(s41DispShotSliceMsMax * 100) / 100 };
    if (!C) return out;
    var sh = C.__sheets(), fig, clip, skin, q;
    for (fig in sh) {
      var f = { sheets: 0, cached: 0, scale: null, sizes: {}, records: 0, oneShotRecords: 0, bytes: 0, rimBytes: 0, srcBytes: 0,
                cellsFilled: 0, cellsTotal: 0, rimCellsFilled: 0 };
      for (clip in sh[fig]) for (skin in sh[fig][clip]) {
        var rec = sh[fig][clip][skin];
        f.sheets += 1;
        if (f.scale === null) f.scale = rec.scale;
        if (rec.img) f.srcBytes += rec.cell[0] * rec.frames * rec.cell[1] * 4 * (rec.rim ? 2 : 1);
        if (!rec.disp) continue;
        f.cached += 1;
        for (q = 0; q < rec.disp.length; q++) {
          var d = rec.disp[q];
          if (!d.img) continue;
          f.records += 1;
          if (!rec.loop) f.oneShotRecords += 1;
          f.sizes[d.key] = (f.sizes[d.key] || 0) + 1;
          /* r12: a strip is billed WHOLE from its first drawn cell (a canvas allocates its backing
           * store on the first draw, not when its size is set) and not at all before that - an OPEN
           * but undrawn record is an object and an empty canvas. `cellsFilled` / `cellsTotal`
           * report the occupancy that bill is carrying. */
          if (d.filled) f.bytes += d.cellW * rec.frames * d.cellH * 4;
          f.cellsFilled += d.filled || 0; f.cellsTotal += rec.frames;
          /* the rim at ITS OWN size (half the copy's under lever (a)) */
          if (d.rimFilled) { var rb = d.rimW * rec.frames * d.rimH * 4; f.bytes += rb; f.rimBytes += rb; }
          if (d.rim) { f.rimCellsFilled += d.rimFilled || 0; f.cellsTotal += rec.frames; }
        }
      }
      f.lateBytes = s41DispLateByFigure[fig] || 0;
      f.bytes += f.lateBytes;
      f.mb = Math.round(f.bytes / 1048576 * 100) / 100;
      f.srcMb = Math.round(f.srcBytes / 1048576 * 100) / 100;
      out.figures[fig] = f;
      out.totalBytes += f.bytes;
    }
    out.totalMb = Math.round(out.totalBytes / 1048576 * 100) / 100;
    out.cellsFilled = 0; out.cellsTotal = 0;
    for (fig in out.figures) {
      out.cellsFilled += out.figures[fig].cellsFilled + out.figures[fig].rimCellsFilled;
      out.cellsTotal += out.figures[fig].cellsTotal;
    }
    return out;
  }
  /** Every base figure the s41 paint can ask for — what the loader is told to build. */
  function s41BaseFigures() {
    var out = [], k;
    for (k in S41_GHOST_FIGURES) if (out.indexOf(S41_GHOST_FIGURES[k]) < 0) out.push(S41_GHOST_FIGURES[k]);
    return out;
  }
  /** The figure this index draws, honouring `?variant=` and falling back when the variant is not
   *  in the manifest. Returns null when the index is not on the s41 set at all. */
  function s41Figure(i) {
    var base = S41_GHOST_FIGURES[i];
    if (!base) return null;
    var C = CS41();
    return C ? C.figureFor(base, castVariant) : base;
  }
  /** How fast ghost `i` is crossing a square right now, in ms per square. The two speeds are
   *  `updateGhosts`'s own (`GHOST_SPEED_CELLS_PER_S`, or `TIK_RUN_CELLS_PER_S` while it is the
   *  chaser), so a beat measured through this is measured on the walker's own clock. */
  function s41MsPerCell(i) {
    var chasing = !!play.tik && play.tik.ghost === i;
    return 1000 / (chasing ? TIK_RUN_CELLS_PER_S : GHOST_SPEED_CELLS_PER_S);
  }
  /** THE TURN BEAT, as a PURE function of the walker's own state (S42 finding A2).
   *
   *  It used to be a paint-side memo stamped with `play.clockMs` on the frame the paint first SAW
   *  a facing change — so what was drawn at clock T depended on which clocks had been painted
   *  before T. A harness that pinned the clock read `turn` forever (59 of 90 posed frames), and a
   *  13k-style two-trace pixel comparison would diverge on paint cadence alone.
   *
   *  The walker already records the turn purely and R4's `ghostTurnLean` already reads it that
   *  way: `g.pdir` is the heading it came in on, set by `updateGhosts` at the junction where the
   *  heading actually changed and cleared at the next one; `g.prog` is how far across the new
   *  square it has travelled. So the ms since the turn is `g.prog * msPerCell` — distance on the
   *  walker's own clock, no paint history, and it is what `_qa-ghost-trace` gates.
   *
   *  Returns ms since the direction change, or -1 when no turn is running. */
  function s41TurnMs(i) {
    var g = play.ghosts && play.ghosts[i];
    if (!g || !g.pdir || !g.dir) return -1;
    return g.prog * s41MsPerCell(i);
  }
  /** The blink's closure, as ms into it, or -1 — the s41 twin of `ghostBlinkClosed`.
   *
   *  It is a separate function ON PURPOSE: `ghostBlinkClosed` is on the s38 path, is gated by
   *  `_qa-blink.mjs`, and must not be touched. The only difference here is that the closure lasts
   *  the BLINK SHEET's own length when that is longer than `BLINK_CLOSED_MS` (S42 finding A4) —
   *  for today's 3-cell 25 fps sheet the two are both 120 ms and the behaviour is identical, but a
   *  5-cell sheet would otherwise be cut off half-closed. The schedule itself (period, offset) is
   *  the shared S38c one, unchanged. */
  function s41BlinkMs(i, fig, t, closedMs) {
    if (prefersReducedMotionXL()) return -1;
    var base = S41_GHOST_FIGURES[i];
    var p = S41_BLINK_MS[base] || BLINK_PERIOD_MS[i];
    var u = ((t - BLINK_OFFSET_MS[i]) % p + p) % p;
    return u < closedMs ? u : -1;
  }
  /** The two blink tables must say the same thing. Reported, not enforced: a figure whose S41 rate
   *  deliberately differs from its lane's S38 rate is a decision, and this makes it visible instead
   *  of letting the two drift apart unnoticed. */
  function s41BlinkCheck() {
    var out = [], k;
    for (k in S41_GHOST_FIGURES) {
      var f = S41_GHOST_FIGURES[k];
      out.push({ index: +k, figure: f, s41Ms: S41_BLINK_MS[f], s38Ms: BLINK_PERIOD_MS[+k],
                 offsetMs: BLINK_OFFSET_MS[+k], agree: S41_BLINK_MS[f] === BLINK_PERIOD_MS[+k] });
    }
    return out;
  }

  /** canvas px per BOARD px for a square drawn `s` canvas px wide, with the camera breath taken
   *  back out (see the cache note: boardxl writes view.baseW, the size before the drift). */
  function s41DispKeyScale(s) {
    var v = B.view;
    var m = (v && v.w > 0 && v.baseW > 0) ? v.baseW / v.w : 1;
    return s * m / s41TileBoardPx();
  }
  /** Is (cw x ch) already a record on `rec`? A linear scan of at most S41_DISP_KEYS entries - no
   *  key string, no allocation, which is what the hot path needs. */
  function s41DispFind(rec, cw, ch) {
    var list = rec.disp;
    if (!list) return null;
    for (var q = 0; q < list.length; q++) {
      if (list[q].cellW === cw && list[q].cellH === ch) return list[q];
    }
    return null;
  }
  function s41DispBucketKey(fig, rw) { return fig + '/' + rw; }
  /** Wall time for the record's `used` stamp ONLY - the INSTRUMENT field that
   *  tools/s45/cache-breakdown.mjs reads to separate a record that was BUILT from one that was
   *  TOUCHED. Nothing in this file reads `used`: every eviction and every LRU decision runs on
   *  `usedPaint` (the paint ordinal), so no drop can depend on real elapsed time. */
  function s41DispNow() { return root.performance ? root.performance.now() : play.clockMs; }
  /** Drop one retained record. A queued one-shot owns one `building` count even though no build
   * has started, so removing its queue pair releases that ownership now. An async loop build is
   * marked evicted: its already-running callback releases the count and discards its result.
   *
   * S45 ROUND 12 (verify-r11 finding 2) - THE RELEASE IS UNCONDITIONAL, NOT "WHILE STILL QUEUED".
   * Round 11 released `d.building` only inside the queue-splice loop below, so a record that had
   * already been CLAIMED off the queue (the drain at `:2225` / the demanded build at `:2304` splice
   * before they build) and was then dropped - which is exactly what the dead-decode path does -
   * leaked its claim for ever. The verifier proved it: 6 ink-less sheets -> `building` 6 and static
   * after the page was quiesced, control 0. `s41DispBuilding` is instrument-only in the product, so
   * no pixel moved; what it broke is every `building === 0` wait in this tree - this round's own
   * agreement gate, `cache-breakdown` and `_probe-s44` all hang once one sheet dies. The claim
   * belongs to the RECORD (`d.building`), so releasing it belongs wherever the record dies. */
  function s41DispDrop(rec, d, cause) {
    if (d.evicted) return false;
    s41DispEvictBy[cause || 'other'] = (s41DispEvictBy[cause || 'other'] || 0) + 1;
    var list = rec.disp || [], at = list.indexOf(d);
    if (at >= 0) list.splice(at, 1);
    d.evicted = true;
    for (var q = s41DispShotQueue.length - 2; q >= 0; q -= 2) {
      if (s41DispShotQueue[q + 1] !== d) continue;
      s41DispShotQueue.splice(q, 2);
      s41DispCancelledShots += 1;
    }
    if (d.building) { d.building = false; s41DispBuilding -= 1; }
    if (d.filled) s41DispRecordBudgetInvalidate(-(d.cellW * rec.frames * d.cellH * 4));
    if (d.rimFilled) s41DispRecordBudgetInvalidate(-(d.rimW * rec.frames * d.rimH * 4));
    if (d.img && s41DispBuilt > 0) s41DispBuilt -= 1;
    /* S45 round 13: the fill marks go with the record. The slice skips an evicted entry by reading
     * `d.evicted` (which is what keeps a detached strip from being drawn into), and this is the
     * memory half of the same statement - the queue entry itself is dropped on the slice's next
     * turn, and it holds only a reference. */
    d.want = null; d.rimWant = null;
    s41DispEvictedRecords += 1;
    return true;
  }
  /** Evict the lazy one-shot population for stale figure/width buckets while retaining every
   * loop at all seven 1.07 buckets. A recently used loop keeps its matching one-shots resident.
   * Tombstones stop a stale one-shot family from being requeued until a real blit requests it;
   * S41_DISP_KEYS remains the unchanged per-sheet hard cap.
   *
   * S45 round 8 - TWO changes, both about WHICH record the next paint can find, neither about how
   * long a record lives (verify-r7 blocker 1; a longer S41_DISP_RETAIN_MS would have moved the rate
   * and left the property broken):
   *   1. THE PROTECTION SET IS KEYED BY THE RECORD'S OWN cellW, ONE-SHOTS INCLUDED. Before, only a
   *      LOOP record could make a width active, so a one-shot served at a width its figure's loop is
   *      not being drawn at was unprotected - the cyan ghost's `turn` copy at width 38 while its
   *      `move` loop painted 36, which is ordinary play: the ghosts walk squares of different
   *      cellPx, so loop and reaction sit in different 1.07 buckets from one frame to the next.
   *   2. THE FAMILY IS THE UNIT AND THE CLOCK IS THE PAINT ORDINAL. A bucket survives whole or goes
   *      whole - no half-resident family, no per-record race - and the three tests below read
   *      s41DispPaintSeq, never performance.now(). Three ways a bucket is not eligible at all: it is
   *      the family the geometry is queueing one-shots into right now; it SERVED a blit inside the
   *      demand window; any record of it was looked up or created inside the retain window. What is
   *      left is a bucket no paint can ask for. */
  function s41DispEvictStale() {
    var seq = s41DispPaintSeq;
    /* Round 15: after warm-up the retained set is immutable. Evicting a width that can no longer
     * be rebuilt would only trade a cache hit for the direct kernel without releasing enough
     * population to admit anything new. */
    if (!s41DispWarmOpen()) return 0;
    if (seq < s41DispEvictNextPaint) return 0;
    s41DispEvictNextPaint = seq + S41_DISP_EVICT_SWEEP_PAINTS;
    var C = CS41();
    if (!C || s41DispOff) return 0;
    var sh = C.__sheets(), buckets = {}, served = {}, touched = {}, fig, clip, skin, q, d, key;
    for (fig in sh) for (clip in sh[fig]) for (skin in sh[fig][clip]) {
      var rec = sh[fig][clip][skin], list = rec.disp || [];
      for (q = 0; q < list.length; q++) {
        d = list[q]; key = s41DispBucketKey(fig, d.cellW);
        /* `served` = the last paint a real blit was HANDED a record of this (figure, width), loop or
         * one-shot. `d.img` is required, so a record marked demanded while still unbuilt can neither
         * protect nor condemn a family (verify-r7 major 2 - the class dies here, at the reader, not
         * only at the three writers). `touched` = the last paint ANY record of the bucket was looked
         * up or created, which is what keeps a fresh copy alive before its first blit. */
        if (d.demanded && d.img && (served[key] === undefined || d.usedPaint > served[key])) served[key] = d.usedPaint;
        if (touched[key] === undefined || d.usedPaint > touched[key]) touched[key] = d.usedPaint;
        if (!rec.loop && buckets[key] === undefined) buckets[key] = 1;   /* a SET of the one-shot buckets in play. Nothing reads the value - only the `for (key in buckets)` below - and the three bucket tests are what protect a fresh family, so the old max-`used` aggregate was dead arithmetic (verify-r6 finding 6). */
      }
    }
    var dropped = 0, cutoff = seq - S41_DISP_RETAIN_PAINTS, demandCutoff = seq - S41_DISP_DEMAND_RETAIN_PAINTS;
    for (key in buckets) {
      var slash = key.lastIndexOf('/'), oldFig = key.slice(0, slash), rw = +key.slice(slash + 1);
      if (s41DispShotBucket[oldFig] === rw) continue;                            // the live one-shot family
      if (served[key] !== undefined && served[key] > demandCutoff) continue;     // it served a blit, recently
      if (touched[key] !== undefined && touched[key] > cutoff) continue;         // or was asked for / built
      s41DispEvictedBuckets[key] = seq;
      for (q = s41DispQueue.length - 3; q >= 0; q -= 3) {
        if (!s41DispQueue[q].loop && s41DispQueue[q].figure === oldFig && s41DispQueue[q + 1] === rw) {
          s41DispQueue.splice(q, 3); s41DispCancelledQueued += 1;
        }
      }
      var oldSheets = sh[oldFig];
      if (!oldSheets) continue;
      for (clip in oldSheets) for (skin in oldSheets[clip]) {
        var oldRec = oldSheets[clip][skin], oldList = oldRec.disp || [];
        if (oldRec.loop) continue;
        for (q = oldList.length - 1; q >= 0; q--) {
          d = oldList[q];
          if (d.cellW !== rw || d.building) continue;
          /* no per-record cutoff: the bucket's three tests above already ruled, and a family that
           * goes half-resident is the same defect one record at a time */
          if (s41DispDrop(oldRec, d, 'stale')) dropped += 1;
        }
      }
    }
    return dropped;
  }
  /** The display-size record for `rec` at square size `s` (canvas px per tile, as ghostScreen
   *  reports it), or null: while it is still being built, for a 1x sheet (scale 1 takes the HEAD
   *  blit, by design), and under `?disp=off`. `rec.cellBoard` / `rec.rootBoard` are the 1x BOARD
   *  numbers the manifest carries beside the source cell. A miss starts the build AND asks for the
   *  board scan (the board has sizes this cache has not seen). */
  /** May a RECORD be retained for this sheet at display width `cw`? Scale > 1 and a real shrink
   *  only (the note). Round 11: this is the memory question alone - what SURFACE a blit draws from
   *  is s41DispBlitW's, and a size above the ratio is drawn through the kernel with no record. */
  function s41DispWants(rec, cw) {
    return rec.scale > 1 && cw <= rec.cell[0] * S41_DISP_MAX_RATIO;
  }
  /** THE KEY IS THE WIDTH ALONE; the height follows the cell's own aspect from it. Rounding the two
   *  independently doubled the key count for nothing (37x34 AND 37x35 for one square), and the
   *  aspect error either way is under half a pixel. */
  function s41DispHeight(rec, cw) {
    return Math.max(1, Math.round(rec.cellBoard[1] * cw / rec.cellBoard[0]));
  }
  /** The width a square of size `s` asks this sheet for - the drift-free integer key. */
  function s41DispReqW(rec, s) {
    return Math.max(1, Math.round(rec.cellBoard[0] * s41DispKeyScale(s)));
  }
  /** (c) THE BUCKET RULE: the reference width whose record serves requested width `cw` - the largest
   *  integer below RATIO^(b+1) for b = floor(log cw / log RATIO). refW >= cw always, refW / cw <
   *  RATIO; ratio 1 (lever off) is the identity. */
  function s41DispRefW(cw) {
    var R = S41_DISP_BUCKET_RATIO;
    if (!(R > 1)) return cw;
    var b = Math.floor(Math.log(cw) / Math.log(R));
    var ref = Math.ceil(Math.pow(R, b + 1)) - 1;
    return ref < cw ? cw : ref;
  }
  /** Does this sheet go through the display path at square size `s`, and at what width? Returns the
   *  requested display width (> 0), or 0 for a sheet that has no display geometry at all (scale 1:
   *  cellBoard == cell, and HEAD's blit is already exact). It is deliberately INDEPENDENT of the
   *  cache's state and of `?disp=off`: the geometry a 2x sheet is drawn with is the same whether the
   *  record exists, is still building, or is switched off - that is the law.
   *
   *  S45 ROUND 11 - IT NO LONGER ASKS WHETHER THE SIZE IS CACHEABLE (verify-r10 MAJOR 4). Round 10
   *  gated this on S41_DISP_MAX_RATIO, which is the RETENTION rule, so on a phone - where every
   *  board width is above cell/2 and the cache therefore holds zero records - every ghost blit fell
   *  to the old fractional-destination path and "the blit never resamples" was false on exactly the
   *  platform the S45 answer was for. The two questions are now separated and each is asked by the
   *  function that owns it: THIS one answers "what surface and what geometry" (a 2x sheet: one
   *  kernel resample, integer destination, 1:1 blit - with or without a record), and s41DispWants
   *  answers "may a record be RETAINED for it" (below the ratio only, because a copy at 0.74 or an
   *  upscale at 1.12 of the source costs as much memory as the sheet and buys nothing). The phone
   *  therefore gets the same raster the desktop gets, at the price of one kernel resample per blit
   *  and no cache - measured in BUILD-LOG-R11.md §4. */
  function s41DispBlitW(rec, s) {
    if (!rec || !(rec.scale > 1) || !rec.cellBoard || !rec.rootBoard) return 0;
    return s41DispReqW(rec, s);
  }
  /** S45 ROUND 11 · THE ONE KERNEL (verify-r10 blocker 1). EVERY resample in this subsystem goes
   *  through this function and through nothing else: the direct fallback's surface, the cells of a
   *  cached record, the direct rim and the cells of a cached rim. Round 10 had two parallel
   *  implementations of "one clean resample" - this one, and a per-cell drawImage into a WIDE STRIP
   *  inside round 10's `s41DispDrawCopy` (retired in round 12; harness kind `strip` in
   *  tools/s45/_probe-dispagree.mjs is the must-fail for that class) - and they are not the same operation in Skia: the verifier measured the
   *  record against the lone-cell draw at up to 85 LSB on 281 of 1719 cells, and 46 of 79 live paints
   *  broke the <= 1 LSB law at max 10. A strip is not a cell. So the strip is now ASSEMBLED from this
   *  kernel's output with a 1:1 integer blit (term A0/B0 of proof-r10/kernel-probe.json: 0 px, max 0),
   *  and cached == direct is structural rather than parallel.
   *
   *  TWO PADS, one per source class (0 = the body sheet, 1 = the rim sheet), because one blit needs
   *  both alive at once. ONE canvas each for the whole page: the fallback is per blit, so an
   *  allocation here would be per blit too. Neither is read back and neither is retained - the cache
   *  is the thing that retains.
   *
   *  `s41DispInCopy` separates the two callers in the census: a kernel call made BY a record build is
   *  a build cost (`copyCells`), a kernel call made by a blit is the direct path (`scratchBlits`),
   *  and the gate reads the second. */
  var s41DispPads = [{ c: null, g: null }, { c: null, g: null }];
  var s41DispScratchBlits = 0, s41DispRimScratchBlits = 0;      // kernel calls made BY A BLIT, body / rim
  var s41DispCopyCells = 0, s41DispRimCopyCells = 0;            // ... and BY A RECORD BUILD
  var s41DispInCopy = false;
  /* ROUND 18: the late pool is READ-ONLY inside a paint and remains the round-17 LRU.
   * A resident ImageBitmap is a legal 1:1 blit. A miss reserves one exact cell; no kernel,
   * prefetch or createImageBitmap call runs in the paint; the off-paint slice owns every fill.
   *
   * SIZE IS DERIVED FROM THE SESSION REUSE HORIZON, NEVER FROM A4. Verotty measured 3643..3955
   * distinct session keys = 19.09..20.93 MiB at TWO figures; hit-class reuse p90 was 63..222
   * paints, so the old 10 s set was not the reuse horizon. That is 9.55..10.47 MiB per figure.
   * 12 MiB/figure is the next whole-MiB operating bound. ROUND 20 (R20-1, comment only): at
   * SATURATION this bound BINDS. Round 19 verify, same session, 150 s arms, desktop-4x, cast s41,
   * control none (output/perf-s45-20260913/round19/verify/VERDICT.txt:169-199): 2008-2667 late
   * evictions per arm, the observed two-figure total on a plateau at the 23.75-23.97 MiB cap, and
   * 32.5-35.0 MiB of distinct two-figure demand in 150 s (35-48 % above the cap). The earlier
   * reading that the late set settled below the cap came from 50 s arms that had not saturated
   * (VERDICT.txt:187-192). Full-record bytes are
   * subtracted because they serve the same cells; A4 separately observes live allocations.
   * Citation (round 19 item 7, comment only): output/perf-s45-20260913/round18/verify/VERDICT.txt:41
   * (the derivation as quoted and checked: 3643-3955 keys, 19.09-20.93, p90 63-222, 12 MiB), :96
   * (E1: 18.46-19.36 MiB observed, lateEvicted 0, 23.751 MiB late cap at two figures) and :132
   * (the two-figure count is the literal S41_GHOST_FIGURES). The 12 is BRIEF-R18's prescription and
   * stays by ruling (BRIEF-R19 section 3); it is never re-tuned against a gate. */
  var S41_DISP_LATE_BYTES_PER_FIGURE = 12 * 1024 * 1024;
  var s41DispLateBytes = 0, s41DispLateReady = 0, s41DispLatePending = 0, s41DispLateHits = 0;
  var s41DispLateByFigure = {}, s41DispLateWasHit = false, s41DispLateSeq = 0;
  var s41DispLateList = [], s41DispLateEvicted = 0, s41DispLateFillQueue = [], s41DispLateFillsOffPaint = 0;
  function s41DispKernel(slot, img, sx, sw, sh, cw, ch) {
    var pad = s41DispPads[slot];
    var c = pad.c;
    if (!c) { c = pad.c = root.document.createElement('canvas'); c.width = 0; }
    if (c.width !== cw || c.height !== ch) {
      c.width = cw; c.height = ch;
      pad.g = null;
    }
    var g2 = pad.g;
    if (!g2) { g2 = pad.g = c.getContext('2d', { willReadFrequently: true }); }
    else g2.clearRect(0, 0, cw, ch);
    g2.imageSmoothingEnabled = true;
    g2.imageSmoothingQuality = 'high';
    g2.drawImage(img, sx, 0, sw, sh, 0, 0, cw, ch);
    if (s41DispInCopy === 2) { /* the lazy fill counts itself */ }
    else if (s41DispInCopy) { if (slot) s41DispRimCopyCells += 1; else s41DispCopyCells += 1; }
    else if (slot) s41DispRimScratchBlits += 1; else s41DispScratchBlits += 1;
    return c;
  }
  /** The body cell: direct fallback and cached cells share this one kernel. */
  function s41DispScratch(rec, i, cw, ch) {
    return s41DispKernel(0, rec.img, i * rec.cell[0], rec.cell[0], rec.cell[1], cw, ch);
  }
  /** The rim cell uses the same kernel on the sheet's own S43 bake. */
  function s41DispRimScratch(rec, i, cw, ch) {
    return s41DispKernel(1, rec.rim, i * rec.cell[0], rec.cell[0], rec.cell[1], cw, ch);
  }
  /* Round 18 item 5: record backing bytes are maintained at the allocation sites. The old
   * s41DispRecordBytes walked every sheet x clip x skin x record on every late miss, inside the
   * paint. A miss now reads one number. The counters are product evidence: a normal top-level paint
   * must perform zero record-byte sheet-walk iterations, while a record's first filled body/rim cell
   * changes this cached budget in that same paint. */
  var s41DispRecordBytesCached = 0, s41DispRecordByteSheetWalkIters = 0;
  var s41DispRecordByteWalkItersInPaint = 0, s41DispRecordByteUpdates = 0;
  var s41DispActiveFigureCountCached = null;
  function s41DispRecordBudgetInvalidate(bytes, figureSetChanged) {
    /* Allocation/eviction invalidates the prior value and replaces it from the exact product delta;
     * a figure-set change invalidates only the tiny figure-count cache. Neither path walks sheets. */
    s41DispRecordBytesCached = Math.max(0, s41DispRecordBytesCached + (bytes || 0));
    if (figureSetChanged) s41DispActiveFigureCountCached = null;
    s41DispRecordByteUpdates += 1;
  }
  function s41DispRecordBytes() { return s41DispRecordBytesCached; }
  /* Round 19 item 5: THE WALK COUNTER HAS A WRITER. This is the round-17 sheet walk, kept only as
   * the census's recount (`recordBytesWalked`, read by a harness between paints, never by a miss).
   * Every sheet iteration increments `recordByteSheetWalkIters`, and the same iteration with a
   * paint on the stack increments `recordByteWalkItersInPaint`, which must stay 0: the O(1) budget
   * above is what a miss reads. Must-fail: harness kind `walkinpaint`
   * (tools/s45/_probe-dispagree.mjs) re-inserts this walk into s41DispLateReserve, and the in-paint
   * count must then rise on any arm with late misses.
   * LABEL (round 20, BRIEF-R20 item 8, fable MINOR 4 rejected with a label): this recount counts
   * FILLED strips (`d.filled`); the A4 instrument and the gated `recordBytesCached == harness-walked`
   * line count ALLOCATED strips (`d.img`). This recount is reported, never gated. */
  function s41DispRecordBytesWalk() {
    var C = CS41(), total = 0;
    if (!C) return 0;
    var sh = C.__sheets(), fig, clip, skin, q;
    for (fig in sh) for (clip in sh[fig]) for (skin in sh[fig][clip]) {
      s41DispRecordByteSheetWalkIters += 1;
      if (s41DispPaintDepth > 0) s41DispRecordByteWalkItersInPaint += 1;
      var rec = sh[fig][clip][skin], list = rec && rec.disp;
      for (q = 0; list && q < list.length; q++) {
        var d = list[q];
        if (!d || !d.img) continue;
        if (d.filled) total += d.cellW * rec.frames * d.cellH * 4;
        if (d.rimFilled) total += d.rimW * rec.frames * d.rimH * 4;
      }
    }
    return total;
  }
  function s41DispLateBudgetBytes() {
    if (s41DispActiveFigureCountCached === null) s41DispActiveFigureCountCached = Math.max(1, s41BaseFigures().length);
    return Math.max(0, S41_DISP_LATE_BYTES_PER_FIGURE * s41DispActiveFigureCountCached - s41DispRecordBytesCached);
  }
  function s41DispLateObservedBytes() {
    var total = 0;
    for (var q = 0; q < s41DispLateList.length; q++) if (s41DispLateList[q].bmp) total += s41DispLateList[q].bytes;
    return total;
  }
  function s41DispResidentCells() {
    var out = { body: 0, rim: 0 }, C = CS41();
    if (C) {
      var sh = C.__sheets(), fig, clip, skin, q, i;
      for (fig in sh) for (clip in sh[fig]) for (skin in sh[fig][clip]) {
        var rec = sh[fig][clip][skin], list = rec && rec.disp;
        for (q = 0; list && q < list.length; q++) {
          var d = list[q]; if (!d || d.evicted) continue;
          for (i = 0; d.cells && i < d.cells.length; i++) if (d.cells[i]) out.body += 1;
          for (i = 0; d.rimCells && i < d.rimCells.length; i++) if (d.rimCells[i]) out.rim += 1;
        }
      }
    }
    for (var n = 0; n < s41DispLateList.length; n++) if (s41DispLateList[n].bmp) {
      if (s41DispLateList[n].slot) out.rim += 1; else out.body += 1;
    }
    out.total = out.body + out.rim;
    return out;
  }
  function s41DispLateRemove(e, closeBitmap) {
    if (!e) return;
    var at = s41DispLateList.indexOf(e); if (at >= 0) s41DispLateList.splice(at, 1);
    var qi = s41DispLateFillQueue.indexOf(e); if (qi >= 0) s41DispLateFillQueue.splice(qi, 1);
    if (e.map && e.map[e.key] === e) delete e.map[e.key];
    if (closeBitmap && e.bmp && e.bmp.close) e.bmp.close();
    s41DispLateBytes = Math.max(0, s41DispLateBytes - e.bytes);
    if (e.bmp) s41DispLateReady = Math.max(0, s41DispLateReady - 1);
    else s41DispLatePending = Math.max(0, s41DispLatePending - 1);
    s41DispLateByFigure[e.figure] = Math.max(0, (s41DispLateByFigure[e.figure] || 0) - e.bytes);
  }
  function s41DispLateReserve(rec, i, cw, ch, slot, map, key) {
    var bytes = cw * ch * 4, budget = s41DispLateBudgetBytes();
    if (bytes > budget) return null;
    while (s41DispLateBytes + bytes > budget && s41DispLateList.length) {
      /* Never evict a reservation whose createImageBitmap has not settled: doing so admits another
       * reservation before the first allocation can finish and turns the LRU into an async churn
       * pump. LRU is over the LIVE resident set; when every candidate is pending this demand takes
       * the direct path and retries on a later paint. */
      var oldest = -1;
      for (var q = 0; q < s41DispLateList.length; q++) if (s41DispLateList[q].bmp &&
          (oldest < 0 || s41DispLateList[q].used < s41DispLateList[oldest].used)) oldest = q;
      if (oldest < 0) return null;
      s41DispLateRemove(s41DispLateList[oldest], true);
      s41DispLateEvicted += 1;
    }
    if (s41DispLateBytes + bytes > budget) return null;
    var e = map[key] = { bmp: null, bytes: bytes, used: ++s41DispLateSeq, map: map, key: key,
      figure: rec.figure, rec: rec, frame: i, cellW: cw, cellH: ch, slot: slot };
    s41DispLateList.push(e); s41DispLateFillQueue.push(e);
    s41DispLateBytes += bytes; s41DispLatePending += 1;
    s41DispLateByFigure[rec.figure] = (s41DispLateByFigure[rec.figure] || 0) + bytes;
    s41DispFillSchedule();
    return e;
  }
  function s41DispLateCell(rec, i, cw, ch, slot) {
    s41DispLateWasHit = false;
    if (!rec || s41DispOff || typeof root.createImageBitmap !== 'function') return null;
    var key = slot + '/' + cw + 'x' + ch + '/' + i;
    var map = rec.dispLate, e = map && map[key];
    if (e && e.bmp) { e.used = ++s41DispLateSeq; s41DispLateHits += 1; s41DispLateWasHit = true; return e.bmp; }
    return null;
  }
  /** Miss bookkeeping is separate from the late-cell READ. This may allocate a tiny map/entry and
   * queue one exact cell, but it never calls the kernel or prefetches; the paint still falls back
   * to s41DispScratch/s41DispRimScratch and the off-paint slice owns every fill. */
  function s41DispWantLateCell(rec, i, cw, ch, slot) {
    if (!rec || s41DispOff || typeof root.createImageBitmap !== 'function') return;
    var key = slot + '/' + cw + 'x' + ch + '/' + i;
    var map = rec.dispLate || (rec.dispLate = {});
    if (!map[key]) s41DispLateReserve(rec, i, cw, ch, slot, map, key);
  }
  function s41DispLateFillOne() {
    var e = s41DispLateFillQueue.shift();
    if (!e || !e.map || e.map[e.key] !== e || e.bmp) return 0;
    var rec = e.rec, cw = e.cellW, ch = e.cellH, pad;
    /* A1 binds this queue to compulsory first demands. Admit the exact demanded cell only: temporal
     * sibling prefetch created 1100+ pending entries and 80-117 fills/s against a 49-55/s first-
     * demand rate, so it was work outside the measured working set rather than LRU residency. */
    s41DispInCopy = 2;
    try { pad = e.slot ? s41DispRimScratch(rec, e.frame, cw, ch) : s41DispScratch(rec, e.frame, cw, ch); }
    finally { s41DispInCopy = false; }
    s41DispLateFillsOffPaint += 1;
    root.createImageBitmap(pad, 0, 0, cw, ch).then(function (bmp) {
      if (!e.map || e.map[e.key] !== e) { if (bmp.close) bmp.close(); return; }
      e.bmp = bmp; e.rec = null; s41DispLatePending -= 1; s41DispLateReady += 1;
      if (needsPaint) needsPaint();
    }, function () { s41DispLateRemove(e, false); });
    return 1;
  }
  /** The per-blit geometry at requested width `cw`: [w, h, rootX, rootY, rx, ry] in the reused
   *  scratch. The record (when there is one) is ALWAYS exactly w x h - round 10 retired the bucket
   *  shrink - so this is the S44 1:1 blit in every number, and the direct fallback uses the same
   *  six numbers. It reads no record, which is what makes that identity structural. */
  function s41DispGeom(rec, cw) {
    var g = s41DispGeomScratch;
    var w = cw, h = s41DispHeight(rec, cw);
    var rx = w / rec.cellBoard[0], ry = h / rec.cellBoard[1];
    g[0] = w; g[1] = h; g[2] = rec.rootBoard[0] * rx; g[3] = rec.rootBoard[1] * ry; g[4] = rx; g[5] = ry;
    return g;
  }
  function s41Display(rec, s) {
    if (!rec || !rec.img || s41DispOff || !(rec.scale > 1)) return null;
    s41DispWarmStart();
    var cw = s41DispReqW(rec, s);
    if (!s41DispWants(rec, cw)) return null;
    /* round 10: refW IS cw (the bucket collapse is retired), so the record this returns is always
     * exactly the destination size - and s41Blit checks that again before it uses it. */
    var rw = s41DispRefW(cw), rh = s41DispHeight(rec, rw);
    delete s41DispEvictedBuckets[s41DispBucketKey(rec.figure, rw)];
    /* (b) THE FIGURE'S WIDTH, for the eviction sweep's live-family test and for the prewarm
     * neighbourhood. S45 ROUND 10: it no longer QUEUES the whole one-shot family here. With the
     * bucket collapse retired a figure changes width every pixel of perspective instead of every
     * 7 %, and the family is ~11 sheets, so speculating on all of them cost 352 of the 443 record
     * builds in a 20 s round at desktop-4x (proof-r10/demandcost-4x.log) - to build blink, turn,
     * move_in and move_out at widths where only one of them is ever painted. A one-shot is queued
     * when it is actually asked for (the branch below), and the frame that asks draws it from the
     * scratch at the same pixels. That trade only exists because the two paths agree. */
    if (S41_DISP_LAZY_ONESHOTS && rec.loop) s41DispShotBucket[rec.figure] = rw;
    var d = s41DispFind(rec, rw, rh);
    /* (c) DEMAND IS A SERVED BLIT, NOT A LOOKUP (verify-r6 item 13). Marking a record that is
     * still building made an UNPAINTABLE loop record this figure's active bucket in
     * s41DispEvictStale, which then evicted - and tombstoned - the one-shot family of the bucket
     * the paint is really drawing from. Reachable in ordinary play: a bucket change misses,
     * s41DispStart creates the record demanded:false, and the next paint finds it unbuilt and
     * marks it. Only a record handed back WITH an image has actually been demanded. `usedPaint` is
     * still refreshed on every lookup, which is what keeps a building record off the LRU chop (and
     * `used`, the instrument's wall stamp, with it). */
    if (d) {
      d.used = s41DispNow(); d.usedPaint = s41DispPaintSeq;
      /* S45 round 9 (verify-r8 MAJOR 1): THE RECORD EXISTS AND THIS PAINT IS ASKING FOR IT. If it
       * is a queued one-shot whose source has decoded, build it NOW - see s41DispBuildDemanded.
       * No wall clock may decide whether a demanded lookup has an image. */
      if (!d.img && s41DispWarmOpen()) s41DispBuildDemanded(rec, d);
      if (d.img) d.demanded = true;
      return d.img ? d : null;
    }
    /* ROUND 15: no record begins after the bounded warm-up. The direct arm is the same kernel at
     * the same pixels; refusing a late cache object changes cost only and makes A1 structurally
     * zero in steady state instead of relying on a lucky eviction cadence. */
    if (!s41DispWarmOpen()) return null;
    if (S41_DISP_LAZY_ONESHOTS && !rec.loop) {
      /* (b) a one-shot asked for before its figure's loop was (a paint order the game does not
       * produce, a harness might): queued, never built here; this frame takes the direct path */
      var demanded = s41DispQueueShot(rec, rw, rh);
      if (demanded) demanded.demanded = true;
      return null;
    }
    /* ROUND 15: build only the (sheet,width) a paint actually demanded. The old board scan
     * speculated three widths on every loop sheet and spent the fixed budget on clips never used in
     * this state. A demanded record is still completely prewarmed, and construction still freezes. */
    s41DispStart(rec, rw, rh, false);
    return null;
  }
  /** (b) One empty record for (rec, rw x rh) on the shot queue; the source's decode is requested
   *  now and `d.ready` says when the build may run. The shipped path does no draw work here; only
   *  the documented `?shotsync=on` must-fail deliberately violates that rule. */
  function s41DispQueueShot(rec, rw, rh) {
    /* round 11: the sheet used up S41_DISP_DECODE_TRIES rejections - never queue it again. The
     * blit draws it from the scratch at the same pixels, so this is a cost decision, not a hole. */
    if (rec.dispDecodeDead) return;
    if (s41DispFind(rec, rw, rh)) return;
    var d = s41DispStart(rec, rw, rh, true);
    if (!d) return null;
    d.ready = false; d.attempt = 0; d.decodeFailed = false;
    /* S45 round 10 (verify-r9 finding 5): A REJECTED DECODE IS NOT A READY RECORD. `then(arm, arm)`
     * armed `d.ready` on rejection as well as fulfilment, so the one property the demanded build
     * rests on - "its own decode has already resolved" - was not guaranteed by the handler that is
     * supposed to guarantee it, and a rejected sheet was built anyway, inside the demanding paint.
     * Now the rejection marks the record and leaves it unready: it is never built, the frame draws
     * the SAME pixels from the scratch (the law), and the count is in the census. */
    d.decodeOptional = !!rec.dispDecodeOptional;
    var arm = function () { d.ready = true; };
    /* ROUND 11 (verify-r10 MAJOR 2): DROP, do not strand. The record leaves the queue and leaves
     * rec.disp, `building` is released with it, and because nothing is left for s41DispFind to
     * return, the next paint that DEMANDS this size queues it again and asks for a fresh decode -
     * up to S41_DISP_DECODE_TRIES times for this sheet, then never. */
    var rejected = function () {
      d.decodeFailed = true; s41DispDecodeRejected += 1;
      rec.dispDecodeFails = (rec.dispDecodeFails || 0) + 1;
      if (rec.dispDecodeFails >= S41_DISP_DECODE_TRIES) {
        /* ROUND 11, the second half of the retry. decode() REJECTING DOES NOT MEAN THE IMAGE IS
         * UNDRAWABLE - it rejects under memory pressure too, and the loop path (s41Resample) has
         * always built on rejection and let the INK PROOF rule. After this sheet has burned its
         * retries the one-shot path does the same: the next queue arms the build immediately and
         * s41DispProved decides. If the ink never proves either, THEN the sheet is dead and stays
         * on the kernel for ever - and it is never cached blank, which is the S34 hazard this
         * whole proof exists for. */
        if (!rec.dispDecodeOptional) { rec.dispDecodeOptional = true; s41DispDecodeOptional += 1; }
      }
      s41DispDecodeRetried += 1;
      s41DispDrop(rec, d, 'decode');
    };
    if (d.decodeOptional) { arm(); }        // r11: decode() has rejected TRIES times; the ink proof is the gate now
    else if (typeof rec.img.decode === 'function') { rec.img.decode().then(arm, rejected); } else { arm(); }
    s41DispShotQueue.push(rec, d);
    /* DEV ONLY must-fail: claim exactly as the real drain does, but build now while s41Display's
     * blit guard is on. An unproved copy goes back to the tail for the real later retry. */
    if (s41DispShotSyncControl) {
      s41DispShotQueue.splice(s41DispShotQueue.length - 2, 2);
      if (!s41DispBuildShot(rec, d)) s41DispShotQueue.push(rec, d);
    }
    return d;
  }
  /** (b) · S45 ROUND 9 · THE DEMANDED ONE-SHOT IS BUILT ON THE PAINT THAT ASKS FOR IT.
   *  (verify-r8 MAJOR 1.) The budgeted slice below is PREWARM - it sizes how much work a paint
   *  spends AHEAD of first use, and prewarm cannot change which record a paint gets, so the wall
   *  clock is legitimate there. A DEMANDED lookup is a different question and it was being answered
   *  by that same clock: when the deadline (`:2007`) expired, a queued record still held `img:null`,
   *  s41Display returned null and the blit took the DIRECT path - the round-7 blocker's own frame
   *  and own record reached through a different door (verify-r8/primary/budgetstall.mjs: cyan
   *  `turn` at width 38, cam3750-f88, `disp [38,35]` becomes `disp null` under a growing clock;
   *  round 7 measured that shape at 657 px, max |d| 93). Building it here takes wall time out of
   *  the answer completely: the record is already queued, so it IS going to be built - all the
   *  clock ever decided was which frame got to see it.
   *  THE 60-180 ms CLASS STAYS SHUT. The banned first cut (the note above, ROUND3.md 3b) built on
   *  first use from an UNDECODED 2x sheet and the decode ran inside drawImage. This builds only a
   *  record whose own decode has already resolved - `d.ready`, armed by the decode() requested when
   *  it was queued, which is exactly the drain's own gate (`:2015`) - so it is the same ~1 ms copy
   *  the slice does, measured into `demandMsMax`. An unready record is left alone and the frame
   *  takes the direct blit as before: readiness is a property of the sheet's decode, not of elapsed
   *  time, and a harness can hold it still.
   *  It runs under a blit by construction, so it is the ONE sanctioned exception to the `syncBuilds`
   *  rule and is counted apart, in `demandSync`; `?shotsync=on` still counts into `syncBuilds` and
   *  its must-fail is untouched. NON-THROWING: it sits inside the paint's own try/finally (`draw()`, `:6064`),
   *  but a throw from here would abandon the actor's raster mid-paint, so it is guarded exactly as
   *  touchResident is - the queue pair is put back at its index, the record keeps its `building`
   *  claim for a later drain, and the frame falls back to the direct blit.
   *
   *  S45 ROUND 10 — THREE BOUNDS, AND THE LAW IS WHAT MAKES THEM FREE (verify-r9 MAJOR 2 /
   *  findings 6 and 12). Since round 10 the direct fallback draws the same pixels as the record
   *  (`s41DispScratch`), so refusing a demanded build costs a scratch resample and not one pixel:
   *    · S41_DISP_DEMAND_PER_PAINT builds a paint. The verifier measured 2.5 ms for ONE copy at
   *      desktop-4x and named the uncapped worst case (~4 demands = ~10 ms) as the cost finding;
   *      the cap makes the worst case one copy, whatever the board does.
   *    · ONE ATTEMPT PER RECORD HERE, EVER. An unproved copy used to cost two attempts and two full
   *      copies on every demanding paint (the demand's, then the drain's) and kept the frame direct
   *      through all of them; retries now belong to the budgeted drain alone, as the comment beside
   *      them always said.
   *    · A REJECTED DECODE IS NOT READY (s41DispQueueShot), so it never reaches this function. */
  function s41DispBuildDemanded(rec, d) {
    if (!S41_DISP_LAZY_ONESHOTS || rec.loop || s41DispOff) return false;
    if (!d.ready || d.img || d.evicted || s41DispDraining || !s41DispShotQueue.length) return false;
    if (d.attempt > 0) return false;          // unproved once already: the budgeted drain owns every retry
    if (s41DispDemandPaint !== s41DispPaintSeq) { s41DispDemandPaint = s41DispPaintSeq; s41DispDemandLeft = S41_DISP_DEMAND_PER_PAINT; }
    if (s41DispDemandLeft <= 0) { s41DispDemandCapped += 1; return false; }
    var at = -1, q;
    for (q = s41DispShotQueue.length - 2; q >= 0; q -= 2) { if (s41DispShotQueue[q + 1] === d) { at = q; break; } }
    if (at < 0) return false;                 // not on the queue: an async loop build owns this record
    s41DispDemandLeft -= 1;
    s41DispShotQueue.splice(at, 2);           // claim before the build, exactly as the drain does
    var t0 = root.performance.now(), done = false, threw = false;
    s41DispInDemandBuild = true;
    try {
      done = s41DispBuildShot(rec, d);
    } catch (err) {
      threw = true;
      s41DispShotQueue.splice(at, 0, rec, d); // restore the exact claim; a later drain may retry it
      s41DispDemandLeft += 1;                 // r11 (verify-r10 finding 14): and the paint's allowance with it
      /* the report is best-effort: s41DispLabel and console are the paint's, and a throw HERE would
       * be the very thing this catch exists to prevent (verify-r9 finding 8) */
      try { console.error('swoobah-xlplay: the demanded ' + s41DispLabel(rec, d) + ' copy threw - this frame takes the direct blit', err); } catch (e2) { /* nothing left to report with */ }
    } finally {
      /* the flag is cleared here and nowhere else; harness kind `demandstick` in
       * tools/s45/_probe-dispagree.mjs is the documented must-fail that deletes this line and leaves it raised, so the gate can prove the exemption is covered */
      s41DispInDemandBuild = false;
      var ms = root.performance.now() - t0;
      if (ms > s41DispDemandMsMax) s41DispDemandMsMax = ms;
    }
    if (done) { s41DispDemandSync += 1; return true; }
    if (!threw) s41DispShotQueue.push(rec, d);   // unproved ink: one retry on a later drain, never here
    s41DispDemandFailed += 1;
    return false;
  }
  /** S45 ROUND 12 · THE RIM CATCH-UP IS THE NEXT BLIT. Round 11 queued one whole-strip rim BAKE per
   *  paint here (`s41DispDrainRims`) because a bake was ~27 kernel cells and a full read-back; a rim
   *  strip now opens on one proved cell and every other cell fills at the blit that wants it
   *  (`s41DispRimCell`), so there is nothing left to defer and nothing left to bound. The function,
   *  its queue, `d.rimWanted`, `S41_DISP_RIM_PER_PAINT` and the `rimBakeMsMax` instrument are gone;
   *  `rimDeferred` stays and still counts a blit that found no rim record to draw from. */
  /** (b) THE BUDGETED SLICE, from the paint's housekeeping. The first ghost pass starts ONE
   *  deadline for the whole paint; the second pass continues that deadline instead of receiving
   *  another budget. Every attempted build counts, proved or not. The queue pair is claimed before
   *  the build, so completion cannot synchronously re-drain it; an unproved pair returns at the tail
   *  for a later drain. Entries still decoding stay queued in order. */
  function s41DispDrainShots() {
    if (!s41DispShotQueue.length || s41DispDraining) return 0;
    var t0 = root.performance.now();
    if (!(s41DispShotDeadline > 0)) s41DispShotDeadline = t0 + S41_DISP_SHOT_BUDGET_MS;
    else if (s41DispShotAttempted && t0 >= s41DispShotDeadline) return 0;
    var n = 0, q = 0, left = s41DispShotQueue.length / 2;
    s41DispDraining = true;
    try {
      while (q < s41DispShotQueue.length && left > 0) {
        if (s41DispShotAttempted && root.performance.now() >= s41DispShotDeadline) break;
        var d = s41DispShotQueue[q + 1];
        left -= 1;
        if (!d.ready) { q += 2; continue; }
        var rec = s41DispShotQueue[q];
        s41DispShotQueue.splice(q, 2);       // claim before completion can request another paint
        var tb = root.performance.now(), done;
        try {
          s41DispShotAttempted = true;       // the one over-deadline allowance is per paint, not per pass
          done = s41DispBuildShot(rec, d);
        } catch (err) {
          /* A failed copy still owns one building record. Restore that exact claim before the
           * exception leaves this paint; the next clean paint may retry it once its deadline resets. */
          s41DispShotQueue.splice(q, 0, rec, d);
          throw err;
        } finally {
          var ms = root.performance.now() - tb;
          if (ms > s41DispShotBuildMsMax) s41DispShotBuildMsMax = ms;
        }
        if (done) n += 1;
        else s41DispShotQueue.push(rec, d);  // unproved: one retry on a later drain, never this pass
      }
      return n;
    } finally {
      s41DispDraining = false;
      var slice = root.performance.now() - t0;
      s41DispShotPaintMs += slice;
      if (s41DispShotPaintMs > s41DispShotSliceMsMax) s41DispShotSliceMsMax = s41DispShotPaintMs;
    }
  }
  /** (b) One one-shot build: draw the cells, prove the ink (an unproved draw is retried on a later
   *  slice, LIT_RETRIES times, then drawn unproved), the canvas serves the blit from the next paint
   *  and the exported Image replaces it. Counts toward `syncBuilds` if a blit or a nested paint
   *  is on the stack. */
  function s41DispBuildShot(rec, d) {
    /* S45 round 9: the demanded build IS under a blit by construction and is the one sanctioned
     * case, counted in `demandSync` instead; every other build under a blit or a nested paint
     * still trips this counter, `?shotsync=on` included, so its must-fail is unchanged.
     * S45 round 10 (verify-r9 finding 7): THE EXEMPTION IS NARROWED TO WHAT IT SANCTIONS. The old
     * form also exempted a demanded build inside a RE-ENTRANT paint, which is a different defect
     * and was never sanctioned; a nested paint trips the counter now whatever the demand flag says. */
    if ((s41DispPaintDepth > 1) || (s41DispInBlit && !s41DispInDemandBuild)) s41DispSyncBuilds += 1;
    /* S45 ROUND 12: the build is ONE CELL, proved (the note above s41DispCellFill). An unproved
     * cell keeps the whole round-11 ladder - LIT_RETRIES on a later drain, then the decode-optional
     * sheet is declared dead - because the thing being proved is the same thing: that this Image
     * draws ink at all. */
    if (!s41DispMake(rec, d, 0)) {
      d.attempt += 1;
      if (d.attempt <= LIT_RETRIES) return false;      // the caller puts the claim back on the queue
      if (d.decodeOptional) {
        /* r11: its decode() rejected S41_DISP_DECODE_TRIES times AND its ink never proved, so the
         * Image really is unusable. Drop it, mark the sheet, and never queue it again: every blit
         * draws it through the kernel at the same pixels. A blank record would be served for ever.
         * ROUND 12 (verify-r11 finding 2): s41DispDrop releases `d.building` whether or not the
         * record is still on the queue - and it is NOT, because this build's caller claimed it -
         * so the dead path no longer leaks one claim per dead sheet. */
        rec.dispDecodeDead = true; s41DispDecodeDead += 1;
        s41DispDrop(rec, d, 'decode');
        return true;                    // the claim is consumed; nothing to retry
      }
      console.error('swoobah-xlplay: the ' + s41DispLabel(rec, d) + ' copy never decoded - drawing it unproved');
      /* the last resort is round 11's: keep the record anyway. The cell is drawn WITHOUT its proof,
       * exactly as s41Resample's own give-up does, and every cell after it fills normally. */
      s41DispCellFill(rec, d, s41DispWantCell(rec, d), 0, 2);
      /* the source was gone or the record was evicted under the give-up: leave nothing half-made -
       * drop it (which releases the claim) so the next ask starts clean */
      if (!d.img) { s41DispDrop(rec, d, 'other'); return true; }
    }
    /* ROUND 12 (verify-r11 finding 8): the rim bake is GUARDED here. A rim is never worth the
     * actor's raster, and on the drain path an escaping throw would skip `ctx.restore()`; the body
     * has already landed at this point, so a rim throw must not undo it or re-queue it. */
    try { s41DispLandRim(rec, d); } catch (err) {
      try { console.error('swoobah-xlplay: the ' + s41DispLabel(rec, d) + ' rim bake threw - that record stays on the kernel', err); } catch (e2) { /* nothing left to report with */ }
    }
    /* r12: nothing lands asynchronously any more (the PNG export is gone), so there is no later
     * repaint to schedule: the demanding blit uses this record on the paint that made it, and a
     * drain build changes no pixel of the frame it landed in (the law). */
    s41DispCopyLanded(rec, d, d.img, false);
    /* Account only after every synchronous completion step: any throw above leaves this claimed
     * record building, so the drain can restore it without double-decrementing on its clean retry. */
    if (d.building) { d.building = false; s41DispBuilding -= 1; }
    s41DispPrewarmReady(rec, d, 0);
    if (rec.dispRimReady) s41DispPrewarmReady(rec, d, 1);
    s41DispBuilt += 1; s41DispBuiltEver += 1; s41DispOneShotSync += 1;
    return true;
  }
  /** Create the record for (rec, cw x ch) and start its resample. Callers have checked it is not
   *  there yet. S41_DISP_KEYS is a hard retained-set cap: once full, another exact width draws from
   *  the byte-identical direct kernel rather than evicting and rebuilding. `queued` (lever b)
   *  creates the record and starts NOTHING: the shot queue builds it in its slice. */
  function s41DispStart(rec, cw, ch, queued) {
    var list = rec.disp || (rec.disp = []);
    if (s41DispRecordsStarted >= S41_DISP_RECORDS_MAX) return null;
    /* ROUND 15: the cap is a retained-set cap, not an eviction trigger. Round 14 rebuilt about
     * 4.4 records/s because the fifth width evicted the first and the walk immediately asked for
     * it again. Once four exact widths are resident, later widths use the identical direct kernel.
     * This keeps the existing 60 MB projection while turning construction into finite warm-up. */
    if (!s41DispWarmOpen()) return null;
    var rx = cw / rec.cellBoard[0], ry = ch / rec.cellBoard[1];
    var d = { cellW: cw, cellH: ch, img: null, imgG: null, cells: null, filled: 0,
              rim: null, rimG: null, rimCells: null, rimFilled: 0, rimW: 0, rimH: 0,
              /* S45 round 13: the off-paint fill's marks, part of the record's declared shape so a
               * blit never adds a property to a hot object - `want` / `rimWant` are the per-cell
               * asks (allocated on the first one) and `fillQ` / `rimFillQ` say whether this
               * (record, slot) is already on the fill queue. */
              want: null, rimWant: null, fillQ: false, rimFillQ: false,
              wantFrame: rec.dispWantFrame,
              rootX: rec.rootBoard[0] * rx, rootY: rec.rootBoard[1] * ry,
              ratioX: rx, ratioY: ry, key: cw + 'x' + ch, used: s41DispNow(), usedPaint: s41DispPaintSeq,
              demanded: false, building: true, evicted: false };
    /* S45 ROUND 12 · THE CHURN'S OWN COUNTER. A (sheet, width) this page has already built once and
     * is building again is the ONLY thing that distinguishes a cache that is filling from a cache
     * that is thrashing - net population cannot, because eviction moves it both ways (that is how
     * `_probe-s44` H went green through round 11's 38 builds). `tools/s41/_probe-s44.mjs` H REPORTS
     * it and gates it at NOTHING - round 12 wrote "gates it at 0" here and at the levers' note while
     * H asserted a kernel-cost ceiling instead, which is verify-r12 MAJOR 4. A rebuild costs an
     * object and an LRU splice on this tree; what H gates since round 13 is `fillsInPaint`, the rule
     * that a lazy cell fill never happens with a paint on the stack. Nothing in the product reads
     * either counter. */
    if (!rec.dispEverW) rec.dispEverW = {};
    if (rec.dispEverW[d.key]) s41DispRebuilt += 1; else rec.dispEverW[d.key] = 1;
    /* The shipped arm spends its budget in exact cells, not full strips: with a zero strip cap the
     * requested frame takes the kernel once and enters the bounded bitmap LRU. The r15-only
     * prewarm-off comparator restores one r14-style strip slot and continuing LRU churn. */
    /* harness kind `nocache` (output/perf-s45-20260913/round19/build/a1c-r19.mjs) is the explicitly labelled NO-CACHE mechanism comparator: cap 0 means
     * neither full records nor late cells exist, so every cacheable cell takes the direct kernel. */
    var cap = s41DispKeyCap(rec);
    if (cap <= 0) return null;
    if (list.length >= cap) {
      var oldest = 0;
      for (var q = 1; q < list.length; q++) if (list[q].usedPaint < list[oldest].usedPaint) oldest = q;
      s41DispDrop(rec, list[oldest], 'lru');
    }
    list.push(d);
    s41DispRecordsStarted += 1;
    s41DispBuilding += 1;
    s41DispWantRimDecode(rec);          // round 11: the rim bake needs its own Image decoded, once per sheet
    if (queued) return d;
    if (S41_DISP_LAZY_ONESHOTS && !rec.loop) s41DispOneShotAsync += 1;   // a one-shot on the async loop path: harness warm(true) only
    s41Resample(rec, d);
    return d;
  }
  /** The width this sheet is being drawn at right now, for the prewarm neighbourhood below: its
   *  most recently PAINTED record, else the width its figure's one-shot family was queued at (which
   *  is the width the figure's loop was last painted at), else 0 = "nothing has asked yet". */
  function s41DispAnchorW(rec, fig) {
    var list = rec.disp, best = 0, bestSeq = -1, q;
    for (q = 0; list && q < list.length; q++) {
      if (list[q].usedPaint > bestSeq) { bestSeq = list[q].usedPaint; best = list[q].cellW; }
    }
    if (best > 0) return best;
    return s41DispShotBucket[fig] > 0 ? s41DispShotBucket[fig] : 0;
  }
  /** THE SCAN. Every walkable square's drift-free tile size, once (one cellPx call a square), then
   *  for every cached sheet of every ready figure the integer (cw, ch) that size gives - deduped
   *  per sheet in a tiny local list. ROUND 16: this scan is harness-only. It queues at most the
   *  shipped per-sheet cap, and s41DispStart still enforces the shipped two-record global cap. */
  function s41DispScan(oneShotsToo) {
    var C = CS41();
    if (!C || !B.MOVE || s41DispOff || !s41DispWarmOpen()) return 0;
    var cols = B.MOVE.cols, rows = B.MOVE.rows, ks = [], col, row, q, n = 0;
    for (row = 0; row < rows; row++) for (col = 0; col < cols; col++) {
      if (B.isWalkable(col, row)) ks.push(s41DispKeyScale(cellPx(col, row)));
    }
    var sh = C.__sheets(), fig, clip, skin;
    for (fig in sh) {
      if (!s41Ready(fig)) continue;
      for (clip in sh[fig]) for (skin in sh[fig][clip]) {
        var rec = sh[fig][clip][skin];
        if (!rec.img || !(rec.scale > 1) || s41DispKeyCap(rec) <= 0 || (rec.disp && rec.disp.length >= s41DispKeyCap(rec))) continue;
        /* (b) loops only; a one-shot waits for its first use (a harness may ask for all) */
        if (S41_DISP_LAZY_ONESHOTS && !rec.loop && !oneShotsToo) continue;
        var seen = [];
        for (q = 0; q < ks.length; q++) {
          var cw = Math.max(1, Math.round(rec.cellBoard[0] * ks[q]));
          if (!s41DispWants(rec, cw)) continue;
          var rw = s41DispRefW(cw);                          // (c) retired: rw === cw
          if (!rec.loop && s41DispEvictedBuckets[s41DispBucketKey(fig, rw)] !== undefined) continue;
          if (seen.indexOf(rw) >= 0) continue;
          seen.push(rw);
        }
        if (!seen.length) continue;
        seen.sort(function (a, b) { return a - b; });
        var anchor = s41DispAnchorW(rec, fig) || seen[seen.length >> 1];
        seen.sort(function (a, b) { return Math.abs(a - anchor) - Math.abs(b - anchor) || a - b; });
        /* Harness-only scan: shipped caps still decide the population. Queue no more widths per
         * sheet than the shipped per-sheet cap can retain. */
        var keep = Math.min(seen.length, s41DispKeyCap(rec));
        for (q = 0; q < keep; q++) {
          var rw2 = seen[q], rh = s41DispHeight(rec, rw2);
          if (s41DispFind(rec, rw2, rh)) continue;
          s41DispQueue.push(rec, rw2, rh);
          n += 1;
        }
      }
    }
    return n;
  }
  /** Start up to `max` queued builds (S41_DISP_PER_PAINT from the paint; everything, from the
   *  harness hook). A queued size that arrived by a lazy miss in the meantime is skipped. */
  function s41DispDrain(max) {
    var n = 0;
    while (s41DispQueue.length >= 3 && n < max) {
      var rec = s41DispQueue.shift(), cw = s41DispQueue.shift(), ch = s41DispQueue.shift();
      if (!s41DispFind(rec, cw, ch) && s41DispStart(rec, cw, ch)) n += 1;
    }
    return n;
  }

  /** Resample every cell of `rec` into `d` at the display size, through the same discipline as
   *  litSprite / s41RimSprite: wait for decode, draw, PROVE the copy was actually drawn (a keyed
   *  sheet has ink; a strip drawn from an undecoded Image is a blank - S34's lilac square, which
   *  a cache would then serve forever), retry, and hand it back through exportSprite as an IMAGE
   *  (S28's 13k). Then bake the rim from THAT copy. Nothing here runs per frame. */
  function s41DispLabel(rec, d) { return 's41 disp ' + rec.figure + ' ' + rec.clip + ' ' + rec.skin + ' ' + d.key; }
  /** S45 ROUND 11 · A RECORD IS THE KERNEL'S OUTPUT, ASSEMBLED (verify-r10 blocker 1). Every cell
   *  is resampled by s41DispKernel - the SAME call the direct fallback makes, on the same pad - and
   *  the result is copied into the strip with a 1:1 integer blit, which the kernel probe measures at
   *  0 px / max 0 (terms A0/B0). Round 10 resampled straight into the strip instead, and Skia's
   *  high-quality downscale into a wide canvas is NOT bit-equal to the same downscale into a lone
   *  one-cell canvas: 281 of 1719 cells differed, worst 85 LSB, and 46 of 79 live paints broke the
   *  law. The two paths are now one operation by construction, not two implementations of one
   *  description. `slot` picks the source class: 0 the body sheet, 1 the rim bake.
   *
   *  S45 ROUND 12 · AND IT IS ASSEMBLED ONE CELL AT A TIME, WHEN THAT CELL IS ASKED FOR
   *  (verify-r11 blocker 1). The assembly above is unchanged in every pixel - kernel call, 1:1
   *  integer copy - and what changed is only WHEN each of the ~27 copies happens: the build makes
   *  ONE (and proves it), and each later cell is made by the first blit that wants it, in place of
   *  the kernel call that blit was going to make anyway. A 1-pixel width hop therefore costs one
   *  cell, not a 40-cell rebuild.
   *
   *  THE STRIP IS NOT READ BACK BY THE PRODUCT, AND IT KEEPS `willReadFrequently` ANYWAY. Those two
   *  are not in tension, and round 12 shipped this paragraph as if they were: it ended "the strip
   *  stays a plain accelerated surface" thirty lines above the code that flags it (verify-r12 MINOR
   *  5). The ink proof reads the kernel PAD - which carries the flag already and is one cell wide -
   *  so the PNG EXPORT is gone. The FLAG stays because it was measured both ways and dropping it
   *  bought nothing: the verifier's own no-flag tree ran +4.5 ms of our/vsync P95 SLOWER in 3 of 3
   *  interleaved pairs (20.5 against 16.0 median), and it cost the agreement gate's zero - with the
   *  strip on Chrome's accelerated backing the all-cells walk reads max |delta| 1 on 34 of 40
   *  sheets, a premultiplied-alpha round-trip in the READ-BACK and not a raster difference. So THE
   *  GATE'S HEADLINE "max 0" IS FLAG-DEPENDENT and the load-bearing number is not: the 24 on-screen
   *  cached-vs-direct keys read 0 px on both casts either way, and the law is <= 1 LSB. See
   *  s41DispStripG, which states the same thing from the code's side. */
  /** Open a record's strip for `slot` (0 body, 1 rim) and return its cell mask. A strip exists
   *  ONLY once a cell of it has been proved, which is the invariant the blit-time fill rests on:
   *  `d.img` non-null means this sheet's ink was proved at this size, so no later cell of it can be
   *  the S34 blank (that is a property of an undecoded source, and the source is the same Image). */
  function s41DispOpen(rec, d, slot) {
    var c = root.document.createElement('canvas');
    c.width = d.cellW * rec.frames; c.height = d.cellH;
    /* the CONTEXT is deferred to the first fill with the backing store: a prewarmed record that no
     * blit ever asks a cell of must cost an object and nothing else */
    if (slot) { d.rim = c; d.rimCells = new Uint8Array(rec.frames); d.rimFilled = 0;
                d.rimW = d.cellW; d.rimH = d.cellH; return d.rimCells; }
    d.img = c; d.cells = new Uint8Array(rec.frames); d.filled = 0;
    return d.cells;
  }
  /** The strip's own 2d context, made on the first cell that is actually drawn.
   *
   *  `willReadFrequently` IS SET, AND IT WAS MEASURED BOTH WAYS. The product never reads the strip
   *  back (round 12's ink proof reads the kernel pad), so the flag looked like pure cost - and it
   *  was dropped first, on S28's 13k finding that a canvas blit costs about twice an Image blit,
   *  which is what that flag's software backing does. Two measurements put it back:
   *    - it bought nothing. Desktop-4x s41 against HEAD, interleaved, was +1.6 to +2.1 ms of
   *      callback P95 with the flag off, which is the same gap the flag-on tree carries.
   *    - it cost the gate's ZERO. With the strip on Chrome's accelerated backing,
   *      `_probe-dispagree`'s all-cells walk read max |delta| 1 on 34 of 40 sheets instead of 0 -
   *      a premultiplied-alpha round-trip in the READ-BACK, not a raster difference (the same run's
   *      24 cached-vs-direct SCREEN keys were 0 px, max 0 on both casts, and the phone arm 0). The
   *      law is stated over every cell of every record; a gate that has to explain away its own
   *      numbers is worth less than a millisecond that was never there. */
  function s41DispStripG(d, slot) {
    var g2 = slot ? d.rimG : d.imgG;
    if (!g2) {
      g2 = (slot ? d.rim : d.img).getContext('2d', { willReadFrequently: true });
      g2.imageSmoothingEnabled = true;
      g2.imageSmoothingQuality = 'high';
      if (slot) d.rimG = g2; else d.imgG = g2;
    }
    return g2;
  }
  /** THE PROOF: a keyed sheet has ink; a cell drawn from an undecoded Image is a blank (S34's
   *  lilac square, which a cache would then serve forever). A tainted canvas (file://) cannot be
   *  read back and counts as proved - the honest degradation, as before.
   *
   *  S45 round 12: it reads ONE CELL's rect, not the whole strip - about 1.2 k pixels against 33 k -
   *  and on the normal path the canvas it reads is the kernel's own pad, whose context was already
   *  made `willReadFrequently`. The ink threshold and the 64-pixel early exit are round 11's. */
  function s41DispProvedCell(c, x, w, h) {
    try {
      var dat = c.getContext('2d', { willReadFrequently: true }).getImageData(x, 0, w, h).data, ink = 0;
      for (var n = 3; n < dat.length; n += 4) if (dat[n] > 8) { ink += 1; if (ink > 64) return true; }
      return false;
    } catch (e) { return true; }
  }
  /** ONE CELL OF A RECORD, FILLED IF IT IS NOT THERE YET. Returns whether cell `i` of `d`'s `slot`
   *  strip may now be drawn from; false means this blit takes the kernel instead, at the same
   *  pixels (the law).
   *    `prove` 0 = a BLIT's fill: the strip must already exist, and no read-back is made, because
   *      the strip's existence is already the proof that this sheet's Image draws ink at this size.
   *    `prove` 1 = the record's FIRST cell: the cell is proved before anything is kept, and only a
   *      proved cell opens the strip.
   *    `prove` 2 = the build's last resort, after LIT_RETRIES (round 11's "drawing it unproved",
   *      unchanged in meaning): open the strip and keep the cell without a proof.
   *    harness kind `strip` (tools/s45/_probe-dispagree.mjs, the must-fail) replaces this kernel output with null, so the
   *      cell is not assembled from the one-cell kernel and cannot be proved; the all-cells pass of
   *      `_probe-dispagree` must go red under it. */
  function s41DispCellFill(rec, d, i, slot, prove) {
    /* the EVICTED test comes first, and `_evict-cancel-r12` is why: a cell that is already filled
     * used to short-circuit to true before anything looked at `d.evicted`, so a caller still
     * holding a dropped record would have been handed its detached strip to draw from. No paint can
     * reach that today (a blit resolves its record through s41Display, which reads rec.disp, and
     * the eviction has already spliced it out) - but "no caller can" is an argument, and this is a
     * check. */
    if (d.evicted) return false;
    var mask = slot ? d.rimCells : d.cells;
    if (mask && mask[i]) return true;
    if (!mask && !prove) return false;          // no strip yet: only a build may open one
    var img = slot ? rec.rim : rec.img;
    if (!img) return false;
    /* S45 ROUND 13 · WHERE THIS FILL IS HAPPENING, COUNTED. A LAZY fill (prove 0) belongs to the
     * off-paint slice, so `fillsInPaint` must be 0 - the rule verify-r12's blocker asked for, gated
     * by `tools/s41/_probe-s44.mjs` H. A BUILD's proving cell (prove 1 or 2) can legitimately be in
     * a paint: the one-shot drain slice and the ONE sanctioned demanded build both run there, both
     * with their own budgets, so it is counted apart and bounded by those and not by this rule. */
    if (s41DispPaintDepth > 0) { if (prove) s41DispBuildFillsInPaint += 1; else s41DispFillsInPaint += 1; }
    var t0 = root.performance ? root.performance.now() : 0;
    var was = s41DispInCopy, ok = true, k = null;
    s41DispInCopy = prove ? 1 : 2;      // 1 = this fill IS the build; 2 = a blit filling a cell
    try {
      k = s41DispKernel(slot, img, i * rec.cell[0], rec.cell[0], rec.cell[1], d.cellW, d.cellH);
      if (prove === 1) { s41DispCellProofs += 1; ok = s41DispProvedCell(k, 0, d.cellW, d.cellH); if (ok) s41DispInkProved(rec, slot); }
      if (ok) {
        if (!mask) mask = s41DispOpen(rec, d, slot);
        var g2 = s41DispStripG(d, slot);
        if (k) g2.drawImage(k, 0, 0, d.cellW, d.cellH, i * d.cellW, 0, d.cellW, d.cellH);
        else {
          g2.drawImage(img, i * rec.cell[0], 0, rec.cell[0], rec.cell[1], i * d.cellW, 0, d.cellW, d.cellH);
          if (prove === 1) { s41DispCellProofs += 1; ok = s41DispProvedCell(slot ? d.rim : d.img, i * d.cellW, d.cellW, d.cellH); if (ok) s41DispInkProved(rec, slot); }
        }
      }
    } finally {
      s41DispInCopy = was;
      if (root.performance) { var ms = root.performance.now() - t0; if (ms > s41DispFillMsMax) s41DispFillMsMax = ms; }
    }
    if (!ok) {
      s41DispCellUnproved += 1;
      /* only reachable under harness kind `strip` (tools/s45/_probe-dispagree.mjs; no kernel output to prove):
       * leave nothing half-open, so the invariant above ("a strip exists = its ink was proved")
       * holds on the control tree too */
      if (mask && !(slot ? d.rimFilled : d.filled)) {
        if (slot) { d.rim = null; d.rimG = null; d.rimCells = null; } else { d.img = null; d.imgG = null; d.cells = null; }
      }
      return false;
    }
    mask[i] = 1;
    if (slot) {
      if (!d.rimFilled) s41DispRecordBudgetInvalidate(d.rimW * rec.frames * d.rimH * 4);
      d.rimFilled += 1; s41DispRimCellFills += 1;
    } else {
      if (!d.filled) s41DispRecordBudgetInvalidate(d.cellW * rec.frames * d.cellH * 4);
      d.filled += 1; s41DispCellFills += 1;
    }
    return true;
  }
  /** S45 ROUND 12 - THE INK PROOF IS A PROPERTY OF THE IMAGE, NOT OF THE SIZE, so it is made ONCE
   *  PER SHEET. What S34's lilac square proved is that `drawImage` of a not-yet-decoded Image draws
   *  a blank; once THIS Image has been seen to draw ink, no later resample of it at another width
   *  can be that blank, and a second read-back would only re-measure the same fact. So the first
   *  record of a sheet proves its cell and every record after it opens its strip with no read-back
   *  at all - which is what takes the ink proof off the churn entirely (r11: 12.90 full-strip
   *  read-backs a second on an idle board, 0.43 Mpx/s). The rim's ink is proved apart from the
   *  body's: they are two Images. */
  function s41DispInkProved(rec, slot) { if (slot) rec.dispRimInkProved = true; else rec.dispInkProved = true; }
  /** Open `d`'s strip so the blits can fill it. A sheet whose ink is already proved needs no cell
   *  at all here: the strip is an EMPTY canvas until a blit asks for a cell, which is what makes a
   *  record creation free in both work and bytes (a canvas allocates its backing store on the first
   *  draw, not when its size is set). Returns false only while the ink is unproved AND the proving
   *  cell could not be drawn - which is the S34 case the whole ladder above exists for. */
  function s41DispMake(rec, d, slot) {
    if (slot ? d.rim : d.img) return true;
    if (slot ? rec.dispRimInkProved : rec.dispInkProved) { s41DispOpen(rec, d, slot); return true; }
    return s41DispCellFill(rec, d, s41DispWantCell(rec, d), slot, 1);
  }
  /* S45 ROUND 13 · THE FILL IS OFF THE PAINT (verify-r12 blocker 1).
   *
   * Round 12 filled a cell INSIDE the blit that asked for it - 92.1 kernel fills a second on an
   * idle board, all of them inside `castDraw` - and the verifier measured what that costs where it
   * costs it. The MEDIAN frame did not move (castDraw median 7.25 against 6.70 ms); the TAIL did:
   * desktop-4x s41 our/vsync P95 +3.3 ms and castDraw P95 +3.8 ms over HEAD in the quietest
   * strictly-interleaved window, 3 of 3 pairs, on a -0.3 ms inert-cast floor, and phone-4x +5.60 ms
   * against a +2.10 floor in 6 of 6 pairs. HEAD does MORE resampling than round 12 did - about 356
   * kernel cells a second against 96 - and is still faster, because every one of HEAD's runs inside
   * `s41Resample`'s `decode().then`, which is not a paint.
   *
   * So round 13 keeps the lazy cell and moves WHERE it is made:
   *   - A BLIT NEVER FILLS. It asks `s41DispCellReady`, which is a mask read: no kernel call, no
   *     copy, no allocation, no read-back. A ready cell is blitted 1:1 exactly as before.
   *   - AN UNREADY CELL IS DRAWN THROUGH THE KERNEL, which is the call the fill would have made
   *     anyway, on the same pad, from the same source rect (`s41DispScratch` /
   *     `s41DispRimScratch`). THE AGREEMENT LAW IS THEREFORE UNTOUCHED - one kernel, one raster,
   *     resident or not - and that is the same sentence the cap, the budget and the eviction clock
   *     rest on. What changes against round 12 is that the strip copy and the fill bookkeeping come
   *     out of the frame.
   *   - THE CELL IS FILLED IN A SLICE THAT IS NOT A PAINT. The blit marks only the exact cell it
   *     wanted and schedules `s41DispFillSlice` through requestIdleCallback with a 40 ms fallback.
   *     One slice spends at most S41_DISP_FILL_SLICE_MS wall time, then re-schedules; there is no
   *     second arbitrary turn-count or prediction-window constant.
   *   - THE RIM STRIP IS LANDED THERE TOO, and that closes verify-r12 MAJOR 2 by removing the site
   *     rather than guarding it. Round 12 called `s41DispLandRim` from inside `s41Blit` - a kernel
   *     cell, a `getImageData` on a sheet whose rim ink was not yet proved, and no try/finally,
   *     inside `drawGhosts`' own save/restore: the verifier armed it and counted 315 throws into
   *     298 ESCAPED page errors, each abandoning the rest of an actor's paint and leaking one
   *     canvas save(). It also ran with `s41DispInBlit` already false, so `syncBuilds` - the
   *     instrument whose whole job is to catch a record built inside a blit - could not see it.
   *
   * WHAT THIS IS NOT: round 12 tried completing EVERY cell of a loop record in `decode().then` and
   * rejected it, at 27 speculative cells a record (kernel cells back to 320/s, records 18.4 MB) and
   * with no P95 improvement on the machine of the day (`proof-r12/churn-r12c-idle.json`). This
   * fills only the cells a blit actually asked for plus the two-frame lookahead, so the off-paint
   * work is about the same ~96 cells a second the in-paint form did - in a budgeted slice.
   *
   * WHAT HOLDS IT: `fillsInPaint` must be 0 (a lazy fill with a paint on the stack), gated by
   * `tools/s41/_probe-s44.mjs` H and RED on the round-12 tree by construction; harness kind `nomask`
   * (tools/s45/_probe-dispagree.mjs) is the must-fail for the mask read itself (round 19 verifier
   * measurement, output/perf-s45-20260913/round19/verify/VERDICT.txt:64-72: the mask read ALONE
   * fires through the product blit and the record-key arm goes RED, while late cells stay unmoved -
   * the late-cell leg is harness kind `lateshift`); and `_probe-dispagree` still holds cached == direct over
   * every filled cell of every record, which is what makes "fill it later" a cost decision. */
  var S41_DISP_FILL_SLICE_MS = 2;       // fixed 4 ms gate = 2 x this design budget; one indivisible cell may overrun once
  var S41_DISP_FILL_TIMEOUT_MS = 40;     // idle work first; bounded fallback only after 40 ms without an idle period
  var s41DispFillQueue = [];            // pending fill work: [rec, d, slot, rec, d, slot, ...]
  var s41DispFillScheduled = false;     // ... one registration in flight at a time
  var s41DispFillSlices = 0;            // slices that ran
  var s41DispFillsOffPaint = 0;         // cells they filled
  var s41DispFillsInPaint = 0;          // THE RULE: lazy fills with a paint on the stack - must be 0
  var s41DispBuildFillsInPaint = 0;     // ... the sanctioned class: a BUILD's proving cell in the one-shot slice or the demanded build
  var s41DispFillSliceMsMax = 0;        // the longest slice, ms (instrument)
  var s41DispFillWants = 0;             // cells marked by a blit
  var s41DispFillDropped = 0;           // queue entries dropped (the record was evicted, or its rim can never land)
  var s41DispDirectCells = 0;           // BODY blits that took the kernel because their cell was not ready yet
  var s41DispDirectRimCells = 0;        // the same miss class, decomposed for the rim
  /** Is cell `i` of `d`'s `slot` strip RESIDENT and drawable? A mask read and nothing else - that is
   *  the whole of round 13's in-paint cost. Harness kind `nomask` (tools/s45/_probe-dispagree.mjs)
   *  is the must-fail: it makes this read answer true for any strip that exists. WHAT THE MEASUREMENT
   *  SHOWS (round 19): the full-record agreement walk and the 12 board keys cannot see it (they read
   *  filled cells only, and no board key is record-served once the warm has filled), so the RED comes
   *  from the record-key arm, which samples a record-served state before its fill drains: every
   *  unfilled cell handed out is a blank body blit (round 19 verifier measurement,
   *  output/perf-s45-20260913/round19/verify/VERDICT.txt:64-72). Only the three blit paths call
   *  this; the QC record reads the raw mask. */
  function s41DispCellReady(d, i, slot) {
    if (!d || d.evicted) return false;
    var mask = slot ? d.rimCells : d.cells;
    if (!mask) return false;
    return !!mask[i];
  }
  /** Mark exact cell `i` to be filled OFF the paint and make sure a slice is coming. Called BY
   *  A BLIT, so it is bounded to one Uint8Array per record/slot, one byte write, and at most one
   *  queue entry per (record, slot). `slot` 1 also asks the slice to LAND the rim strip, the work
   *  round 12 did inside the blit. A cell already filled is not marked. */
  function s41DispWantCells(rec, d, slot, i) {
    if (!d || d.evicted || !s41DispWarmOpen()) return;
    var want = slot ? d.rimWant : d.want;
    if (!want) {
      want = new Uint8Array(rec.frames);
      if (slot) d.rimWant = want; else d.want = want;
    }
    var mask = slot ? d.rimCells : d.cells;
    if (i >= 0 && i < rec.frames && !want[i] && !(mask && mask[i])) {
      want[i] = 1; s41DispFillWants += 1;
    }
    if (!(slot ? d.rimFillQ : d.fillQ)) {
      if (slot) d.rimFillQ = true; else d.fillQ = true;
      s41DispFillQueue.push(rec, d, slot);
    }
    s41DispFillSchedule();
  }
  /** Round 15: a retained record is prewarmed as the COMPLETE record it actually holds. The old
   * unexplained 24-frame window left six cells cold on a 30-frame idle and contradicted the nearby
   * round-13 "NOT KEPT" note. There is no replacement number: rec.frames is the source of truth.
   * Every frame is marked for the same bounded fill slice; no direct prewarm loop can outrun the
   * slice clock. Body and rim use this identical path. Harness kind `nocache` (output/perf-s45-20260913/round19/build/a1c-r19.mjs) remains the mechanism arm. */
  function s41DispPrewarmReady(rec, d, slot) {
    if (!d || d.evicted || !s41DispWarmOpen()) return;
    if (slot && (!rec.rim || !rec.dispRimReady)) return;
    var want = slot ? d.rimWant : d.want;
    if (!want) {
      want = new Uint8Array(rec.frames);
      if (slot) d.rimWant = want; else d.want = want;
    }
    var mask = slot ? d.rimCells : d.cells;
    for (var i = 0; i < rec.frames; i++) {
      if (want[i] || (mask && mask[i])) continue;
      want[i] = 1; s41DispFillWants += 1;
    }
    if (!(slot ? d.rimFillQ : d.fillQ)) {
      if (slot) d.rimFillQ = true; else d.fillQ = true;
      s41DispFillQueue.push(rec, d, slot);
    }
    s41DispFillSchedule();
  }
  /** One slice registration, and never two. `requestIdleCallback` is the primitive that matches the
   *  intent - it runs in the time the frame did not use - and its `timeout` is what makes it safe to
   *  depend on: without it a 4x-throttled main thread could stay busy for ever and no cell would
   *  ever fill, which is not a correctness bug (every blit draws the same pixels through the kernel)
   *  but would leave the in-paint kernel count exactly where round 12 had it. */
  function s41DispFillSchedule() {
    if (s41DispFillScheduled || (!s41DispFillQueue.length && !s41DispLateFillQueue.length)) return;
    s41DispFillScheduled = true;
    if (typeof root.requestIdleCallback === 'function') {
      root.requestIdleCallback(s41DispFillSlice, { timeout: S41_DISP_FILL_TIMEOUT_MS });
    } else {
      root.setTimeout(s41DispFillSlice, 0);
    }
  }
  /** THE OFF-PAINT SLICE. Both full-record wants and late exact-cell misses enter here. The 2 ms
   * wall budget is the sole bound; deleting the second arbitrary turn count prevents one constant
   * from silently redefining another. One indivisible operation is allowed before the next clock
   * check, which is why the fixed gate remains 2 x budget = 4 ms. `all` is harness-only. */
  function s41DispFillSlice(deadline, all) {
    s41DispFillScheduled = false;
    s41DispFillSlices += 1;
    var t0 = root.performance ? root.performance.now() : 0, cells = 0;
    try {
      while (s41DispFillQueue.length || s41DispLateFillQueue.length) {
        if (!all && root.performance && (root.performance.now() - t0) >= S41_DISP_FILL_SLICE_MS) break;
        if (!s41DispFillQueue.length) { cells += s41DispLateFillOne(); continue; }
        var rec = s41DispFillQueue[0], d = s41DispFillQueue[1], slot = s41DispFillQueue[2];
        var want = slot ? d.rimWant : d.want;
        if (d.evicted || !want) {
          if (d.evicted) s41DispFillDropped += 1;
          s41DispFillDrop(d, slot);
          continue;
        }
        if (slot && !d.rim) {
          if (!rec.rim || rec.dispRimDead || !rec.dispRimReady) { s41DispFillDropped += 1; s41DispFillDrop(d, slot); continue; }
          try { s41DispLandRim(rec, d); } catch (err) {
            try { console.error('swoobah-xlplay: the ' + s41DispLabel(rec, d) + ' rim bake threw - that record stays on the kernel', err); } catch (e2) { /* nothing left to report with */ }
          }
          cells += 1;
          if (!d.rim) { s41DispFillDropped += 1; s41DispFillDrop(d, slot); continue; }
          continue;
        }
        var mask = slot ? d.rimCells : d.cells, n = rec.frames, j, did = false;
        for (j = 0; j < n; j++) {
          if (!want[j]) continue;
          want[j] = 0; did = true;
          if (mask && mask[j]) break;
          if (s41DispCellFill(rec, d, j, slot, 0)) { cells += 1; s41DispFillsOffPaint += 1; }
          break;
        }
        if (!did) s41DispFillDrop(d, slot);
      }
    } finally {
      if (root.performance) { var ms = root.performance.now() - t0; if (ms > s41DispFillSliceMsMax) s41DispFillSliceMsMax = ms; }
      s41DispFillSchedule();
    }
    return cells;
  }
  /** Take the front entry off the fill queue and clear its flag. */
  function s41DispFillDrop(d, slot) {
    s41DispFillQueue.splice(0, 3);
    if (slot) d.rimFillQ = false; else d.fillQ = false;
  }
  /** Fill EVERY cell of every record, body and rim. Harness hook only (`__s41DispWarm`): it is what
   *  makes the agreement gate's all-cells walk exhaustive on a cache whose cells are otherwise only
   *  as populated as the board actually painted. It opens no strip that a proved build has not
   *  already opened. */
  function s41DispFillAll() {
    var C = CS41();
    if (!C) return 0;
    var sh = C.__sheets(), fig, clip, skin, q, i, n = 0;
    for (fig in sh) for (clip in sh[fig]) for (skin in sh[fig][clip]) {
      var rec = sh[fig][clip][skin], list = rec && rec.disp;
      for (q = 0; list && q < list.length; q++) {
        var d = list[q];
        if (d.evicted) continue;
        if (d.img) for (i = 0; i < rec.frames; i++) { if (s41DispCellFill(rec, d, i, 0, 0)) n += 1; }
        if (!d.rim && d.img) s41DispLandRim(rec, d);
        if (d.rim) for (i = 0; i < rec.frames; i++) { if (s41DispCellFill(rec, d, i, 1, 0)) n += 1; }
      }
    }
    return n;
  }
  /** S45 ROUND 11 · THE RIM IS BAKED ONCE PER (SHEET, WIDTH) AGAIN - THROUGH THE SAME KERNEL
   *  (verify-r10 MAJOR 3). Round 10 took the display rim off the record because a rim that lives on
   *  a record cannot obey direct-vs-cached agreement - and that was true of the round-9 rim, which
   *  was baked at HALF resolution by different code. The cost was the S44 bake law inverted: the
   *  sheet's 2x rim was then SHRUNK on the screen context, per band, per sprite, per frame
   *  (rim-class screen drawImage 6-12 -> 15-25 a paint). Both facts hold at once only if the rim
   *  goes through the identical path the body now goes through: ONE kernel call per cell at the
   *  display size, assembled 1:1 into a strip, blitted 1:1 - and when there is no record, the SAME
   *  kernel call per blit (s41DispRimScratch). Cached rim and direct rim are then the same
   *  operation on the same source rect, exactly as the body is, and `_probe-dispagree` measures
   *  that over the rim cells with the rest of the frame.
   *
   *  A rim record is never REQUIRED: a missing, undecoded or unproved rim leaves `d.rim` null and
   *  every blit of that record rim-scratches at the same pixels (the law), which is a cost, not a
   *  hole. That is why this never retries and never blocks the body.
   *
   *  IT IS NOT HANDED THROUGH exportSprite, AND THAT IS A MEASURED DECISION (round 11). The body is,
   *  because S28's 13k found a whole-sheet canvas blit costs about twice an Image blit. The rim is
   *  three band-sized 1:1 blits of a surface that is never written again after this call, so the
   *  Image buys little - and it costs a data-URL image LOAD per bake, which is the half that broke
   *  a committed gate: with exact-width records the population churns (`builtEver` climbs about 7 a
   *  second on an idle board, r10's design, measured in proof-r11/netidle-*.log), one export per
   *  build already keeps the page busy, and a second one took it over the line where
   *  `_qa-lavabounce --cast=s41` waits for `networkidle0` - it timed out three times out of three on
   *  the new tree and passed on HEAD. A canvas at 1:1 and a PNG at 1:1 are the same pixels (the
   *  kernel probe's term B0: 0 px, max 0), so the law is untouched by the choice. */
  function s41DispWantRimDecode(rec) {
    if (!rec.rim || rec.dispRimAsked || rec.dispRimDead) return;
    rec.dispRimAsked = true;
    if (typeof rec.rim.decode !== 'function') { rec.dispRimReady = true; return; }
    rec.rim.decode().then(function () {
      rec.dispRimReady = true;
      /* ROUND 15: d.rim is null while the body record is built, so the old `if (d.rim)` call
       * could never prewarm it. Decode completion is the first point at which every retained body
       * record can actually land the rim; prewarm the same complete frame set here, off-paint. */
      var list = rec.disp || [];
      for (var q = 0; q < list.length; q++) s41DispPrewarmReady(rec, list[q], 1);
    },
      function () {
        /* S45 ROUND 12 (verify-r11 finding 4) - A REJECTED RIM DECODE IS NOT TERMINAL EITHER. Round
         * 11 left `dispRimAsked` raised, so one rejection meant rim-scratch per sprite per frame for
         * the life of the page. Clear the ask so the next record that wants a rim asks again,
         * S41_DISP_DECODE_TRIES times per SHEET; after that the sheet keeps the kernel for ever, at
         * the same pixels and at no growth - the body's own ladder, minus the ink hand-off, which
         * the rim cannot take: a rim record is never required, so there is nothing to force. */
        rec.dispRimReady = false; s41DispRimDecodeRejected += 1;
        rec.dispRimFails = (rec.dispRimFails || 0) + 1;
        if (rec.dispRimFails >= S41_DISP_DECODE_TRIES) { rec.dispRimDead = true; s41DispRimDecodeDead += 1; return; }
        rec.dispRimAsked = false;
      });
  }
  /** Open this record's RIM strip and prove its first cell - the rim's half of the build, on the
   *  body's own kernel and at the body's own size. Never required and never retried: a missing,
   *  undecoded or unproved rim leaves `d.rim` null and every blit rim-scratches at the same pixels.
   *  Round 12: one cell, not `rec.frames` of them; the rest fill through `s41DispRimCell`. */
  function s41DispLandRim(rec, d) {
    if (!rec.rim || d.rim || d.evicted || !rec.dispRimReady) { if (rec.rim && !d.rim && !d.evicted) s41DispRimDeferred += 1; return; }
    if (!s41DispMake(rec, d, 1)) { s41DispRimUnproved += 1; return; }
    s41DispRimRecords += 1;
  }
  /** The copy `v` is in; the only thing left to do is repaint. A one-shot build passes false: since
   *  round 12 nothing about it arrives later (the PNG export is gone), so there is no asynchronous
   *  landing to announce - the async LOOP build (s41Resample) is the one caller that passes true.
   *
   *  S45 ROUND 11 - THE DISPLAY-SIZE RIM IS BACK, ON THE BODY'S OWN KERNEL (see s41DispLandRim).
   *  What follows is round 10's reasoning, kept because it names the defect the round-11 shape has
   *  to avoid: a rim built by code that is not the body's kernel cannot agree with the direct arm.
   *
   *  S45 ROUND 10 - THE DISPLAY-SIZE RIM IS GONE, AND THE LAW IS WHY. The copy used to bake its own
   *  rim here (s41RimSprite on the copy, or the source rim resampled into the copy's size under
   *  S41_DISP_RIM_FROM_SOURCE) and hold it at half resolution under lever (a). A rim that lives on
   *  the RECORD cannot obey direct-vs-cached agreement: the forced-direct arm has no record, so the
   *  rim it draws is a function of cache state by construction - and that was the whole measured
   *  residual once the body was exact (proof-r10/dispagree-before-rim.json: every differing
   *  ghostpath key carried a rim-bearing record and differed only there, max |d| 4-58; the keys
   *  whose records carried no rim were 0 px). s41Blit now weights the sheet's OWN S43 bake, at its
   *  own resolution, on both paths. What went with it: `s41DispRimLanded`, `s41ResampleRim`, the
   *  (a) lever and S41_DISP_RIM_FROM_SOURCE, 18 % of every record's bytes, and the rim bake - the
   *  longer half of a build. `s41RimSprite` itself stays: the LOADER bakes the source rim with it. */
  function s41DispCopyLanded(rec, d, v, repaint) {
    if (d.evicted) return;
    if (repaint && needsPaint) needsPaint();
  }
  function s41Resample(rec, d) {
    var attempt = 0;
    var label = s41DispLabel(rec, d);
    var build = function () {
      if (d.evicted) { if (d.building) { d.building = false; s41DispBuilding -= 1; } return; }
      /* S45 ROUND 12: one proved cell opens the record; the rest fill at the blits that want them.
       * WHICH cell opens it is the frame the last paint asked for, and that is a COST choice, not a
       * raster one - every cell holds the same pixels whenever it is filled, which is the same
       * argument the schedule, the budget, the cap and the eviction clock all rest on. `_probe-s44`
       * H (forward / reversed / forward whole-canvas hashes) is the gate that holds it. */
      if (!s41DispMake(rec, d, 0)) {
        /* S45 round 13 (verify-r12 second opinion, note 5): an ALREADY-EVICTED record is not worth
         * LIT_RETRIES of wall clock. The eviction spliced it out of `rec.disp`, so no lookup can
         * ever return it again and the retry ladder only holds `building` up for another
         * LIT_RETRIES x LIT_RETRY_MS - which every `building === 0` wait in the harnesses sits on.
         * Release the claim and go. */
        if (d.evicted) { if (d.building) { d.building = false; s41DispBuilding -= 1; } return; }
        attempt += 1;
        if (attempt <= LIT_RETRIES) { root.setTimeout(build, LIT_RETRY_MS); return; }
        console.error('swoobah-xlplay: the ' + label + ' copy never decoded - drawing it unproved');
        s41DispCellFill(rec, d, s41DispWantCell(rec, d), 0, 2);
      }
      if (d.building) { d.building = false; s41DispBuilding -= 1; }
      if (d.evicted || !d.img) return;
      try { s41DispLandRim(rec, d); } catch (err) {         // r12: a rim is never worth the body
        try { console.error('swoobah-xlplay: the ' + label + ' rim bake threw - that record stays on the kernel', err); } catch (e2) { /* nothing left to report with */ }
      }
      /* ROUND 15: THE ROUND-13 "NOT KEPT" RULING IS SUPERSEDED BY THE COUNT GATE. Round 14 added
       * an eager 24-cell loop here but left that ruling in place; it removed direct cells while
       * creating about 530 off-paint resamples/s for ever because exact-width records still churned.
       * The retained set is now finite and immutable after warm-up, so prewarming rec.frames here
       * is finite too: it completes each kept record, then A1 reaches structural zero. */
      s41DispPrewarmReady(rec, d, 0);
      if (rec.dispRimReady) s41DispPrewarmReady(rec, d, 1);
      s41DispBuilt += 1; s41DispBuiltEver += 1;
      s41DispCopyLanded(rec, d, d.img, true);
    };
    if (typeof rec.img.decode === 'function') { rec.img.decode().then(build, build); } else { build(); }
  }

  /** THE ONE S41 BLIT. `rec` is a sheet record, `n` the frame, (x,y) the LANE MIDPOINT the root
   *  goes on, `s` = cellPx of the square. It draws the cell root-anchored, then the lava bounce
   *  (loops only — a one-shot carries no ember copy, the S37 law). Returns the destination rect it
   *  drew into, for an instrument.
   *
   *  `flip` mirrors about the vertical line through x — the root sits ON that line, so a left-
   *  facing figure is the side skin mirrored with its anchor unmoved. */
  function s41Blit(ctx, rec, n, x, y, s, flip, cell, bounceMul) {
    s41DispBlitSource = null;             // r19 item 6: this blit's own body source, set below
    if (!rec || !rec.img) return null;
    var i = ((n % rec.frames) + rec.frames) % rec.frames;
    var d = null;
    s41DispWantFrame = i;                 // r12: the cell a build should fill and prove is this one
    rec.dispWantFrame = i;                // r14: freeze the active frame onto records prewarmed ahead
    s41DispInBlit = true;                 // (b) instrument: no record may be built under this
    try { d = s41Display(rec, s); } finally { s41DispInBlit = false; }   // r10 finding 8: never strand the flag
    var src, sx, sw, sh, w, h, dx, dy, rim, rimSx, rimCell, rimOne = false, pivot = x, left;
    var dw = null;                        // r13: the record to MARK cells on, even when it cannot serve this frame
    var cw = s41DispBlitW(rec, s);
    var cacheable = cw > 0 && s41DispWants(rec, cw);
    if (cw > 0) {
      /* THE DISPLAY PATH, SERVED EITHER WAY (S45 round 10). The geometry is a function of the sheet
       * and the requested width alone - not of the cache - and the blit is 1:1 at INTEGER
       * coordinates, which is the S44 rule this file always stated and round 3's bucket lever
       * quietly broke. `left` is where the blit LANDS on screen; for a mirrored blit the pivot is
       * chosen so that lands on a whole pixel too: a scale(-1) about p maps [dx, dx+w] onto
       * [2p-dx-w, 2p-dx], so p = (dx + w + left) / 2 puts it exactly at the rounded mirrored
       * position. THE RECORD IS USED ONLY IF IT IS EXACTLY w x h - that test is the law in code: a
       * record of any other size (a future bucket lever, a stale manifest aspect) falls through to
       * the scratch instead of being resampled into place, so no blit can ever resample again.
       * ROUND 11: this branch is now taken for EVERY 2x sheet, cacheable width or not, so the phone
       * draws the same raster from the same kernel with no record behind it (verify-r10 MAJOR 4). */
      var gm = s41DispGeom(rec, cw);
      w = gm[0]; h = gm[1];
      dx = Math.round(x - gm[2]); dy = Math.round(y - gm[3]);
      /* ROUND 13: the record serves this frame only if its cell is ALREADY FILLED, and finding out
       * is a MASK READ (`s41DispCellReady`) - this blit fills nothing. A cell that is not resident
       * is drawn through the kernel, which is the same call at the same pixels, and is MARKED so the
       * off-paint slice has it filled before the walker comes round to it again. */
      if (d && d.img && d.cellW === w && d.cellH === h && s41DispCellReady(d, i, 0)) {
        src = d.img; sx = i * w; sw = w; sh = h; s41DispBlitSource = 'record';
      }
      else if (cacheable) {
        /* `dw` is the record for MARKING, `d` the record that SERVES: a frame whose body cell is not
         * resident yet must still be able to ask for its RIM cell, or the rim want lags the body's by
         * a frame for ever and the rim kernel runs twice as often as the body's (measured: 30.9
         * rim scratches a second against 19.1 body, round 13 first form). */
        if (d && d.img && d.cellW === w && d.cellH === h) { dw = d; s41DispWantCells(rec, d, 0, i); }
        src = s41DispLateCell(rec, i, w, h, 0);
        s41DispBlitSource = src ? 'late' : 'direct';
        if (!src) { s41DispWantLateCell(rec, i, w, h, 0); src = s41DispScratch(rec, i, w, h); }
        if (!s41DispLateWasHit) s41DispDirectCells += 1;
        sx = 0; sw = w; sh = h; d = null;
      }
      else {
        /* S45 ROUND 11 - THE UNCACHEABLE WIDTH (the phone; verify-r10 MAJOR 4). No record can ever
         * exist at this width, so there is no second path to agree WITH, and the pad would buy
         * nothing while costing a whole extra cell-sized fill per blit: measured at phone-4x, the
         * pad form runs P95 16.7 ms against HEAD's 11.7 (the FIRST runs of round 11, kept out of the
         * way of later re-runs at `proof-r11/histogram-padform-firstruns.txt` and tabulated in
         * BUILD-LOG-R11 §4 - verify-r11 finding 7: a shipped comment must not cite a moving
         * artifact, and `proof-r11/histogram-*.log` now holds the SHIPPED form's numbers). Round 12
         * re-measured the shipped phone path against HEAD and kept it (BUILD-LOG-R12 §5). So the
         * blit here IS
         * the single resample - source cell straight into the destination - and what round 11 fixes
         * on this platform is the half that was free: the destination is the same INTEGER rect the
         * desktop uses (dx/dy rounded, w/h integer), where round 10 and HEAD drew at a fractional
         * `cb*k` rect. One resample, whole pixels, no cache dependence. */
        src = rec.img; sx = i * rec.cell[0]; sw = rec.cell[0]; sh = rec.cell[1]; d = null;
        s41DispBlitSource = 'direct';
      }
      if (flip) { left = Math.round(x - w + gm[2]); pivot = (dx + w + left) / 2; } else { left = dx; }
      /* THE RIM IS AT THE DISPLAY SIZE ON BOTH PATHS, THROUGH THE ONE KERNEL (S45 round 11).
       * Round 10's reasoning was right about the round-9 rim and wrong about rims: a rim ON a
       * record cannot obey the law only while the record's rim and the direct rim are built by
       * DIFFERENT code (round 9 baked the record's at half resolution; round 10 answered by handing
       * the 2x bake to s41LavaRim, which then SHRANK it per band, per sprite, per frame - the S44
       * bake law inverted, verify-r10 MAJOR 3). Both hold together when the rim goes through the
       * body's own path: s41DispKernel resamples the S43 bake ONCE to (w, h) - into the record at
       * build time, into pad 1 at blit time - and the bands index it at integer offsets, 1:1. Same
       * operation, same source rect, same size, either way. */
      if (rec.rim) {
        /* ROUND 11: the rim at the DISPLAY size, from the record when there is one and from the
         * same kernel when there is not - so it is one resample of the sheet's own S43 bake either
         * way, blitted 1:1 like the body, and the bands below index it at integer offsets. */
        if (d && d.rim && d.rimW === w && d.rimH === h && s41DispCellReady(d, i, 1)) {
          rim = d.rim; rimSx = i * w; rimCell = null; rimOne = true;
        }
        else if (!cacheable) {
          /* uncacheable (phone): the rim still goes through the kernel ONCE and the bands are still
           * 1:1 integer blits of it - that is the S44 bake law, and it is the cheaper half of the
           * two (three band shrinks a sprite a frame become three copies). Measured at phone-4x
           * against the body-pad form in `proof-r11/histogram-padform-firstruns.txt` - the frozen
           * file, not the moving `proof-r11/histogram-*` glob this line used to cite (verify-r12
           * finding 8: the same defect verify-r11 finding 7 had already asked to be fixed 30 lines
           * above). */
          rim = rec.rim; rimSx = i * rec.cell[0]; rimCell = rec.cell; rimOne = false;
        }
        else {
          /* S45 ROUND 13 (verify-r12 MAJOR 2) - THE RIM STRIP IS NOT OPENED HERE. Round 12 called
           * `s41DispLandRim` from inside this blit: a kernel cell, a `getImageData` on a sheet whose
           * rim ink was not yet proved, and NO try/finally, inside `drawGhosts`' own save/restore.
           * The verifier armed it and counted 315 throws into 298 escaped page errors, each one
           * abandoning the rest of an actor's paint and leaking a canvas save(); and because
           * `s41DispInBlit` is already false by this point, `syncBuilds` - the instrument that
           * exists to catch a record built inside a blit - was blind to it. The site is REMOVED, not
           * guarded: the blit MARKS the want (which asks the slice to land the strip as well as fill
           * the cell) and draws this frame from the kernel, at the same pixels. */
          var dm = d || dw;
          if (dm && rec.rim && !rec.dispRimDead && (dm.rim || rec.dispRimReady)) s41DispWantCells(rec, dm, 1, i);
          rim = s41DispLateCell(rec, i, w, h, 1);
          if (!rim) { s41DispWantLateCell(rec, i, w, h, 1); rim = s41DispRimScratch(rec, i, w, h); }
          if (!s41DispLateWasHit) s41DispDirectRimCells += 1;
          rimSx = 0; rimCell = null; rimOne = true;
        }
      }
    } else {
      /* THE DIRECT PATH - HEAD's blit, unchanged in every number for a 1x sheet (cellBoard ==
       * cell, rootBoard == root) and for a display size this cache does not serve at all. */
      var k = s / s41TileBoardPx();
      var cb = rec.cellBoard || rec.cell, rb = rec.rootBoard || rec.root;
      src = rec.img; sw = rec.cell[0]; sh = rec.cell[1]; sx = i * sw;
      w = cb[0] * k; h = cb[1] * k;
      dx = x - rb[0] * k; dy = y - rb[1] * k; left = dx;
      rim = rec.rim; rimSx = sx; rimCell = rec.cell;
    }
    ctx.save();
    if (flip) { ctx.translate(pivot, 0); ctx.scale(-1, 1); ctx.translate(-pivot, 0); }
    ctx.drawImage(src, sx, 0, sw, sh, dx, dy, w, h);
    if (rim && !layersOff) {
      s41LavaRim(ctx, rim, rimSx, 0, rimCell, dx, dy, w, h, cell, bounceMul, flip, rimOne);
    }
    ctx.restore();
    s41RectScratch[0] = left; s41RectScratch[1] = dy; s41RectScratch[2] = w; s41RectScratch[3] = h;
    return s41RectScratch;
  }

  /** S43 · THE RIM BLIT. The twin of drawLavaBounce, and deliberately a separate function: the
   *  S38 one tiles a FILL and is gated by _qa-lavabounce's S37 assertions on the S38 sprites,
   *  which are not touched. Everything about the direction is identical — the same
   *  lavaBounceAt() proximity and direction, the same collapse onto the dominant axis, the same
   *  three bands, the same lavaBounceFlicker() multiplier — and the ONE difference is what is
   *  blitted: a sheet whose alpha is already zero everywhere but the outer 30 % of the sprite,
   *  and whose colour is already hue- and chroma-bounded. So the bands weight a rim.
   *  `__lavaBounceOff` and `__lavaFlickerOff` are honoured, so the gate's A/B still bites.
   *  Nothing here allocates.
   *
   *  S44 · THE BAND SIDE IS PICKED IN SCREEN SPACE BUT DRAWN INSIDE THE FLIP. `flip` is the
   *  caller's mirror (a LEFT-facing figure is the side skin under scale(-1,1)), and under it the
   *  pre-transform right third lands on the screen's LEFT. The rim IMAGE must mirror with the
   *  body - it is baked per cell - so the transform stays; what flips with it is the SELECTION:
   *  a horizontal band's sign is negated so the warm third lands on the lava-facing side on
   *  screen for every facing. Vertical bands are untouched (the mirror is x only). Before this a
   *  left-facing ghost wore its rim on the side away from the magma. */
  function s41LavaRim(ctx, rim, sx, sy, cellWH, dx, dy, w, h, cell, mul, flip, oneToOne) {
    if (lavaBounceOff || !rim || !cell) return;
    var lb = lavaBounceAt(cell[0], cell[1]);
    if (lb.s <= 0) return;
    var pax = planeAxes(cell[0], cell[1]);
    var vx = pax.ex[0] * lb.dx + pax.ey[0] * lb.dy;
    var vy = pax.ex[1] * lb.dx + pax.ey[1] * lb.dy;
    var horiz = Math.abs(vx) >= Math.abs(vy);
    var sgn = horiz ? (vx >= 0 ? 1 : -1) : (vy >= 0 ? 1 : -1);
    if (flip && horiz) sgn = -sgn;
    var n = LAVA_BOUNCE_BANDS.length;
    var ga = ctx.globalAlpha;
    for (var k = 0; k < n; k++) {
      var a = ga * S41_RIM_ALPHA * lavaBounceFlicker(play.clockMs) * lb.s *
              LAVA_BOUNCE_BANDS[k] * (mul === undefined ? 1 : mul);
      if (a <= 0.002) continue;
      var t0 = k / n, t1 = (k + 1) / n;
      var bx = dx, by = dy, bw = w, bh = h, ssx, ssy, ssw, ssh;
      if (oneToOne) {
        /* S45 ROUND 11 · THE BAND IS AN INTEGER SUB-RECT OF A RIM ALREADY AT THE DISPLAY SIZE.
         * `rim` here is the sheet's S43 bake resampled ONCE to (w, h) by s41DispKernel - from the
         * record when one is resident, from the kernel's own pad when not - so the band is a 1:1
         * INTEGER blit and Skia never filters it. That is what takes the per-band, per-sprite,
         * per-frame 3.3:1 shrink of round 10 back off the screen context (verify-r10 MAJOR 3), and
         * it is also what keeps the agreement law true over the rim: a fractional sub-rect of a
         * CANVAS and of the same strip exported as a PNG do not resample alike (kernel-probe term
         * B), and at integer 1:1 both are a copy. The band EDGES are rounded for the same reason;
         * the widest band edge moves by half a pixel and _qa-lavabounce holds the values. */
        var q0 = Math.round((horiz ? w : h) * t0), q1 = Math.round((horiz ? w : h) * t1);
        if (q1 <= q0) continue;
        if (horiz) { bw = q1 - q0; bx = sgn > 0 ? dx + w - q1 : dx + q0; }
        else { bh = q1 - q0; by = sgn > 0 ? dy + h - q1 : dy + q0; }
        ssx = sx + (bx - dx); ssy = sy + (by - dy); ssw = bw; ssh = bh;
      } else {
        if (horiz) { bx = sgn > 0 ? dx + w * (1 - t1) : dx + w * t0; bw = w / n; }
        else { by = sgn > 0 ? dy + h * (1 - t1) : dy + h * t0; bh = h / n; }
        ssx = sx + (bx - dx) / w * cellWH[0]; ssy = sy + (by - dy) / h * cellWH[1];
        ssw = bw / w * cellWH[0]; ssh = bh / h * cellWH[1];
      }
      /* S45 cand A (s41 twin): the band as a SOURCE SUB-RECT — no clip, no save/restore. */
      ctx.globalAlpha = a;
      ctx.drawImage(rim, ssx, ssy, ssw, ssh, bx, by, bw, bh);
    }
    ctx.globalAlpha = ga;
  }

  /** THE BLINK OVERLAY. The blink cell, clipped to the eyelid rect, over whatever frame is already
   *  down. Drawn inside the SAME transform as the base blit and anchored on the same root, so the
   *  lid lands on the eyes; the rect is padded (installer, BLINK_PAD_PX) because everything around
   *  the lid is body colour drawn over body colour and the padding is what absorbs the 1-2 px the
   *  head bobs between the setup pose and the frame underneath. */
  function s41BlinkOverlay(ctx, rec, n, x, y, s, flip, rect) {
    if (!rec || !rec.img || !rect) return;
    var i = ((n % rec.frames) + rec.frames) % rec.frames;
    var d = null;
    s41DispWantFrame = i;                 // r12: the cell a build should fill and prove is this one
    rec.dispWantFrame = i;                // r14: freeze the active frame onto records prewarmed ahead
    s41DispInBlit = true;
    try { d = s41Display(rec, s); } finally { s41DispInBlit = false; }   // r10 finding 8
    /* `rect` is the eyelid box in 1x BOARD cell px (the installer's blink_clip), so it scales by
     * whatever ratios this display size uses - cached or direct. Same pivot rule as s41Blit, and
     * since round 10 the same surface rule: the record when it is exactly the destination size,
     * the one-resample scratch otherwise, never a resampling blit. */
    var src, sx, sw, sh, w, h, dx, dy, rx, ry, pivot = x;
    var cw = s41DispBlitW(rec, s);
    var cacheable = cw > 0 && s41DispWants(rec, cw);
    if (cw > 0) {
      var gm = s41DispGeom(rec, cw);
      w = gm[0]; h = gm[1];
      dx = Math.round(x - gm[2]); dy = Math.round(y - gm[3]); rx = gm[4]; ry = gm[5];
      /* ROUND 13: a mask read, and the lid's own cell marked for the off-paint slice when it is not
       * resident yet - the same rule as the body blit above. */
      if (d && d.img && d.cellW === w && d.cellH === h && s41DispCellReady(d, i, 0)) { src = d.img; sx = i * w; }
      else if (cacheable) {
        if (d && d.img && d.cellW === w && d.cellH === h) s41DispWantCells(rec, d, 0, i);
        src = s41DispLateCell(rec, i, w, h, 0);
        if (!src) { s41DispWantLateCell(rec, i, w, h, 0); src = s41DispScratch(rec, i, w, h); }
        if (!s41DispLateWasHit) s41DispDirectCells += 1;
        sx = 0;
      }
      else { src = rec.img; sx = i * rec.cell[0]; }
      sw = cacheable ? w : rec.cell[0]; sh = cacheable ? h : rec.cell[1];
      if (flip) pivot = (dx + w + Math.round(x - w + gm[2])) / 2;
    } else {
      var k = s / s41TileBoardPx();
      var cb = rec.cellBoard || rec.cell, rb = rec.rootBoard || rec.root;
      src = rec.img; sw = rec.cell[0]; sh = rec.cell[1]; sx = i * sw;
      w = cb[0] * k; h = cb[1] * k;
      dx = x - rb[0] * k; dy = y - rb[1] * k; rx = k; ry = k;
    }
    ctx.save();
    if (flip) { ctx.translate(pivot, 0); ctx.scale(-1, 1); ctx.translate(-pivot, 0); }
    ctx.beginPath();
    ctx.rect(dx + rect[0] * rx, dy + rect[1] * ry, rect[2] * rx, rect[3] * ry);
    ctx.clip();
    ctx.drawImage(src, sx, 0, sw, sh, dx, dy, w, h);
    ctx.restore();
  }

  /** The s41 contact shadow. The rig guarantees nothing below the ground line (README §2: 0 rows
   *  on all 14 sheets), so the sprite's FOOT LINE IS THE ROOT — which is (x, y) exactly — and the
   *  S38 rule ("the ellipse's top edge sits on the foot line") collapses to `drop = ry`. No
   *  ART_FOOT_FRAC row, no tools/foot-lines.py. The ink and the radii are the thief's, which is
   *  the one shadow rule (S37 fix 3). */
  function s41Shadow(ctx, x, y, s, sizeFrac) {
    var f = sizeFrac === undefined ? 1 : sizeFrac;
    ctx.fillStyle = PLAYER_SHADOW_FILL;
    ctx.beginPath();
    ctx.ellipse(x, y + PLAYER_SHADOW_RY_CELLS * f * s,
                PLAYER_SHADOW_RX_CELLS * s * f, PLAYER_SHADOW_RY_CELLS * s * f, 0, 0, TAU);
    ctx.fill();
  }

  /** The idle loop, paced by the ENGINE (brief §2): track time = clock × frequency + phase. The
   *  rig knows no phase; t = 0 is its mean pose, which is the reduced-motion frame and the 13k pin
   *  frame — so reduced motion pins it there rather than freezing it wherever it was. */
  function s41IdleFrame(rec, hz, phaseRad) {
    if (!rec) return 0;
    if (prefersReducedMotionXL()) return 0;
    return CS41().loopFrame(rec, play.clockMs / 1000, hz, phaseRad);
  }

  /* ── S37 · THE LAVA BOUNCE ───────────────────────────────────────────────────────────────────
   *
   * docs/COHESION-S37-artotty.md, measured: THE MAP'S LIGHT LAW IS PROXIMITY, NOT DIRECTION.
   * Plate stone within ~5 px of a lava field reads a* +20.9 / b* +32.5 warmer than the same stone
   * far from it. The cast carried 12 % of that, with the WRONG SIGN (mean da* -3.1, db* +4.0):
   * a Blender sheet is lit once, in a room, and cannot know which side of THIS square the magma
   * is on. So the engine puts it back.
   *
   * WHAT IT IS. A warm copy of each walk sheet is baked once at load — the hit flash's own idiom,
   * `litSprite(img, colour, 1, 'source-atop')`, so it is an Image and not a canvas (exportSprite's
   * note: a canvas blitted onto the board's context changes its rasterisation and that is what 13k
   * caught in S28). At draw time it is blitted over the sprite just drawn, CLIPPED to the bands of
   * the box nearest the lava, at an alpha that falls off with distance. Three axis-aligned bands,
   * no mask canvas, no per-frame composite: 3 drawImage calls per actor.
   *
   * WHERE THE LAVA IS. `B.MAP.grid_rows` on the 40x22 LAVA grid — Tim's own painted cell types,
   * '0' is lava — which is exactly what js/boardxl.js's lava breath reads. Static, so the whole
   * per-square answer is computed once and memoised.
   *
   * ⚠ 13k. The strength and the direction are a pure function of the actor's SQUARE. No clock, no
   * random, no read of the seal — so a fake Buster and a real one on the same square get the same
   * three blits, which is the property 13k weighs byte for byte.
   *
   * LIMIT, STATED: the CLIP sheets get no warm copy. 4 warden clips + 4 thief clips + 64 ghost
   * clip sheets is four times the texture the walk sheets cost, and texture pressure on this page
   * is not free (the same S28 note). A clip is a one-shot; the bounce drops for its 0.5-2 s and
   * comes back, the way the hit flash is skipped until its own hot sheet is in. */
  var LAVA_BOUNCE_RGB = '#ff6a2a';      // artotty's family; the lava's own measured seam hue (19 deg) is #f6712c
  /* S37h - 0.85 -> 0.45, AND THE ALPHA WAS NEVER THE REAL LEVER. Tim's read of the S37g board was
   * that the ghosts and the WALKING warden came out bleached - "a pale gold-brown tube, not
   * obsidian" - against a cast composite that reads saturated. Bracketed on the real board at
   * 0.85 / 0.55 / 0.35 / 0.20 (output/cohesion-s37h-a*), the diagnosis was not the strength, it was
   * the SHAPE: see LAVA_BOUNCE_BANDS. Alpha only scaled a wash that covered the whole body.
   * Measured body b* LIFT against the 0.20 reference, on the drawn board:
   *     alpha        0.85    0.55    0.35    0.20  |  0.45 with the new bands
   *     ghost cyan   +7.4    +4.0    +1.7     0.0  |  +1.2
   *     warden       +6.8    +4.4    +2.7     0.0  |  +1.3
   * and the SIDE GRADIENT (near half minus far half) barely moved with alpha at all - cyan's x-axis
   * split went -19.2 -> -20.6 across that whole range, and on pink and white it SHRANK as alpha
   * rose, because the far band saturated too. 0.45 on the new bands is the highest setting that
   * keeps both lifts inside +2 (cyan +1.2, warden +1.3; at 0.65 cyan breaks it at +2.6). */
  var LAVA_BOUNCE_ALPHA = 0.45;         // S37h: was 0.85. The near band's peak, over the drawn sprite
  /* -- S38c item 4 . THE RIM FLICKER ----------------------------------------------------------
   * Tim, 2026-09-08: "Rim-flikker op lava-buren, 1-2 Hz, phase-locked op de lava-adem. Een regel
   * op de bounce-alpha."
   *
   * IT IS ONE LINE, AND THAT IS THE POINT. The bounce was STATIC per square: lavaBounceAt() is
   * memoised per cell and the warm ember copies are baked once at load. None of that changes.
   * The flicker is a multiplier applied to the ALPHA at blit time, so the memo stays a memo, the
   * ember Images stay Images, and nothing is re-baked per frame.
   *
   * PHASE-LOCKED TO THE LAVA'S OWN BREATH. js/boardxl.js breathes the magma on a 4200 ms period
   * (LAVA_BREATH_PERIOD_MS), so the character's warm side must be a HARMONIC of that number and
   * not a free-running rate, or the cast and the world would beat against each other on a cycle
   * neither of them owns. The harmonic is 6: 4200 / 6 = 700 ms = 1.4286 Hz, which sits in the
   * middle of Tim's 1-2 Hz band and completes exactly six crests per breath, one of them ON the
   * breath's own crest. Written as -cos for the slow term because the lava breath itself is
   * `0.5 - 0.5 cos`, which peaks at half a period; the slow term therefore peaks WITH the magma,
   * and the fast term is +cos so its crest at t = P/2 lands on that same peak.
   *
   * ZERO MEAN, so the shipped average is exactly the S37h alpha that was bracketed against
   * artotty's numbers: FAST_W + SLOW_W = 1 keeps |f| <= 1 and the mean of both cosines over a
   * period is 0. Depth 0.15 puts the alpha in [0.3825, 0.5175] -- +-0.0675 absolute on a 0.45
   * base, the "about +-0.07" the brief asks for.
   *
   * THE CLOCK IS play.clockMs, never the drift clock: the board's t WRAPS at 2600 ms
   * (MAP.pellet_render.drift_period_ms), and a 4200 ms term on a 2600 ms wrap has a jump in it --
   * the lava breath has exactly that discontinuity and this must not inherit it. play.clockMs is
   * monotonic, so both terms are seamless.
   *
   * 13k. A pure function of the clock and three constants. The gate's two traces -- fake Buster
   * and real -- run the same clock frame for frame, so the multiplier is identical in both and
   * cancels out of the byte comparison.
   *
   * prefers-reduced-motion: f = 0, i.e. the static mean, which is the pre-S38c picture exactly. */
  var LAVA_BOUNCE_FLICKER_DEPTH = 0.15;   // +-15 % of the bounce alpha; 0 restores S37h exactly
  /* THE SECOND SEAM, exactly the shape of lavaBounceOff above it: `__lavaFlickerOff(true)`
   * pins the multiplier at its mean so a gate can weigh the same actor with the flicker and
   * without it. Off by default, settable only through the export, read in one place. */
  var lavaFlickerOff = false;
  var LAVA_BOUNCE_FLICKER_HARMONIC = 6;   // 4200 / 6 = 700 ms = 1.4286 Hz, inside Tim's 1-2 Hz
  var LAVA_BOUNCE_FLICKER_FAST_W = 0.65;  // the 1.43 Hz rim shimmer
  var LAVA_BOUNCE_FLICKER_SLOW_W = 0.35;  // ... riding the magma's own 4200 ms swell. Sums to 1.
  var LAVA_BREATH_PERIOD_MS_XL = 4200;    // == js/boardxl.js LAVA_BREATH_PERIOD_MS. Kept here as a
                                          // named copy because boardxl does not export it and a
                                          // silent drift between the two would unlock the phase.

  /** The bounce-alpha multiplier at time t. Mean exactly 1; range [1-depth, 1+depth]. */
  function lavaBounceFlicker(t) {
    if (lavaFlickerOff || prefersReducedMotionXL()) return 1;
    var P = LAVA_BREATH_PERIOD_MS_XL;
    var fast = Math.cos(TAU * t * LAVA_BOUNCE_FLICKER_HARMONIC / P);
    var slow = -Math.cos(TAU * t / P);
    return 1 + LAVA_BOUNCE_FLICKER_DEPTH *
           (LAVA_BOUNCE_FLICKER_FAST_W * fast + LAVA_BOUNCE_FLICKER_SLOW_W * slow);
  }

  var LAVA_BOUNCE_REACH_CELLS = 2.2;    // movement squares; 0 beyond
  /* S37h - [1.0, 0.72, 0.42] -> [1.0, 0.45, 0.0]. THE FAR THIRD NOW GETS NOTHING, and this is the
   * fix the alpha bracket was looking for. The three bands tile [0,1/3], [1/3,2/3], [2/3,1] of the
   * sprite along the bounce axis, so together they cover ONE HUNDRED PER CENT OF THE BODY - the
   * old set washed even the shadow side at alpha x 0.42 and averaged alpha x 0.713 over the whole
   * silhouette. That is a body-wide tint with a mild gradient, which is exactly what a bleached
   * tube looks like; it was never a lava-facing half.
   * Zeroing the far band drops mean coverage 0.713 -> 0.483 and, measured on the board, GROWS the
   * side gradient on every subject at the same time as it cuts the lift:
   *     x-axis near-minus-far da* / db*      old bands @0.35      new bands @0.45
   *       warden                +16.5/+15.0          +16.9/+15.6
   *       ghost cyan            -28.4/-19.7          -29.5/-20.4
   *       ghost pink (y)        +15.6/+30.5          +16.0/+31.9
   *       ghost white (y)       +12.2/+17.3          +12.8/+18.2
   * The warden reads L p50 0.14 against the lane ring's 0.23 (dS -0.24, hue 358) instead of 0.22
   * and dS -0.06 at the old 0.85 - obsidian again rather than the stone's own chroma. The thief is
   * unaffected either way: PLAYER_LAVA_BOUNCE_MUL 0.40 on a low-s square, which is why he never
   * looked bleached and why his row is flat across the whole bracket. */
  var LAVA_BOUNCE_BANDS = [1.0, 0.45, 0.0];   // S37h: was [1.0, 0.72, 0.42]. The falloff ACROSS the sprite, nearest band first; the far third is ZERO on purpose
  var LAVA_BOUNCE_NORM = 3.2;           // how much accumulated near-lava weight counts as a full-strength bounce. Measured over all 1653 squares with the EDGE distance the weight runs 0 .. 6.77 (208 squares at exactly 0, p25 0.45, p50 1.62, p75 3.17, p90 4.43), so 3.2 puts the top quartile — the lanes that run along an open magma field — at full strength, and leaves the ruin side of the board with almost none
  /* The rope's own multiplier. Its warm copy is the LIVE sheet (see drawRope), which is already
   * 84 % of the way to the ember, so the same alpha would over-cook it — and gate 7a asks for >=
   * 100 units between the dead ink and the live ink at those same pixels, which this eats into. */
  var ROPE_LAVA_BOUNCE_MUL = 0.55;
  /* The THIEF's multiplier, and it is an art decision before it is a gate one. artotty's own
   * measurement is that the thief is the ONE cast member who already carries the lava (b* +40, his
   * shadow side goes orange-brown) — the fault was the ghosts at 17 % of the world's bounce and the
   * warden at none. A full-strength pass on top of a character who is already ember-coloured also
   * walks him INTO the board: gate 1a measured his contrast against the stone falling 2.68 -> 2.00,
   * i.e. onto the floor, because warm ink on a warm lane is the one place this pass can cost
   * legibility. 0.40 keeps him at ~2.5 and still turns his lava side. */
  var PLAYER_LAVA_BOUNCE_MUL = 0.40;
  /* THE TIK (S26 §5b, Tim: "the monsters are the tik — a tax, never a death; they FLY"). On a 'tik' /
   * 'runup-tik' dot event the next ghost in turn leaves its patrol line, dives at the player, STRIKES
   * and flies back. The meter already moved on the event (11a: the HUD is the event's own number);
   * the dive is the picture of the blow the tape dealt. It tracks the player's CURRENT position while
   * it flies and lands at TIK_DIVE_MS whatever the player does — it can never look dodgeable. Pure
   * function of play.clockMs and the player's position; indexed by nothing that pays. */
  /* S32 (Tim, later): not a dive — a CHASE. The nearest ghost by LANE distance sprints along the
   * lanes at TIK_RUN_CELLS_PER_S toward the player's current square (a breadth-first path, replanned
   * every square), strikes on contact (TIK_STRIKE_MS: squash + a warm ring), then walks on at its
   * normal pace. The meter already moved on the event; this is the picture of the blow. The money
   * cannot be saved by running: the sprint is four times the player's speed. */
  var TIK_RUN_CELLS_PER_S = 28.0;
  var TIK_STRIKE_MS = 180;
  /* S35 · D2 — THE STRIKE FLASH IS AN ANNULUS, NOT A DISC.
   * It used to be a FLAT filled arc at ra * (0.6 + 0.5 * squash) — wider than the ghost — drawn in
   * the 'strike' layer, which runs AFTER drawPlayer. So at the exact frame the blow lands the thief
   * was covered by an opaque-enough orange disc and his own recoil (ALIVE_HIT_SQUASH 0.20 plus the
   * whole `hit` clip) was invisible for the first ~180 ms — the one beat the player is watching
   * hardest (docs/MOTION-QC-S35.md §3 D2). It is now a radial-gradient RING: transparent at the
   * centre, peaking at ~0.80 of its radius, transparent at the edge, still drawn UNDER the striking
   * ghost. The radius expands and the alpha rises with the same `squash` envelope the ghost's own
   * impact uses, so the ring is the shockwave and the two characters are the picture. */
  var TIK_FLASH_RGB = '255,120,60';
  var TIK_FLASH_ALPHA = 0.55;
  /* S46 r2 (2026-11-13, Tim: "ghosts and warden the same rule as the thief") · WHERE THE STRIKE IS
   * DRAWN. The striking ghost sits on the player's logical point, and until S46 its box centre was
   * TIK_STRIKE_LIFT_CELLS 0.30 above it — 0.02 under the thief's own 0.320, so the blow covered his
   * body. S46 lifted the thief 1.18 squares (PLAYER_ART_LIFT_CELLS 0.320 -> 1.500, his shadow onto the
   * square), so the strike — the ghost body, its contact shadow's anchor and the shockwave ring — is
   * raised by the SAME amount and the blow lands on his body again, not on his shadow. Derived off the
   * thief's live lift, so a later re-lift of the thief carries the strike with it. Paint only. */
  var TIK_STRIKE_LIFT_CELLS = 0.30;                         // the ghost box over the pre-S46 anchor (unchanged)
  var TIK_STRIKE_GROUND_CELLS = PLAYER_ART_LIFT_CELLS - 0.320;  // the thief's S46 raise: 1.500 - 0.320 = 1.180
  /* THE LANE WALK. Each ghost is {col,row,dir,prog,step}; it walks the same walkability the player
   * has (B.isWalkable, no tunnel), at each square choosing among the open directions by a hash of
   * (GHOST_SEED, ghost, step) — never turning back unless the lane dead-ends. Pure function of the
   * walk so far and dt, so two runs of the same seed paint the same ghosts (13k). They spawn on the
   * first four lane squares found spiralling out from the board's centre. Over a lane a ghost hides
   * the dot under it — the gate's ink counts run with the layer hidden (__ghostsVisible). */
  var GHOST_DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  /* ── R4 · THE TURN-LEAN (docs/ALIVENESS-MARIO-PARTY.md §2) ──────────────────────────────────────
   * At a junction a ghost LEANS into the new heading and its eyes get there first. ENGINE ONLY: four
   * colours x twelve turn pairs of rendered blends buys nothing the read needs, and the read is
   * "lean + eyes toward the new direction".
   *   EYES LEAD — for the last GHOST_EYES_LEAD_MS of the segment BEFORE a turn the sprite is taken
   *     from the NEXT direction's sheet. The next direction is already deterministic (ghostPick on
   *     the square ahead, one step on), so ghostPeek computes it WITHOUT advancing the walker.
   *   BODY LEAN — for GHOST_LEAN_MS after the turn the sprite is rotated about its base toward the
   *     new heading (peak GHOST_LEAN_DEG, ease-out-back so it overshoots and settles) and stretched
   *     GHOST_LEAN_STRETCH along the new axis.
   * PRESENTATION ONLY: the phase is read out of g.prog (how far into its current square the ghost
   * is — at GHOST_SPEED_CELLS_PER_S that IS the time since the turn), and the only thing recorded on
   * the walker is g.pdir, the heading it came in on, which nothing that moves ever reads. Cell
   * timing, path and step count are untouched — _qa-ghost-trace.mjs replays 2000 steps and asserts
   * the (col,row,dir,prog) trace is identical with and without this. The chaser is skipped: the
   * sprint already has its own lean
   * (drawGhosts' tall-and-narrow), and doubling it reads as a wobble. */
  var GHOST_LEAN_MS = 250;              // 6 sheet frames at 24 fps
  var GHOST_EYES_LEAD_MS = 83;          // 2 sheet frames at 24 fps
  var GHOST_LEAN_DEG = 12;
  var GHOST_LEAN_STRETCH = 0.06;

  /* ── S35 · OPTION G — THE FOUR GHOSTS MUST NOT SHARE A WALK PHASE ────────────────────────────
   * `drawGhosts` used to compute the walk frame ONCE, outside its loop, so all four ghosts played
   * the same sheet frame on every paint (measured live in S35: ["walk#0","walk#0","walk#0","walk#0"],
   * a direct violation of docs/ALIVENESS-MARIO-PARTY.md §1 row 1, "no two in sync"). The frame is
   * now computed INSIDE the loop with a per-ghost constant offset — exactly the pattern the breath
   * already uses with `+ i * 1.7`. 7 frames on a 30-frame cycle spreads the four over 0/7/14/21;
   * it is a module constant, indexed by the ghost's own index and by nothing that pays. */
  var GHOST_PHASE_OFFSET_FRAMES = 3;    // S35: 7 -> 3, because the cycle is 12 frames now, not 30 —
                                        // 3 spreads the four ghosts over 0/3/6/9 of it.
  /* S38c: the ghosts' BREATH phase step, radians, in from S32 as the literal `i * 1.7`. Named here
   * because PLAYER_BREATH_PHASE and HUNTER_BREATH_PHASE are derived FROM it — the four ghosts sit
   * at 0 / 1.7 / 3.4 / 5.1 and the other two are placed in the gaps that leaves. Same value. */
  var GHOST_BREATH_PHASE_RAD = 1.7;

  /* ── S34 · R7 — THE GHOSTS' OWN RIG ──────────────────────────────────────────────────────────
   * Four keyed Blender clips per colour (tools/blender-clips-ghost.py, keyed ONCE on the shared
   * ghost body and rendered for all four colours), on the SAME 6-column / 128-box contract as the
   * walk sheet and in the SAME shared bbox, so a clip cutting in cannot move or resize the ghost:
   *
   *   taunt   30 f  a full 360° spin with a squash land and a wobbling settle. Cheeky, and it plays
   *                 OVER the walk — the walker keeps moving, only the sheet changes.
   *   sprint  12 f  the chase LOOP: leaning 28° forward, stretched 1.34, eyes wide and leading.
   *                 The only clip that does not open on the rest pose — it is a cycle, not a beat.
   *   strike  12 f  the dive-slam: 1.44/0.58 on impact, eyes squeezed shut, a bounce, then home.
   *   spook   24 f  the near-miss: EYES HUGE, a 0.55 hop backwards, a hard landing, a giggle wobble.
   *
   * ⚠ PAINT ONLY. Every frame index below is a delta of play.clockMs; the two timestamps the walker
   * writes (tauntAtMs / spookAtMs) come out of the step hash and the square the ghost stepped onto —
   * state _qa-ghost-trace.mjs already covers — and nothing reads them but drawGhosts. No wall clock,
   * no Math.random, and the tik's own timing (TIK_STRIKE_MS, the strike landing on contact) is
   * untouched.
   *
   * GHOST_STRIKE_CLIP_MS is longer than TIK_STRIKE_MS on purpose: the slam and the bounce (frames
   * 0..4) land inside the 180 ms the ghost stands on the player, and the recovery wobble plays over
   * the first squares it walks away on — a follow-through, not a freeze. */
  var GHOST_CLIPS = ['taunt', 'sprint', 'strike', 'spook'];
  /* ⚠ S35 — THIS TABLE IS A FALLBACK, NOT THE TRUTH. The four ghost clips are being re-rendered by
   * a second builder (strike 12 -> 24-36 and spook 24 -> 48 are what A2 asks for; see the hand-off
   * note in docs/MOTION-QC-S35.md §5), and a frame count that lives only here would mean an engine
   * edit every time a sheet lands. So each clip's manifest.json is fetched with the sheets and its
   * `frames` overwrites the value below BEFORE ghostClipsReady() goes true — the paint therefore
   * never sees the count change under it, and until the fetch lands (or on file://, where there is
   * no fetch) these numbers are what the shipped sheets have. */
  var GHOST_CLIP_FRAMES = { taunt: 30, sprint: 12, strike: 12, spook: 24 };
  var GHOST_CLIP_MANIFEST = function (c, clip) { return 'assets/ghost-clips/' + c + '/' + clip + '/manifest.json'; };
  var GHOST_SPRINT_LOOP_MS = 500;       // the sprint is a LOOP, so it needs a period rather than a span
  var GHOST_CLIP_SRC = function (c, clip, k) { return 'assets/ghost-clips/' + c + '/' + clip + '/small_' + k + '.png'; };
  var GHOST_TAUNT_MS = 1250;            // the taunt's whole beat; it plays GHOST_CLIP_FRAMES.taunt over it
  var GHOST_SPOOK_MS = 1000;            // 24 frames
  var GHOST_STRIKE_CLIP_MS = 500;       // 12 frames; TIK_STRIKE_MS (180) covers frames 0..4
  var GHOST_TAUNT_EVERY = 23;           // one square in 23, per ghost, off ghostHash(i, step)
  var GHOST_SPOOK_CELLS = 1;            // 'passes within one square of the player'
  var GHOST_SPOOK_COOLDOWN_MS = 5200;   // per ghost, so a ghost walking beside you does not spam it

  /* E1 FOR THE GHOSTS (docs/ALIVENESS-MARIO-PARTY.md §2: 'the same for the ghosts at junctions').
   * Anticipation into a turn and follow-through out of it, on top of the R4 lean, both read off
   * g.prog — at GHOST_SPEED_CELLS_PER_S, prog IS the time into the square, so there is no clock. */
  var GHOST_JUNCTION_MS = 120;
  var GHOST_JUNCTION_SQUASH = 0.12;     // 12 % wider / shorter as it arrives at the turn cell
  var GHOST_JUNCTION_STRETCH = 0.08;    // 8 % taller / narrower coming out of it

  /* ═════════════════════════════════════════════════════════════════════════
   * MOTION CONSTANTS — presentation, but not art. A sprite swap must not
   * change one of these.
   * ═════════════════════════════════════════════════════════════════════════ */

  var PLAYER_SPEED_CELLS_PER_S = 7.2;   // the movement grid is fine, so this is
                                        // about 3.4 painted corridors a second
  var MAX_FRAME_MS = 50;                // a tab that was hidden must not teleport

  /* THE BUSTER BEAT. Identical for a real one and a fake one — the constants
   * are not indexed by anything, which is the simplest possible proof that the
   * speed cannot vary with the outcome or with the win size. */
  /* HOW LONG THE WORLD HOLDS. The round fires a fake on 2% of dots, so a
   * 450-dot round is held about nine times for 620ms of approach plus 434ms of
   * withdrawal — roughly ten seconds of a ninety-second round. That is the
   * price of the scare being real, and it is the number to move if Tim wants
   * the game to breathe faster: HUNTER_STEP_MS shortens every Buster, real and
   * fake, at once, which is the only way it may ever be changed.
   *
   * ⚠ NOT ONE OF THESE IS INDEXED BY ANYTHING. No stake, no balance, no win
   * size, no streak, no clock, and above all not the sealed boolean (RG-C5, and
   * the hunter rule, in the same line). */
  var HUNTER_SPAWN_DIST = 11;           // how far out it appears, in SQUARES of
                                        // lane path — not in pixels, and not as
                                        // a direction: the hunter is on the board
  var HUNTER_STEP_MS = 62;              // one square. Constant speed, always.
  var HUNTER_WITHDRAW_CELLS = 7;        // how far a fake retreats before it is gone

  /* DERIVED, and derived rather than declared so that the walk and the beat can
   * never drift apart. The SHARED approach is every step but the last — it ends
   * on the square next to the player, which is where the boolean is read — and
   * the last step is the beat itself: forward onto the player for a real one,
   * back the way it came for a fake. 10 squares x 62ms = 620ms, which is the
   * exact dread the old ring-and-angle flight had. */
  var HUNTER_APPROACH_MS = (HUNTER_SPAWN_DIST - 1) * HUNTER_STEP_MS;    // 620
  var HUNTER_WITHDRAW_MS = HUNTER_WITHDRAW_CELLS * HUNTER_STEP_MS;      // 434

  /* ── SCRIPT B — TIM'S BUSTER-CHOREOGRAPHY RULING, 2026-08-27 ─────────────
   * Verbatim: "de nep buster moeten naar je toe lopen en stoppen maar ook dat
   * ze random ergens heen lopen en zeggen ooh nobody found zodat er meerdere
   * spanning punten zijn", and "ze mogen niet te onderscheiden zijn maar geen
   * skill base worden". THE DESIGN: a SECOND approach, open to a fake AND a
   * real alike (the orchestrator's own trap, which Tim accepted: if only fakes
   * wandered, wandering itself would be the tell) — spawn the same way, walk to
   * a SEARCH SQUARE that is neither the player's own square nor next to it,
   * hold there for a fixed beat, announce a FIXED line, THEN diverge: a fake
   * leaves the way script A's fake always has (withdraw); a real one turns and
   * runs the exact same adjacent-arrival beat script A ends on. The false
   * relief IS the point — a real one opening with "nobody here" is a BETTER
   * beat than script A, not a bug to close.
   *
   * ⚠ NOT ONE OF THESE IS INDEXED BY ANYTHING EITHER — same line as above.
   * SEARCH_SCRIPT_ONE_IN is the ONLY dial that changes how often script B
   * opens; it is a presentation constant in THIS layer, never the engine's own
   * fake rate (js/xlround.js, frozen, untouched by this ruling) — moving it
   * costs nothing on the RTP battery, because nothing here can move money. */
  var SEARCH_SCRIPT_ONE_IN = 4;         // about 1 Buster in 4 opens with script B
  /* HOW LONG THE SEARCH HOLDS. A "fixed beat", the same shape as the approach
   * and the withdrawal: a module constant, not a function of anything. Picked
   * small on purpose — see the world-hold budget arithmetic in the
   * BUILD-REPORT for this ruling: at SEARCH_SCRIPT_ONE_IN = 4, every extra
   * millisecond here costs 2.25ms of expected hold per round (nine fakes a
   * round, a quarter of them open with B), so 350ms adds well under a second
   * to the ~9.5s a round already spends held, not "roughly ten seconds"
   * becoming something else. */
  var HUNTER_SEARCH_MS = 350;
  /* THE FIXED LINE. RG-C5: one string constant, read nowhere but here and in
   * updateHunter()'s own assignment of it to play.banner — never built from a
   * template, never touched by the stake, the win size, the streak or the
   * clock. _qa-xl-play.mjs greps the served source for exactly this. */
  var NOBODY_HERE_TEXT = 'NOBODY HERE';

  /* ═════════════════════════════════════════════════════════════════════════
   * THE SPAWN
   *
   * characterpacman/route-xl-tim-57x29.json carries `spawn: {x:28,y:23}` with
   * Tim's note (2026-08-25): the centre column on the long horizontal corridor
   * below the solid middle block, a degree-2 straight corridor cell, and it
   * carries a dot.
   *
   * ⚠ js/boardxl-map.js was baked BEFORE that decision and still says
   * `spawn: null`. That file is byte-frozen for this piece of work, so the
   * coordinates are a module constant here and the baked value is preferred the
   * day it catches up. _qa-xl-play.mjs reads the route JSON itself and fails if
   * this constant and Tim's map ever disagree — so this cannot rot silently.
   * ═════════════════════════════════════════════════════════════════════════ */
  var SPAWN_COL = 28, SPAWN_ROW = 23;
  var SPAWN = (B.MAP.spawn && Number.isInteger(B.MAP.spawn.x))
    ? [B.MAP.spawn.x, B.MAP.spawn.y] : [SPAWN_COL, SPAWN_ROW];

  /* THE TUNNEL. Derived, never read from the map file: `tunnel_cells` in the
   * route JSON is in the 40x22 STONE space and anyone who reads that key gets
   * the wrong tunnel (SPEC-XL-ROUND section 0b). A tunnel row is a row whose
   * BOTH border cells are lanes, on the 57x29 movement grid — which is the
   * definition, and it lands on rows 13, 14 and 15. */
  var TUNNEL_ROWS = (function () {
    var out = Object.create(null);
    for (var j = 0; j < ROWS; j++) {
      if (B.laneAt(0, j) && B.laneAt(COLS - 1, j)) out[j] = true;
    }
    return out;
  })();

  var DIRS = {
    left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1],
  };

  /* THE ORDER THE HUNTER'S SEARCH EXPANDS IN — up, left, down, right, fixed.
   * A breadth-first search finds A shortest path; which one it finds depends on
   * the order it tried the neighbours in. Writing that order down here is what
   * turns "a shortest path" into "the same shortest path in every run of this
   * seed", which is the whole of section 6 of the gate. */
  var BFS_DIRS = [[0, -1], [-1, 0], [0, 1], [1, 0]];

  /* ═════════════════════════════════════════════════════════════════════════
   * STATE
   * ═════════════════════════════════════════════════════════════════════════ */

  var round = RD.makeState();

  var play = {
    col: SPAWN[0], row: SPAWN[1],
    dir: null,                          // the direction being walked, or null
    want: null,                         // the queued turn, taken at the next cell
    prog: 0,                            // 0..1 from (col,row) towards the next cell
    facing: PLAYER_FACING_AT_SPAWN,     // 'U'|'D'|'L'|'R' — the sheet drawn; kept when parked
    /* S35 · OPTION E — HOW FAR THE THIEF HAS WALKED, in squares, wrapped at WALK_CELLS_WRAP.
     * ENGINE state: it is advanced ONLY inside stepMovement(dtMs), i.e. only by update(), by exactly
     * the distance the walker consumed on that tick — never by the paint, and never from
     * col + row + prog, which runs BACKWARDS when the walker reverses. The walk-cycle phase is read
     * off it, so cadence scales with speed and a stopped walker freezes on its pose instead of
     * cycling on the spot. It pays for nothing and nothing that pays reads it. */
    walkCells: 0,

    eaten: new Uint8Array(COLS * ROWS), // 1 = this square's pellet is gone
    stalled: false,                     // the tape was late; hold at this square

    hunter: null,
    /* ⚠ `ropeNeighbourCell` (was `grabCell`, renamed 2026-08-27 — Tim's
     * rope-appendix ruling made the OLD name a lie). It is the appendix's
     * one lane neighbour, kept ONLY so drawRope()/the HUD/the gate can find
     * where the appendix is anchored — it is DISPLAY/DERIVATION DATA ONLY.
     * Nothing in this file may read it to decide whether to grab the rope;
     * that decision lives in exactly one place, onArrive(), and it is keyed
     * on `play.ropeCell` (the appendix itself), never on this. */
    ropeCell: null, ropeNeighbourCell: null,

    meterBps: 0n,                       // the meter, off the round's 'dot' event
    hudHold: null,                      // the frozen readout while a Buster closes
    tik: null,                          // the ghost chase: { ghost, atMs, strikeAtMs }
    wasMoving: false, moveEdgeMs: -1e9, // when the walker last started or stopped (draw-time beats)
    hitAtMs: -1e9,                      // when a tik last landed on the player
    celebrateAtMs: -1e9,                // when this round cashed out with no Buster (R3: the jump plays once)
    ghostsHidden: false,                // dev hook: the gate's INK counts (dots, rope) must not see the ambient layer
    ghosts: null,                       // the four lane walkers, built on first update
    tikCount: 0,                        // which ghost's turn it is
    preDotHud: null,                    // the readout as it was BEFORE this dot
    boardGen: 0,                        // bumped whenever the eaten mask is replaced
    banner: '',
    clockMs: 0,
    manual: false,                      // the harness owns the clock (gate only)
    tunnelWraps: 0,
    eatCalls: 0,                        // how many times eatDot was ASKED
    grabAsks: 0,                        // how many times grabRope was ASKED (onArrive only)
  };

  var needsPaint = null;                // the page hands us its painter at init

  /* ═════════════════════════════════════════════════════════════════════════
   * GEOMETRY
   * ═════════════════════════════════════════════════════════════════════════ */

  function cellPx(col, row) {
    var s = B.cellSize(col, row);
    return Math.min(s[0], s[1]);
  }

  /** The cell the player would step into, or null if there is a wall there.
   *  The tunnel wraps: on a tunnel row, stepping off one side arrives at the
   *  other. Everywhere else the board edge is a wall. */
  function nextCell(col, row, d) {
    var nc = col + d[0], nr = row + d[1];
    if (nr < 0 || nr >= ROWS) return null;
    var wrapped = false;
    if (nc < 0 || nc >= COLS) {
      if (!TUNNEL_ROWS[nr]) return null;
      nc = nc < 0 ? COLS - 1 : 0;
      wrapped = true;
    }
    if (!B.isWalkable(nc, nr)) return null;
    return [nc, nr, wrapped];
  }

  /* ── ⚠ THE APPENDIX — Tim's rope-appendix ruling, 2026-08-27 ────────────
   *
   * The rope's own rim cell (`play.ropeCell`, set on 'rope-drop') is not a
   * lane — B.isWalkable() says no, and it always will, because that answer
   * is the board's alone and the board is frozen for this piece of work. It
   * becomes a walkable DEAD-END APPENDIX off its one lane neighbour
   * (`play.ropeNeighbourCell`, from ropeNeighbourCellFor() — display/
   * derivation data only, see the field's own comment) the instant the meter reads
   * 1.00x, and closes again for nothing — a busted or cashed round drops
   * `play.ropeCell` back to null on the next commit, same as today.
   *
   * appendixOpen() is the ONE place that answers "is the path open right
   * now", and it asks RD.ropeIsLive() directly rather than keeping a second
   * opinion — the same discipline the rope's own drawing already follows
   * (hud().ropeLive). playerNextCell() is nextCell() plus that one
   * exception, and it is used ONLY by the player's own movement (canGo,
   * screenPos, stepMovement) — never by the hunter. The hunter's BFS
   * (bfsFromPlayer) calls nextCell() directly and always will: its
   * walkability stays on the ROUTE lanes only, appendix open or not, which
   * is what keeps a Buster from ever entering or spawning in it. */
  function appendixOpen() {
    return play.ropeCell !== null && RD.ropeIsLive(round);
  }

  function playerNextCell(col, row, d) {
    var n = nextCell(col, row, d);
    if (n) return n;
    if (!appendixOpen()) return null;
    var nc = col + d[0], nr = row + d[1];
    if (nc === play.ropeCell[0] && nr === play.ropeCell[1]) return [nc, nr, false];
    return null;
  }

  function canGo(d) { return d ? playerNextCell(play.col, play.row, d) !== null : false; }

  /** Where the circle actually is, in canvas pixels.
   *
   *  Between two ordinary squares this is a straight interpolation. Across the
   *  TUNNEL it is not: the two mouths are on opposite sides of the board, and
   *  interpolating between them would sweep the player across the whole plate.
   *  A wrap step is therefore drawn as walking OFF the edge, and the arrival at
   *  the far mouth is instantaneous — which is exactly what the tunnel does in
   *  every game that has one. */
  function screenPos() {
    var here = B.cellToScreen(play.col, play.row);
    if (!play.dir || play.prog <= 0) return here;
    var n = playerNextCell(play.col, play.row, play.dir);
    if (!n) return here;
    if (n[2]) {
      var s = cellPx(play.col, play.row);
      return [here[0] + play.dir[0] * s * play.prog, here[1] + play.dir[1] * s * play.prog];
    }
    var there = B.cellToScreen(n[0], n[1]);
    return [here[0] + (there[0] - here[0]) * play.prog, here[1] + (there[1] - here[1]) * play.prog];
  }

  /* ═════════════════════════════════════════════════════════════════════════
   * THE ROUND'S EVENTS
   *
   * The play layer subscribes ONCE and reacts. It never polls for a decision it
   * could have been told about, and it never makes one.
   * ═════════════════════════════════════════════════════════════════════════ */

  /* Which events change the PICTURE. A 'dot' does not — the frame loop is
   * already running and will draw it — but a commit, a rope, a relight or a
   * settle can arrive when nothing is animating, and the page has to be told
   * or the screen keeps the old frame. Listing them rather than repainting on
   * everything keeps a 466-dot repaint off the hot path. */
  var REPAINT_ON = {
    commit: 1, 'rope-drop': 1, whole: 1,
    relight: 1, buster: 1, cashout: 1, bust: 1, reset: 1,
  };

  /* SCOPED TO OUR STATE, AND DISPOSABLE.
   *
   * The round module's listener list is module-level, so before it took a state
   * argument this callback was handed every event of every state that existed
   * and filtered by hand. The hand filter is still here — it costs nothing and
   * it is the thing that would catch a scoping bug — but the subscription now
   * says which round it is about, and it hands back a disposer this layer can
   * call if it is ever torn down. A listener with no way off the list is a leak
   * that only shows up in the second thing you build. */
  var unsubscribeRound = RD.subscribe(function (s, evt) {
    if (s !== round) return;            // another state object; not ours
    switch (evt.type) {
      case 'commit':
        fxBreath();                     // r3a: paint only, snapshots the old round's last frame
        cn.commit++;                    // r4a cue
        resetWalker();
        play.eaten = new Uint8Array(COLS * ROWS);
        play.boardGen += 1;
        play.banner = '';
        play.meterBps = 0n;             // the meter starts on nothing
        break;

      case 'dot':
        /* THE METER, FROM THE EVENT THAT MOVED IT.
         *
         * `evt.rung` is not one scale: it is runupRung (0..40, where 40 IS
         * 1.00x) in the run-up and the ladder rung (0..2438, where 0 IS 1.00x)
         * in the game. A HUD bound to it reads 40 and then reads 1 on the dot
         * that makes the player whole — the meter appears to collapse at the
         * exact moment they stop being able to lose their stake.
         *
         * `evt.multiplierBps` is the same number in both phases, so this layer
         * takes that and nothing else. It is cross-checked against the round's
         * own readout every frame by _qa-xl-play.mjs, which is what stops the
         * two drifting apart silently. */
        play.meterBps = evt.multiplierBps;
        if (evt.verb && evt.verb.indexOf('tik') >= 0) onTik();
        break;

      case 'rope-drop':
        play.ropeCell = [evt.cell[0], evt.cell[1]];
        play.ropeNeighbourCell = ropeNeighbourCellFor(play.ropeCell);
        play.ropeDropAtMs = play.clockMs;   // the drop clip starts here (presentation clock, not wall time)
        cn.rope++;                          // r4a cue
        break;

      case 'whole':
        /* THE APPENDIX OPENS HERE. Tim's ruling: the rope's own rim cell — a
         * dead end off the lane neighbour, no dot on it — becomes walkable
         * the instant the meter reads 1.00x, and stepping onto it is the
         * deliberate cash-out (see onArrive()). There is nothing to DO on
         * this event: drawRope() reads the new state through hud().ropeLive
         * on the very next repaint (REPAINT_ON below), and the path itself
         * opens through appendixOpen(), which reads RD.ropeIsLive() live —
         * this layer keeps no second opinion about when the rope is live.
         *
         * The old code re-asked grabRope() here for a player already parked
         * on the grab square, because under the OLD design that square WAS
         * the cash-out and the answer had just changed under their feet. It
         * cannot happen any more: the appendix did not exist a frame ago, so
         * there is no square a player could already be standing on that just
         * became the cash-out. Nothing to re-ask. */
        break;

      case 'relight':
        /* Tim's ruling: the board lights up again and you KEEP your multiplier.
         * The rung belongs to the round and is not touched here — all this layer
         * owes the ruling is a board that visibly refills. */
        play.eaten = new Uint8Array(COLS * ROWS);
        play.boardGen += 1;
        fx.lightAt = play.clockMs;      // r3a: the refilled board re-lights in cell order
        break;

      case 'buster':
        onBuster(evt);
        break;

      case 'cashout':
        /* A rope cash-out or the cap. There is no Buster in either, so the
         * result can be shown immediately. */
        if (!play.hunter) {
          play.banner = round.outcome.cappedOut ? 'CAP · 5000.000x' : 'CASHED OUT';
          /* R3: the thief JUMPS. Only on this path — a bust always arrives with a Buster, and
           * there is nothing to celebrate then. Stamped off the round's own clock so the clip is
           * a pure function of play.clockMs, exactly like the hit clip. */
          play.celebrateAtMs = play.clockMs;
        }
        break;

      case 'bust':
        /* Deliberately silent. A bust always arrives WITH a Buster, and the
         * banner is the reveal — printing it here would put the answer on the
         * screen the instant the approach began, which is the exact tell this
         * file exists to close. resolveHunter() prints it. */
        break;

      default: break;
    }
    if (REPAINT_ON[evt.type] && needsPaint) needsPaint();
  }, round);

  /* ═════════════════════════════════════════════════════════════════════════
   * ⚠ THE HUNTER
   * ═════════════════════════════════════════════════════════════════════════ */

  /* ── THE LANE GRAPH, SEARCHED FROM THE PLAYER ─────────────────────────────
   *
   * Breadth-first over exactly the moves the player has — nextCell() is the
   * same function stepMovement() walks on, so the hunter cannot be given a
   * shortcut the player does not have, and it inherits the tunnel for free.
   * The search runs FROM the player, so `prev` points back towards them from
   * every square on the board and a path is read off by following it; and it
   * hands back the distance map, which is how the spawn ring is found.
   *
   * It costs one pass over 57x29 squares per Buster — about nine times in a
   * long round, while the world is held and nothing else is running. */
  function bfsFromPlayer(col, row) {
    var n = COLS * ROWS;
    var dist = new Int32Array(n), prev = new Int32Array(n), queue = new Int32Array(n);
    var i;
    for (i = 0; i < n; i++) { dist[i] = -1; prev[i] = -1; }
    var head = 0, tail = 0, start = row * COLS + col;
    dist[start] = 0; queue[tail++] = start;
    while (head < tail) {
      var cur = queue[head++];
      var c = cur % COLS, r = (cur - c) / COLS;
      for (var k = 0; k < BFS_DIRS.length; k++) {
        var step = nextCell(c, r, BFS_DIRS[k]);
        if (!step) continue;
        var idx = step[1] * COLS + step[0];
        if (dist[idx] >= 0) continue;   // first writer wins; BFS_DIRS is the tie-break
        dist[idx] = dist[cur] + 1;
        prev[idx] = cur;
        queue[tail++] = idx;
      }
    }
    return { dist: dist, prev: prev };
  }

  /* ── WHICH SQUARE IT COMES FROM, OUT OF PUBLIC DATA ───────────────────────
   *
   * `audit.serverSeedHashHex` is the COMMITMENT — published the moment the bet
   * is accepted, long before anything is revealed, and different in every round
   * because the server seed is. Folding it together with the dot number gives a
   * number that is: per round different (so the Buster on dot 33 no longer
   * arrives from the same side in every round anyone ever plays), per dot
   * different, free (it takes no draw off the tape, so it cannot desynchronise
   * the round), and — the load-bearing part — IDENTICAL FOR A FAKE AND A REAL,
   * because the seal is not one of its inputs and could not be.
   *
   * FNV-1a over the hex string, then over an OPTIONAL salt string, then over
   * the dot, then a final avalanche so that two neighbouring dots do not land
   * on two neighbouring squares.
   *
   * ⚠ `salt`, added for Tim's script-B ruling, 2026-08-27. `publicIndex(dot,
   * modulo)` with no third argument hashes EXACTLY what it always has — the
   * spawn ring's own draw is unchanged, byte for byte. The salt exists so a
   * SECOND, THIRD and FOURTH independent draw (which script; which search
   * square; the search square's own spawn ring) can be taken off the same
   * public commitment without reusing the first draw's coin. */
  function publicIndex(dot, modulo, salt) {
    var hex = (round.audit && round.audit.serverSeedHashHex)
      ? String(round.audit.serverSeedHashHex) : '';
    var h = 2166136261, i;
    for (i = 0; i < hex.length; i++) h = Math.imul(h ^ hex.charCodeAt(i), 16777619) >>> 0;
    if (salt) for (i = 0; i < salt.length; i++) h = Math.imul(h ^ salt.charCodeAt(i), 16777619) >>> 0;
    var k = dot | 0;
    for (i = 0; i < 4; i++) h = Math.imul(h ^ ((k >>> (i * 8)) & 255), 16777619) >>> 0;
    h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0;
    h ^= h >>> 13; h = Math.imul(h, 3266489917) >>> 0;
    h ^= h >>> 16;
    return (h >>> 0) % modulo;
  }

  /** A shortest path read off a BFS tree by following `prev` from `(fromCol,
   *  fromRow)` back to the tree's own root. Never revisits a node — `prev`
   *  always points to strictly smaller distance, so the walk can only shrink
   *  towards the root — which is what makes it safe to reuse for BOTH of
   *  script B's legs: the ring-search below (root = the leg's own
   *  destination) and the search-square-to-player leg (root = the player). */
  function pathFromPrev(bfs, fromCol, fromRow) {
    var path = [];
    for (var cur = fromRow * COLS + fromCol; cur >= 0; cur = bfs.prev[cur]) {
      var c = cur % COLS;
      path.push([c, (cur - c) / COLS]);
    }
    return path;
  }

  /**
   * The whole walk, decided in one place: which lane square it appears on, and
   * the squares it will cross to reach `(targetCol,targetRow)`.
   *
   * The ring is every lane square at a path-distance of EXACTLY
   * HUNTER_SPAWN_DIST — a distance in squares WALKED, not a radius in pixels,
   * so a spawn is never on the far side of a wall that takes forty steps to get
   * round, and never over lava or off the plate, because a square that is not a
   * lane is not in the graph at all. The ring is collected in row-major order
   * rather than in the order the search happened to find it, so the index means
   * the same thing however the search is written.
   *
   * THE FALLBACK. If no square is exactly that far — a player boxed into a
   * short dead end, which this board has none of but a re-authored map could —
   * the ring is taken at the greatest distance that IS reachable. Deterministic,
   * and it degrades the dread rather than the correctness.
   *
   * ⚠ GENERALISED for Tim's script-B ruling, 2026-08-27. It used to spawn
   * ONLY towards the player; script B needs the identical mechanism spawning
   * towards a SEARCH SQUARE instead, so the destination and a hash SALT are
   * now parameters — `hunterWalk(dot)`, called with neither, is BYTE-FOR-BYTE
   * the old function: `targetCol`/`targetRow` default to the player's own
   * square and `salt` defaults to nothing, which is exactly what
   * `publicIndex(dot, ring.length)` always hashed before this ruling existed.
   * Script A's own spawn is therefore untouched by this change, not merely
   * unaffected by it. */
  function hunterWalk(dot, targetCol, targetRow, salt) {
    var tc = targetCol === undefined ? play.col : targetCol;
    var tr = targetRow === undefined ? play.row : targetRow;
    var bfs = bfsFromPlayer(tc, tr), d = bfs.dist;
    var ring = [], maxD = 0, i, j, idx;
    for (j = 0; j < ROWS; j++) for (i = 0; i < COLS; i++) {
      idx = j * COLS + i;
      if (d[idx] < 0) continue;
      if (d[idx] > maxD) maxD = d[idx];
      if (d[idx] === HUNTER_SPAWN_DIST) ring.push(idx);
    }
    var fellBack = false;
    if (!ring.length && maxD > 0) {
      fellBack = true;
      for (j = 0; j < ROWS; j++) for (i = 0; i < COLS; i++) {
        idx = j * COLS + i;
        if (d[idx] === maxD) ring.push(idx);
      }
    }
    /* Nowhere to walk from at all. Not reachable on Tim's board — every lane
     * square has a neighbour — but a hunter with no path must still be a hunter
     * that does something rather than one that throws: it stands on the
     * target and the beat is immediate. */
    if (!ring.length) {
      return { path: [[tc, tr], [tc, tr]], fellBack: true, ringSize: 0 };
    }
    var pick = ring[publicIndex(dot, ring.length, salt)];
    var pc = pick % COLS, pr = (pick - pc) / COLS;
    var path = pathFromPrev(bfs, pc, pr);
    /* path[0] is the spawn and path[last] is the target, because `prev` points
     * home. */
    return { path: path, fellBack: fellBack, ringSize: ring.length };
  }

  /* ── WHICH SCRIPT, OUT OF THE SAME PUBLIC SOURCE AS THE SPAWN ────────────
   * Tim's ruling: about 1 Buster in SEARCH_SCRIPT_ONE_IN opens with script B.
   * Derived from `audit.serverSeedHashHex` + the dot, exactly like the spawn
   * ring — never `evt.fake`, never anything sealed, so the choice is
   * byte-identical for a fake and a real BECAUSE THE SEAL IS NOT ONE OF ITS
   * INPUTS, the same load-bearing property the spawn ring already has. A
   * distinct salt ('script') keeps this draw from reusing the exact coin the
   * spawn ring and the search square each draw their own from. */
  function pickScript(dot) {
    return publicIndex(dot, SEARCH_SCRIPT_ONE_IN, 'script') === 0;
  }

  /* ── THE SEARCH SQUARE, SCRIPT B'S FIRST DESTINATION ──────────────────────
   * Picked from the SAME lane graph the hunter already walks
   * (`bfsFromPlayer`, BFS rooted at the player), restricted to squares that
   * are neither the player's own square (distance 0) nor next to it
   * (distance 1) — distance >= 2. That restriction ALSO structurally excludes
   * the rope's appendix cell without a special case: `nextCell()` ->
   * `B.isWalkable()` says no for that cell unconditionally (see
   * appendixOpen()'s own comment), so it can never earn a distance at all and
   * never enters `bfs.dist`, exactly like the hunter's spawn ring already
   * cannot land on it. Indexed with its own salt, so it does not reuse the
   * spawn ring's coin. */
  function pickSearchCell(dot, bfsPlayer) {
    var d = bfsPlayer.dist, cand = [], i, j, idx;
    for (j = 0; j < ROWS; j++) for (i = 0; i < COLS; i++) {
      idx = j * COLS + i;
      if (d[idx] >= 2) cand.push(idx);
    }
    if (!cand.length) return null;      // structurally impossible on this board
    var pick = cand[publicIndex(dot, cand.length, 'search')];
    var c = pick % COLS;
    return [c, (pick - c) / COLS];
  }

  /**
   * ⚠ THE ONE PLACE THE WHOLE WALK — BOTH SCRIPTS — IS DECIDED, out of public
   * data only: the dot, where the player is standing, the board, and the
   * round's published commitment hash. Never `evt.fake`.
   *
   * `forceScript` exists ONLY for _qa-xl-play.mjs — a harness affordance, the
   * same shape as `__forceBuster`'s own `fake` parameter already is. The real
   * event path (`case 'buster': onBuster(evt)`) never sets it, so a real round
   * always reaches here through the honest `pickScript(dot)` draw.
   */
  function buildWalk(dot, forceScript) {
    var wantsB = forceScript ? forceScript === 'B' : pickScript(dot);
    if (wantsB) {
      var bfsPlayer = bfsFromPlayer(play.col, play.row);
      var ss = pickSearchCell(dot, bfsPlayer);
      if (ss) {
        var leg1 = hunterWalk(dot, ss[0], ss[1], 'searchring');
        var leg2 = pathFromPrev(bfsPlayer, ss[0], ss[1]);
        var app1 = leg1.path.length - 1;              // walks ALL the way onto SS
        var app2 = Math.max(0, leg2.length - 2);       // stops ADJACENT to the player
        return {
          script: 'B',
          path: leg1.path, approachSteps: app1, approachMs: app1 * HUNTER_STEP_MS,
          withdrawSteps: Math.min(HUNTER_WITHDRAW_CELLS, app1),
          fellBack: leg1.fellBack, ringSize: leg1.ringSize,
          searchCell: ss,
          path2: leg2, approachSteps2: app2, approachMs2: app2 * HUNTER_STEP_MS,
        };
      }
      /* No square at all sits two-or-more steps from the player — not
       * reachable on Tim's board, but a hunter with nowhere to search must
       * still degrade to script A rather than throw, same discipline as
       * hunterWalk's own ring fallback. */
    }
    var walk = hunterWalk(dot);
    /* EVERY STEP BUT THE LAST is the shared approach; the last one is the
     * beat. A path of length 2 (a spawn adjacent to the player, or the
     * degenerate case above) is all beat and no approach, which is correct
     * rather than special-cased. */
    var approachSteps = Math.max(0, walk.path.length - 2);
    return {
      script: 'A',
      path: walk.path, approachSteps: approachSteps, approachMs: approachSteps * HUNTER_STEP_MS,
      withdrawSteps: Math.min(HUNTER_WITHDRAW_CELLS, approachSteps),
      fellBack: walk.fellBack, ringSize: walk.ringSize,
      searchCell: null, path2: null, approachSteps2: 0, approachMs2: 0,
    };
  }

  /** The two squares the hunter is between right now, and how far along it is.
   *  Everything drawn comes through here, so "it is on a lane" and "it is on
   *  the pixels between two ADJACENT lane squares" are one statement and not
   *  two — there is no expression in this file that can put it anywhere else.
   *
   *  ⚠ Script B, 2026-08-27: which PATH and which "n" apply now depends on the
   *  stage. 'approach'/'search'/'withdraw' always walk leg 1 (`h.path`,
   *  `h.approachSteps` — spawn to the search square, or spawn to the player
   *  for script A, unchanged). 'approach2' (script B only) and 'lunge' walk
   *  leg 2 (`h.path2`, `h.approachSteps2` — the search square to the player)
   *  for a script-B hunter, and the ORIGINAL leg for a script-A one, because
   *  script A never built a leg 2 at all (`h.path2` is null). 'caught' mirrors
   *  whichever leg 'lunge' just finished on. */
  function hunterSegment(h) {
    var a, b, k, i, path, n;
    /* ⚠ KEPT AS ITS OWN STATEMENT, on its own line, unmerged with the var
     * declarations above — this is the fasthunter control's own anchor
     * (breaks 6a/6e), and a control whose anchor moves injects nothing and
     * reports a false green. */
    var step = HUNTER_STEP_MS;
    var onLeg2 = h.script === 'B' && (h.stage === 'approach2' || h.stage === 'lunge' || h.stage === 'caught');
    path = onLeg2 ? h.path2 : h.path;
    n = onLeg2 ? h.approachSteps2 : h.approachSteps;
    if (h.stage === 'approach' || h.stage === 'approach2') {
      k = h.t / step;
      i = Math.floor(k);
      if (i >= n) { a = path[n]; b = null; k = 0; } else { a = path[i]; b = path[i + 1]; k -= i; }
    } else if (h.stage === 'search') {
      a = path[n]; b = null; k = 0;      // holding at the search square
    } else if (h.stage === 'lunge') {
      a = path[n]; b = path[n + 1]; k = Math.min(1, h.t / step);
    } else if (h.stage === 'withdraw') {
      k = h.t / step;
      i = Math.floor(k);
      if (i >= h.withdrawSteps) { a = path[n - h.withdrawSteps]; b = null; k = 0; }
      else { a = path[n - i]; b = path[n - i - 1]; k -= i; }
    } else {
      a = path[n + 1]; b = null; k = 0;   // caught: it is on you
    }
    if (!b) return { a: a, b: null, p: 0, d: [0, 0], wrapped: false };
    /* THE TUNNEL STEP, recognised by its size. Two squares one apart are
     * neighbours; two squares 56 columns apart are the two mouths of the
     * tunnel, and that step goes OFF the edge, not across the plate. */
    var dx = b[0] - a[0], dy = b[1] - a[1];
    if (dx > 1) return { a: a, b: b, p: k, d: [-1, 0], wrapped: true };
    if (dx < -1) return { a: a, b: b, p: k, d: [1, 0], wrapped: true };
    return { a: a, b: b, p: k, d: [dx, dy], wrapped: false };
  }

  /**
   * A Buster was emitted. Real or fake, this function does the same thing —
   * and it can, because everything it needs is in the parts of the event that
   * are the same for both: the dot number, where the player is standing, the
   * board, and the round's published commitment hash.
   *
   * The walk is decided in SQUARES, not in pixels. That is what makes two runs
   * off the same seed produce byte-identical hunter paths: the square is a
   * decision the round already made (this is the dot it fired on), while the
   * sub-pixel position depends on how the frames happened to land.
   *
   * ⚠ Script B, 2026-08-27: buildWalk() is the ONE place that decides which
   * script, which square and which paths — this function only takes what it
   * hands back and adds the ONE thing buildWalk() must never see: the sealed
   * boolean, assigned exactly once, here. */
  function onBuster(evt) {
    /* The world stops here. Snapping the player to the centre of the square is
     * part of it: the Buster catches you ON a square, and it also makes the
     * walk's destination and the player's drawn position the same point. */
    play.prog = 0;
    play.stalled = false;
    play.hudHold = play.preDotHud || readout();   // the meter freezes — see above

    var w = buildWalk(evt.dot, evt.forceScript);

    play.hunter = {
      dot: evt.dot,
      target: [play.col, play.row],
      script: w.script,
      path: w.path,
      approachSteps: w.approachSteps,
      approachMs: w.approachMs,
      withdrawSteps: w.withdrawSteps,
      fellBack: w.fellBack,
      ringSize: w.ringSize,
      searchCell: w.searchCell,
      path2: w.path2,
      approachSteps2: w.approachSteps2,
      approachMs2: w.approachMs2,
      stage: 'approach',
      t: 0,

      /* ⚠ THE SEALED BOOLEAN. Written here, read in resolveHunter() and
       * NOWHERE ELSE IN THIS FILE. The gate greps for the identifier and fails
       * if it appears in a third place.
       *
       * ⚠ AUDIT FINDING 5, STILL OPEN, NOW WIDER (2026-08-27, verotty round 1
       * — noted, not fixed; Tim paused finding 5, this is context for whoever
       * un-pauses it). The finding was: __play() hands out
       * play.hunter.__sealedFake before contact, a raw boolean sitting on an
       * exported object for the whole approach — 620ms/39 frames on script A.
       * Script B's shared hold (leg 1 + the search) is LONGER, so the SAME
       * raw field now sits exposed for up to approachMs(leg1) + HUNTER_SEARCH_MS
       * = 682 + 350 = 1032ms/~65 frames before resolveHunter() ever reads it —
       * no new exposure mechanism, just a longer window on the existing one.
       * Whoever builds the runtime-seal fix for finding 5 must cover this
       * window too, not only script A's 620ms one. */
      __sealedFake: !!evt.fake,
      __revealReads: 0,
      __revealedAtMs: -1,
    };
  }

  /** THE ONE PLACE THE BOOLEAN IS READ, and it cannot be called before the
   *  last frame of the shared walk that led here.
   *
   *  Script A: called when the shared approach ends, standing on the square
   *  NEXT TO YOU. Script B: called when the fixed search-hold at the search
   *  square ends — the TURN. Both endings are decided by a timer alone, never
   *  by position, so the frame this runs on is still drawn at identical
   *  pixels either way — the picture only parts on the frame AFTER it, which
   *  is also the first frame `h.stage` itself differs, so a coincidental
   *  pixel match on that next frame (two corridors sharing one mouth) still
   *  cannot make the comparison in _qa-xl-play.mjs section 6/13 read "same":
   *  the compared tuple carries the stage name, and 'withdraw' is never
   *  'lunge' or 'approach2'. A real one moves on towards you (script A: the
   *  last step, onto your square; script B: leg 2, ending adjacent to you,
   *  then that same last step); a fake one turns back the way it came. */
  function resolveHunter(h) {
    h.__revealReads += 1;
    h.__revealedAtMs = h.t;
    var wasFake = h.__sealedFake === true;
    h.__sealedFake = 'read';
    play.hudHold = null;                // the world starts again, for both
    h.t = 0;
    if (h.script === 'B') {
      h.stage = wasFake ? 'withdraw' : 'approach2';
    } else {
      h.stage = wasFake ? 'withdraw' : 'lunge';
    }
    if (h.stage === 'lunge') aimLunge(h);
  }

  /** S32: the lunge lands on the square the PLAYER IS ON when it starts, not on the square it
   *  stood on when the Buster fired — the walker may have moved during the pause. The last cell
   *  of the leg being lunged is rewritten; 'caught' reads the same cell. A parked player (every
   *  gate) leaves it unchanged, so a fake and a real stay byte-identical (13k). */
  function aimLunge(h) {
    var onLeg2 = h.script === 'B';
    var path = onLeg2 ? h.path2 : h.path;
    var n = onLeg2 ? h.approachSteps2 : h.approachSteps;
    if (path && path.length > n + 1) path[n + 1] = [play.col, play.row];
  }

  /** Where the hunter is, in canvas pixels. Interpolated along the segment it
   *  is walking, centre to centre, exactly as the player is — recomputed from
   *  the grid every frame so a resize cannot strand it in stale pixels. */
  function hunterPos(h) {
    var g = hunterSegment(h);
    var here = B.cellToScreen(g.a[0], g.a[1]);
    if (!g.b) return here;
    var s = cellPx(g.a[0], g.a[1]);
    /* Across the tunnel it walks OFF the edge and arrives at the far mouth
     * instantly — interpolating between the two mouths would sweep it across
     * the whole plate, over every wall on the way. Same rule as screenPos(). */
    if (g.wrapped) return [here[0] + g.d[0] * s * g.p, here[1] + g.d[1] * s * g.p];
    var there = B.cellToScreen(g.b[0], g.b[1]);
    return [here[0] + (there[0] - here[0]) * g.p, here[1] + (there[1] - here[1]) * g.p];
  }

  function updateHunter(dtMs) {
    var h = play.hunter;
    if (!h) return;
    h.t += dtMs;
    if (h.stage === 'approach') {
      if (h.t >= h.approachMs) {
        h.t = h.approachMs;
        if (h.script === 'B') {
          /* Leg 1 is done — it is standing ON the search square. Hold, and
           * announce the fixed line, for BOTH a fake and a real: nothing here
           * has read the sealed boolean yet. */
          h.stage = 'search'; h.t = 0;
          play.banner = NOBODY_HERE_TEXT;
        } else {
          resolveHunter(h);
        }
      }
    } else if (h.stage === 'search') {
      if (h.t >= HUNTER_SEARCH_MS) { h.t = HUNTER_SEARCH_MS; resolveHunter(h); }
    } else if (h.stage === 'approach2') {
      /* Leg 2, script B real only: walks to the square NEXT TO YOU, exactly
       * as script A's own approach does — no second read of the boolean, it
       * was already resolved 'real' the moment this stage was entered. */
      if (h.t >= h.approachMs2) { h.t = h.approachMs2; h.stage = 'lunge'; h.t = 0; aimLunge(h); }
    } else if (h.stage === 'lunge') {
      /* Contact. The banner is printed HERE rather than at the reveal, so the
       * word lands on the frame the hunter lands on — and it needs no second
       * look at the boolean, because only a real one is ever in this stage. */
      if (h.t >= HUNTER_STEP_MS) { h.stage = 'caught'; h.t = 0; play.banner = 'THE BUSTER GOT YOU'; }
    } else if (h.stage === 'withdraw') {
      if (h.t >= h.withdrawSteps * HUNTER_STEP_MS) {
        play.hunter = null;
        /* SCRIPT B'S FALSE RELIEF DOES NOT OUTLIVE THE HUNTER, 2026-08-27
         * (verotty round 1, MINOR). play.banner was set to NOBODY_HERE_TEXT
         * when the search hold began (script B only) and, before this fix,
         * nothing ever cleared it again after a FAKE withdrew — the caption
         * sat on screen for the rest of the round (boardxl.html renders
         * P.banner() unconditionally). Torn down HERE, the instant the
         * withdrawing hunter is gone, rather than on the next 'dot' event:
         * a dot can be many frames away, or may not come again at all before
         * settle/relight near the end of a board, so tying the teardown to
         * the Buster's OWN lifecycle is the bounded, honest choice — the
         * same discipline 'THE BUSTER GOT YOU' already uses (set inside
         * this same function, at the stage transition that earns it, never
         * on some later unrelated event). The guard against clobbering a
         * banner set by something else in the meantime is deliberate: this
         * only clears ITS OWN caption. */
        if (play.banner === NOBODY_HERE_TEXT) play.banner = '';
      }
    }
    /* 'caught' has no end: the round is over and it stays on you until the next
     * bet clears it. */
  }

  /* ═════════════════════════════════════════════════════════════════════════
   * EATING
   * ═════════════════════════════════════════════════════════════════════════ */

  /**
   * Consume whatever is on the square the player is standing on.
   *
   * Returns false only for a STALL — the tape has not caught up, nothing was
   * consumed and no counter moved. The caller must then hold the player exactly
   * where it is and try again next frame: a dot half-eaten because a digest was
   * late would be a dot the player paid for and did not get, and a dot marked
   * eaten here that the round refused would be a dot that vanished for free.
   * The square is therefore marked ONLY AFTER the round has accepted it.
   */
  function consumeHere() {
    var idx = play.row * COLS + play.col;
    var g = B.pelletAt(play.col, play.row);

    if (play.eaten[idx] || (g !== 'o' && g !== 'O')) { play.stalled = false; return true; }

    if (g === 'O') {
      /* A power pellet is NOT a rung: it does not move the ladder and it does
       * not consume a dot (SPEC-XL-ROUND section 0c). It cannot stall, because
       * it draws nothing from the tape. */
      RD.eatPowerPellet(round);
      play.eaten[idx] = 1; cn.power++;   // r4a cue
      fx.pick[idx] = play.clockMs; fx.flare = [play.col, play.row, play.clockMs];   // r3a, paint only
      play.stalled = false;
      return true;
    }

    play.eatCalls += 1;
    /* THE READOUT AS IT WAS BEFORE THIS DOT, and why it is taken here.
     *
     * A real Buster is emitted from inside eatDot BEFORE that dot climbs (it
     * never climbs — you are dead), while a fake one is emitted AFTER. Freezing
     * the meter at "now" would therefore show a fake's climb and not a real
     * one's, and "the meter did not tick" would become the tell. Both are
     * frozen at the value the meter had before the dot instead, so the two are
     * the same picture. */
    play.preDotHud = readout();
    /* WHICH BOARD THIS DOT BELONGS TO.
     *
     * The dot that empties the board is also the dot that RELIGHTS it, and the
     * relight arrives as an event from inside this very call. Marking the square
     * eaten afterwards would mark it on the NEW board — and every relit board
     * would open one square short, permanently, with no way to eat that dot
     * again. (Measured: 469 of 470 lit after the first relight, at [31,22].)
     * So the mark is only laid down if the board it was aimed at is still the
     * board in front of us. */
    var gen = play.boardGen;
    var verb = RD.eatDot(round);
    play.preDotHud = null;
    if (verb === 'stall') {
      play.stalled = true;
      RD.pumpTapes(round);              // ask the tape to catch up; retry next frame
      return false;
    }
    play.stalled = false;
    if (verb === 'ignored') return true; // the round is not running; nothing to eat
    cn.dot++;                            // r4a: fake and real Buster dot alike
    if (play.boardGen === gen) { play.eaten[idx] = 1; fx.pick[idx] = play.clockMs; }   // r3a: pickup stamp, paint only
    return true;
  }

  /** Everything that happens because the player ARRIVED on a square.
   *
   *  ⚠ Tim's rope-appendix ruling. Arrival on the LANE neighbour (the old
   *  `play.grabCell`, now `play.ropeNeighbourCell` — display data only, see
   *  its own comment) does nothing any more — it is an ordinary lane square
   *  now, dot and all, and walking past it must not settle the round (the
   *  `grabonpass` control restores the old check here and turns the
   *  ride-through assertion red). Arrival on the APPENDIX itself
   *  (`play.ropeCell`) is the deliberate cash-out, and it can only happen at
   *  all because playerNextCell() only ever lets the player step there
   *  while appendixOpen() is true — so this call is never refused in
   *  practice; it is written as a plain call rather than a guarded one
   *  because the guard already happened one step earlier, at the wall.
   *
   *  `play.grabAsks` counts every time this call is REACHED, incremented
   *  immediately before it — same shape as `play.eatCalls` counting every
   *  `RD.eatDot()` ask. It is what makes "grabRope is never called by
   *  movement" (12a, 12d) a claim about the CALL, not about `R.grabRope`'s
   *  own writable-ness: `window.SwoobahXLRound` is frozen (js/xlround.js),
   *  so a page-side monkey-patch of `R.grabRope` is INERT in sloppy mode
   *  (the same silent-no-op the privacy test in section 11 measures) and a
   *  spy built on one is a dead instrument that can never fail. */
  function onArrive() {
    if (play.ropeCell && play.col === play.ropeCell[0] && play.row === play.ropeCell[1]) {
      play.grabAsks += 1;
      RD.grabRope(round);
    }
  }

  /* ═════════════════════════════════════════════════════════════════════════
   * THE STEP
   * ═════════════════════════════════════════════════════════════════════════ */

  function roundRunning() {
    return round.phase.kind === 'runup' || round.phase.kind === 'game';
  }

  function stepMovement(dtMs) {
    /* S32 (Tim: "als de warden komt kan ik niet lopen, fix dat"): the WALKER moves while a Buster
     * closes, the ROUND does not. No dot is eaten and no rope is asked for until the Buster has
     * resolved — so nothing that pays can be reached by running during the pause (the S28 hazard:
     * moving during the hunter pause towards the appendix would make the outcome skill-based). The
     * Buster lunges at the square the player is on when it strikes (updateHunter). */
    var held = !!play.hunter;
    if (!roundRunning()) return;

    /* A stall is retried before anything moves. */
    if (play.stalled && !held) {
      if (!consumeHere()) return;
      onArrive();
      if (play.hunter) return;
    }

    var budget = PLAYER_SPEED_CELLS_PER_S * (dtMs / 1000);
    var guard = 0;
    while (budget > 0 && guard++ < 4096) {
      if (!play.dir) {
        if (canGo(play.want)) { play.dir = play.want; play.prog = 0; }
        else return;                    // standing still against a wall
      }
      var need = 1 - play.prog;
      /* S35 OPTION E: the walk-cycle odometer. Incremented by exactly the distance consumed, in the
       * two places distance IS consumed, so it is the walker's own travel and not a derivation of
       * its position (col + row + prog reverses when the walker turns back). Wrapped to keep float
       * precision; WALK_CELLS_WRAP is a whole number of cycles so the phase never jumps. */
      if (budget < need) { play.prog += budget; play.walkCells = (play.walkCells + budget) % WALK_CELLS_WRAP; return; }
      budget -= need; play.walkCells = (play.walkCells + need) % WALK_CELLS_WRAP;

      var n = playerNextCell(play.col, play.row, play.dir);
      if (!n) { play.dir = null; play.prog = 0; return; }
      play.col = n[0]; play.row = n[1]; play.prog = 0;
      if (n[2]) play.tunnelWraps += 1;

      if (!held) {
        if (!consumeHere()) return;     // stalled: hold on this square
        onArrive();
        if (play.hunter) return;        // a Buster fired on that dot
        if (!roundRunning()) { play.dir = null; return; }
      }

      if (play.want && play.want !== play.dir && canGo(play.want)) play.dir = play.want;
      if (!canGo(play.dir)) { play.dir = null; play.prog = 0; return; }
    }
  }

  /** One tick of the whole play layer. The rAF loop calls this; so does the
   *  gate, with a fixed dt, which is what makes a frame-by-frame comparison of
   *  two runs meaningful. */
  function update(dtMs) {
    if (!(dtMs > 0)) return;
    if (dtMs > MAX_FRAME_MS) dtMs = MAX_FRAME_MS;
    play.clockMs += dtMs;
    updateHunter(dtMs);
    stepMovement(dtMs);
    updateGhosts(dtMs);
    var movingNow = !!play.dir && roundRunning();
    if (movingNow !== play.wasMoving) { play.wasMoving = movingNow; play.moveEdgeMs = play.clockMs; }
    impAfterUpdate();                     // r4a: paint/camera/cues only, after every logic write of this frame (4 cues rise inline, see cn)
  }

  /** True while something on this layer is moving. The page's frame loop asks
   *  this and STOPS when the answer is no — a board that repaints forever for
   *  nothing is a board that eats a laptop. */
  function animating() {
    if (play.manual) return false;      // the harness owns the clock and the paint
    /* A CAUGHT hunter is STATIC — it sits on the player until the next bet — so
     * it must not keep the frame loop alive. Only an approach and a withdrawal
     * are moving pictures. */
    if (play.hunter && play.hunter.stage !== 'caught') return true;
    if (play.tik) return true;          // a ghost is chasing: the blow has to land (S32)
    if (play.ghosts && roundRunning()) return true;   // the ghosts walk while the round runs (S32)
    /* R3: the cash-out jump plays AFTER the round has stopped running, so the loop has to be held
     * open for exactly the clip's length or the thief would freeze on its first frame. Bounded by
     * CLIP_MS off the same clock the clip is read from, so it closes itself. */
    var cheer = play.clockMs - play.celebrateAtMs;
    if (cheer >= 0 && cheer < CLIP_MS) return true;
    return roundRunning();
  }

  /* ═════════════════════════════════════════════════════════════════════════
   * THE ROPE
   * ═════════════════════════════════════════════════════════════════════════ */

  /** The one lane square that touches this ring cell — DISPLAY/DERIVATION
   *  ONLY (see `play.ropeNeighbourCell`'s own comment): since Tim's
   *  rope-appendix ruling this is no longer "the place you stand to grab
   *  it" — stepping ONTO the appendix itself is. The ring is defined as "a
   *  border cell that is not a lane and touches EXACTLY ONE lane"
   *  (SPEC-XL-ROUND section 0b), so this search can only ever find one, and
   *  it is re-derived from the board rather than stored so a map edit
   *  cannot leave it pointing at a wall. */
  function ropeNeighbourCellFor(cell) {
    var d = [[-1, 0], [1, 0], [0, -1], [0, 1]], found = null;
    for (var i = 0; i < d.length; i++) {
      var x = cell[0] + d[i][0], y = cell[1] + d[i][1];
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
      if (!B.laneAt(x, y)) continue;
      if (found) return found;          // should be impossible; prefer the first
      found = [x, y];
    }
    return found;
  }

  /* ═════════════════════════════════════════════════════════════════════════
   * THE READOUT
   *
   * Money is BigInt from the round to the string. Nothing here converts a
   * lamport to a float — formatUnits divides and takes a remainder, both in
   * BigInt, and formatMultiplier is js/xlmath.js's own.
   * ═════════════════════════════════════════════════════════════════════════ */

  function formatUnits(v) {
    var neg = v < 0n;
    if (neg) v = -v;
    var D = XL.LAMPORTS_PER_UNIT;
    var whole = v / D;
    var cents = (v % D) * 100n / D;
    return (neg ? '-' : '') + whole.toString() + '.' + cents.toString().padStart(2, '0');
  }

  /** Everything the HUD shows, taken in one consistent snapshot.
   *
   *  `multiplierBps` IS THE METER AND IT IS ON ONE SCALE for the whole round —
   *  0.000x at the first dot, 1.000x the moment the player is whole, and up the
   *  ladder from there. It is read off the round's own `meterBps`, which is the
   *  same number the 'dot' event carries; `play.meterBps` is that event's value
   *  and the two are asserted equal every frame by the gate. There is
   *  deliberately NO `rung` in this object: the round has two rung scales and a
   *  HUD that shows one of them without its phase is showing a number that
   *  means different things at different times.
   *
   *  The pellet pair is the PER-BOARD one. `round.pelletsEaten` is the round's
   *  lifetime count and does not reset on a relight, so a "n of 4" built from
   *  it prints 5 of 4 on the second board. */
  function readout() {
    return {
      phase: round.phase.kind,
      multiplierBps: RD.meterBps(round),
      meterBps: play.meterBps,
      valueLamports: RD.liveValueLamports(round),
      balanceLamports: round.balanceLamports,
      wagerLamports: round.wagerLamports,
      dotsLeft: round.dotsLeftOnBoard,
      dotsEaten: round.dotsEaten,
      boardsCleared: round.boardsCleared,
      pelletsThisBoard: round.pelletsEatenThisBoard,
      pelletsLeftOnBoard: round.pelletsLeftOnBoard,
      pelletsEatenThisRound: round.pelletsEaten,
      ropeLive: RD.ropeIsLive(round),
      whole: RD.isWhole(round),
    };
  }

  /** What to SHOW. While a Buster is closing this is the frozen snapshot, for a
   *  real one and a fake one alike — see the header. */
  function hud() { return play.hudHold || readout(); }

  /* ═════════════════════════════════════════════════════════════════════════
   * DRAW — the rope is art now; the player and the hunter are still circles.
   * ═════════════════════════════════════════════════════════════════════════ */

  function disc(ctx, x, y, r, fill) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = fill; ctx.fill();
  }
  function ring(ctx, x, y, r, w, stroke) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
    ctx.lineWidth = w; ctx.strokeStyle = stroke; ctx.stroke();
  }
  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  /* ═════════════════════════════════════════════════════════════════════════
   * THE ART LOADER — the only asset machinery in this file
   *
   * Copied in shape from js/boardxl.js:237-252 (the board plate): one Image per
   * file, a ready flag set in `onload`, and an `onerror` that says WHICH FILE
   * failed rather than "an image failed". Two rules on top of that:
   *
   *   • NOTHING HERE IS ALLOWED TO LEAVE A HOLE. Until the rope file is ready
   *     the placeholder circle is drawn, byte-for-byte the code that was there
   *     before; until the plaque is ready no plaque is drawn. A slow or missing
   *     asset costs the look and never the game.
   *   • THE PAINT HOOK IS RUNG ON ARRIVAL. init() runs before B.load(), so both
   *     files are usually in flight before the plate is; but an asset that
   *     lands after the last paint would otherwise sit invisible until
   *     something else moved the board.
   *
   * The two lit rope sprites are built ONCE, when the rope file lands, and
   * cached. `source-atop` restricted to the sprite's own alpha is what keeps the
   * braid and the ember veins: the wash is (1-a)·rope + a·light per pixel, not a
   * silhouette fill.
   * ═════════════════════════════════════════════════════════════════════════ */

  var art = {
    rope: null, ropeReady: false,          // legacy single-image slot (unused since S32; kept so old probes read null, not undefined)
    ropeDropRaw: null, ropeHangRaw: null,  // the two DEAD sheets as shipped
    ropeDropLiveRaw: null, ropeHangLiveRaw: null,  // S37b: and the two LIVE ones, same geometry ignited
    ropeDrop: { dead: null, live: null },  // the same two, LIT — what is drawn
    ropeHang: { dead: null, live: null },
    sign: null, signReady: false,
    fontReady: false,
    deadSprite: null, liveSprite: null,
    hunterRaw: { U: null, D: null, L: null, R: null },
    hunter: { U: null, D: null, L: null, R: null },
    hunterLoaded: 0,
    loomRaw: { U: null, D: null, L: null, R: null },   // R5: the pitched warden, as shipped
    loom: { U: null, D: null, L: null, R: null },      // the same four, LIT through the hunter's own light
    loomLoaded: 0,
    hclipRaw: {}, hclip: {}, hclipLoaded: 0,              // R6: hclip[name][facing] = the warden's lit clip sheet
    clipRaw: {}, clip: {}, clipLoaded: 0,                 // clip[name][facing] = lit sheet
    ghost: {},                                            // ghost[colour][facing] = Image, raw (they are bright; no light)
    ghostLoaded: 0,
    ghostClip: {},                                        // R7: ghostClip[colour][clip][facing] = Image, raw, same pipe as the walk
    ghostClipLoaded: 0,
    ghostClipManifests: 0,                                // S35: how many of the four clip manifests have answered (or failed)
    playerRaw: { U: null, D: null, L: null, R: null }, // the four walk sheets as shipped
    player: { U: null, D: null, L: null, R: null },    // the same four, LIT — what is drawn
    playerLoaded: 0,                                    // how many LIT sheets are in
    /* S35 D1: the same sheets baked WHITE-HOT (a full-strength source-atop fill of
     * ALIVE_HIT_FLASH_RGB on the sheet's own alpha), blitted over the normal tile while a tik
     * rings. playerHot[facing] and clipHot[clip][facing] for the clips in PLAYER_HOT_CLIPS. */
    playerHot: { U: null, D: null, L: null, R: null },
    clipHot: {},
    /* S37 · THE LAVA BOUNCE. The same sheets baked EMBER (a full-strength source-atop fill of
     * LAVA_BOUNCE_RGB on the sheet's own alpha) — walk sheets only, on purpose (see the
     * LAVA_BOUNCE_* block). Never counted in any *Ready(): the character must not wait on a
     * bounce, and drawLavaBounce is a no-op until the copy is in. */
    playerWarm: { U: null, D: null, L: null, R: null },
    hunterWarm: { U: null, D: null, L: null, R: null },
    loomWarm: { U: null, D: null, L: null, R: null },
    ghostWarm: {},                                        // ghostWarm[colour][facing]
  };

  /** All four sheets, or none: a walker whose 'up' is a sprite and whose 'left'
   *  is still the volt disc is not a character, so the placeholder holds until
   *  the last LIT sheet is in — the raw file landing is not enough, the light
   *  has to have been painted and re-imported (see buildPlayerSprite). */
  function playerArtReady() { return art.playerLoaded >= PLAYER_ART_KEYS.length; }

  function loadImage(what, src, onReady) {
    var img = new root.Image();
    img.onload = function () { onReady(); if (needsPaint) needsPaint(); };
    img.onerror = function () {
      console.error('swoobah-xlplay: could not load the ' + what + ' art (' + src +
                    ') — the board falls back to its placeholder for that layer');
    };
    var IT = root.SwoobahImgTier;          /* load weight r1: opt-in ?img= tier (js/boardxl.js), PNG when off */
    if (IT && IT.active) IT.setSrc(img, src); else img.src = src;
    return img;
  }

  function loadArt() {
    if (!root.document || typeof root.Image !== 'function') return false;
    art.ropeDropRaw = loadImage('rope drop', ROPE_ART_DROP_SRC, function () { buildLitSprites(); });
    art.ropeHangRaw = loadImage('rope hang', ROPE_ART_HANG_SRC, function () { buildLitSprites(); });
    /* S37b · the LIVE pair, through the identical pipe. Four files now, and buildLitSprites is
     * called on each arrival because the two halves of one clip no longer land together. */
    art.ropeDropLiveRaw = loadImage('rope drop live', ROPE_ART_DROP_LIVE_SRC, function () { buildLitSprites(); });
    art.ropeHangLiveRaw = loadImage('rope hang live', ROPE_ART_HANG_LIVE_SRC, function () { buildLitSprites(); });
    PLAYER_ART_KEYS.forEach(function (k) {
      art.hunterRaw[k] = loadImage('hunter walk_' + k, HUNTER_ART_SRC[k], function () {
        buildHunterSprite(k);
      });
      art.loomRaw[k] = loadImage('hunter loom walk_' + k, HUNTER_LOOM_SRC[k], function () {
        buildLoomSprite(k);
      });
    });
    /* R6: the warden's clips, through the SAME lit pipe and the same light as his walk and loom
     * sheets — a clip that skipped the moonlight screen would be a different warden for 350 ms. */
    HUNTER_CLIPS.forEach(function (clip) {
      art.hclipRaw[clip] = { U: null, D: null, L: null, R: null }; art.hclip[clip] = { U: null, D: null, L: null, R: null };
      PLAYER_ART_KEYS.forEach(function (k) {
        art.hclipRaw[clip][k] = loadImage('hunter ' + clip + ' ' + k, HUNTER_CLIP_SRC(clip, k), function () { buildHunterClipSprite(clip, k); });
      });
    });
    PLAYER_CLIPS.forEach(function (clip) {
      art.clipRaw[clip] = { U: null, D: null, L: null, R: null }; art.clip[clip] = { U: null, D: null, L: null, R: null };
      PLAYER_ART_KEYS.forEach(function (k) {
        art.clipRaw[clip][k] = loadImage('player ' + clip + ' ' + k, PLAYER_CLIP_SRC(clip, k), function () { buildClipSprite(clip, k); });
      });
    });
    GHOST_COLOURS.forEach(function (c) {
      art.ghost[c] = { U: null, D: null, L: null, R: null };
      art.ghostWarm[c] = { U: null, D: null, L: null, R: null };
      PLAYER_ART_KEYS.forEach(function (k) {
        var im = loadImage('ghost ' + c + ' ' + k, GHOST_ART_SRC(c, k), function () {
          art.ghost[c][k] = im; art.ghostLoaded += 1;
          /* S37 · the lava bounce. The ghosts are the actors artotty measured as carrying NONE of
           * the world's under-light (`under_warm` E 110 vs 650), and the small sheets are 128-box,
           * so their ember copies are the cheapest in the set. */
          litSprite(im, LAVA_BOUNCE_RGB, 1, 'source-atop',
                    'ghost warm ' + c + ' ' + k, function (v) { art.ghostWarm[c][k] = v; });
        });
      });
      /* R7: the four clip sheets per colour, through the SAME pipe as the walk sheet above (raw —
       * the ghosts carry their own light) and counted in ghostClipsReady, which __artReady().all
       * waits for. 64 more sheets in the load queue is exactly the S32 hazard that made the first
       * gate sample land on a placeholder: the walk sheet holds until the whole clip set is in. */
      art.ghostClip[c] = {};
      GHOST_CLIPS.forEach(function (clip) {
        art.ghostClip[c][clip] = { U: null, D: null, L: null, R: null };
        PLAYER_ART_KEYS.forEach(function (k) {
          var gi = loadImage('ghost ' + c + ' ' + clip + ' ' + k, GHOST_CLIP_SRC(c, clip, k),
                             function () { art.ghostClip[c][clip][k] = gi; art.ghostClipLoaded += 1; });
        });
      });
    });
    /* S35 · the ghost clips' FRAME COUNTS, off their own manifests, once per clip (the four colours
     * are one rig rendered four times, so they share a count). Fetched with the sheets and counted
     * in ghostClipsReady(), so GHOST_CLIP_FRAMES can never change while the paint is using it. A
     * failed fetch (file://, no server) counts as answered and leaves the declared fallback in
     * place — a missing manifest must not hang the board. */
    GHOST_CLIPS.forEach(function (clip) {
      var done = function () { art.ghostClipManifests += 1; if (needsPaint) needsPaint(); };
      if (typeof root.fetch !== 'function') { done(); return; }
      root.fetch(GHOST_CLIP_MANIFEST(GHOST_COLOURS[0], clip), { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (m) { if (m && m.frames > 0) GHOST_CLIP_FRAMES[clip] = m.frames | 0; done(); },
              function () { done(); });
    });
    /* S37: nothing DRAWS this any more — drawSign carves the plate out of the lane's own stone.
     * The load stays because 13k is sensitive to what is in the texture cache when the board
     * plate is rescaled (see exportSprite's note), and dropping a 1774x671 texture is a change to
     * that cache, not a no-op. It goes when someone re-measures 13k on purpose. */
    art.sign = loadImage('cash-out sign', SIGN_ART_SRC, function () { art.signReady = true; });
    PLAYER_ART_KEYS.forEach(function (k) {
      art.playerRaw[k] = loadImage('player walk_' + k, PLAYER_ART_SRC[k], function () {
        buildPlayerSprite(k);
      });
    });
    /* GEIST, FOR THE WORD ON THE SIGN. A missing face is a LOOK defect and not
     * a broken board — the stack falls through to the system sans and the word
     * is still legible — so this one warns rather than errors, and still names
     * the file. */
    if (typeof root.FontFace === 'function' && root.document.fonts) {
      var face = new root.FontFace(SIGN_FONT_FAMILY, 'url(' + SIGN_FONT_SRC + ')');
      face.load().then(function (f) {
        root.document.fonts.add(f);
        art.fontReady = true;
        if (needsPaint) needsPaint();
      }, function () {
        console.warn('swoobah-xlplay: could not load ' + SIGN_FONT_SRC +
                     ' — the sign falls back to the system sans');
      });
    }
    /* S41 · the second sprite set, and ONLY when it is switched on. The S38 set above is loaded
     * either way: it is what cyan draws until every s41 sheet is in and lit, which is the S32 rule
     * (a half-loaded figure never shows). With the switch off nothing here is fetched at all — an
     * idle second sprite set is not a no-op (S28's 13k). */
    if (s41()) s41Load();
    return true;
  }

  /** One lit copy of a sprite, painted on an offscreen canvas. `mode` is the
   *  blend — 'source-atop' needs no mask because it is already clipped to what
   *  is under it; 'screen' paints the whole rectangle, so the sprite is drawn a
   *  second time as a 'destination-in' mask to cut it back to its own shape. */
  function litCanvas(img, colour, alpha, mode) {
    var c = root.document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    var g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = mode;
    g.globalAlpha = alpha;
    g.fillStyle = colour;
    g.fillRect(0, 0, c.width, c.height);
    if (mode !== 'source-atop') {
      g.globalCompositeOperation = 'destination-in';
      g.globalAlpha = 1;
      g.drawImage(img, 0, 0);
    }
    return c;
  }

  /** S34 — THE LILAC SQUARE. Under load (every new sheet set makes it likelier), Chrome's
   *  `drawImage(img)` of a just-loaded sheet can silently draw NOTHING: the image has fired onload
   *  but is not decoded yet, and the 2D context treats it as a no-op. Inside litCanvas that leaves
   *  the screen-fill ALONE — a flat #8e9ab4 at 0.40 over the whole sheet — which the board then
   *  drew as a lilac SQUARE where the rope should be (rgb(82,75,94) at 100 % coverage = exactly
   *  that fill over the board's (43,22,38); the play gate's 1b/7a flake, photographed S34).
   *  So every lit sprite now goes through here: wait for `img.decode()` when it exists, light,
   *  then PROVE the sheet was drawn — pixel (0,0) of a keyed sheet is transparent, and a flat fill
   *  is not — and retry a few frames later if it was not. Timing only; nothing drawn changes. */
  var LIT_RETRY_MS = 80, LIT_RETRIES = 60;
  function litSprite(img, colour, alpha, mode, label, assign) {
    var attempt = 0;
    function build() {
      var c = litCanvas(img, colour, alpha, mode);
      var ok = true;
      try { ok = c.getContext('2d').getImageData(0, 0, 1, 1).data[3] === 0; } catch (e) { ok = true; }
      if (ok) { exportSprite(c, label, assign); return; }
      attempt += 1;
      if (attempt > LIT_RETRIES) { console.error('swoobah-xlplay: the ' + label + ' sheet never decoded — drawing it unlit-checked'); exportSprite(c, label, assign); return; }
      root.setTimeout(build, LIT_RETRY_MS);
    }
    if (typeof img.decode === 'function') { img.decode().then(build, build); } else { build(); }
  }

  /* ⚠ WHY THE LIT SPRITES ARE HANDED TO THE BOARD AS IMAGES AND NOT AS THE
   * CANVASES THEY WERE PAINTED ON — bisected against _qa-xl-play.mjs, 2026-08-28.
   *
   * `ctx.drawImage(aCanvas, ...)` onto the board's own context changes how the
   * browser rasterises THAT CONTEXT, and it does not change back. It shows up
   * nowhere near the rope: 13k compares the hunter's footprint byte for byte
   * between two runs of one seed and it went red on ~50 units of difference in
   * the BOARD PLATE's stone, in a region this file never draws — 1308 bytes, the
   * same number every run. Bisected to one line: swap the canvas source for a
   * plain Image and 13k is 53 of 53 again. What the assertion was seeing is
   * real and it is a player-visible defect, not a gate quirk — the whole board
   * changes shade the first time a rope appears.
   *
   * So each lit canvas is exported once, through a PNG data URL, into an Image,
   * and the Image is what the board is ever given. The tint still reads
   * ROPE_LIVE_FILL at BUILD time, which is what keeps the `deadrope` control
   * biting; the build happens when the rope file lands, not on the first draw,
   * so the sprites are up long before anything paints a rope.
   *
   * FILE:// STILL WORKS. Opened by double-click the source image taints the
   * canvas and toDataURL throws, so the catch keeps the canvas itself. That
   * path has the shade-shift above; it is the price of no server, it is
   * cosmetic, and it is not the path anything is measured on. */
  /* S45 · THE RESIDENT TOUCH (the spike hunt: tools/s45/_spike-hunt.mjs, _decode-bench.mjs,
   * _decode-budget.mjs, output/perf-s45/spike/SPIKE-HUNT.md, 2026-09-10).
   *
   * An Image that has fired onload is NOT decoded for the canvas. Chrome decodes and uploads it the
   * first time the ON-SCREEN canvas rasterises a draw of it, at the flush — which lands wherever the
   * recording ends (measured: in drawRope's `ctx.restore()` right after its drawImage, or in the
   * drawImage itself). One 1536x1280 rope sheet is 55-85 ms at 4x CPU; the dead + live pair the dead
   * rope draws is 116 ms: the 60-200 ms cast-draw spikes at ~1.7 s (the rope drops), ~3.0 s (the drop
   * clip hands over to the hang sheet) and ~8.5 s (the rope goes live) into every round, on s38 as on
   * s41, display cache on or off. The 30-42 ms class at the first strike is the player's lit `hit`
   * sheet (768x1536), same mechanism.
   *
   * Measured on the bench: `img.decode()` does not help (the HTML decode cache is not the canvas's);
   * a warm draw on ANY offscreen canvas does not help (the decoded-image cache is per canvas); one
   * draw on the target canvas does. And that cache is LRU with a budget of ~170 MB, which the round's
   * own texture traffic (the path-light layer re-uploaded every ~3 frames, 4.7 MB a time, plus the
   * 16 MB plate) runs through in a couple of seconds — a sheet warmed before the round was evicted
   * again before the rope dropped (measured twice: warm-everything, warm-the-ropes-when-idle).
   *
   * So the big sheets are kept RESIDENT: every paint draws one 256x256 SOURCE frame box from each
   * selected sheet into a 64x64 DESTINATION box, `destination-over` — under the opaque plate that
   * writes nothing (dst + src * (1 - dstA) = dst exactly; the s38 dump keeps its px-HEAD md5,
   * tools/s45/_visual-diff.mjs live = 0 px). The 4:1 reduction is deliberate: it asks Chrome for the
   * same ~1/4-scale cache entry as the paint's own rope/hit blit, rather than warming unrelated 1x1
   * geometry. Cached, that 64x64 draw is ~0 ms (cost reported in __artReady().touch), so the sheets
   * stay most-recently-used and the layer's uploads are what gets evicted instead. The set: the four
   * rope sheets and the player's lit + hot `hit` sheets — three of the twelve a paint, round-robin;
   * wider sets (hunter/loom embers, ghost strike, s41 sheets) were
   * measured at 0.3 ms a draw at 4x and dropped. The plate is boardxl.js's, not reachable here. */
  var TOUCH_LABEL = /^(dead|live) rope |^player (hot )?hit /;   // 4 rope sheets + the 8 lit/hot `hit` sheets
  var TOUCH_PER_CADENCE = 4, TOUCH_MAX_PER_PAINT = 12;          // 12 sheets at 4 a due slot = THREE windows, so a sheet returns after 3 paints. Was 3 a slot: 4 windows x 16.6 ms = 66.4 ms, over the bound at 60 Hz BEFORE any stall (verify-r6 item 3)
  /** TOUCH_REVISIT_MS IS A BATCH-SIZING TARGET, NOT A MEASURED EVICTION BOUND (verify-r7 item 15).
   *  It is the coverage period the batch arithmetic below is sized from - `ceil(sheets/batch)`
   *  windows of touched paints - and nothing more. The decode-LRU horizon it is nominally protecting
   *  against was MEASURED for the first time in round 7 and could not be reached at all inside 15 s
   *  at 4x, on a touched sheet or a never-touched control (verify-r7/primary/lru-new.json: every
   *  draw 0-0.2 ms at t = 2/5/8/10/12/15 s), so this constant is >200x conservative and NO WALL-CLOCK
   *  CLIFF AT 64 ms WAS OBSERVED - within 15 s, on ONE desktop machine, at 4x CPU throttle. That is
   *  the whole evidence: a longer horizon is unmeasured, other machines are unmeasured, and THE
   *  PHONE IS UNMEASURED. The structural bound is the checkable one; there is no hard wall-clock
   *  bound, because the touch only runs when the page paints.
   *  COVERAGE IS NOT RESIDENCY, and that question is CLOSED AS NOT PROVEN (verify-r8, verify-r7
   *  item 12): the cost is measured (4 of the 12 first warm touch draws do 20-133.2 ms of real
   *  decode work at 4x) and the benefit has never been reachable by any harness run so far, because
   *  no eviction happens inside the window anyone has measured - on a touched sheet or on a
   *  never-touched control. The mechanism demonstrably pays and has never been shown to earn; it is
   *  carried as a documented insurance premium, not as an open question, and reopening it needs a
   *  harness that FORCES a byte-pressure eviction and times the first blit after it.
   *  See optimization/REVISIT-BOUND.md. */
  var TOUCH_CADENCE_MS = 16, TOUCH_REVISIT_MS = 64;             // GAME-clock schedule: deterministic when a harness pins/replays the clock
  var TOUCH_SRC = 256, TOUCH_DST = 64;                          // one frame box at the paint's own scale (~1/4), so it is the same cache entry the paint uses
  var touchSet = [], touchLabels = [], touchByLabel = {}, touchLastMs = 0, touchMaxMs = 0, touchDraws = 0, touchPaints = 0, touchLastDraws = 0, touchLastBatch = 0, touchCursor = 0, touchLastSlot = null, touchActive = false, touchWarmRemaining = 0, touchLastLabels = [], touchLastClockMs = 0;
  var TOUCH_WARM_PER_PAINT = 3;                                 // warm-up draws at most 3 a paint: these are the FIRST decodes (55-85 ms each at 4x), and spreading the 12 over 4 paints instead of 3 keeps the worst load-time paint where round 6 had it (measured 215 ms, not 261)
  var TOUCH_WARM_MAX_SWEEPS = 2;                                // a sheet that never becomes drawable must not hold the warm drain open for the whole session: after two passes the rest pays at first use, exactly as it did before this patch
  var touchWarmCovered = {}, touchWarmCount = 0, touchWarmNext = 0, touchWarmSweeps = 0, touchLastWindows = 0, touchWindow = 0;
  /** WARM-UP IS DISTINCT-SHEET COVERAGE, NOT A DRAW COUNT (verify-r6 item 12). A set keyed by the
   *  stable label plus a cursor that advances over the label-sorted roster ACROSS paints, so
   *  several paints inside one 16 ms slot can no longer redraw one window three times and declare
   *  warm-up finished with 3 of 12 sheets resident. No wall time, no arrival ORDER; membership at a
   *  pinned clock still follows image arrival - touchSheet's touchWarmReset (:4088) clears the
   *  covered set and sends the cursor back to index 0 on every image replacement, so WHICH sheets
   *  are in the covered set, and where the sweep starts, are arrival-driven. Harmless (warm-up
   *  writes no pixel) but it is membership, not order (verify-r7 finding 6). */
  function touchWarmReset() { touchWarmCovered = {}; touchWarmCount = 0; touchWarmNext = 0; touchWarmSweeps = 0; touchWarmRemaining = touchSet.length; }
  /* dev only: `?touch=off` is the no-residency control (the same switch LF HEAD carries). Round 18 item 7: the
   * S45-era touch-cadence URL switch was a product-side switch ADDED versus HEAD and is removed; the
   * cadence is the constant above and nothing outside this file can move it. */
  var touchQuery = root.location ? root.location.search || '' : '';
  var touchOff = /[?&]touch=off(&|$)/.test(touchQuery);
  /** keyed by LABEL: buildLitSprites rebuilds all four rope copies on each file's arrival, so a label's
   *  earlier Image is garbage the moment its successor lands — touching it would keep dead sheets resident */
  function touchSheet(img, label) {
    if (!img || typeof img !== 'object') return;
    var prev = touchByLabel[label];
    if (prev) { var at = touchSet.indexOf(prev); if (at >= 0) { touchSet.splice(at, 1); touchLabels.splice(at, 1); } }
    touchByLabel[label] = img; img.__s45TouchLabel = label; // diagnostic identity; no draw path reads it
    var put = 0; while (put < touchLabels.length && touchLabels[put] < label) put += 1;
    touchSet.splice(put, 0, img); touchLabels.splice(put, 0, label); // image arrival order is not paint order
    touchWarmReset();                       // a replacement image has never been resident on this canvas: the whole roster is re-covered
    touchLastSlot = null;
  }
  function touchResident(ctx) {
    if (touchOff || !touchSet.length || !ctx || typeof ctx.drawImage !== 'function') return;
    var clock = play.clockMs, slot = Math.floor(clock / TOUCH_CADENCE_MS), active = roundRunning();
    if (active && !touchActive) {
      touchWarmReset(); touchLastSlot = null; touchLastClockMs = clock; touchCursor = 0;
    }
    touchActive = active;
    if (!active && touchWarmRemaining <= 0) { touchLastDraws = 0; touchLastLabels = []; return; }
    if (touchLastSlot === slot && touchWarmRemaining <= 0) { touchLastDraws = 0; touchLastLabels = []; return; }
    var gap = touchLastSlot === null ? TOUCH_CADENCE_MS : Math.max(TOUCH_CADENCE_MS, Math.abs(clock - touchLastClockMs));
    var opportunities = Math.max(1, Math.floor(TOUCH_REVISIT_MS / gap));
    var batch = Math.min(TOUCH_MAX_PER_PAINT, Math.max(TOUCH_PER_CADENCE, Math.ceil(touchSet.length / opportunities)));
    /* (item 3) THE WINDOW COUNT DERIVES FROM THE BATCH ACTUALLY DRAWN. 12 sheets at 4 a slot is
     * three DISJOINT windows and a revisit of 3 paints - 49.8 ms at the measured 60.24 Hz, inside
     * the 64 ms bound in wall time as well as in the game clock (the two run at 1.001 here). The
     * old stride of 3 under a batch of 4 overlapped: indices 0/3/6/9 twice a cycle, the other 8
     * once every 4 paints = 66.6 ms. A frame slower than 21.3 ms lifts the batch instead (the
     * 50 ms dtMs cap makes one paint touch all 12), so the schedule degrades toward touch-all. */
    var windows = Math.max(1, Math.ceil(touchSet.length / batch));
    /* BOTH CURSORS ADVANCE PER TOUCHED PAINT, NOT PER SLOT (item 3, measured). The window used to
     * be `slot % windows`: a frame longer than TOUCH_CADENCE_MS skips a slot index, so the window
     * sequence skipped with it and one window could starve for several cycles - 68 of the 136
     * over-64 ms wall gaps at 4x were that, one of them 83.7 ms with FOURTEEN paints inside it at
     * a 14.4 ms cadence. A cursor visits all `windows` windows in `windows` touched paints by
     * construction. It is game-clock-driven state (the slot gate above decides which paints count)
     * and reads no wall time, so a pinned/replayed clock still produces the identical sequence -
     * and under a pinned clock the steady state never touches at all (the slot guard returns). */
    var warming = touchWarmRemaining > 0;
    var start;
    if (warming) { batch = Math.min(batch, TOUCH_WARM_PER_PAINT); start = touchWarmNext % touchSet.length; }
    else { touchWindow = (touchWindow + 1) % windows; start = touchWindow * batch; }
    touchLastSlot = slot; touchLastClockMs = clock; touchLastBatch = batch; touchLastWindows = windows; touchPaints += 1;
    var t0 = root.performance ? root.performance.now() : 0, i = 0, n = touchDraws, saved = false, labels = [];
    try {
      ctx.save(); saved = true;
      ctx.globalCompositeOperation = 'destination-over';   // under the opaque plate: dst + src * (1 - 1) = dst
      ctx.globalAlpha = 1;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      for (i = 0; i < batch && i < touchSet.length; i++) {
        touchCursor = (start + i) % touchSet.length;
        var im = touchSet[touchCursor], w = im.naturalWidth || im.width, h = im.naturalHeight || im.height;
        if (!(w > 0 && h > 0)) continue;
        try {
          ctx.drawImage(im, 0, 0, Math.min(TOUCH_SRC, w), Math.min(TOUCH_SRC, h), 0, 0, TOUCH_DST, TOUCH_DST);
          touchDraws += 1; labels.push(touchLabels[touchCursor]);
          if (warming && touchWarmCovered[touchLabels[touchCursor]] === undefined) { touchWarmCovered[touchLabels[touchCursor]] = 1; touchWarmCount += 1; }
        } catch (e) { /* not drawable yet — it pays at first use, as before */ }
      }
    } catch (e) { /* residency is opportunistic: never escape into paint ownership */ }
    finally {
      /* A swallowed restore used to leave the context in `destination-over` for the rest of the
       * session (verify-r6 finding 5: 201486 px, never recovered). Re-assert the two properties
       * this function sets that can write pixels, so a broken restore cannot repaint the game. */
      if (saved) { try { ctx.restore(); } catch (e) { try { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; } catch (e2) { /* a broken probe context cannot strand the game */ } } }
      if (warming) {
        var visited = Math.min(Math.max(i, 1), touchSet.length);   // always forward, even if the loop threw, so the sweep bound terminates
        touchWarmSweeps += Math.floor((start + visited) / touchSet.length);
        touchWarmNext = (start + visited) % touchSet.length;
        touchWarmRemaining = Math.max(0, touchSet.length - touchWarmCount);
        if (touchWarmRemaining > 0 && touchWarmSweeps >= TOUCH_WARM_MAX_SWEEPS) touchWarmRemaining = 0;
      }
      if (root.performance) { touchLastMs = root.performance.now() - t0; if (touchLastMs > touchMaxMs) touchMaxMs = touchLastMs; }
      touchLastDraws = touchDraws - n; touchLastLabels = labels;
    }
  }

  function exportSprite(canvas, label, assign) {
    var url;
    try {
      url = canvas.toDataURL('image/png');
    } catch (e) {
      assign(canvas);                   // tainted canvas (file://) — keep the canvas
      return;
    }
    var im = new root.Image();
    im.onload = function () {
      if (assign(im) === false) return;  // cancelled async owner: no touch and no repaint
      if (TOUCH_LABEL.test(label)) touchSheet(im, label);
      if (needsPaint) needsPaint();
    };
    im.onerror = function () {
      console.error('swoobah-xlplay: could not re-import the ' + label + ' sprite');
      assign(canvas);
    };
    im.src = url;
  }

  /* sRGB <-> CIE Lab (D65), for the rim bake only. Runs once per sheet at load, never per frame. */
  function s41ToLab(r, g, b) {
    var f = function (v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    var R = f(r), G = f(g), Bl = f(b);
    var X = (0.4124 * R + 0.3576 * G + 0.1805 * Bl) / 0.95047;
    var Y = (0.2126 * R + 0.7152 * G + 0.0722 * Bl);
    var Z = (0.0193 * R + 0.1192 * G + 0.9505 * Bl) / 1.08883;
    var t = function (v) { return v > 0.008856 ? Math.pow(v, 1 / 3) : 7.787 * v + 16 / 116; };
    X = t(X); Y = t(Y); Z = t(Z);
    return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)];
  }
  function s41FromLab(L, a, b) {
    var fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
    var inv = function (v) { var c = v * v * v; return c > 0.008856 ? c : (v - 16 / 116) / 7.787; };
    var X = inv(fx) * 0.95047, Y = inv(fy), Z = inv(fz) * 1.08883;
    var R = 3.2406 * X - 1.5372 * Y - 0.4986 * Z;
    var G = -0.9689 * X + 1.8758 * Y + 0.0415 * Z;
    var Bl = 0.0557 * X - 0.2040 * Y + 1.0570 * Z;
    var h = function (v) {
      v = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(Math.max(v, 0), 1 / 2.4) - 0.055;
      return Math.max(0, Math.min(255, Math.round(v * 255)));
    };
    return [h(R), h(G), h(Bl)];
  }

  /** THE RIM BAKE. One warm-edge copy of `img`, cell by cell, through the SAME discipline as
   *  litSprite — wait for decode, build, PROVE the sheet was actually drawn (a keyed sheet's
   *  pixel (0,0) is transparent; a canvas that drew nothing is not), retry, and hand the result
   *  back through exportSprite as an IMAGE, never a canvas (S28's 13k). It is not litSprite itself
   *  because litSprite is a whole-sheet composite operation and this is per-pixel work with a
   *  geometric mask; litSprite is on the s38 path and is not touched.
   *
   *  `cellW/cellH` are the sheet's cell size, so the centroid and radius are the SPRITE's, not the
   *  strip's. A tainted canvas (file://, no server) cannot be read back: the rim is skipped and
   *  the figure simply draws with no bounce, which is the honest degradation. */
  function s41RimSprite(img, cellW, cellH, label, assign) {
    /* S45 round 11 (verify-r10 finding 15): the dead `cancelled` argument is gone. It existed for
     * the per-record display rim, which has had no caller since round 10 retired it - and the
     * round-11 rim record is a plain kernel resample of THIS function's output, so it does not need
     * one either (s41DispLandRim checks `d.evicted` itself, twice). The LOADER is the only caller
     * and a sheet bake is never cancelled. */
    var land = assign;
    /* the must-fail control: the S38 bake, verbatim — a whole-body warm fill through litSprite */
    if (s41RimFill) {
      litSprite(img, LAVA_BOUNCE_RGB, 1, 'source-atop', label + ' [CONTROL fill]', land);
      return;
    }
    var attempt = 0;
    var ember = s41ToLab(parseInt(LAVA_BOUNCE_RGB.slice(1, 3), 16),
                         parseInt(LAVA_BOUNCE_RGB.slice(3, 5), 16),
                         parseInt(LAVA_BOUNCE_RGB.slice(5, 7), 16));
    var hE = Math.atan2(ember[2], ember[1]);
    var MAXH = S41_RIM_HUE_DEG * Math.PI / 180;
    function build() {
      var c = root.document.createElement('canvas');
      c.width = img.naturalWidth || img.width; c.height = img.naturalHeight || img.height;
      var g2 = c.getContext('2d', { willReadFrequently: true });
      g2.drawImage(img, 0, 0);
      var dat;
      try { dat = g2.getImageData(0, 0, c.width, c.height); } catch (e) {
        console.warn('swoobah-xlplay: ' + label + ' could not be read back — no rim on this sheet');
        return;
      }
      var d = dat.data, W = c.width, H = c.height, cells = Math.max(1, Math.round(W / cellW));
      var BIG = 1e9;
      /* pixel (0,0) transparent = the sheet really drew; a blank canvas is transparent too, so the
       * ink count below is what separates them */
      var ink = 0, n;
      for (n = 3; n < d.length; n += 4) if (d[n] > 8) { ink += 1; if (ink > 64) break; }
      if (ink <= 64) {
        attempt += 1;
        if (attempt > LIT_RETRIES) { console.error('swoobah-xlplay: the ' + label + ' rim never decoded'); return; }
        root.setTimeout(build, LIT_RETRY_MS);
        return;
      }
      for (var ci = 0; ci < cells; ci++) {
        var x0 = ci * cellW, x1 = Math.min(W, x0 + cellW);
        /* the sprite's own alpha centroid and radius, in THIS cell */
        var sx = 0, sy = 0, k = 0, x, y, i;
        for (y = 0; y < cellH && y < H; y++) {
          for (x = x0; x < x1; x++) {
            if (d[(y * W + x) * 4 + 3] >= 32) { sx += (x - x0); sy += y; k += 1; }
          }
        }
        if (!k) continue;
        var cx = sx / k, cy = sy / k, Rm = 0;
        for (y = 0; y < cellH && y < H; y++) {
          for (x = x0; x < x1; x++) {
            if (d[(y * W + x) * 4 + 3] >= 32) {
              Rm += Math.sqrt((x - x0 - cx) * (x - x0 - cx) + (y - cy) * (y - cy));
            }
          }
        }
        Rm = (Rm / k) || 1;                                   // the sprite's MEAN radius
        var band = Math.max(1.2, S41_RIM_FRAC * Rm);          // how deep the rim reaches inward
        /* distance to the outside, by two chamfer passes over this cell (3-4 metric / 3) */
        var CW = x1 - x0, CH = Math.min(cellH, H), dist = new Float32Array(CW * CH);
        for (y = 0; y < CH; y++) for (x = 0; x < CW; x++) {
          dist[y * CW + x] = d[(y * W + x0 + x) * 4 + 3] >= 32 ? BIG : 0;
        }
        var q, a1, b1;
        for (y = 0; y < CH; y++) for (x = 0; x < CW; x++) {
          q = y * CW + x; if (dist[q] === 0) continue;
          a1 = (x > 0 ? dist[q - 1] : 0) + 3;
          b1 = (y > 0 ? dist[q - CW] : 0) + 3;
          if (a1 < dist[q]) dist[q] = a1;
          if (b1 < dist[q]) dist[q] = b1;
          if (x > 0 && y > 0) { a1 = dist[q - CW - 1] + 4; if (a1 < dist[q]) dist[q] = a1; }
          if (x < CW - 1 && y > 0) { a1 = dist[q - CW + 1] + 4; if (a1 < dist[q]) dist[q] = a1; }
        }
        for (y = CH - 1; y >= 0; y--) for (x = CW - 1; x >= 0; x--) {
          q = y * CW + x; if (dist[q] === 0) continue;
          a1 = (x < CW - 1 ? dist[q + 1] : 0) + 3;
          b1 = (y < CH - 1 ? dist[q + CW] : 0) + 3;
          if (a1 < dist[q]) dist[q] = a1;
          if (b1 < dist[q]) dist[q] = b1;
          if (x < CW - 1 && y < CH - 1) { a1 = dist[q + CW + 1] + 4; if (a1 < dist[q]) dist[q] = a1; }
          if (x > 0 && y < CH - 1) { a1 = dist[q + CW - 1] + 4; if (a1 < dist[q]) dist[q] = a1; }
        }
        for (y = 0; y < CH; y++) {
          for (x = 0; x < CW; x++) {
            i = ((y) * W + x0 + x) * 4;
            var A = d[i + 3];
            if (!A) continue;
            var dd = dist[y * CW + x] / 3;                    // chamfer units -> pixels
            var t = 1 - (dd - band) / (band * (S41_RIM_FADE - 1));
            t = t >= 1 ? 1 : (t <= 0 ? 0 : t * t * (3 - 2 * t));   // full at the edge, fades inward
            if (t <= 0) { d[i + 3] = 0; continue; }
            var L = s41ToLab(d[i], d[i + 1], d[i + 2]);
            var C = Math.sqrt(L[1] * L[1] + L[2] * L[2]);
            var h1;
            if (C < S41_RIM_CHROMA_MIN) {
              h1 = hE;                       // no hue to preserve: the cap binds on nothing
            } else {
              var h0 = Math.atan2(L[2], L[1]);
              var dh = hE - h0;
              while (dh > Math.PI) dh -= 2 * Math.PI;
              while (dh < -Math.PI) dh += 2 * Math.PI;
              if (dh > MAXH) dh = MAXH; else if (dh < -MAXH) dh = -MAXH;
              h1 = h0 + dh;
            }
            var C1 = Math.min(C * S41_RIM_CHROMA_MUL, C + S41_RIM_CHROMA_ADD);
            var out = s41FromLab(Math.min(100, L[0] + S41_RIM_DL), C1 * Math.cos(h1), C1 * Math.sin(h1));
            d[i] = out[0]; d[i + 1] = out[1]; d[i + 2] = out[2];
            d[i + 3] = Math.round(A * t);
          }
        }
      }
      g2.putImageData(dat, 0, 0);
      exportSprite(c, label, land);
    }
    if (typeof img.decode === 'function') { img.decode().then(build, build); } else { build(); }
  }

  function buildLitSprites() {
    /* S37b · FOUR SHEETS, NOT TWO. The live state used to be the dead sheet painted
     * ROPE_LIVE_IGNITE_ALPHA of a flat ember — at 0.84 that erased the braid, the coil crossing and
     * everything the drop clip builds, in the one state a player cashes out on. The live state is
     * now its own render (same blend, same camera, same rig, seam ignited, a warm lamp inside the
     * coil), so this swaps SHEETS and the tint is only the last nudge toward the declared ember.
     *
     * Each of the four is built independently the moment its own file lands: the dead and live
     * halves of one clip are separate downloads and no longer arrive together. The `|| ...dead`
     * guard is therefore per-half, not per-clip.
     *
     * ROPE_LIVE_FILL is still read at BUILD time on the live half — that is what keeps the
     * `deadrope` control biting on 7a (predicted: the control drags the live annulus from 130.5 to
     * 82.9 apart from dead, under 7a's floor of 100). Its grip on 7b now comes from ROPE_LIVE_CORE
     * and ROPE_LIVE_HALO deriving from the same constant. */
    [['ropeDropRaw', 'ropeDrop', 'drop'], ['ropeHangRaw', 'ropeHang', 'hang']].forEach(function (t) {
      var img = art[t[0]];
      if (!img || !img.naturalWidth || art[t[1]].dead) return;
      litSprite(img, ROPE_DEAD_LIGHT, ROPE_DEAD_LIGHT_ALPHA, 'screen',
                   'dead rope ' + t[2], function (v) { art[t[1]].dead = v; });
    });
    [['ropeDropLiveRaw', 'ropeDrop', 'drop'], ['ropeHangLiveRaw', 'ropeHang', 'hang']].forEach(function (t) {
      var img = art[t[0]];
      if (!img || !img.naturalWidth || art[t[1]].live) return;
      litSprite(img, ROPE_LIVE_FILL, ROPE_LIVE_IGNITE_ALPHA, 'source-atop',
                   'live rope ' + t[2], function (v) { art[t[1]].live = v; });
    });
  }

  function buildHunterSprite(k) {
    var img = art.hunterRaw[k];
    if (!img || !img.naturalWidth) return;
    litSprite(img, HUNTER_ART_LIGHT, HUNTER_ART_LIGHT_ALPHA, 'screen',
                 'hunter walk_' + k, function (v) {
                   if (!art.hunter[k]) art.hunterLoaded += 1;
                   art.hunter[k] = v;
                 });
    litSprite(img, LAVA_BOUNCE_RGB, 1, 'source-atop',
                 'hunter warm walk_' + k, function (v) { art.hunterWarm[k] = v; });   // S37 · the lava bounce
  }
  function hunterArtReady() { return art.hunterLoaded >= PLAYER_ART_KEYS.length; }

  /** R5: the loom sheets go through the SAME lit pipe as the flat ones — same light, same alpha,
   *  same 'screen' mode — or the warden would change colour as the cross-fade came in. */
  function buildLoomSprite(k) {
    var img = art.loomRaw[k];
    if (!img || !img.naturalWidth) return;
    litSprite(img, HUNTER_ART_LIGHT, HUNTER_ART_LIGHT_ALPHA, 'screen',
                 'hunter loom walk_' + k, function (v) {
                   if (!art.loom[k]) art.loomLoaded += 1;
                   art.loom[k] = v;
                 });
    litSprite(img, LAVA_BOUNCE_RGB, 1, 'source-atop',
                 'hunter loom warm walk_' + k, function (v) { art.loomWarm[k] = v; });   // S37 · the lava bounce
  }
  function loomArtReady() { return art.loomLoaded >= PLAYER_ART_KEYS.length; }

  /** R6: one of the warden's clip sheets, lit exactly like his walk sheet. Counted only when the LIT
   *  Image is in, so a clip never cuts in as a raw (unlit) sheet for a frame. */
  function buildHunterClipSprite(clip, k) {
    var img = art.hclipRaw[clip][k];
    if (!img || !img.naturalWidth) return;
    litSprite(img, HUNTER_ART_LIGHT, HUNTER_ART_LIGHT_ALPHA, 'screen',
                 'hunter ' + clip + ' ' + k, function (v) {
                   if (!art.hclip[clip][k]) art.hclipLoaded += 1;
                   art.hclip[clip][k] = v;
                 });
  }
  function hunterClipsReady() { return art.hclipLoaded >= HUNTER_CLIPS.length * PLAYER_ART_KEYS.length; }

  function buildClipSprite(clip, k) {
    var img = art.clipRaw[clip][k];
    if (!img || !img.naturalWidth) return;
    litSprite(img, PLAYER_ART_LIGHT, PLAYER_ART_LIGHT_ALPHA, 'screen',
                 'player ' + clip + ' ' + k, function (v) {
                   if (!art.clip[clip][k]) art.clipLoaded += 1;
                   art.clip[clip][k] = v;
                 });
    if (PLAYER_HOT_CLIPS.indexOf(clip) >= 0) {
      if (!art.clipHot[clip]) art.clipHot[clip] = {};
      litSprite(img, ALIVE_HIT_FLASH_RGB, 1, 'source-atop',
                   'player hot ' + clip + ' ' + k, function (v) { art.clipHot[clip][k] = v; });
    }
  }
  function clipsReady() { return art.clipLoaded >= PLAYER_CLIPS.length * PLAYER_ART_KEYS.length; }

  /** Which sheet and frame the thief shows now: the hit clip while a blow rings, then the celebrate
   *  jump while a cash-out rings, the idle break on its schedule while parked, the walk sheet
   *  otherwise. Pure function of the clock + walker state. */
  function playerClip() {
    if (!clipsReady()) return null;
    var t = play.clockMs;
    var hit = t - play.hitAtMs;
    if (hit >= 0 && hit < CLIP_MS) return { clip: 'hit', frame: clipFrame(PLAYER_CLIP_FRAMES.hit, hit, CLIP_MS) };
    /* R3: the cash-out jump, once, right after the hit in priority — a blow that lands in the same
     * millisecond still wins, and the celebrate outranks the idle break so the thief never looks
     * around while it is cashing out. */
    var cheer = t - play.celebrateAtMs;
    // r4a: hold the first pose, then catch up
    var ch = prefersReducedMotionXL() ? cheer : Math.max(0, cheer - CASH_HOLD_MS) * CLIP_MS / (CLIP_MS - CASH_HOLD_MS);
    if (cheer >= 0 && cheer < CLIP_MS) return { clip: 'celebrate', frame: clipFrame(PLAYER_CLIP_FRAMES.celebrate, ch, CLIP_MS) };
    var moving = !!play.dir && roundRunning();
    if (!moving) {
      var parked = t - play.moveEdgeMs;
      if (parked > IDLE_FIRST_MS) {
        var cyc = (parked - IDLE_FIRST_MS) % IDLE_BREAK_EVERY_MS;
        if (cyc < CLIP_MS) return { clip: 'idle_break', frame: clipFrame(PLAYER_CLIP_FRAMES.idle_break, cyc, CLIP_MS) };
      }
    }
    return null;
  }

  /** One walk sheet, lit: the whole 6x5 sheet screened with PLAYER_ART_LIGHT
   *  at PLAYER_ART_LIGHT_ALPHA and cut back to its own alpha, exactly the dead
   *  rope's path, and handed to the board as an Image for the reason above
   *  exportSprite (a canvas source shifts the plate's rasterisation; 13k saw
   *  it). Built once per sheet, when the file lands; counted as loaded only
   *  when the LIT image is in, so the placeholder never gives way to a raw
   *  sheet for a frame. At alpha 0 the screen is a no-op and this is the raw
   *  sheet through the same pipe. */
  function buildPlayerSprite(k) {
    var img = art.playerRaw[k];
    if (!img || !img.naturalWidth) return;
    litSprite(img, PLAYER_ART_LIGHT, PLAYER_ART_LIGHT_ALPHA, 'screen',
                 'player walk_' + k, function (v) {
                   if (!art.player[k]) art.playerLoaded += 1;
                   art.player[k] = v;
                 });
    /* S35 D1: and the white-hot copy of the same sheet, through the same wrapper (decode, prove,
     * retry) so it can never be the flat fill the lilac square was. Not counted in playerLoaded:
     * the character must not wait on the flash, and drawPlayer skips the wash if it is not in. */
    litSprite(img, ALIVE_HIT_FLASH_RGB, 1, 'source-atop',
                 'player hot walk_' + k, function (v) { art.playerHot[k] = v; });
    /* S37 · and the ember copy for the lava bounce, through the same pipe */
    litSprite(img, LAVA_BOUNCE_RGB, 1, 'source-atop',
                 'player warm walk_' + k, function (v) { art.playerWarm[k] = v; });
  }

  /** The rope's sheet and frame for THIS instant: the drop clip once, from the
   *  rope-drop event, then the hang loop. Both from play.clockMs — never a wall
   *  clock (13k). Null until the lit sheet of the clip in use is in. */
  function ropeSprite(isLive) {
    var k = Math.floor(Math.max(0, play.clockMs - play.ropeDropAtMs) / 1000 * ROPE_ART_FPS);
    var clip = k < ROPE_ART_FRAMES ? art.ropeDrop : art.ropeHang;
    var frame = k < ROPE_ART_FRAMES ? k : (k - ROPE_ART_FRAMES) % ROPE_ART_FRAMES;
    var img = isLive ? clip.live : clip.dead;
    if (!img) return null;
    return { img: img, frame: frame };
  }

  /** The unit vector in CANVAS pixels that points from the appendix AWAY from
   *  the board — the appendix's own square minus its one lane neighbour's.
   *
   *  Every rope cell is a border square with exactly one lane neighbour
   *  (SPEC-XL-ROUND section 0b), so this axis always leaves the grid, which is
   *  why it is the one direction the rope and its sign can occupy without
   *  standing on a dot. It is derived from the board, never stored: a map edit
   *  moves it by itself. */
  function outwardAt(cell) {
    var nb = play.ropeNeighbourCell || ropeNeighbourCellFor(cell);
    if (!nb) return [0, -1];
    var here = B.cellToScreen(cell[0], cell[1]);
    var there = B.cellToScreen(nb[0], nb[1]);
    var dx = here[0] - there[0], dy = here[1] - there[1];
    var len = Math.sqrt(dx * dx + dy * dy);
    if (!(len > 0)) return [0, -1];
    return [dx / len, dy / len];
  }

  /** S37 · THE BOARD'S OWN PLANE, AT ONE SQUARE.
   *
   *  The plate is a painted 60-degree view and js/boardxl.js already knows the homography that
   *  maps the movement grid onto it — `moveToCanvas`. Everything this file draws FLAT ON THE
   *  FLOOR (the rope's coil, the CASHOUT plaque) used to be drawn in screen axes at 0 degrees,
   *  which is what made a coil read as a perfect circle and a plaque read as a HUD pill
   *  (docs/COHESION-S37-reviewer.md §1(5), fix 4b).
   *
   *  This returns the two canvas-space vectors ONE SQUARE of the grid spans at (col,row): `ex`
   *  along +col, `ey` along +row. They are not parallel to the canvas axes and they are not the
   *  same length — that difference IS the perspective, and it is READ from the board rather than
   *  guessed at from a camera angle. Feed them to ctx.transform and anything drawn in square
   *  units lands in the board's plane, foreshortened and sheared exactly like the cobbles under
   *  it. */
  function planeAxes(col, row) {
    var o = B.moveToCanvas(col + 0.5, row + 0.5);
    var a = B.moveToCanvas(col + 1.5, row + 0.5);
    var b = B.moveToCanvas(col + 0.5, row + 1.5);
    return { o: o, ex: [a[0] - o[0], a[1] - o[1]], ey: [b[0] - o[0], b[1] - o[1]] };
  }

  /** S37 · WHERE THE MAGMA IS, FROM THIS SQUARE. Returns {s, dx, dy}: `s` is 0..1, how much lava
   *  bounce this square receives, and (dx,dy) is the unit direction TOWARDS it in MOVEMENT-grid
   *  coordinates. Pure, static, memoised — the lava mask is Tim's painted 40x22 grid and it never
   *  changes, so a square is answered once and remembered (13k: no clock, no seal, no random). */
  var lavaMask = null, lavaBounceMemo = null;
  function buildLavaMask() {
    var L = B.LAVA, rows = B.MAP.grid_rows, m = [];
    for (var r = 0; r < L.rows; r++) {
      var line = rows[r] || '';
      for (var c = 0; c < L.cols; c++) m.push(line.charAt(c) === '0' ? 1 : 0);
    }
    lavaMask = m;
  }
  function lavaBounceAt(col, row) {
    if (!lavaMask) buildLavaMask();
    var W = B.MOVE.cols, H = B.MOVE.rows;
    if (col < 0 || col >= W || row < 0 || row >= H) return { s: 0, dx: 0, dy: 0 };
    if (!lavaBounceMemo) lavaBounceMemo = [];
    var key = row * W + col;
    var got = lavaBounceMemo[key];
    if (got) return got;
    var L = B.LAVA;
    var kx = L.cols / W, ky = L.rows / H;               // lava cells per movement cell
    /* the actor's square, in lava-grid coordinates */
    var px = col + 0.5, py = row + 0.5;                 // the actor's square, in movement coordinates
    var lc = px * kx, lr = py * ky;
    var span = Math.ceil(LAVA_BOUNCE_REACH_CELLS * Math.max(kx, ky)) + 2;
    var wx = 0, wy = 0, sw = 0;
    for (var j = Math.floor(lr) - span; j <= Math.floor(lr) + span; j++) {
      if (j < 0 || j >= L.rows) continue;
      for (var i = Math.floor(lc) - span; i <= Math.floor(lc) + span; i++) {
        if (i < 0 || i >= L.cols) continue;
        if (!lavaMask[j * L.cols + i]) continue;
        /* ⚠ THE DISTANCE IS TO THE LAVA CELL'S EDGE, NOT ITS CENTRE, and that is not a refinement:
         * one lava square is 1.43 x 1.32 MOVEMENT squares, so a lane running along the lip of an
         * open magma field measures 2.5 squares to the nearest lava CENTRE and reads as "far".
         * Photographed: `output/cohesion-s37b/ghost-white-2x.png` on the first pass — a white
         * ghost one square from open lava with no warm on it at all, which is the exact frame
         * artotty's review holds up. Measured in MOVEMENT squares, the unit everything else is in. */
        var x0 = i / kx, x1 = (i + 1) / kx, y0 = j / ky, y1 = (j + 1) / ky;
        var nx = Math.min(Math.max(px, x0), x1), ny = Math.min(Math.max(py, y0), y1);
        var dx = nx - px, dy = ny - py;
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d >= LAVA_BOUNCE_REACH_CELLS) continue;
        var w = 1 - d / LAVA_BOUNCE_REACH_CELLS;
        if (d < 1e-6) {                                  // standing ON it: aim at the cell's centre
          dx = (x0 + x1) / 2 - px; dy = (y0 + y1) / 2 - py;
          d = Math.sqrt(dx * dx + dy * dy) || 1;
        }
        wx += w * dx / d; wy += w * dy / d;
        sw += w;
      }
    }
    var len = Math.sqrt(wx * wx + wy * wy);
    var out = {
      s: Math.max(0, Math.min(1, sw / LAVA_BOUNCE_NORM)),
      dx: len > 1e-6 ? wx / len : 0,
      dy: len > 1e-6 ? wy / len : 0,
    };
    lavaBounceMemo[key] = out;
    return out;
  }

  /** S37 · the warm blit itself. `warm` is the pre-baked ember copy of the sheet being drawn;
   *  (dx,dy,w,h) is the destination rect the real sprite was just drawn into, in the SAME
   *  transformed space. The lava direction is converted from squares to canvas through the board's
   *  own plane, then collapsed to the dominant axis so the bands are plain rectangles — a clip, not
   *  a mask. Nothing here allocates. */
  /* THE ONE SEAM. `__lavaBounceOff(true)` suppresses the pass so a gate can weigh the SAME
   * character, the same frame, the same square, with and without it — which is the only way to
   * measure what the pass contributes without the board or the pose moving. It is off by default,
   * it is settable only through the export, it is read in exactly one place (the line below), and
   * nothing in the game ever sets it. Same shape as __setManual / __ghostsVisible. */
  var lavaBounceOff = false;
  /* S41: `box` is the SOURCE cell. The S38 sheets are square, so it is a NUMBER and every existing
   * call keeps its exact behaviour (bw = bh = box); the S41 sheets are 60x56, so it may also be
   * [w,h]. Nothing else about this function moved — which is what keeps s38 byte-identical. */
  function drawLavaBounce(ctx, warm, sx, sy, box, dx, dy, w, h, cell, mul) {
    if (lavaBounceOff || !warm || !cell) return;
    var boxW = box, boxH = box;
    if (box && box.length === 2) { boxW = box[0]; boxH = box[1]; }
    var lb = lavaBounceAt(cell[0], cell[1]);
    if (lb.s <= 0) return;
    var pax = planeAxes(cell[0], cell[1]);
    var vx = pax.ex[0] * lb.dx + pax.ey[0] * lb.dy;      // the lava direction, in canvas pixels
    var vy = pax.ex[1] * lb.dx + pax.ey[1] * lb.dy;
    var horiz = Math.abs(vx) >= Math.abs(vy);
    var sign = horiz ? (vx >= 0 ? 1 : -1) : (vy >= 0 ? 1 : -1);
    var n = LAVA_BOUNCE_BANDS.length;
    var ga = ctx.globalAlpha;
    for (var k = 0; k < n; k++) {
      var a = ga * LAVA_BOUNCE_ALPHA * lavaBounceFlicker(play.clockMs) * lb.s *
              LAVA_BOUNCE_BANDS[k] * (mul === undefined ? 1 : mul);
      if (a <= 0.002) continue;
      /* band k counts from the lava side inwards: [k/n, (k+1)/n] of the box along the axis */
      var t0 = k / n, t1 = (k + 1) / n;
      var bx = dx, by = dy, bw = w, bh = h;
      if (horiz) {
        bx = sign > 0 ? dx + w * (1 - t1) : dx + w * t0;
        bw = w / n;
      } else {
        by = sign > 0 ? dy + h * (1 - t1) : dy + h * t0;
        bh = h / n;
      }
      /* S45 cand A: the band as a SOURCE SUB-RECT — no clip, no save/restore. The dest band maps
       * back onto the sheet through the same (w,h)/(boxW,boxH) ratio the full blit uses. */
      ctx.globalAlpha = a;
      ctx.drawImage(warm, sx + (bx - dx) / w * boxW, sy + (by - dy) / h * boxH, bw / w * boxW, bh / h * boxH,
                    bx, by, bw, bh);
    }
    ctx.globalAlpha = ga;
  }

  /** The same outward step as outwardAt(), but in SQUARES rather than canvas pixels — one of
   *  [1,0] / [-1,0] / [0,1] / [0,-1], because the appendix's neighbour is always a lane
   *  neighbour. What the plaque hangs along, once the plaque lives in the board's plane. */
  function outwardCellsAt(cell) {
    var nb = play.ropeNeighbourCell || ropeNeighbourCellFor(cell);
    if (!nb) return [0, -1];
    var dx = cell[0] - nb[0], dy = cell[1] - nb[1];
    if (Math.abs(dx) > 1) dx = dx > 0 ? -1 : 1;      // the tunnel wrap
    var len = Math.sqrt(dx * dx + dy * dy);
    if (!(len > 0)) return [0, -1];
    return [dx / len, dy / len];
  }

  /** 0..1 and back, on a fixed period. Driven by play.clockMs — the layer's own
   *  free-running presentation clock, advanced by update() at the frame's dt —
   *  and NOT by a wall clock: two runs of the same seed at the same dt have to
   *  paint the same pixels, which is the property section 13k compares byte for
   *  byte. The clock is indexed by nothing: it is the same number in a round
   *  that is winning and a round that is dying, for a real Buster and a fake
   *  one alike. WHETHER the sign blinks at all is a different question and is
   *  answered by `view.ropeLive` off the frozen HUD snapshot, so the STATE
   *  holds through a Buster even though the phase keeps turning. */
  function blinkPhase() {
    return 0.5 - 0.5 * Math.cos((play.clockMs % SIGN_BLINK_MS) / SIGN_BLINK_MS * TAU);
  }

  /** Which sheet faces the way the player walks. [0,-1] is up/away (the back
   *  view), [0,1] toward the camera, and the memo is only ever overwritten by a
   *  real direction, so a parked player keeps looking where it last went. */
  function facingOf(d) {
    return d[1] < 0 ? 'U' : d[1] > 0 ? 'D' : d[0] < 0 ? 'L' : 'R';
  }
  function playerFacing() {
    if (play.dir) play.facing = facingOf(play.dir);
    return play.facing;
  }

  /** Walking, as the SHEET means it: a direction being walked AND nothing
   *  holding the walker on its square. A stall, a closing Buster and a settled
   *  round all hold the player still, and a ball that kept bobbing while the
   *  world held would be walking on the spot. */
  function playerMoving() {
    return !!play.dir && !play.hunter && !play.stalled && roundRunning();
  }

  /** The sheet frame and the bob, as a pair. While walking they are functions
   *  of play.clockMs alone (13k's byte-identity). While the walker is HELD —
   *  a direction is set but a Buster, a stall or the settled round holds the
   *  square — the pair FREEZES where it was, so a Buster spawning does not snap
   *  the ball to frame 0 mid-bob (the verifier's pop, SESSION 31). Parked
   *  (no direction) is frame 0, no bob: the rest pose. The memo lives on
   *  `play` as presentation state and is reset with the walker. */
  /** S35 OPTION E: the thief's walk cycle in turns, off the odometer — 1.0 is one full cycle.
   *  A pure read of engine state; the paint never advances it. */
  function playerWalkPhase() { return play.walkCells / WALK_CELLS_PER_CYCLE; }
  function playerPose() {
    if (playerMoving()) {
      var ph = playerWalkPhase();
      play.artFrame = Math.floor(ph * PLAYER_ART_FRAMES) % PLAYER_ART_FRAMES;
      play.artRise = 0.5 - 0.5 * Math.cos(ph * TAU);
    } else if (!play.dir) {
      play.artFrame = 0; play.artRise = 0;
    }
    return { frame: play.artFrame || 0, rise: play.artRise || 0 };
  }

  /** THE PLAYER. The sheets when all four have loaded, the volt disc until then
   *  — and the disc is drawn exactly as it always was.
   *
   *  `x, y` is the square's screen position (interpolated between squares while
   *  walking). The shadow is centred PLAYER_SHADOW_DROP_CELLS below it (0: on
   *  the square, where the dots are eaten); the body is drawn lifted above it,
   *  its base line just over the shadow. The
   *  frame and the bob are both functions of play.clockMs alone, so two runs of
   *  one seed at one dt paint the same pixels (13k's property). */
  function easeOutBack(t) { var c = 1.70158; t = t - 1; return t * t * ((c + 1) * t + c) + 1; }

  /* S47 · THE THIEF'S TURN LEAN, BLENDED. The lean is +-ALIVE_LEAN_DEG on a horizontal leg and 0 on a
   * vertical one, so a turn used to rotate the sprite about its base by 5 deg in ONE frame (3.9 px box
   * step against 2.35 px of walking). The drawn lean now blends from where it was to the new target
   * over PLAYER_TURN_BLEND_MS, on play.clockMs. Paint-only memo; nothing that moves reads it. */
  var PLAYER_TURN_BLEND_MS = 90;
  var playerLeanMemo = { key: null, from: 0, at: -1e9, last: 0, lastT: -1e9 };
  function playerTurnLean(key, target, t) {
    var m = playerLeanMemo;
    if (t < m.lastT || m.key === null) { m.key = key; m.from = target; m.at = -1e9; }
    else if (key !== m.key) { m.key = key; m.from = m.last; m.at = t; }
    var w = prefersReducedMotionXL() ? 1 : smooth01((t - m.at) / PLAYER_TURN_BLEND_MS);
    var r = m.from + (target - m.from) * w;
    m.last = r; m.lastT = t;
    return r;
  }

  /** The thief's draw-time deformation: {sx, sy, rot} — scale about the base and a lean, from the
   *  walker's own state and the clock. */
  function playerAlive() {
    var t = play.clockMs, moving = !!play.dir && roundRunning();
    var sx = 1, sy = 1, rot = 0;
    var since = t - play.moveEdgeMs;
    if (moving) {
      if (since < ALIVE_START_MS) {           // anticipation: squash first, then a stretch into the run
        var u = since / ALIVE_START_MS, k = Math.sin(u * Math.PI);
        sy *= 1 - ALIVE_SQUASH * k * (u < 0.5 ? 1 : -0.6); sx *= 1 + ALIVE_SQUASH * 0.6 * k * (u < 0.5 ? 1 : -0.6);
      }
      rot = (play.dir[0] || 0) * ALIVE_LEAN_DEG * Math.PI / 180 * Math.min(1, since / ALIVE_START_MS);
    } else {
      if (since < ALIVE_STOP_MS) {            // settle: an overshoot that eases back
        var v = since / ALIVE_STOP_MS, o = (easeOutBack(v) - 1);
        sy *= 1 - ALIVE_SQUASH * 0.8 * o * 3; sx *= 1 + ALIVE_SQUASH * 0.5 * o * 3;
      } else {                                // breath
        var b = breathSine(ALIVE_BREATH_HZ, PLAYER_BREATH_PHASE);
        sy *= 1 + ALIVE_BREATH * b; sx *= 1 - ALIVE_BREATH * 0.6 * b;
      }
    }
    /* S47: a turn (or a stop) changes the lean's TARGET; the drawn lean blends to it */
    rot = playerTurnLean(moving ? 'm' + (play.dir[0] || 0) : 's', rot, t);
    var hit = t - play.hitAtMs;
    if (hit >= 0 && hit < ALIVE_HIT_MS) {     // the recoil: squash hard, then wobble out
      var w = hit / ALIVE_HIT_MS, dec = Math.exp(-4 * w);
      sy *= 1 - ALIVE_HIT_SQUASH * dec * Math.cos(w * Math.PI * 3); sx *= 1 + ALIVE_HIT_SQUASH * 0.7 * dec * Math.cos(w * Math.PI * 3);
      rot += 0.10 * dec * Math.sin(w * Math.PI * 4);
    }
    return { sx: sx, sy: sy, rot: rot, hitFlash: (hit >= 0 && hit < 120) ? 1 - hit / 120 : 0 };
  }

  function drawPlayer(ctx, x, y, s, alpha) {
    if (!playerArtReady()) {
      /* NO ART YET — the original placeholder, unchanged. */
      var r0 = PLAYER_RADIUS_CELLS * s;
      ctx.save();
      ctx.globalAlpha = alpha;
      disc(ctx, x, y, r0 + PLAYER_RIM_CELLS * s, PLAYER_RIM);
      disc(ctx, x, y, r0, PLAYER_PLACEHOLDER_FILL);
      disc(ctx, x, y, r0 * PLAYER_CORE_FRAC, PLAYER_CORE);
      ctx.restore();
      return;
    }
    var r = PLAYER_ART_RADIUS_CELLS * s;
    var pose = playerPose();
    var rise = pose.rise, frame = pose.frame;
    var lift = PLAYER_ART_LIFT_CELLS * s + rise * PLAYER_BOB_FRAC * r;
    var shrink = 1 - PLAYER_SHADOW_RISE_SHRINK * rise;
    var sx = (frame % PLAYER_ART_COLS) * PLAYER_ART_BOX;
    var sy = Math.floor(frame / PLAYER_ART_COLS) * PLAYER_ART_BOX;
    ctx.save();
    ctx.globalAlpha = alpha;
    /* the spotlight ring, under everything (E5) */
    var sk = 0.5 - 0.5 * Math.cos(play.clockMs / 1000 * SPOT_HZ * TAU);
    var spot = ctx.createRadialGradient(x, y, SPOT_R_CELLS * s * 0.45, x, y, SPOT_R_CELLS * s);
    spot.addColorStop(0, 'rgba(' + SPOT_RGB + ',0)');
    spot.addColorStop(0.75, 'rgba(' + SPOT_RGB + ',' + (SPOT_ALPHA_MIN + (SPOT_ALPHA_MAX - SPOT_ALPHA_MIN) * sk).toFixed(3) + ')');
    spot.addColorStop(1, 'rgba(' + SPOT_RGB + ',0)');
    ctx.fillStyle = spot;
    ctx.beginPath(); ctx.ellipse(x, y, SPOT_R_CELLS * s, SPOT_R_CELLS * s * 0.55, 0, 0, TAU); ctx.fill();
    /* the contact shadow, centred on the square (PLAYER_SHADOW_DROP_CELLS, 0 since S46) with the
     * body lifted above it, under everything */
    ctx.fillStyle = PLAYER_SHADOW_FILL;
    ctx.beginPath();
    ctx.ellipse(x, y + PLAYER_SHADOW_DROP_CELLS * s,
                PLAYER_SHADOW_RX_CELLS * s * shrink, PLAYER_SHADOW_RY_CELLS * s * shrink, 0, 0, TAU);
    ctx.fill();
    /* the ball. 'high' because a 256 frame lands at 30..60px here, and a plain
     * bilinear 4x-plus downscale samples a quarter of the pixels and shimmers
     * from frame to frame; the filtered draw is what makes the cobbles read. */
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    var al = playerAlive();
    var baseY = y - lift + r * (PLAYER_ART_FIT_FRAC);   // the sprite's base line (where the cloak meets the ground)
    ctx.translate(x, baseY); ctx.rotate(al.rot); ctx.scale(al.sx, al.sy); ctx.translate(-x, -baseY);
    var sheet = art.player[playerFacing()], cl = playerClip();
    if (cl) { sheet = art.clip[cl.clip][playerFacing()]; sx = (cl.frame % PLAYER_ART_COLS) * PLAYER_ART_BOX; sy = Math.floor(cl.frame / PLAYER_ART_COLS) * PLAYER_ART_BOX; }
    ctx.drawImage(sheet, sx, sy, PLAYER_ART_BOX, PLAYER_ART_BOX,
                  x - r, y - lift - r, 2 * r, 2 * r);
    /* S37 · THE LAVA BOUNCE, on the walk sheet only (a clip carries no warm copy — see the
     * LAVA_BOUNCE_* block) and on the square the thief is standing on. */
    if (!cl) {
      drawLavaBounce(ctx, art.playerWarm[playerFacing()], sx, sy, PLAYER_ART_BOX,
                     x - r, y - lift - r, 2 * r, 2 * r, [play.col, play.row], PLAYER_LAVA_BOUNCE_MUL);
    }
    /* S35 D1 · THE HIT FLASH. The white-hot copy of the SAME sheet and the SAME tile, blitted over
     * the one just drawn. The wash lands on the character's own alpha because the alpha it is
     * carrying IS the character's — no composite operation is set on the board's opaque context,
     * so there is no rectangle to leak. Skipped silently until the hot sheet is in. */
    if (al.hitFlash > 0) {
      var hot = cl ? (art.clipHot[cl.clip] && art.clipHot[cl.clip][playerFacing()]) : art.playerHot[playerFacing()];
      if (hot) {
        var ga = ctx.globalAlpha;
        ctx.globalAlpha = ga * al.hitFlash * ALIVE_HIT_FLASH_ALPHA;
        ctx.drawImage(hot, sx, sy, PLAYER_ART_BOX, PLAYER_ART_BOX,
                      x - r, y - lift - r, 2 * r, 2 * r);
        ctx.globalAlpha = ga;
      }
    }
    ctx.restore();
  }

  /** THE ROPE. Tim's art when it has loaded, the placeholder circle until it
   *  has — and the DEAD/LIVE distinction the game depends on is carried by both.
   *
   *  `out` is the outward unit vector; the sprite is rotated so its shaft, which
   *  points along -y in the file, runs along it. The halo and the white-hot core
   *  are drawn in UNROTATED space, concentric on the square, because that is
   *  where the gate measures them and because a halo that turned with the rope
   *  would be a different shape on the four board edges. */
  function drawRope(ctx, x, y, s, isLive, out, cell) {
    var r = ROPE_RADIUS_CELLS * s;
    var sprite = ropeSprite(isLive);

    /* S37 · THE CONTACT SHADOW. Every other actor on this board sits on one (thief, warden, and
     * from this session the ghosts); the rope was the one object with nothing under it, which is
     * half of why it read as an icon composited on rather than an object lying on the cobbles.
     * SAME CONSTANTS as the thief's — PLAYER_SHADOW_FILL, PLAYER_SHADOW_RX/RY_CELLS — and it is
     * drawn in BOTH states, because a rope casts a shadow whether or not it will take you. Its
     * half-width 0.62 squares is the object's own ink radius (ROPE_ART_COIL_CELLS 1.35 / 2 =
     * 0.675), so this is the footprint and not a disc guessed at. S38 left it alone on purpose:
     * the new object's opaque ink reaches 0.660 to the side and 0.504 below the anchor, i.e.
     * INSIDE this ellipse on both axes, so the shadow still lands under the thing that casts it
     * and gate 3b's +-14 tolerance on this region is measuring the same pixels it always was. */
    ctx.save();
    ctx.fillStyle = PLAYER_SHADOW_FILL;
    ctx.beginPath();
    ctx.ellipse(x, y + ROPE_SHADOW_DROP_CELLS * s,
                ROPE_SHADOW_RX_CELLS * s * ROPE_SHADOW_SIZE_FRAC,
                ROPE_SHADOW_RY_CELLS * s * ROPE_SHADOW_SIZE_FRAC, 0, 0, TAU);
    ctx.fill();
    ctx.restore();

    if (!sprite) {
      /* NO ART YET — the original placeholder, unchanged. */
      ctx.save();
      if (isLive) {
        disc(ctx, x, y, r * ROPE_LIVE_HALO_FRAC, ROPE_LIVE_HALO);
        disc(ctx, x, y, r, ROPE_LIVE_FILL);
        disc(ctx, x, y, r * ROPE_LIVE_CORE_FRAC, ROPE_LIVE_CORE);
      } else {
        disc(ctx, x, y, r, ROPE_DEAD_FILL);
        ring(ctx, x, y, r * ROPE_RING_FRAC, r * ROPE_DEAD_WIDTH_FRAC, ROPE_DEAD_STROKE);
      }
      ctx.restore();
      return;
    }

    if (isLive) {
      var halo = ctx.createRadialGradient(x, y, 0, x, y, r * ROPE_LIVE_HALO_FRAC);
      halo.addColorStop(0, ROPE_LIVE_HALO);
      halo.addColorStop(0.70, ROPE_LIVE_HALO);
      halo.addColorStop(1, ROPE_LIVE_HALO_EDGE);
      ctx.save();
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(x, y, r * ROPE_LIVE_HALO_FRAC, 0, TAU); ctx.fill();
      ctx.restore();
    }

    var w = ROPE_ART_COIL_CELLS * s / ROPE_ART_COIL_TILE_FRAC;   // the object's ink spans COIL_TILE_FRAC of the tile
    var h = w;                                                     // square tiles
    var fx = (sprite.frame % ROPE_ART_COLS) * ROPE_ART_BOX;
    var fy = Math.floor(sprite.frame / ROPE_ART_COLS) * ROPE_ART_BOX;
    ctx.save();
    ctx.translate(x + out[0] * ROPE_ART_OUT_CELLS * s, y + out[1] * ROPE_ART_OUT_CELLS * s);   // the object sits a little OUTWARD of the square (S32, ROPE_ART_OUT_CELLS)
    /* GRAVITY DOES NOT ROTATE.
     *
     * This used to `ctx.rotate(Math.atan2(out[0], -out[1]))`, which pointed the
     * shaft OUTWARD so it could never lie over a dot. That kept the dots visible
     * and it destroyed the hang: measured on the four outward directions with
     * _qa-rope-edges.mjs, only the `up` cells read as a hanging rope. `left` and
     * `right` came out flat — a plaque with a gold blob on the end — and `down`
     * came out UPSIDE DOWN, coil on top and shaft below, reading as a lamp post.
     * A rope hangs downward whatever square it lands on, so the outward trick was
     * solving the dot problem with the wrong tool.
     *
     * The dot problem is solved where it belongs, in the ART: the sheet's alpha
     * is ramped in CELLS FROM THE ANCHOR (tools/build-props.py rope_alpha_ramp)
     * so nothing is opaque past 0.778 squares — the distance to the nearest
     * pellet, measured over all 154 LEGAL_ROPE cells. S38 made that ramp
     * two-dimensional, because an object with cords running SIDEWAYS can walk
     * over the pellet to its left while every row of a purely vertical ramp
     * still reads 1.00; the lateral profile is the same one shifted 0.10 squares
     * out, and the two are multiplied. The fade is baked into the PNG on purpose:
     * doing it here would mean another canvas composite, and
     * `_qa-xl-play.mjs` 13k exists because a canvas blit changed the board
     * plate's own rasterization.
     *
     * `out` still places the SIGN — that one genuinely belongs outside the board. */
    /* S37 · AND IT LIES IN THE BOARD'S PLANE (fix 4b, second half). The coil used to be drawn
     * axis-aligned at 0 degrees — a perfect circle on a 60-degree board, the single loudest "this
     * was composited on" tell in `detail-rope-live-4x.png`. (S38 removed the circle itself: the
     * object has no body of revolution left to betray the plane.) The square's own two axes are read off
     * the board's homography and applied as the sprite's basis, normalised on `ex` so the coil
     * keeps the width ROPE_ART_COIL_CELLS asks for and only the foreshortening and the shear
     * come in. PRESENTATION ONLY: the drop/hang sheets are untouched and the anchor fractions
     * still mean what they meant. */
    var pax = (ROPE_ART_PLANE_FOLLOW > 0 && cell) ? planeAxes(cell[0], cell[1]) : null;
    if (pax) {
      var exl = Math.sqrt(pax.ex[0] * pax.ex[0] + pax.ex[1] * pax.ex[1]);
      if (exl > 0) ctx.transform(pax.ex[0] / exl, pax.ex[1] / exl, pax.ey[0] / exl, pax.ey[1] / exl, 0, 0);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sprite.img, fx, fy, ROPE_ART_BOX, ROPE_ART_BOX,
                  -ROPE_ART_ANCHOR_X_FRAC * w, -ROPE_ART_ANCHOR_Y_FRAC * h, w, h);
    /* S37 · THE LAVA BOUNCE, FOR FREE. The dead rope's warm copy is the sheet that already exists:
     * `live` IS the same two sheets tinted towards LAVA_BOUNCE's own family at
     * ROPE_LIVE_IGNITE_ALPHA. So the rope catches the magma on its lava side with NO new texture —
     * which matters here more than anywhere: the rope sheets are 1536x1280, four times the pixels
     * of every other warm copy in the set, and texture pressure on this page is what 13k caught in
     * S28. The LIVE rope needs none: it is already ignited everywhere. */
    if (!isLive) {
      var warmRope = ropeSprite(true);
      if (warmRope) {
        drawLavaBounce(ctx, warmRope.img, fx, fy, ROPE_ART_BOX,
                       -ROPE_ART_ANCHOR_X_FRAC * w, -ROPE_ART_ANCHOR_Y_FRAC * h, w, h,
                       cell, ROPE_LAVA_BOUNCE_MUL);
      }
    }
    ctx.restore();

    /* S37c · THE CORE IS A GLOW, NOT A LID.
     *
     * This was an OPAQUE disc of ROPE_LIVE_CORE at 0.34r, painted over the coil's hole. Two
     * separate problems, and the second one is the reason it survived so long:
     *   ART   — the hole is an ELLIPSE now (a circular coil foreshortened by the 60 deg camera,
     *           tools/blender-props.py's whole rebuild), and a hard-edged CIRCLE of flat ember
     *           pasted over an elliptical hole is a sticker. Photographed at 4x.
     *   GATE  — 7b samples the core at 0..0.30r, and this disc is 0.34r and opaque, so 7b was
     *           measuring THIS DISC and nothing else. An assertion about "the object's own ink"
     *           was reading a constant the object never touches. Same defect class as S32's
     *           derived-residual and S28's outcome-record read; banked in the HANDOFF.
     * It is now a radial gradient in the rope's OWN live colour (ropeLiveRGBA, so the `deadrope`
     * poison reaches it like every other live surface): opaque only at the very centre, 0.62 by
     * 0.30 of the way out, and gone by 0.34r — so the hole GLOWS, and what the player sees
     * through it is the appendix's own warm stone, not a lid.
     * PREDICTED off the sheets before the run (annulus 0.341-0.451 cells, core 0-0.165, lane
     * 58,25,54, ignite 0.30): 7b's core sample goes 5.00:1 -> 3.80:1 normal (floor 3.0) and
     * 2.15:1 under the control, i.e. still RED where it must be. 7a is untouched: the gradient
     * ends at 0.187 cells and 7a's ring starts at 0.341. */
    if (isLive) {
      var core = ctx.createRadialGradient(x, y, 0, x, y, r * ROPE_LIVE_CORE_FRAC);
      core.addColorStop(0, ropeLiveRGBA(1));
      core.addColorStop(0.30, ropeLiveRGBA(0.62));
      core.addColorStop(1, ropeLiveRGBA(0));
      ctx.save();
      ctx.fillStyle = core;
      ctx.beginPath(); ctx.arc(x, y, r * ROPE_LIVE_CORE_FRAC, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }

  /** THE OPENED SQUARE. Tim, 2026-08-27: the appendix's stone "wordt opgelicht,
   *  gloeiend warm met gele kleur". Drawn under the rope and only while the rope
   *  is live, because that is exactly when the path onto it exists. */
  function drawAppendixGlow(ctx, x, y, s) {
    ctx.save();
    var g = ctx.createRadialGradient(x, y, 0, x, y, APPENDIX_GLOW_CELLS * s);
    g.addColorStop(0, APPENDIX_GLOW_CORE);
    g.addColorStop(1, APPENDIX_GLOW_EDGE);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, APPENDIX_GLOW_CELLS * s, 0, TAU); ctx.fill();
    var h = APPENDIX_SQUARE_CELLS * s * 0.5;
    ctx.lineWidth = Math.max(1, s * APPENDIX_EDGE_FRAC);
    ctx.strokeStyle = ROPE_LIVE_FILL;
    roundRectPath(ctx, x - h, y - h, 2 * h, 2 * h, s * 0.18);
    ctx.stroke();
    ctx.restore();
  }

  /** THE CASHOUT SIGN — the blank plaque, plus the word, drawn here in Geist.
   *
   *  The plaque stays AXIS-ALIGNED however the rope is turned: a word rotated
   *  onto its side would be the one thing on this board a player has to tilt
   *  their head to read. Only its POSITION follows the outward axis. */
  function drawSign(ctx, x, y, s, out, isLive, cell) {
    if (!cell) return;
    var pax = planeAxes(cell[0], cell[1]);
    var exl = Math.sqrt(pax.ex[0] * pax.ex[0] + pax.ex[1] * pax.ex[1]);
    if (!(exl > 0)) return;
    var oc = outwardCellsAt(cell);
    var K = SIGN_PROJ_K;

    /* THE PLANE. ex and ey are what one square spans on the canvas at THIS square; dividing both
     * by K gives a basis in which one local unit is 1/K of a square, so the font below is a
     * three-digit number of units instead of a fraction of a pixel. Nothing here is axis-aligned
     * any more — which is the whole point: the plate's top and bottom edges follow the cobbles. */
    ctx.save();
    ctx.translate(pax.o[0] + (pax.ex[0] * oc[0] + pax.ey[0] * oc[1]) * SIGN_OUT_CELLS,
                  pax.o[1] + (pax.ex[1] * oc[0] + pax.ey[1] * oc[1]) * SIGN_OUT_CELLS);
    ctx.transform(pax.ex[0] / K, pax.ex[1] / K, pax.ey[0] / K, pax.ey[1] / K, 0, 0);

    var w = SIGN_W_CELLS * K, h = SIGN_H_CELLS * K;
    var px1 = K / Math.max(exl, 1e-6);          // ONE canvas pixel, in local units
    ctx.globalAlpha = isLive ? SIGN_PLATE_LIVE_ALPHA : SIGN_PLATE_DEAD_ALPHA;

    /* THE SLAB — the lane's own two stones, lit from BELOW like every cobble on this map. */
    /* S37e · the plaque's own contact shadow, in the plaque's plane so it shears with it */
    ctx.save();
    ctx.fillStyle = PLAYER_SHADOW_FILL;
    ctx.beginPath();
    ctx.ellipse(0, h * 0.5 + PLAYER_SHADOW_RY_CELLS * K,
                w * 0.5 * SIGN_SHADOW_RX_FRAC, PLAYER_SHADOW_RY_CELLS * K, 0, 0, TAU);
    ctx.fill();
    ctx.restore();

    var grad = ctx.createLinearGradient(0, -h * 0.5, 0, h * 0.5);
    grad.addColorStop(0, SIGN_PLATE_SHADOW);
    grad.addColorStop(1, SIGN_PLATE_LIT);
    ctx.fillStyle = grad;
    roundRectPath(ctx, -w * 0.5, -h * 0.5, w, h, SIGN_CORNER_CELLS * K);
    ctx.fill();
    /* the recessed panel the word is cut into */
    ctx.fillStyle = SIGN_PLATE_RECESS;
    roundRectPath(ctx, -w * 0.5 + w * 0.045, -h * 0.5 + h * 0.13,
                  w * 0.91, h * 0.74, SIGN_CORNER_CELLS * K * 0.6);
    ctx.fill();
    /* the lower lip catching the magma — the cobbles' own edge treatment, no stroke round the rest */
    ctx.strokeStyle = SIGN_PLATE_EMBER;
    ctx.lineWidth = Math.max(px1, K * 0.012);
    ctx.beginPath();
    ctx.moveTo(-w * 0.5 + SIGN_CORNER_CELLS * K, h * 0.5 - ctx.lineWidth * 0.5);
    ctx.lineTo(w * 0.5 - SIGN_CORNER_CELLS * K, h * 0.5 - ctx.lineWidth * 0.5);
    ctx.stroke();

    /* THE WORD, BY THE ENGINE — never baked into the plate, and now CUT INTO it: a groove one
     * canvas pixel below the face, then the ember face on top. No shadowBlur: a bloom behind a
     * word is HUD chrome, and a carved letter is lit by the same thing the cobbles are.
     *
     * It is fitted to the recessed panel rather than trusted to a ratio, because the plaque is
     * drawn at 14-21px a square and one clipped letter is the whole sign.
     *
     * ⚠ THE BLINK IS HERE AND ONLY HERE, and it is switched by `isLive`, which
     * is `view.ropeLive` off the frozen HUD snapshot and nothing else. */
    var fpx = h * SIGN_TEXT_H_FRAC;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 ' + fpx.toFixed(2) + 'px ' + SIGN_FONT_STACK;
    var wide = ctx.measureText(SIGN_TEXT).width;
    if (wide > w * SIGN_TEXT_MAX_FRAC) {
      fpx = fpx * (w * SIGN_TEXT_MAX_FRAC) / wide;
      ctx.font = '700 ' + fpx.toFixed(2) + 'px ' + SIGN_FONT_STACK;
    }
    var ty = -h * 0.5 + h * SIGN_TEXT_CY_FRAC;
    /* ⚠ THE BLINK IS NOT THE WORD'S OPACITY ANY MORE. It used to be, and that is why the engraved
     * letters measured b* +30 against an ember family at b* +53: a translucent ember letter over
     * dark stone is a dull ember letter, whatever colour it was asked for. The CUT is opaque — a
     * groove and a lit face, both at the plate's own alpha — and the pulse is a second, HOTTER
     * pass on top, so the word never dims and never blooms. */
    var plateA = isLive ? SIGN_PLATE_LIVE_ALPHA : SIGN_PLATE_DEAD_ALPHA;
    ctx.globalAlpha = isLive ? plateA : plateA * SIGN_WORD_DEAD_ALPHA;
    ctx.fillStyle = SIGN_TEXT_GROOVE;
    ctx.fillText(SIGN_TEXT, 0, ty + px1);
    ctx.fillStyle = SIGN_TEXT_FILL;
    ctx.fillText(SIGN_TEXT, 0, ty);
    if (isLive) {
      ctx.globalAlpha = plateA * SIGN_BLINK_FLOOR * blinkPhase();
      ctx.fillStyle = SIGN_TEXT_HOT;
      ctx.fillText(SIGN_TEXT, 0, ty);
    }
    var fl = cashFlare();                 // r4a cash-out flare
    if (fl > 0.004) { ctx.globalAlpha = fl; ctx.fillStyle = SIGN_TEXT_HOT; ctx.fillText(SIGN_TEXT, 0, ty); }
    ctx.restore();
  }

  /** Which sheet the Buster shows: the direction of the segment it is on, memoised
   *  so a held hunter (search) keeps looking where it last walked. A pure function
   *  of the walk geometry — identical for a real and a fake Buster (13k). */
  function hunterFacing(h) {
    var g = hunterSegment(h);
    if (g.b && (g.d[0] || g.d[1])) play.hunterFacing = facingOf(g.d);
    return play.hunterFacing || HUNTER_FACING_AT_SPAWN;
  }

  /** R6 · WHICH CLIP SHEET AND WHICH FRAME the Buster shows at THIS instant.
   *
   *  A pure function of `h.stage` and `h.t` and nothing else — no wall clock, no random, no read of
   *  the seal (13k). Returns null for the stages that show the walk sheet ('approach', 'approach2')
   *  and for a hunter whose clip sheets are not all in and lit yet, so the existing flat + loom path
   *  is what paints until then; a placeholder is never reached through here.
   *
   *  The frame is clamped into 0..HUNTER_CLIP_FRAMES[clip]-1 for the one-shots (the last frame is
   *  the pose the clip hands over in, and holding it is correct) and wrapped for the 'caught' loop.
   *
   *  'caught' is two clips, in order: the lunge finishing (the reach and the impact are drawn while
   *  he is already standing on you, because the lunge STAGE is a single 62 ms step) and then the
   *  caught loop. Both are measured from h.t, which resets to 0 when 'caught' begins. */
  function hunterClip(h) {
    if (!h || !hunterClipsReady()) return null;
    /* S35: the frame count is the CLIP's, not a global — see HUNTER_CLIP_FRAMES. */
    function once(clip, t, span) { return clipFrame(HUNTER_CLIP_FRAMES[clip], t, span); }
    if (h.stage === 'search') return { clip: 'search', frame: once('search', h.t, HUNTER_SEARCH_MS) };
    if (h.stage === 'lunge') return { clip: 'lunge', frame: once('lunge', h.t, HUNTER_CLIP_LUNGE_MS) };
    if (h.stage === 'caught') {
      var lt = HUNTER_STEP_MS + h.t;                    // the lunge clip carried on across the stage line
      if (lt < HUNTER_CLIP_LUNGE_MS) return { clip: 'lunge', frame: once('lunge', lt, HUNTER_CLIP_LUNGE_MS) };
      var ct = h.t - (HUNTER_CLIP_LUNGE_MS - HUNTER_STEP_MS), CF = HUNTER_CLIP_FRAMES.caught;
      return { clip: 'caught', frame: Math.floor(ct / HUNTER_CLIP_CAUGHT_MS * CF) % CF };
    }
    if (h.stage === 'withdraw') return { clip: 'withdraw', frame: once('withdraw', h.t, HUNTER_CLIP_WITHDRAW_MS) };
    return null;
  }

  /** R6: the VISOR's own envelope through a clip, as a fraction of full loom — the keyed emissive of
   *  tools/blender-clips-warden.py, coarsely, so the additive blob follows the sheet instead of
   *  fighting it. `u` is the clip's progress, 0..1. The search FLARE is the whole point of the search
   *  clip and it has to read even when he is nowhere near the player, so this is maxed with the loom
   *  weight rather than multiplied by it. */
  function hunterClipGlow(clip, u) {
    if (clip === 'search') {
      if (u < 0.72) return 0.35;
      if (u < 0.80) return 0.35 + (u - 0.72) / 0.08 * 0.65;
      return Math.max(0.35, 1 - (u - 0.80) / 0.20 * 0.55);
    }
    if (clip === 'lunge') {
      if (u < 0.10) return 0.30;
      if (u < 0.22) return 0.30 + (u - 0.10) / 0.12 * 0.70;
      return 0.75;
    }
    if (clip === 'caught') return 0.55 + 0.45 * (0.5 - 0.5 * Math.cos(u * TAU));
    if (clip === 'withdraw') return Math.max(0, 0.9 - u / 0.34);
    return 0;
  }

  /** R6: the ENGINE half of the warden's aliveness — a lean, a start coil, a hard settle and a slow
   *  breath, all on h.t, composed on top of whatever sheet hunterClip() picked. Scale and rotation
   *  only: it moves the PAINT, never a position, a speed or a hit radius. */
  function hunterAlive(h) {
    var sx = 1, sy = 1, rot = 0;
    if (!h) return { sx: sx, sy: sy, rot: rot };
    var st = h.stage, t = h.t;
    if (st === 'approach' || st === 'approach2' || st === 'lunge' || st === 'withdraw') {
      /* the lean, proportional to his speed — which the hunter rule holds constant, so this is a
       * constant lean into the way he is walking, and it vanishes on a vertical leg */
      var g = hunterSegment(h);
      var lean = Math.min(1, (1000 / HUNTER_STEP_MS) / HUNTER_ALIVE_LEAN_REF) * HUNTER_ALIVE_LEAN_DEG * Math.PI / 180;
      rot += (g.d[0] || 0) * lean;
    }
    if ((st === 'approach2' || st === 'lunge') && t < HUNTER_ALIVE_START_MS) {
      var u = t / HUNTER_ALIVE_START_MS, k = Math.sin(u * Math.PI), f = (u < 0.5 ? 1 : -0.6);
      sy *= 1 - HUNTER_ALIVE_SQUASH * k * f; sx *= 1 + HUNTER_ALIVE_SQUASH * 0.6 * k * f;
    }
    if (st === 'search' && t < HUNTER_ALIVE_SETTLE_MS) {
      var v = t / HUNTER_ALIVE_SETTLE_MS, o = easeOutBack(v) - 1;
      sy *= 1 - HUNTER_ALIVE_SQUASH * 1.1 * o * 3; sx *= 1 + HUNTER_ALIVE_SQUASH * 0.7 * o * 3;
    }
    if (st === 'search' || st === 'caught') {
      /* S38c item 2 — ON THE SHARED CLOCK, NOT ON h.t. Everything else in this function is
       * measured from the stage the warden is in, and correctly so: a coil belongs to the leg
       * that starts it. The BREATH does not — it was on h.t too, which re-zeroed his breath
       * every time he planted, so it had NO stable relation to the ghosts and a phase constant
       * would have meant nothing. Idle breath is world time. Moved to play.clockMs, the same
       * clock the thief and the four ghosts breathe on, which is what makes HUNTER_BREATH_PHASE
       * a measurable 0.047 s of separation instead of a decoration. Still a pure function of the
       * clock and two constants: 13k's two traces run the same clock, so it cancels there. */
      var b = breathSine(HUNTER_BREATH_HZ, HUNTER_BREATH_PHASE);
      sy *= 1 + HUNTER_BREATH * b; sx *= 1 - HUNTER_BREATH * 0.6 * b;
    }
    return { sx: sx, sy: sy, rot: rot };
  }

  /* S47 · THE WARDEN ARRIVES AND LEAVES, HE DOES NOT POP. He used to be drawn at full alpha on his
   * first frame (47 of 47 episodes, 5.4-12 squares from the thief) and gone at full alpha on the
   * frame the withdraw ends (39 of 39). Now alpha and scale (about his base line, shadow with it)
   * ramp over HUNTER_APPEAR_MS from the start of 'approach' and over the last HUNTER_VANISH_MS of
   * 'withdraw' (all of it if the withdraw is shorter). Read off h.t, the Buster's own clock, so a fake
   * and a real Buster are the same picture until the reveal (13k). Paint only; the walk, its timing
   * and the stage machine are untouched. Reduced motion: the fade stays, the scale does not. */
  var HUNTER_APPEAR_MS = 170;
  var HUNTER_VANISH_MS = 170;
  var HUNTER_APPEAR_SCALE0 = 0.72;
  function hunterAppear(h) {
    if (!h) return 1;
    if (h.stage === 'approach') return smooth01(h.t / HUNTER_APPEAR_MS);
    if (h.stage === 'withdraw') {
      var W = h.withdrawSteps * HUNTER_STEP_MS;
      return W > 0 ? smooth01((W - h.t) / Math.min(HUNTER_VANISH_MS, W)) : 1;
    }
    return 1;
  }

  function drawHunter(ctx, x, y, s) {
    var r = HUNTER_RADIUS_CELLS * s;
    ctx.save();
    var app = hunterAppear(play.hunter);
    var appS = (app < 1 && !prefersReducedMotionXL()) ? HUNTER_APPEAR_SCALE0 + (1 - HUNTER_APPEAR_SCALE0) * app : 1;
    if (app < 1) ctx.globalAlpha = ctx.globalAlpha * app;
    if (!hunterArtReady()) {
      /* NO ART YET — the blood disc, unchanged. */
      disc(ctx, x, y, r + HUNTER_RIM_CELLS * s, HUNTER_RIM);
      disc(ctx, x, y, r, HUNTER_PLACEHOLDER_FILL);
      disc(ctx, x, y, r * HUNTER_CORE_FRAC, HUNTER_CORE);
      ctx.restore();
      return;
    }
    var ra = HUNTER_ART_RADIUS_CELLS * s;
    /* THE HUNTER'S OWN CLOCK, not play.clockMs: 13k compares a fake and a real
     * Buster frame by frame from the moment each fired, and the free-running
     * presentation clock is a different number at those two moments. h.t is the
     * time since THIS Buster fired, stepped by the same dt in both runs — the
     * same frame and the same bob for both, by construction. */
    var ht = play.hunter ? play.hunter.t : 0;
    /* S35 · OPTION E — his walk phase is his own TRAVEL, not a fixed cadence. He crosses one square
     * every HUNTER_STEP_MS at a speed the hunter rule holds constant, so h.t / HUNTER_STEP_MS IS
     * the distance he has walked in squares — which keeps this a pure function of h.t and nothing
     * else, exactly as 13k requires (a fake Buster and a real one are the same picture). */
    var hph = ht / HUNTER_STEP_MS / HUNTER_WALK_CELLS_PER_CYCLE;
    var frame = Math.floor(hph * PLAYER_ART_FRAMES) % PLAYER_ART_FRAMES;
    var rise = 0.5 - 0.5 * Math.cos(hph * TAU);
    /* S38 · the facing is read BEFORE the shadow now, because the shadow's drop is derived from
     * the warden's own foot line in THAT facing (see the ONE SHADOW RULE block). */
    var face = hunterFacing(play.hunter);
    var hdrop = shadowDrop('hunter', face, HUNTER_ART_LIFT_CELLS, HUNTER_ART_RADIUS_CELLS,
                           PLAYER_SHADOW_RY_CELLS * 1.2, HUNTER_ART_SHADOW_DROP_CELLS);
    /* S46 r2 (Tim, 2026-11-13: the thief's rule for the warden too) · the contact shadow is centred
     * ON his logical point and the whole figure — sheet, clip, loom, lava bounce, visor glow, the
     * aliveness pivot — is raised by that same per-facing drop (0.90-1.28 squares), so his feet meet
     * the ellipse's top edge exactly as the one shadow rule had it; only the anchor moved. */
    var lift = (HUNTER_ART_LIFT_CELLS + hdrop) * s + rise * HUNTER_ART_BOB_FRAC * ra;
    var shrink = 1 - PLAYER_SHADOW_RISE_SHRINK * rise;
    var sx = (frame % PLAYER_ART_COLS) * PLAYER_ART_BOX;
    var sy = Math.floor(frame / PLAYER_ART_COLS) * PLAYER_ART_BOX;
    ctx.fillStyle = PLAYER_SHADOW_FILL;
    ctx.beginPath();
    ctx.ellipse(x, y,
                PLAYER_SHADOW_RX_CELLS * s * shrink * 1.2 * appS, PLAYER_SHADOW_RY_CELLS * s * shrink * 1.2 * appS, 0, 0, TAU);
    ctx.fill();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    /* R5 · THE LOOM. The weight is the lane distance from the warden's square to the player's, so it
     * is the same number for a fake and a real Buster (13k) and it moves only when one of them moves.
     * The flat sheet is skipped once the loom is essentially full, so the two are never both drawn
     * at partial alpha over the same AA edge for longer than the cross-fade itself. ⚠ globalAlpha is
     * MULTIPLIED, never reset to a literal 1: the tintfake control injects 0.99 on this context and a
     * reset would silence it. */
    var loomW = hunterLoomWeight();
    /* R6 · THE RIG. The aliveness is a scale/rotate about the sprite's own BASE LINE (where the cloak
     * meets the ground), the same anchor drawPlayer uses, so a squash never lifts him off the square.
     * The shadow above is deliberately outside it: a breathing shadow reads as a bug. */
    var hv = hunterAlive(play.hunter);
    var cl = hunterClip(play.hunter);
    var baseY = y - lift + ra * PLAYER_ART_FIT_FRAC;
    ctx.save();
    /* S47: the spawn/withdraw scale is about his own MIDDLE (the box centre), so materialising does
     * not push the body along his path; the rig below stays about the base line. */
    if (appS !== 1) { ctx.translate(x, y - lift); ctx.scale(appS, appS); ctx.translate(-x, -(y - lift)); }
    ctx.translate(x, baseY); ctx.rotate(hv.rot); ctx.scale(hv.sx, hv.sy); ctx.translate(-x, -baseY);
    if (cl) {
      /* A CLIP IS PLAYING. It replaces BOTH the flat and the loom sheet: the loom set is the walk pose
       * pitched forward, and cross-fading it over a lunging or sweeping body would ghost two different
       * poses over each other. The visor glow stays — it is the read that carries at 44 px — and takes
       * the LOUDER of the loom weight and the clip's own keyed envelope, so the search flare fires
       * even when he is six squares away and the loom weight is 0. */
      var csx = (cl.frame % PLAYER_ART_COLS) * PLAYER_ART_BOX;
      var csy = Math.floor(cl.frame / PLAYER_ART_COLS) * PLAYER_ART_BOX;
      ctx.drawImage(art.hclip[cl.clip][face], csx, csy, PLAYER_ART_BOX, PLAYER_ART_BOX,
                    x - ra, y - lift - ra, 2 * ra, 2 * ra);
      drawVisorGlow(ctx, face, x, y - lift - ra, ra,
                    Math.max(loomW, hunterClipGlow(cl.clip, cl.frame / (HUNTER_CLIP_FRAMES[cl.clip] - 1))), ht);
    } else {
      /* S37 · the square he is STANDING on — hunterSegment(h).a, the same pure read
       * hunterLoomWeight() makes. No clock, no seal: a fake and a real Buster get the same bounce. */
      var hseg = hunterSegment(play.hunter);
      var hcell = hseg && hseg.a ? hseg.a : null;
      if (loomW < HUNTER_LOOM_HARD) {
        ctx.drawImage(art.hunter[face], sx, sy, PLAYER_ART_BOX, PLAYER_ART_BOX,
                      x - ra, y - lift - ra, 2 * ra, 2 * ra);
        drawLavaBounce(ctx, art.hunterWarm[face], sx, sy, PLAYER_ART_BOX,
                       x - ra, y - lift - ra, 2 * ra, 2 * ra, hcell);
      }
      if (loomW > 0) {
        var ga = ctx.globalAlpha;
        ctx.globalAlpha = ga * loomW;
        ctx.drawImage(art.loom[face], sx, sy, PLAYER_ART_BOX, PLAYER_ART_BOX,
                      x - ra, y - lift - ra, 2 * ra, 2 * ra);
        drawLavaBounce(ctx, art.loomWarm[face], sx, sy, PLAYER_ART_BOX,
                       x - ra, y - lift - ra, 2 * ra, 2 * ra, hcell);
        ctx.globalAlpha = ga;
        drawVisorGlow(ctx, face, x, y - lift - ra, ra, loomW, ht);
      }
    }
    ctx.restore();
    ctx.restore();
  }

  /** R5: how far into the loom the Buster is — 1 when he is on the player, 0 at HUNTER_LOOM_CELLS
   *  lane squares out (breadth-first over the same walkability, no tunnel). A pure function of two
   *  squares; the BFS is memoised on the player's square so it runs when the player steps, not every
   *  frame. Nothing here reads a wall clock, so a fake and a real Buster get the same number. */
  var loomDist = { col: -1, row: -1, d: null };
  function hunterLoomWeight() {
    if (!loomArtReady() || !play.hunter) return 0;
    var g = hunterSegment(play.hunter);
    if (!g || !g.a) return 0;
    var W = B.MOVE.cols, H = B.MOVE.rows;
    var c = g.a[0], r = g.a[1];
    if (c < 0 || c >= W || r < 0 || r >= H) return 0;
    if (loomDist.col !== play.col || loomDist.row !== play.row || !loomDist.d) {
      loomDist = { col: play.col, row: play.row, d: laneDistances(play.col, play.row) };
    }
    var dd = loomDist.d[r * W + c];
    if (dd < 0) return 0;                                   // off the lane graph: no loom, no guess
    return Math.max(0, Math.min(1, 1 - dd / HUNTER_LOOM_CELLS));
  }

  /** R5: the visor emissive — an additive blob on the red band, brightening and pulsing with the
   *  loom. The pulse phase is `ht`, the Buster's OWN clock (13k). U has no visor: that is his back. */
  function drawVisorGlow(ctx, face, x, top, ra, w, ht) {
    var v = HUNTER_LOOM_VISOR[face];
    if (!v) return;
    var gx = x + (v[0] - 0.5) * 2 * ra, gy = top + v[1] * 2 * ra;
    var gr = HUNTER_LOOM_GLOW_R_CELLS * ra * (0.7 + 0.5 * w);
    var pulse = 0.82 + 0.18 * Math.sin(ht / 1000 * HUNTER_LOOM_PULSE_HZ * TAU);
    var a = HUNTER_LOOM_GLOW_ALPHA * w * pulse;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
    grad.addColorStop(0, 'rgba(' + HUNTER_LOOM_GLOW_RGB + ',' + a.toFixed(4) + ')');
    grad.addColorStop(0.55, 'rgba(' + HUNTER_LOOM_GLOW_RGB + ',' + (a * 0.35).toFixed(4) + ')');
    grad.addColorStop(1, 'rgba(' + HUNTER_LOOM_GLOW_RGB + ',0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(gx, gy, gr, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function ghostsReady() { return art.ghostLoaded >= GHOST_COLOURS.length * PLAYER_ART_KEYS.length; }
  /* R7: 4 colours x 4 clips x 4 facings = 64 sheets. Until every one of them is in, ghostClip()
   * returns null and the WALK sheet is what plays — a half-loaded clip set can never show. */
  function ghostClipsReady() {
    return art.ghostClipLoaded >= GHOST_COLOURS.length * GHOST_CLIPS.length * PLAYER_ART_KEYS.length
        && art.ghostClipManifests >= GHOST_CLIPS.length;      // S35: and every frame count is settled
  }

  function ghostHash(i, step) {
    var h = (GHOST_SEED ^ (i * 0x9e3779b1) ^ (step * 0x85ebca6b)) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0; h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
    return (h ^ (h >>> 15)) >>> 0;
  }
  function ghostOpen(col, row, d) {
    var c = col + d[0], r = row + d[1];
    if (c < 0 || c >= B.MOVE.cols) return false;         // no tunnel for the ghosts
    return B.isWalkable(c, r);
  }
  function ghostSpawnCells() {
    var cx = Math.floor(B.MOVE.cols / 2), cy = Math.floor(B.MOVE.rows / 2), out = [];
    for (var ring = 0; ring < 30 && out.length < GHOST_COLOURS.length; ring++) {
      for (var dx = -ring; dx <= ring && out.length < GHOST_COLOURS.length; dx++) {
        for (var dy = -ring; dy <= ring && out.length < GHOST_COLOURS.length; dy++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
          var c = cx + dx, r = cy + dy;
          if (B.isWalkable(c, r) && !out.some(function (o) { return Math.abs(o[0] - c) + Math.abs(o[1] - r) < 4; })) out.push([c, r]);
        }
      }
    }
    return out;
  }
  function ghostsInit() {
    var cells = ghostSpawnCells();
    play.ghosts = GHOST_COLOURS.map(function (c, i) {
      var cell = cells[i] || cells[0] || [SPAWN[0], SPAWN[1]];
      return { col: cell[0], row: cell[1], dir: null, prog: 0, step: i * 7, pdir: null,
               tauntAtMs: -1e9, spookAtMs: -1e9, strikeAtMs: -1e9,      // R7: three PAINT timestamps
               /* S44 - the two standing<->moving stamps the s41 `move_in` / `move_out` clips are
                * derived from. Written by updateGhosts below, read by NOTHING on the s38 path. */
               moveInAtMs: -1e9, moveOutAtMs: -1e9 };
    });
  }
  /** R7 · THE ALIVENESS BEATS. Called once, from updateGhosts, at the moment a ghost steps ONTO a
   *  new square, and only when it is not chasing. It writes two timestamps that nothing but the
   *  paint ever reads, out of state the ghost trace already covers — the square the ghost is on
   *  against the player's square, and ghostHash(i, step), the same hash that picks the lane. So the
   *  walker stays the pure function of (seed, ghost, step) that _qa-ghost-trace.mjs proves, and the
   *  beats are the same in any two runs of the same seed.
   *
   *  A near-miss beats a taunt: a ghost that has just brushed past the thief is startled, not
   *  cheeky, and the cooldown stops a ghost walking alongside the player spooking every square. */
  function ghostBeat(g, i) {
    var t = play.clockMs;
    if (Math.abs(g.col - play.col) + Math.abs(g.row - play.row) <= GHOST_SPOOK_CELLS) {
      if (t - g.spookAtMs >= GHOST_SPOOK_COOLDOWN_MS) g.spookAtMs = t;
      return;
    }
    if (ghostHash(i, g.step) % GHOST_TAUNT_EVERY === 0 && t - g.tauntAtMs >= GHOST_TAUNT_MS) g.tauntAtMs = t;
  }
  /** `i` is the ghost's index; it is passed explicitly so ghostPeek (R4) can ask the same question
   *  of a PROBE object that is not in play.ghosts. Omitted, it is looked up as before. */
  function ghostPick(g, i) {
    var open = [], back = g.dir ? [-g.dir[0], -g.dir[1]] : null;
    for (var k = 0; k < 4; k++) {
      var d = GHOST_DIRS[k];
      if (back && d[0] === back[0] && d[1] === back[1]) continue;
      if (ghostOpen(g.col, g.row, d)) open.push(d);
    }
    if (!open.length) return back && ghostOpen(g.col, g.row, back) ? back : null;
    return open[ghostHash(i === undefined ? play.ghosts.indexOf(g) : i, g.step) % open.length];
  }
  /** R4, EYES LEAD: the direction this ghost WILL take when it reaches the square ahead — the same
   *  question updateGhosts asks one moment later, asked here on a throwaway probe so the walker is
   *  never advanced. Returns null while it is chasing, at the board edge, or into a wall. */
  function ghostPeek(g, i) {
    if (!g.dir) return null;
    var nc = g.col + g.dir[0], nr = g.row + g.dir[1];
    if (!ghostOpen(g.col, g.row, g.dir)) return null;
    return ghostPick({ col: nc, row: nr, dir: g.dir, step: g.step + 1 }, i);
  }
  /** The chaser's next direction: the open neighbour with the smallest lane distance to the player. */
  function chasePick(g, dist) {
    var W = B.MOVE.cols, best = null, bd = Infinity;
    for (var k = 0; k < 4; k++) {
      var d = GHOST_DIRS[k], nc = g.col + d[0], nr = g.row + d[1];
      if (!ghostOpen(g.col, g.row, d)) continue;
      var dd = dist[nr * W + nc];
      if (dd >= 0 && dd < bd) { bd = dd; best = d; }
    }
    return best;
  }

  function updateGhosts(dtMs) {
    if (!play.ghosts) ghostsInit();
    var k = play.tik;
    if (k && k.strikeAtMs !== null && play.clockMs - k.strikeAtMs >= TIK_STRIKE_MS) play.tik = k = null;   // the blow is dealt; walk on
    var chaseDist = (k && k.strikeAtMs === null) ? laneDistances(play.col, play.row) : null;
    for (var i = 0; i < play.ghosts.length; i++) {
      var g = play.ghosts[i];
      var chasing = !!k && k.ghost === i;
      if (chasing && k.strikeAtMs !== null) continue;   // striking: it stands on the player for TIK_STRIKE_MS
      var left = (chasing ? TIK_RUN_CELLS_PER_S : GHOST_SPEED_CELLS_PER_S) * (dtMs / 1000), guard = 0;
      while (left > 0 && guard++ < 128) {
        if (chasing && g.col === play.col && g.row === play.row) { k.strikeAtMs = play.clockMs; play.hitAtMs = play.clockMs; g.strikeAtMs = play.clockMs; g.prog = 0; g.dir = null; g.pdir = null; g.moveOutAtMs = play.clockMs; break; }
        /* S44 - DEPARTURE FROM STANDING. This branch is the ONLY place a ghost goes from no
         * direction to a direction, so it is the only place `move_in` can start. The stamp is one
         * assignment and nothing on the s38 path reads it - the same shape as S40's `play.eatAtMs`
         * (written on both sets, read on one). It is written here rather than derived in the paint
         * because the paint cannot tell a from-standstill start from a straight-through junction:
         * the walker's previous-direction field is null for BOTH (it is set only when the heading actually changed). */
        if (!g.dir) { g.dir = chasing ? chasePick(g, chaseDist) : ghostPick(g); g.step += 1; g.pdir = null; if (!g.dir) break; g.moveInAtMs = play.clockMs; }
        var need = 1 - g.prog;
        if (left < need) { g.prog += left; break; }
        left -= need;
        g.col += g.dir[0]; g.row += g.dir[1]; g.prog = 0;
        g.step += 1;
        if (chasing && g.col === play.col && g.row === play.row) { k.strikeAtMs = play.clockMs; play.hitAtMs = play.clockMs; g.strikeAtMs = play.clockMs; g.dir = null; g.pdir = null; g.moveOutAtMs = play.clockMs; break; }
        var od = g.dir;                                    // R4: the heading it came in on, for the turn-lean
        g.dir = chasing ? chasePick(g, chaseDist) : ghostPick(g);
        g.pdir = (od && g.dir && (g.dir[0] !== od[0] || g.dir[1] !== od[1])) ? od : null;
        /* S44 - ARRIVAL WITH NOWHERE TO GO: the pick came back null, so the walker has stopped on
         * this square (moving -> standing). One assignment, read by the s41 paint only. On this
         * maze ghostPick always has `back` and chasePick a neighbour, so it is the third stamp
         * for completeness; the two that fire in play are the strike ones above. */
        if (!g.dir) g.moveOutAtMs = play.clockMs;
        if (!chasing) ghostBeat(g, i);                     // R7: the taunt / spook timestamps (paint only)
      }
    }
  }
  /** Where ghost i is at this instant, in cell coordinates (fractional along its segment) + facing. */
  function ghostPose(i) {
    if (!play.ghosts) ghostsInit();
    var g = play.ghosts[i];
    var x = g.col + (g.dir ? g.dir[0] * g.prog : 0), y = g.row + (g.dir ? g.dir[1] * g.prog : 0);
    var dir = g.dir ? facingOf(g.dir) : 'D';
    return { x: x, y: y, dir: dir };
  }

  /** A tik was dealt: the next ghost leaves its line. */
  /** Breadth-first lane distances from a square (no tunnel), as a flat Int16Array over the MOVE grid. */
  function laneDistances(col, row) {
    var W = B.MOVE.cols, H = B.MOVE.rows, dist = new Int16Array(W * H); dist.fill(-1);
    var q = [[col, row]], head = 0; dist[row * W + col] = 0;
    while (head < q.length) {
      var c = q[head][0], r = q[head][1]; head++;
      var d0 = dist[r * W + c];
      for (var k = 0; k < 4; k++) {
        var nc = c + GHOST_DIRS[k][0], nr = r + GHOST_DIRS[k][1];
        if (nc < 0 || nc >= W || nr < 0 || nr >= H) continue;
        if (dist[nr * W + nc] >= 0 || !B.isWalkable(nc, nr)) continue;
        dist[nr * W + nc] = d0 + 1; q.push([nc, nr]);
      }
    }
    return dist;
  }

  function onTik() {
    if (!play.ghosts) ghostsInit();
    if (play.tik) return;                       // one chase at a time: the runner already out is the blow
    var dist = laneDistances(play.col, play.row), W = B.MOVE.cols;
    var i = 0, best = Infinity;
    for (var k = 0; k < play.ghosts.length; k++) {
      var g = play.ghosts[k], d = dist[g.row * W + g.col];
      if (d >= 0 && d < best) { best = d; i = k; }
    }
    play.tikCount += 1;
    play.tik = { ghost: i, atMs: play.clockMs, strikeAtMs: null };
  }

  function easeInOut(t) { return t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t); }

  /** The unit SCREEN vector of a lane direction taken from a ghost's square — the board is drawn in
   *  projection, so 'left' is not a screen axis and the lean has to be measured, not assumed. */
  function ghostScreenDir(g, d) {
    var a = B.cellToScreen(g.col, g.row), b = B.cellToScreen(g.col + d[0], g.row + d[1]);
    var dx = b[0] - a[0], dy = b[1] - a[1], n = Math.sqrt(dx * dx + dy * dy) || 1;
    return [dx / n, dy / n];
  }

  /** R4 · THE TURN-LEAN. Presentation only: writes `lean`, `stretchX`, `stretchY` and (for the eyes)
   *  `dir` onto the pose that drawGhosts is about to use, and touches NOTHING on the walker. The
   *  phase comes out of g.prog: at GHOST_SPEED_CELLS_PER_S, g.prog IS the time into this square, so
   *  no clock and no timestamp is needed and the whole effect stays a function of the walker's own
   *  state. Skipped while chasing — the sprint has its own tall-and-narrow lean already. */
  function ghostTurnLean(i, out) {
    var g = play.ghosts[i];
    if (!g || !g.dir) return;
    if (play.tik && play.tik.ghost === i) return;
    var per = 1000 / GHOST_SPEED_CELLS_PER_S;                 // ms to cross one square
    /* R7 · E1 AT THE JUNCTIONS. Anticipation into the turn (squash: wider and shorter, ramping up
     * over the last GHOST_JUNCTION_MS of the square it is crossing, but only if it is ACTUALLY going
     * to turn there — ghostPeek answers that on a throwaway probe) and follow-through out of it
     * (stretch: taller and narrower, decaying over the first GHOST_JUNCTION_MS of the new square).
     * Both are read off g.prog, like the lean; both MULTIPLY into stretchX/stretchY so the R4 lean
     * keeps its own effect and assertion 4's list of pose keys does not grow. */
    var jx = 1, jy = 1, left = (1 - g.prog) * per;
    if (left < GHOST_JUNCTION_MS) {
      var nd = ghostPeek(g, i);
      if (nd && (nd[0] !== g.dir[0] || nd[1] !== g.dir[1])) {
        var q = 1 - left / GHOST_JUNCTION_MS;                 // 0 -> 1 as it arrives
        jx *= 1 + GHOST_JUNCTION_SQUASH * q; jy *= 1 - GHOST_JUNCTION_SQUASH * q;
      }
    }
    if (g.pdir && g.prog * per < GHOST_JUNCTION_MS) {
      /* S47: the pose is CONTINUOUS across the junction. Before, the squash ended at full and the
       * stretch began at full in the next frame (wide-short to narrow-tall in one frame, 5.6 px
       * against a 1.2 px walk step). Now the squash it arrived with decays over the first half of
       * the window while the stretch rises from zero and settles, both off g.prog as before. */
      var ju = g.prog * per / GHOST_JUNCTION_MS;               // 0 -> 1 leaving the turn cell
      var qa = Math.min(1, ju / 0.5), qc = 1 - qa * qa * (3 - 2 * qa), r = Math.sin(Math.PI * ju);   // smoothstep, inline
      jx *= (1 + GHOST_JUNCTION_SQUASH * qc) * (1 - GHOST_JUNCTION_STRETCH * r);
      jy *= (1 - GHOST_JUNCTION_SQUASH * qc) * (1 + GHOST_JUNCTION_STRETCH * r);
    }
    if (jx !== 1 || jy !== 1) { out.stretchX = (out.stretchX || 1) * jx; out.stretchY = (out.stretchY || 1) * jy; }
    if (g.pdir) {
      var since = g.prog * per;
      if (since < GHOST_LEAN_MS) {
        /* S47: the lean EASES IN (smoothstep over 0.28 of the lean window, 70 ms) instead of starting
         * at full 12 deg. Inline and off GHOST_LEAN_MS alone: this function must stay self-contained. */
        var li = Math.min(1, since / (GHOST_LEAN_MS * 0.28));
        var e = (1 - easeOutBack(since / GHOST_LEAN_MS)) * li * li * (3 - 2 * li);
        var v = ghostScreenDir(g, g.dir);
        out.lean = GHOST_LEAN_DEG * Math.PI / 180 * e * v[0];
        out.stretchX = (out.stretchX || 1) * (1 + GHOST_LEAN_STRETCH * e * Math.abs(v[0]));   // R7: composed with the junction beat
        out.stretchY = (out.stretchY || 1) * (1 + GHOST_LEAN_STRETCH * e * Math.abs(v[1]));
      }
    }
    if ((1 - g.prog) * per < GHOST_EYES_LEAD_MS) {             // the pupils get there two frames first
      var nd = ghostPeek(g, i);
      if (nd) out.dir = facingOf(nd);
    }
  }

  /** R7 · WHICH SHEET AND FRAME GHOST i SHOWS NOW. Priority, highest first:
   *
   *    strike   from g.strikeAtMs, once, over GHOST_STRIKE_CLIP_MS (the last frame is HELD if the
   *             hold outlives the clip — it cannot today, TIK_STRIKE_MS is 180 and the clip 500)
   *    sprint   while this ghost is the chaser and has not struck yet — a LOOP off the clock
   *    spook    from g.spookAtMs, once, over GHOST_SPOOK_MS
   *    taunt    from g.tauntAtMs, once, over GHOST_TAUNT_MS
   *    (null)   the walk sheet
   *
   *  A pure function of play.clockMs and the ghost's own record; it mutates nothing, and the same
   *  inputs give the same {clip, frame} in any two runs. Returns null until every clip sheet is in.
   */
  function ghostClip(i, g) {
    if (!g || !ghostClipsReady()) return null;
    var t = play.clockMs, k = play.tik;
    /* S35: each clip plays its OWN frames over its OWN duration — frames/durationMs, never a global
     * 24 fps — so the second builder can re-render strike and spook at any frame count without an
     * engine edit (GHOST_CLIP_FRAMES is filled from the manifests before the sheets read ready). */
    var fr = function (clip, dt, span) {
      return { clip: clip, frame: clipFrame(GHOST_CLIP_FRAMES[clip], dt, span) };
    };
    var hit = t - g.strikeAtMs;
    if (hit >= 0 && hit < GHOST_STRIKE_CLIP_MS) return fr('strike', hit, GHOST_STRIKE_CLIP_MS);
    if (k && k.ghost === i && k.strikeAtMs === null) {
      var SF = GHOST_CLIP_FRAMES.sprint;
      return { clip: 'sprint', frame: Math.floor(t / GHOST_SPRINT_LOOP_MS * SF) % SF };
    }
    var boo = t - g.spookAtMs;
    if (boo >= 0 && boo < GHOST_SPOOK_MS) return fr('spook', boo, GHOST_SPOOK_MS);
    var cheek = t - g.tauntAtMs;
    if (cheek >= 0 && cheek < GHOST_TAUNT_MS) return fr('taunt', cheek, GHOST_TAUNT_MS);
    return null;
  }

  /* S47 (2026-11-14, the owner after playing: "the monsters really jump to the thief, it looks bad;
   * make the running smoother") · THE TIK AS ONE AUTHORED MOVE. PAINT ONLY. Measured before
   * (output/motion-20261114/diag): the sprint started at 7.8x the patrol speed in one frame, the ghost
   * popped 11-39 px onto the thief on the contact frame and snapped 27-60 px back to its catch square
   * 180 ms later. Every value below is a draw-time offset derived from clocks the walker already keeps
   * (play.clockMs, play.tik.atMs, play.tik.strikeAtMs, g.strikeAtMs) and from a short paint-side memory
   * of where the walker and the thief WERE (ghostTrail / thiefTrail), which nothing that moves reads.
   * The walker, TIK_RUN_CELLS_PER_S, the contact instant (strikeAtMs, play.hitAtMs) and TIK_STRIKE_MS
   * are untouched.
   *   LAUNCH   the chase reads the walker's path a little late, lag(u) = a*u*exp(-u/T) with
   *            a = 1 - patrol/sprint: the drawn speed starts AT the patrol speed, reaches the sprint in
   *            about 2T and pays the lag back at no more than 1.12x the sprint (gone by about 5T).
   *   WIND-UP  over the chase's last TIK_COIL_CELLS lane squares (the time it has left, read off the
   *            lane distance) the runner coils: wider, shorter, leaning back.
   *   POUNCE   contact -> the thief's BODY. It leaves where the sprint left it at the sprint's
   *            speed and only slows (motion r2: a pursuit, see tikPounce), lands on his body within
   *            about TIK_ARRIVE_MS and then rides him. The coil and the lunge lean turn about the
   *            body's centre, so the pose never moves the body.
   *   RETURN   strike end -> +TIK_RETURN_MS: from the point it struck back to its own walking pose,
   *            smoothstep; it stays drawn over the thief until their boxes part (ghostOnTop).
   * The contact SHADOW stays on its square; in the strike it leans at most TIK_SH_REACH squares
   * toward the body and is home when the strike ends. It never rides the body.
   * prefers-reduced-motion: no coil or lunge pose; every position stays continuous. RG-C5: nothing
   * here reads the stake, the meter or a win. */
  var TIK_LAUNCH_T_MS = 70;
  var TIK_ARRIVE_MS = 130;              // the pounce is on his body by then
  var TIK_COIL_CELLS = 1.6;
  var TIK_COIL = 0.10;                  // coil: 10 % wider / shorter at its peak
  var TIK_COIL_LEAN_DEG = 8;
  var TIK_LUNGE_STRETCH = 0.06;
  var TIK_RETURN_MS = 380;              // at least; longer when the way back is long:
  var TIK_RETURN_MS_PER_CELL = 300;     //   the pose it heads for keeps walking away (about 1/3 more way),
  var TIK_RETURN_MS_MAX = 1300;         //   so peak = 1.5 x 1.35 d / T + its walk stays under 0.25 a frame
  var TIK_RETURN_CARRY_MS = 80;         // the strike's last motion carries into the return and dies out
  var GHOST_TRAIL_MS = 160;             // how much of the walker's past the paint keeps
  var ghostTrail = [];                  // per ghost: { pts: [[t, x, y], ...], launch, skid, ret }
  var thiefTrail = { pts: [] };
  function smooth01(v) { v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); }
  function trailOf(i) { return ghostTrail[i] || (ghostTrail[i] = { pts: [], launchKey: null, launchT0: 0, pounceKey: null, po: null, pv: null, pw: 0, retKey: null, ret: null, retV: null, retT0: 0, retMs: 0, last: null, lastT: 0, prev: null, prevT: 0 }); }
  function trailPush(tr, t, x, y) {
    var pts = tr.pts, n = pts.length;
    if (n && t < pts[n - 1][0]) { pts.length = 0; n = 0; }       // the clock went back: a new round
    if (n && t === pts[n - 1][0]) { pts[n - 1][1] = x; pts[n - 1][2] = y; return; }
    pts.push([t, x, y]);
    while (pts.length > 2 && pts[1][0] < t - GHOST_TRAIL_MS) pts.shift();
  }
  function trailAt(pts, t) {
    var n = pts.length;
    if (!n) return null;
    if (t <= pts[0][0]) return [pts[0][1], pts[0][2]];
    for (var j = n - 1; j > 0; j--) {
      if (pts[j - 1][0] <= t) {
        var a = pts[j - 1], b = pts[j], f = Math.min(1, (t - a[0]) / ((b[0] - a[0]) || 1));
        return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
      }
    }
    return [pts[n - 1][1], pts[n - 1][2]];
  }
  /** The thief's fractional square, the cell-space twin of screenPos(). */
  function thiefCellPos() {
    if (!play.dir || play.prog <= 0) return [play.col, play.row];
    var n = playerNextCell(play.col, play.row, play.dir);
    if (!n) return [play.col, play.row];
    if (n[2]) return [play.col + play.dir[0] * play.prog, play.row + play.dir[1] * play.prog];
    return [play.col + (n[0] - play.col) * play.prog, play.row + (n[1] - play.row) * play.prog];
  }
  function tikLag(u) { var a = 1 - GHOST_SPEED_CELLS_PER_S / TIK_RUN_CELLS_PER_S; return u > 0 ? a * u * Math.exp(-u / TIK_LAUNCH_T_MS) : 0; }

  /** S47: the drawn chase point (cell space) — the walker's own path, read TIK lag late. */
  function tikChaseCell(tr, k, t, p) {
    if (tr.launchKey !== k.atMs) {
      /* the walker's chase effectively began at the previous sample: the frame that called onTik()
       * already moved it a full dt at the sprint */
      var pts = tr.pts, t0 = k.atMs - 16.667;
      for (var j = pts.length - 1; j >= 0; j--) if (pts[j][0] < k.atMs) { t0 = pts[j][0]; break; }
      tr.launchKey = k.atMs; tr.launchT0 = t0;
    }
    return tikChaseAt(tr, t) || [p.x, p.y];
  }
  function tikChaseAt(tr, t) { return trailAt(tr.pts, t - tikLag(t - tr.launchT0)); }

  /** S47 POUNCE (motion r2): the drawn BOX point, `sc` ms after contact. It flies at the thief's body
   *  on a pursuit whose speed only falls, sigma(t) = sf + (s0 - sf) e^(-t / TIK_POUNCE_TAU_MS):
   *  s0 = the speed the sprint was last DRAWN at, starting from where it was last drawn (the logic's
   *  contact frame can stop or pull the walker back; the paint does not follow that), sf at least
   *  TIK_POUNCE_FLOOR x the thief's speed and enough to arrive within TIK_ARRIVE_MS. When s0 is too slow
   *  for that it keeps s0 if that still lands before the strike ends, and only then kicks. It steers at
   *  his live trail on a fixed TIK_POUNCE_STEP_MS grid and, once on him, rides him. In BOX space (anchor
   *  minus lift, in rows: kc = cell px / row px), so the strike's lift blend adds no speed of its own,
   *  and every length is measured as drawn (ax, ay = column and row px over cell px: a row is taller
   *  than a column is wide, so a cell-space speed would rise on screen as the path turns vertical).
   *  Stamped once per contact; po / pv stay for the lunge. Replaces the damped spring, which overshot
   *  and re-accelerated (verify-r1 MINOR-1). */
  var TIK_POUNCE_TAU_MS = 45, TIK_POUNCE_STEP_MS = 2, TIK_POUNCE_FLOOR = 1.25, TIK_SH_REACH = 0.9;   // r3a
  function tikPounce(tr, tc, sc, liftFrom, liftTo, kc, ax, ay) {
    function len(dx, dy) { return Math.sqrt(ax * ax * dx * dx + ay * ay * dy * dy); }
    if (tr.pounceKey !== tc) {
      tr.pAx = ax; tr.pAy = ay;
      var g1 = tikChaseAt(tr, tc) || [0, 0], g2 = tikChaseAt(tr, tc - 10) || g1;
      var b1 = trailAt(thiefTrail.pts, tc) || thiefCellPos(), b2 = trailAt(thiefTrail.pts, tc - 10) || b1;
      tr.pounceKey = tc;
      tr.po = [g1[0] - b1[0], g1[1] - b1[1]];
      tr.pv = [((g1[0] - g2[0]) - (b1[0] - b2[0])) / 10, ((g1[1] - g2[1]) - (b1[1] - b2[1])) / 10];
      var t0 = tc, a0 = g1, s0 = len(g1[0] - g2[0], g1[1] - g2[1]) / 10;
      var ldt = tr.lastT - tr.prevT;
      if (tr.last && tr.prev && tr.lastT <= tc && tr.lastT > tc - 100 && ldt > 0) {
        t0 = tr.lastT; a0 = tr.last;
        s0 = len(tr.last[0] - tr.prev[0], tr.last[1] - tr.prev[1]) / ldt;
      }
      tr.pB = [a0[0], a0[1] - liftFrom * kc]; tr.pS = t0 - tc; tr.pT0 = tr.pS; tr.pArr = false;
      var bt = trailAt(thiefTrail.pts, t0) || b1;
      /* r3a (MINOR-3): floor off his walking speed even if he stood still at contact, so riding him later is never faster */
      var vT = Math.max(len(b1[0] - b2[0], b1[1] - b2[1]) / 10, PLAYER_SPEED_CELLS_PER_S / 1000 * Math.max(ax, ay));
      var gap = len(bt[0] - tr.pB[0], bt[1] - liftTo * kc - tr.pB[1]);
      var TA = TIK_ARRIVE_MS + (tc - t0), TS = TIK_STRIKE_MS + (tc - t0);
      var c = TIK_POUNCE_TAU_MS * (1 - Math.exp(-TA / TIK_POUNCE_TAU_MS));
      var need = Math.max(TIK_POUNCE_FLOOR * vT, (gap + vT * TA - s0 * c) / (TA - c));
      var flat = Math.max(TIK_POUNCE_FLOOR * vT, (gap + vT * TS) / TS);
      if (need <= s0) { tr.pS0 = s0; tr.pSf = need; }                 // slows from the sprint's speed
      else if (flat <= s0) { tr.pS0 = tr.pSf = s0; }                   // keeps it, lands before the end
      else { tr.pS0 = tr.pSf = flat; }                                 // too slow to land: a flat kick
    }
    var h = TIK_POUNCE_STEP_MS;
    while (tr.pS + h <= sc) { tikPounceStep(tr, tc, h, liftTo, kc, true); }
    return tikPounceStep(tr, tc, sc - tr.pS, liftTo, kc, false);
  }
  function tikPounceStep(tr, tc, h, liftTo, kc, commit) {
    var s = tr.pS, T = trailAt(thiefTrail.pts, tc + s + h) || thiefCellPos();
    var tx = T[0], ty = T[1] - liftTo * kc, x = tx, y = ty, arr = tr.pArr;
    if (!arr && h > 0) {
      var sig = tr.pSf + (tr.pS0 - tr.pSf) * Math.exp(-(s + h / 2 - tr.pT0) / TIK_POUNCE_TAU_MS), m = sig * h;
      var dx = tx - tr.pB[0], dy = ty - tr.pB[1], d = Math.sqrt(tr.pAx * tr.pAx * dx * dx + tr.pAy * tr.pAy * dy * dy);
      if (d > m) { x = tr.pB[0] + dx / d * m; y = tr.pB[1] + dy / d * m; } else arr = true;
    } else if (!arr) { x = tr.pB[0]; y = tr.pB[1]; }
    if (commit) { tr.pB = [x, y]; tr.pS = s + h; tr.pArr = arr; }
    return [x, y];
  }
  /** S47 WIND-UP: lane squares left between the chaser and the thief's square (memoised on his square). */
  var tikDistMemo = { col: -1, row: -1, d: null };
  function tikRemaining(g) {
    if (tikDistMemo.col !== play.col || tikDistMemo.row !== play.row || !tikDistMemo.d) {
      tikDistMemo = { col: play.col, row: play.row, d: laneDistances(play.col, play.row) };
    }
    var dd = tikDistMemo.d[g.row * B.MOVE.cols + g.col];
    return dd < 0 ? Infinity : Math.max(0, dd - g.prog);
  }

  /** Ghost i on screen: patrol pose, or — while it is the one striking — the dive/strike/return
   *  over the player's current position. Returns {x, y, sq, dir, squash, strike, phase}. */
  function ghostScreen(i) {
    var p = ghostPose(i);
    var tr = trailOf(i), tNow = play.clockMs;
    if (tr.lastT > tNow) {                                  // a new round: forget the old one's paint state
      tr.retKey = null; tr.ret = null; tr.last = null; tr.prev = null; tr.lastT = 0; tr.prevT = 0; tr.pounceKey = null;
      tr.lastS = null; tr.shKey = null;                    // r2
    }
    trailPush(tr, tNow, p.x, p.y);
    var tc0 = thiefCellPos(); trailPush(thiefTrail, tNow, tc0[0], tc0[1]);
    var xy = B.cellToScreen(p.x, p.y);
    var sq = cellPx(Math.max(0, Math.min(B.MOVE.cols - 1, Math.round(p.x))), Math.max(0, Math.min(B.MOVE.rows - 1, Math.round(p.y))));
    /* S46 r2 · THE THIEF'S RULE FOR THE GHOSTS (Tim, 2026-11-13): the contact shadow ON the
     * logical square, the body above it. `ground` is how far the whole figure is raised so that
     * happens: exactly the S38 foot-line drop for this facing, so the shadow-to-foot relation the
     * one shadow rule approved is unchanged in every facing and only the anchor moved (0.86-0.93
     * squares). `lift` is the TOTAL box-centre lift above the logical point, ground included. */
    var ground = shadowDrop('ghost', p.dir, GHOST_ART_LIFT_CELLS, GHOST_ART_RADIUS_CELLS,
                            PLAYER_SHADOW_RY_CELLS * GHOST_SHADOW_SIZE_FRAC, GHOST_SHADOW_DROP_CELLS);
    var out = { x: xy[0], y: xy[1], sq: sq, dir: p.dir, squash: 0, strike: false,
                ground: ground, lift: GHOST_ART_LIFT_CELLS + ground };
    ghostTurnLean(i, out);
    var k = play.tik, rm = prefersReducedMotionXL();
    var oc = [p.x, p.y];                                   // S47: the drawn point in squares (paint only)
    var sh = [p.x, p.y];                                   // r2: the contact shadow's point (logical outside strike/return)
    var strikeLift = TIK_STRIKE_LIFT_CELLS + TIK_STRIKE_GROUND_CELLS;
    if (k && k.ghost === i) {
      out.chasing = true;
      out.lift = GHOST_ART_LIFT_CELLS * 0.8 + ground;        // running low
      /* S47 LAUNCH: the drawn chase point, late by tikLag (paint only) */
      var cc = tikChaseCell(tr, k, tNow, p);
      if (k.strikeAtMs === null) {
        oc = cc;
        if (!rm) {
          /* WIND-UP, read off the time the chase has left: over its last TIK_COIL_CELLS lane squares
           * (about 3 frames at the sprint) the runner coils, wider, shorter, leaning back. */
          var coil = smooth01(1 - tikRemaining(play.ghosts[i]) / TIK_COIL_CELLS);
          if (coil > 0) {
            var dv = play.ghosts[i].dir ? play.ghosts[i].dir[0] : 0;
            out.stretchX = (out.stretchX || 1) * (1 + TIK_COIL * coil);
            out.stretchY = (out.stretchY || 1) * (1 - TIK_COIL * coil);
            out.actLean = (out.actLean || 0) - TIK_COIL_LEAN_DEG * Math.PI / 180 * dv * coil;
          }
        }
      } else {
        var sc = Math.max(0, tNow - k.strikeAtMs);
        out.strike = true;
        var u = Math.min(1, sc / TIK_STRIKE_MS);
        out.squash = Math.sin(u * Math.PI);
        var E = smooth01(sc / TIK_ARRIVE_MS);
        out.ground = ground + (TIK_STRIKE_GROUND_CELLS - ground) * E;
        var lift0 = out.lift;
        out.lift = out.lift + (strikeLift - out.lift) * E;
        /* r2: the pounce flies the BOX; the anchor is the box plus this frame's lift, in rows */
        var cs = B.cellSize(Math.max(0, Math.min(B.MOVE.cols - 1, Math.round(p.x))), Math.max(0, Math.min(B.MOVE.rows - 1, Math.round(p.y))));
        var kc = cs[1] > 0 ? sq / cs[1] : 1;
        var bx = tikPounce(tr, k.strikeAtMs, sc, tr.pounceKey !== k.strikeAtMs && tr.lastLift !== undefined ? tr.lastLift : lift0, strikeLift, kc,
                           cs[0] > 0 ? cs[0] / sq : 1, cs[1] > 0 ? cs[1] / sq : 1);
        oc = [bx[0], bx[1] + out.lift * kc];                  // the blow lands on the thief's body
        /* r3a (MINOR-2; r2 joined the body by TIK_ARRIVE_MS and rode the return): the shadow reaches out
         * toward the body and is home by the strike's end (sin^2, at most TIK_SH_REACH cells out), so the
         * return and a quick re-chase never move it */
        var sdx = oc[0] - p.x, sdy = oc[1] - p.y, sdl = Math.sqrt(sdx * sdx + sdy * sdy);
        var sw = Math.sin(Math.PI * Math.min(1, sc / TIK_STRIKE_MS)); sw *= sw * (sdl > TIK_SH_REACH ? TIK_SH_REACH / sdl : 1);
        sh = [p.x + sdx * sw, p.y + sdy * sw];
        if (!rm) {
          /* the coil releases into the lunge: stretched along the travel, leaning into it */
          var tv = tr.pv, tvl = Math.sqrt(tv[0] * tv[0] + tv[1] * tv[1]) || 1;
          var cr = 1 - smooth01(sc / 50), lunge = Math.sin(Math.PI * Math.min(1, sc / TIK_ARRIVE_MS));
          out.stretchX = (out.stretchX || 1) * (1 + TIK_COIL * cr) * (1 + TIK_LUNGE_STRETCH * lunge * Math.abs(tv[0] / tvl));
          out.stretchY = (out.stretchY || 1) * (1 - TIK_COIL * cr) * (1 + TIK_LUNGE_STRETCH * lunge * Math.abs(tv[1] / tvl));
          out.actLean = (out.actLean || 0) + TIK_COIL_LEAN_DEG * Math.PI / 180 * (tv[0] / tvl) * (lunge - cr);
        }
      }
    }
    /* S47 RETURN: after the strike, from where it was last drawn back to its own pose: never a snap.
     * Stamped once per strike off the last drawn point and its motion (which carries in and dies out
     * over TIK_RETURN_CARRY_MS), then a smoothstep over a time that grows with the way back. The blend
     * runs on its own stamped start, so a new chase that begins mid-return blends out of it too.
     * r2: a STRIKE does not: the pounce already leaves from the last drawn point, and blending it
     * again bent its speed (it slowed, then sped up). */
    var striking = k && k.ghost === i && k.strikeAtMs !== null;
    var sk = play.ghosts[i].strikeAtMs, rt0 = tNow - (sk + TIK_STRIKE_MS);
    if (rt0 >= 0 && rt0 < TIK_RETURN_MS && !striking && tr.retKey !== sk && tr.last) {
      tr.retKey = sk; tr.retT0 = tr.lastT;
      tr.ret = [tr.last[0], tr.last[1]];
      var vdt = tr.lastT - tr.prevT;
      tr.retV = tr.prev && vdt > 0 && !rm ? [(tr.last[0] - tr.prev[0]) / vdt, (tr.last[1] - tr.prev[1]) / vdt] : [0, 0];
      var rd = Math.sqrt((tr.ret[0] - oc[0]) * (tr.ret[0] - oc[0]) + (tr.ret[1] - oc[1]) * (tr.ret[1] - oc[1]));
      tr.retMs = Math.max(TIK_RETURN_MS, Math.min(TIK_RETURN_MS_MAX, TIK_RETURN_MS_PER_CELL * rd));
    }
    var rt = tNow - tr.retT0;
    if (!striking && tr.retKey !== null && tr.ret && rt >= 0 && rt < tr.retMs) {
      var Er = smooth01(rt / tr.retMs);
      oc = tikRetBlend(tr, tr.ret, oc, tNow);
      /* r3a: the shadow is already home (strike end), so it stays on the logical square here */
      out.ground = TIK_STRIKE_GROUND_CELLS + (out.ground - TIK_STRIKE_GROUND_CELLS) * Er;
      out.lift = strikeLift + (out.lift - strikeLift) * Er;
    }
    if (tr.lastT !== tNow) { tr.prev = tr.last; tr.prevT = tr.lastT; }
    tr.last = oc; tr.lastT = tNow; tr.lastS = sh; tr.lastLift = out.lift;
    var fxy = B.cellToScreen(oc[0], oc[1]);
    out.x = fxy[0]; out.y = fxy[1];
    var sxy = B.cellToScreen(sh[0], sh[1]);
    out.sx = sxy[0]; out.sy = sxy[1];                       // r2: where the contact shadow is drawn
    return out;
  }

  /** S47 RETURN blend at time t: from `from` (+ the carried motion) to `to`; null outside the window. */
  function tikRetBlend(tr, from, to, t) {
    var rt = t - tr.retT0;
    if (tr.retKey === null || !tr.ret || !from || rt < 0 || rt >= tr.retMs) return null;
    var cf = TIK_RETURN_CARRY_MS * (1 - Math.exp(-rt / TIK_RETURN_CARRY_MS)), Er = smooth01(rt / tr.retMs);
    var F0 = from[0] + tr.retV[0] * cf, F1 = from[1] + tr.retV[1] * cf;
    return [F0 + (to[0] - F0) * Er, F1 + (to[1] - F1) * Er];
  }

  /** r2 (verify-r1 MAJOR-1) · THE STRIKER'S LAYER. ghostScreen once per paint, shared by both passes. */
  function ghostScreenPaint(i) {
    var tr = trailOf(i);
    if (tr.gsSeq !== s41DispPaintSeq || !tr.gs) { tr.gsSeq = s41DispPaintSeq; tr.gs = ghostScreen(i); }
    return tr.gs;
  }
  /** Over the thief while it chases and strikes, and after that until its box and his have parted:
   *  the hand-back to the normal order happens only where the two do not overlap, so the ghost never
   *  pops from over him to under him. Decided once per paint (both passes read the same answer). The
   *  boxes are the drawn sprite boxes with a margin for breath, stretch and the hit squash. */
  var GHOST_TOP_MARGIN = 1.25, GHOST_UP_MS = 100;
  function ghostOnTop(i) {
    var tr = trailOf(i), k = play.tik, ch = k && k.ghost === i;
    if (tr.topSeq === s41DispPaintSeq) return !!tr.top;
    tr.topSeq = s41DispPaintSeq; tr.topU = 1;
    if (!ch && !tr.top) { tr.seeF = 0; return false; }
    /* u: how far apart the two boxes are, 0 = centres together, 1 = edges just parted */
    var g = ghostScreenPaint(i), pp = screenPos(), s = cellPx(play.col, play.row);
    var hg = GHOST_ART_RADIUS_CELLS * g.sq * GHOST_TOP_MARGIN, ht = PLAYER_ART_RADIUS_CELLS * s * GHOST_TOP_MARGIN;
    var dx = Math.abs(g.x - pp[0]), dy = Math.abs((g.y - g.lift * g.sq) - (pp[1] - PLAYER_ART_LIFT_CELLS * s));
    tr.topU = Math.min(1, Math.max(dx, dy) / (hg + ht));
    /* r3a (MINOR-1): a chaser goes over him only with the boxes apart and the chase GHOST_UP_MS old */
    if (ch && !tr.top) tr.top = tr.topU >= 1 && play.clockMs - k.atMs >= GHOST_UP_MS;
    else tr.top = ch || tr.topU < 1;
    return !!tr.top;
  }
  /** r2 · THROUGH HIM. Held over the thief after its blow, the striker would hide him (the H2b rule:
   *  the whole thief on screen 240 ms after the blow). So once the pounce has landed (TIK_ARRIVE_MS)
   *  it turns see-through over his body: over GHOST_SEE_FADE_MS down to GHOST_SEE_ALPHA where the
   *  two centres meet, back to whole toward the edge of the overlap (u = 1), so the hand-back to the
   *  normal order still happens at full alpha and nothing pops. A new chase by the same ghost while
   *  it is still see-through makes it whole again over GHOST_SEE_FADE_MS from the chase's start.
   *  Paint only: reads the layer's u and the paint stamps; writes only its own trail fields. */
  var GHOST_SEE_ALPHA = 0.4, GHOST_SEE_FADE_MS = 100, GHOST_SEE_EDGE = 0.5;
  function ghostSeeAlpha(i) {
    var k = play.tik, tr = trailOf(i), t = play.clockMs;
    var near = smooth01((1 - (tr.topU === undefined ? 1 : tr.topU)) / GHOST_SEE_EDGE);
    var f = smooth01((t - play.ghosts[i].strikeAtMs - TIK_ARRIVE_MS) / GHOST_SEE_FADE_MS) * near;
    if (k && k.ghost === i) {
      if (tr.seeTik !== k.atMs) { tr.seeTik = k.atMs; tr.seeF0 = tr.seeF || 0; tr.seeR0 = tr.seeF0 > 0 ? tikRemaining(play.ghosts[i]) : 0; }
      /* r3a (MINOR-5): it also dies out with the way left, so the blow always lands whole */
      var rr = tr.seeF0 > 0 && k.strikeAtMs === null ? (isFinite(tr.seeR0) ? tikRemaining(play.ghosts[i]) / tr.seeR0 : 1) : 0;
      var carry = tr.seeF0 * (1 - smooth01((t - k.atMs) / GHOST_SEE_FADE_MS)) * (rr > 0 ? Math.min(1, rr) : 0);
      f = k.strikeAtMs === null ? carry : Math.max(carry, f);
    }
    tr.seeF = f;
    return 1 - (1 - GHOST_SEE_ALPHA) * f;
  }

  /** S35 · OPTION G — the walk-sheet frame ghost `i` is on. Per ghost, never shared: the constant
   *  offset GHOST_PHASE_OFFSET_FRAMES * i takes the four off each other's phase. Pure function of
   *  the layer's own clock and the ghost's index. */
  /*  S35 · OPTION E: and the phase comes off THIS ghost's own travel — g.step is a monotone square
   *  counter and g.prog IS the time into the square it is crossing (the pattern R4 was cleared
   *  under), so the cadence follows the ghost's speed and a ghost held on a square holds its pose.
   *  Nothing here reads a wall clock and nothing here mutates the walker. */
  function ghostWalkFrame(i) {
    var g = play.ghosts && play.ghosts[i];
    if (!g) return 0;
    var f = Math.floor((g.step + g.prog) / WALK_CELLS_PER_CYCLE * GHOST_ART_FRAMES) + i * GHOST_PHASE_OFFSET_FRAMES;
    return ((f % GHOST_ART_FRAMES) + GHOST_ART_FRAMES) % GHOST_ART_FRAMES;
  }


  /* -- S38c item 3 . THE BLINK ----------------------------------------------------------------
   * Tim, 2026-09-08: "Knipperen 0,12 s elke 3-5 s, vaste offset per character."
   *
   * WHO BLINKS. The four ghosts, and only them. Measured, not chosen:
   *   . THE WARDEN HAS NO EYES. assets/hunter/walk_*.png paints a solid red VISOR BAR across the
   *     hood -- there is no sclera and no pupil anywhere on his sheets. A visor does not blink,
   *     and a lid over that bar is exactly the ink play-gate 1c measures his contrast on.
   *   . THE THIEF'S EYES ARE A GATE'S SUBJECT. His two cyan lenses ARE the ink camera-gate 1b
   *     (strict cyan, 25/25 frames, min 11 px) and 1c (loose, 25/25, min 21 px) count on EVERY
   *     captured frame. A lid removes precisely that ink. The gate samples play.clockMs
   *     continuously from 1000 ms to 5880 ms, a 4.88 s window, so no interval inside Tim's 3-5 s
   *     band can place all its closed instants outside it. Blinking him and keeping 1b/1c as
   *     written cannot both be true. That is a decision -- relax the gate to "open in >= 23 of 25
   *     frames", or leave the hero's lenses open -- not something to settle by quietly weakening
   *     a shipped assertion, so he does not blink yet.
   *
   * WHERE THE EYES ARE. Stencilled ONCE off the sheets by tools/stencil-eyes.py into
   * assets/blink-eyes.json and transcribed below: per facing, per walk frame, the eye boxes in
   * 128-box pixels. The four colours share one rig, so the geometry is the cyan sheet's and the
   * only per-colour data is the lid colour -- the median of that ghost's own body in a ring
   * around its eyes, read straight from the file (art.ghost[c][k] is loaded RAW, with no
   * litSprite screen, so a colour read from the sheet is the colour on the board).
   *
   * WHEN. A pure function of play.clockMs and two constants per ghost: closed while
   * (clock - offset) mod period < BLINK_CLOSED_MS. No state, no seed, no instance, nothing that
   * pays -- 13k's two traces run the same clock, so a clock-scheduled lid is identical in both.
   *
   * NO TWO EVER BLINK TOGETHER, and this is PROVED, not sampled. For two periodic schedules the
   * set of reachable time differences is the additive group generated by the two periods, i.e.
   * the multiples of gcd(Pa, Pb); so the smallest gap the pair can EVER reach is the distance
   * from (offset_a - offset_b) to the nearest multiple of that gcd. With
   *     cyan 3.2 s @ 0.0 . violet 4.0 s @ 0.4 . pink 4.8 s @ 0.8 . white 3.6 s @ 0.2
   * the six gcds are 0.8 / 1.6 / 0.4 / 0.8 / 0.4 / 1.2 s and every offset difference sits at
   * EXACTLY half of its pair's gcd, the maximum possible. Worst pair 0.20 s, forever -- not
   * "over a window". Against a 0.12 s closure that leaves 0.08 s of clear air, so two closed
   * eyes never overlap at any time, and that is arithmetic rather than a sample.
   *
   * NO DOUBLE BLINK, and here is its number. Tim's brief offers an "occasional double blink";
   * on a fixed schedule that is a second closure at offset + D on every 5th blink. Scanning
   * every D from 0.10 s to 2.00 s: EVERY value below 1.57 s drops some cross-actor pair to
   * 0.00 s, because the shifted class lands exactly on another ghost's lattice. The only D that
   * keeps the full 0.20 s is 1.60 s, which is not a double blink -- it is another blink. "Never
   * together" and "double blink" are provably incompatible on this set of periods; the first is
   * what Tim asked for twice, so the second is left out for him to overrule.
   *
   * WHAT IS DRAWN. A lid ellipse in the ghost's own skin over the eye box, plus a crease line at
   * 0.72 of that colour, inside the sprite's own transform, AFTER the sheet and AFTER the lava
   * bounce (the bounce re-blits the warm sheet at up to 0.18 alpha, so a lid drawn before it
   * would show a ghost of the open eye through it). That costs the lid its own share of the warm
   * bounce, which on a ~7 drawn px feature is not visible. Walk sheets only: a clip (taunt /
   * sprint / strike / spook) moves the head, and a lid at the walk's eye position on a spook
   * frame is a defect -- so the blink stands down while a clip plays, exactly as the bounce does.
   *
   * prefers-reduced-motion: the eyes stay OPEN. A blink is closed 3.75 % of the time, so open is
   * the mean, which is the same rule the lantern layer follows. */
  var BLINK_CLOSED_MS = 120;                            // Tim: 0,12 s
  var BLINK_PERIOD_MS = [3200, 4000, 4800, 3600];       // per GHOST_COLOURS index; all inside 3-5 s
  var BLINK_OFFSET_MS = [0, 400, 800, 200];             // each at half its pair's gcd -- see above
  var BLINK_LID_PAD = 0.04;                             // the lid overshoots the eye box by this
                                                        // fraction, so no sclera rim is left showing.
                                                        // 0.10 read as a disc proud of the head.
  var BLINK_CREASE_FRAC = 0.16;                         // crease thickness, as a fraction of box height

  /* tools/stencil-eyes.py -> assets/blink-eyes.json. Eye boxes [x,y,w,h] in the 128 box, per
   * facing, per walk frame. ONE box where the two eyes merge (some U frames) or where only one
   * is visible (the L and R profiles). */
  var ghostRectDrawn = [];              /* per ghost: the last drawn [x,y,w,h] -- QC only */

  var GHOST_EYES = {
    U: [[[46,38,17,10],[64,38,19,11]],
        [[47,36,37,13]],
        [[47,36,37,12]],
        [[48,36,18,8],[67,34,18,12]],
        [[48,35,18,8],[67,33,18,12]],
        [[47,32,36,12]],
        [[45,34,18,10],[64,34,18,10]],
        [[43,32,38,14]],
        [[43,33,38,13]],
        [[42,34,37,14]],
        [[43,35,37,13]],
        [[44,38,18,10],[63,38,19,11]]],
    D: [[[45,42,18,18],[64,43,19,17]],
        [[45,44,19,17],[65,44,19,17]],
        [[46,45,18,16],[65,44,19,16]],
        [[46,43,18,16],[65,42,19,16]],
        [[46,41,18,17],[65,41,19,16]],
        [[44,40,20,17],[65,40,18,16]],
        [[45,38,18,18],[64,39,20,17]],
        [[44,38,19,18],[64,39,18,18]],
        [[44,40,18,17],[64,40,19,18]],
        [[44,41,18,17],[64,40,18,19]],
        [[44,42,18,17],[64,42,19,18]],
        [[45,42,18,18],[64,42,19,18]]],
    L: [[[43,36,22,24]],
        [[44,37,22,23]],
        [[44,37,23,22]],
        [[44,35,22,22]],
        [[44,34,22,22]],
        [[43,33,22,23]],
        [[43,32,22,24]],
        [[42,33,24,24]],
        [[41,33,23,25]],
        [[41,35,24,25]],
        [[42,36,24,25]],
        [[42,36,22,25]]],
    R: [[[62,36,22,24]],
        [[63,37,22,24]],
        [[64,37,23,24]],
        [[65,35,22,24]],
        [[64,34,23,24]],
        [[64,33,22,24]],
        [[63,32,23,24]],
        [[61,32,23,24]],
        [[61,33,22,24]],
        [[60,34,22,24]],
        [[60,35,23,24]],
        [[61,36,22,24]]]
  };
  var GHOST_LID = {
    cyan:    { U: '#175b51', D: '#337764', L: '#28755e', R: '#317364' },
    violet:  { U: '#332687', D: '#4d3ea0', L: '#48359d', R: '#4a3aa5' },
    pink:    { U: '#54233b', D: '#6f3148', L: '#702644', R: '#6c2f48' },
    white:   { U: '#584a23', D: '#786543', L: '#7a633c', R: '#716142' }
  };
  var GHOST_CREASE = {
    cyan:    { U: '#12453d', D: '#275a4b', L: '#1e5847', R: '#25574c' },
    violet:  { U: '#271d66', D: '#3a2f79', L: '#362876', R: '#382c7c' },
    pink:    { U: '#3f1a2d', D: '#542536', L: '#551d33', R: '#522336' },
    white:   { U: '#42381b', D: '#5a4c32', L: '#5c4b2e', R: '#564932' }
  };


  /* CACHED for the same reason js/boardxl.js caches its own copy: lavaBounceFlicker() asks this
   * once per BAND per actor per frame (~18x), and matchMedia() allocates a MediaQueryList on
   * every call. Read once, kept current by the query's own change event. */
  var reducedMotionXLCache = null;
  function prefersReducedMotionXL() {
    if (reducedMotionXLCache === null) {
      var mq = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : null;
      reducedMotionXLCache = !!(mq && mq.matches);
      if (mq && mq.addEventListener) mq.addEventListener('change', function (e) { reducedMotionXLCache = !!e.matches; });
      else if (mq && mq.addListener) mq.addListener(function (e) { reducedMotionXLCache = !!e.matches; });
    }
    return reducedMotionXLCache;
  }

  /** Closed? A pure function of the clock and this ghost's own two constants. */
  function ghostBlinkClosed(i, t) {
    if (prefersReducedMotionXL()) return false;
    var p = BLINK_PERIOD_MS[i];
    var u = ((t - BLINK_OFFSET_MS[i]) % p + p) % p;
    return u < BLINK_CLOSED_MS;
  }

  /** The lids for ghost `i`, over the sprite rect the sheet was just blitted into. */
  function drawGhostLids(ctx, i, dir, frame, dx, dy, dw, dh) {
    var rows = GHOST_EYES[dir];
    if (!rows) return;
    var bb = rows[((frame % rows.length) + rows.length) % rows.length];
    if (!bb || !bb.length) return;
    var colour = GHOST_COLOURS[i], k, b, cx, cy;
    ctx.save();
    ctx.fillStyle = GHOST_LID[colour][dir];
    for (k = 0; k < bb.length; k++) {
      b = bb[k];
      cx = dx + (b[0] + b[2] / 2) / GHOST_ART_BOX * dw;
      cy = dy + (b[1] + b[3] / 2) / GHOST_ART_BOX * dh;
      ctx.beginPath();
      ctx.ellipse(cx, cy, b[2] / 2 * (1 + BLINK_LID_PAD) / GHOST_ART_BOX * dw,
                  b[3] / 2 * (1 + BLINK_LID_PAD) / GHOST_ART_BOX * dh, 0, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = GHOST_CREASE[colour][dir];
    for (k = 0; k < bb.length; k++) {
      b = bb[k];
      cx = dx + (b[0] + b[2] / 2) / GHOST_ART_BOX * dw;
      cy = dy + (b[1] + b[3] / 2) / GHOST_ART_BOX * dh;
      ctx.beginPath();
      ctx.ellipse(cx, cy, b[2] / 2 * 0.82 / GHOST_ART_BOX * dw,
                  Math.max(0.4, b[3] * BLINK_CREASE_FRAC / 2 / GHOST_ART_BOX * dh), 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  /** ONE GHOST, on the s41 set. The state -> clip mapping is the S40 table (ENGINE-S40-CASTSET.md
   *  §5) with `walk` renamed to the S41 contract's `move`:
   *    strike -> power (one-shot) · sprint -> move (the chase odometer) · spook -> power
   *    (one-shot) · taunt -> idle (declared fallback: the contract has no taunt) ·
   *    walking -> move (distance-driven, 2 tiles per loop) · standing -> idle (0.9 Hz +
   *    i * GHOST_BREATH_PHASE_RAD, engine-paced) · a facing change -> turn (120 ms) ·
   *    closed eyes -> the blink sheet OVERLAID on whatever is playing, clipped to the eyelid rect.
   *
   *  Every layer here is a pure function of play.clockMs and the ghost's own odometer — the 13k
   *  byte-identity law. drawGhostLids does NOT draw on this path: its eye boxes are stencilled off
   *  the S38 sheets and mean nothing on this art. */
  function drawGhostS41(ctx, i, fig) {
    var C = CS41();
    var g = ghostScreenPaint(i);
    var gw = play.ghosts[i];
    var sk = C.skinFor(g.dir), skin = sk[0], flip = sk[1];
    var cl = ghostClip(i, gw);
    var t = play.clockMs, clip = 'idle', n = 0;
    /* THE TURN WINDOW comes out of the SHEET, not out of a constant (S42 finding A4): the turn
     * lasts as long as the rig authored it (3 cells at 25 fps = 120 ms today; a 5-cell turn is
     * 200 ms and is not squeezed). So the record is picked BEFORE the clip is chosen. */
    var turnRec = C.pick(fig, 'turn', skin);
    var turnT = turnRec ? s41TurnMs(i) : -1;
    if (turnT >= C.clipMs(turnRec)) turnT = -1;
    /* -- S44 . THE DEPARTURE AND ARRIVAL BEATS ------------------------------------------------
     * `move_in` plays for its own length when the figure DEPARTS a tile from standing, `move_out`
     * when it ARRIVES and stops. Both are pure: the walker stamps `moveInAtMs` / `moveOutAtMs` in
     * updateGhosts at the two places its own state actually crosses standing<->moving, and the
     * paint reads the clock against those stamps - the same shape as `power` off `spookAtMs`, and
     * for the same reason the turn had to stop being a paint memo.
     * They are stamped rather than derived because the paint CANNOT tell a from-standstill start
     * from a straight-through junction: `g.pdir` is null for both (it is set only when the heading
     * changed), and `g.step` gains its extra tick with no travel to show for it.
     * DURING A CONTINUOUS RUN THEY DO NOT FIRE, because the walker never crosses the transition:
     * `updateGhosts` picks a new direction at every junction and only ever nulls `dir` on a strike.
     * So in play they fire at a round's first step, and around a tik. The spans come from the
     * sheets (3 cells @ 30 fps = 100 ms), not from a constant. */
    var inRec = C.pick(fig, 'move_in', skin), outRec = C.pick(fig, 'move_out', skin);
    var inT = (inRec && C.has(fig, 'move_in', skin)) ? t - gw.moveInAtMs : -1;
    var outT = (outRec && C.has(fig, 'move_out', skin)) ? t - gw.moveOutAtMs : -1;
    if (!(inT >= 0 && inT < C.clipMs(inRec))) inT = -1;
    if (!(outT >= 0 && outT < C.clipMs(outRec))) outT = -1;
    if (cl && cl.clip === 'strike') clip = 'power';
    else if (cl && cl.clip === 'sprint') clip = 'move';
    else if (cl && cl.clip === 'spook') clip = 'power';
    else if (cl && cl.clip === 'taunt') clip = 'idle';                // declared fallback
    else if (turnT >= 0) clip = 'turn';
    else if (!gw.dir && outT >= 0) clip = 'move_out';                 // arrived, settling
    else if (gw.dir && inT >= 0) clip = 'move_in';                    // departing from standing
    else if (gw.dir) clip = 'move';
    var rec = C.pick(fig, clip, skin);
    if (!rec) return;
    if (clip === 'move') {
      /* DISTANCE-DRIVEN: exactly 2 tiles per loop, so nothing slides at any lane speed.
       * S42 finding 6 — EXCEPT during the tik sprint. At TIK_RUN_CELLS_PER_S (28) that is 14
       * cycles a second = 224 sheet-cells a second, which is a strobe and not a run. While the
       * ghost is the chaser the cycle rate is capped at the ordinary walk's and driven off the
       * tik's own start stamp, which is still a pure function of the clock. The feet slide for the
       * ~0.2 s of the dive; nothing else in the game can see it, and a strobing sprite can. */
      var tpc = S41_WALK_TILES_PER_CYCLE[S41_GHOST_FIGURES[i]] || 2;
      var k = play.tik;
      if (k && k.ghost === i) {
        n = C.cycleFrame(rec, (t - k.atMs) / 1000 * (GHOST_SPEED_CELLS_PER_S / tpc));
      } else {
        n = C.walkFrame(rec, gw.step + gw.prog, tpc);
      }
    } else if (clip === 'move_in') {
      n = C.onceFrameAt(rec, inT);                                    // cells + fps from the sheet
    } else if (clip === 'move_out') {
      n = C.onceFrameAt(rec, outT);
    } else if (clip === 'turn') {
      n = C.onceFrameAt(rec, turnT);                                  // cells + fps from the sheet
    } else if (clip === 'power') {
      /* POWER IS A LOOP (S42 finding A4). The manifest declares it loop @ 30 fps over 0.4 s, so
       * the authored 10 Hz tremble plays at the rate it was authored at and REPEATS for as long as
       * the state lasts — a 500 ms strike shows cells 0..11 and then 0..2 again. It used to be
       * stretched as a one-shot over the state's span, which played it at 24 fps (strike) or
       * 12 fps (spook) and never wrapped. The phase is measured from the state's own start clock,
       * which the engine stamps, so it stays a pure function of the clock. */
      var at = (cl && cl.clip === 'strike') ? gw.strikeAtMs : gw.spookAtMs;
      n = C.loopFrameAt(rec, t - at);
    } else {
      n = s41IdleFrame(rec, ALIVE_BREATH_HZ, i * GHOST_BREATH_PHASE_RAD);
    }
    /* the shockwave ring, unchanged in kind (S35 D2): never a disc over the thief */
    if (g.strike) {
      var flashR = s41RingR(g, rec) * (0.62 + 0.68 * g.squash);
      var flashA = TIK_FLASH_ALPHA * Math.max(0, Math.min(1, g.squash));
      var flashG = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, flashR);
      flashG.addColorStop(0, 'rgba(' + TIK_FLASH_RGB + ',0)');
      flashG.addColorStop(0.55, 'rgba(' + TIK_FLASH_RGB + ',0)');
      flashG.addColorStop(0.80, 'rgba(' + TIK_FLASH_RGB + ',' + flashA.toFixed(3) + ')');
      flashG.addColorStop(1, 'rgba(' + TIK_FLASH_RGB + ',0)');
      ctx.fillStyle = flashG;
      ctx.beginPath(); ctx.arc(g.x, g.y, flashR, 0, TAU); ctx.fill();
    }
    if (!layersOff) s41Shadow(ctx, g.sx, g.sy, g.sq, GHOST_SHADOW_SIZE_FRAC);   // r2: on the logical square
    /* ── NO ENGINE DEFORMATION ON THE RIGGED SET (S42 finding A3) ────────────────────────────
     * R7's rule, which this file already states: a keyed clip carries its own deformation, so the
     * engine's shorthand stands down while one plays. On s41 EVERY state is a keyed clip, so the
     * shorthand stands down for all of them:
     *   the 0.9 Hz breath scale  — the rig's `idle` IS the breath. It was being multiplied in at
     *       the SAME phase as the frame pick (both `sin(2*pi*t)` off the same clock and the same
     *       0.9 Hz), so it was additive, not a second voice: the sheet's own 5 board px of head
     *       travel became ~8 on the board, against Tim's +-1.5 board px ruling;
     *   the strike squash (0.18/-0.22) — the rig's `power` is that beat;
     *   the sprint stretch (0.88/1.15) — the rig's `move` is the run;
     *   `g.stretchX/Y` (R4 junction squash + lean stretch) and `g.lean` — the rig's `turn` is that
     *       beat, and `move-side` carries the lean in the sheet.
     * What is left is the blit itself, so there is no transform at all: the sprite is drawn on the
     * root, which is the lane midpoint. The contact shadow above and the shockwave ring below are
     * ENGINE work on the board, not deformation of the character, and both stay. */
    var rect = s41Blit(ctx, rec, n, g.x, g.y, g.sq, flip, s41Cell(gw), undefined);
    s41DispDrawSource[i] = s41DispBlitSource;   // r19 item 6: per DRAW (ghost index), never per shared rec
    /* THE BLINK, over the frame that is already down (track 1), after the lava bounce — which
     * re-blits the warm sheet and would otherwise show the open eye through the lid.
     *
     * THE THREE CELLS ARE HONOURED, and since round 2 they are three DIFFERENT poses (closing /
     * closed / opening), so the timing matters: `u` is ms since this blink's own start, the span
     * is BLINK_CLOSED_MS (120), the sheet has 3 cells — so onceFrame gives cell 0 over 0–40 ms,
     * cell 1 over 40–80 and cell 2 over 80–120. That is 40 ms a cell = the sheet's declared
     * 25 fps, driven off play.clockMs alone. */
    var blinkN = -1;
    if (clip === 'idle' || clip === 'move') {
      var brec = C.pick(fig, 'blink', skin);
      var brect = C.blinkRect(fig, skin);
      if (brec && brect) {
        var closedMs = Math.max(BLINK_CLOSED_MS, C.clipMs(brec));
        var u = s41BlinkMs(i, fig, t, closedMs);
        if (u >= 0) {
          blinkN = C.onceFrameAt(brec, u);                            // cells + fps from the sheet
          s41BlinkOverlay(ctx, brec, blinkN, g.x, g.y, g.sq, flip, brect);
        }
      }
    }
    /* copied IN PLACE, never aliased: `rect` is the shared scratch, so storing the reference would
     * make every s41 figure's recorded rect the same object (S42 finding 5 without its trap). */
    if (rect) {
      var gr = ghostRectDrawn[i];
      if (!gr || gr.length !== 4) gr = ghostRectDrawn[i] = [0, 0, 0, 0];
      gr[0] = rect[0]; gr[1] = rect[1]; gr[2] = rect[2]; gr[3] = rect[3];
    }
    /* S41 · WHAT WAS ACTUALLY BLITTED, written by the paint and read by nothing in the game. A
     * measurement that re-derives the sheet, the cell and the rect from the state is the drift
     * this file has been bitten by before (S38's `__hunterFacing` note); tools/s41/measure-live.py
     * needs the sprite's OWN alpha as its mask, so the paint says which cell it drew.
     * S42 finding 5: built only once an instrument has armed it, so the hot path is allocation
     * free by default. */
    if (s41DrawnOn) {
      var dispRec = s41Display(rec, g.sq);                 // the record the blit above used, or null
      s41Drawn[i] = { figure: fig, clip: clip, skin: skin, frame: n, flip: !!flip,
                      cell: [rec.cell[0], rec.cell[1]], root: [rec.root[0], rec.root[1]],
                      cellBoard: rec.cellBoard.slice(), rootBoard: rec.rootBoard.slice(),
                      scale: rec.scale,
                      frames: rec.frames, fps: rec.fps, loop: rec.loop,
                      clipMs: C.clipMs(rec), rect: rect.slice(), sq: g.sq, clockMs: t,
                      turnMs: turnT, moveInMs: inT, moveOutMs: outT,
                      /* ROUND 19 item 6: the source of THIS ghost's body blit in THIS paint, reset to
                       * null at every top-level paint; a null source means the ghost was not
                       * blitted through s41Blit this paint, and a harness must treat it as INVALID. */
                      displaySource: s41DispDrawSource[i],
                      displayServed: s41DispDrawSource[i] === 'record' || s41DispDrawSource[i] === 'late',
                      disp: dispRec ? { key: dispRec.key, cellW: dispRec.cellW, cellH: dispRec.cellH,
                                        ratioX: dispRec.ratioX, ratioY: dispRec.ratioY,
                                        rim: !!dispRec.rim,
                                        /* S45 round 13: WAS THE CELL THIS FRAME DREW RESIDENT. Since
                                         * the fill moved off the paint, "a record exists at this
                                         * size" and "the blit drew from it" are two different
                                         * claims, and `_probe-dispagree`'s "served from a record"
                                         * test needs the second one or its cached arm can quietly
                                         * be a second direct arm. */
                                        /* ROUND 19: read the MASK itself, not s41DispCellReady, so the
                                         * mask read's only callers are the three blit paths and a
                                         * nomask blank-blit count is a count of BLITS. */
                                        cellReady: !!(!dispRec.evicted && dispRec.cells && dispRec.cells[((n % rec.frames) + rec.frames) % rec.frames]),
                                        rimCellReady: !!(!dispRec.evicted && dispRec.rimCells && dispRec.rimCells[((n % rec.frames) + rec.frames) % rec.frames]) } : null,
                      blink: blinkN >= 0, blinkFrame: blinkN };
    }
  }
  /** The ghost's square, in the reused scratch pair — `drawLavaBounce` only reads it. */
  function s41Cell(gw) {
    s41CellScratch[0] = gw.col; s41CellScratch[1] = gw.row;
    return s41CellScratch;
  }
  /** The shockwave ring's radius on the s41 set: half the drawn cell width, which is what
   *  GHOST_ART_RADIUS_CELLS * sq was on the S38 box. */
  function s41RingR(g, rec) {
    return rec ? (rec.cellBoard || rec.cell)[0] / 2 * (g.sq / s41TileBoardPx()) : g.sq;
  }

  /** layer 'idle' draws the ghosts on their lines (under the player); layer 'strike' draws the
   *  one that is diving (over the player). */
  function drawGhosts(ctx, layer) {
    if (!ghostsReady() || play.ghostsHidden) return;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    for (var i = 0; i < GHOST_COLOURS.length; i++) {
      var striking = ghostOnTop(i);   // the chaser is drawn over the player for the whole run, and (r2) until it has left him
      if ((layer === 'strike') !== striking) continue;
      /* S41 · this index only, and only once its whole sheet set is in. Every other index falls
       * through to the S38 path below, unchanged. */
      var s41fig = s41() ? s41Figure(i) : null;
      if (s41fig && s41Ready(s41fig)) { drawGhostS41(ctx, i, s41fig); continue; }
      var g = ghostScreenPaint(i);
      var ra = GHOST_ART_RADIUS_CELLS * g.sq;
      /* R7: which sheet is playing decides how much of the ENGINE's own acting is still wanted.
       * The keyed clips already carry the sprint's stretch and the strike's squash — doubling them
       * on top of the sheet is what makes a rig read as rubber — so the engine's two shorthand
       * deformations stand down while a clip plays. The breath stays: it is the idle, and the
       * clips are one-shots over it. The warm ring flash below is engine work and stays. */
      var cl = ghostClip(i, play.ghosts[i]);
      var br = breathSine(ALIVE_BREATH_HZ, i * GHOST_BREATH_PHASE_RAD);   // four phases: no two breathe together
      var sqz = cl ? 0 : g.squash;
      var wsq = (1 + 0.18 * sqz) * (1 - ALIVE_BREATH * 0.6 * br), hsq = (1 - 0.22 * sqz) * (1 + ALIVE_BREATH * br);
      if (g.chasing && !g.strike && !cl) { wsq *= 0.88; hsq *= 1.15; }    // the sprint, when no sprint SHEET is in yet
      if (g.strike) {                       // S35 D2: the shockwave ring, never a disc over the thief
        /* S46 r2: centred where it was against the BODIES (g.ground squares up with them), not on
         * the logical point, which since S46 is the thief's shadow */
        var flashY = g.y - g.ground * g.sq;
        var flashR = ra * (0.62 + 0.68 * g.squash);
        var flashA = TIK_FLASH_ALPHA * Math.max(0, Math.min(1, g.squash));
        var flashG = ctx.createRadialGradient(g.x, flashY, 0, g.x, flashY, flashR);
        flashG.addColorStop(0, 'rgba(' + TIK_FLASH_RGB + ',0)');
        flashG.addColorStop(0.55, 'rgba(' + TIK_FLASH_RGB + ',0)');
        flashG.addColorStop(0.80, 'rgba(' + TIK_FLASH_RGB + ',' + flashA.toFixed(3) + ')');
        flashG.addColorStop(1, 'rgba(' + TIK_FLASH_RGB + ',0)');
        ctx.fillStyle = flashG;
        ctx.beginPath(); ctx.arc(g.x, flashY, flashR, 0, TAU); ctx.fill();
      }
      /* S38 · the drop is the ghost's own foot line in THIS facing (the ONE SHADOW RULE block);
       * `g.dir` is the walk sheet's facing and a clip never moves the ground contact.
       * S46 r2: that drop is now g.ground, the amount the body was RAISED in ghostScreen, so the
       * ellipse is centred ON the logical square (g.y) and the foot line still meets its top edge. */
      ctx.fillStyle = 'rgba(0,0,0,' + GHOST_SHADOW_ALPHA + ')';
      ctx.beginPath();
      ctx.ellipse(g.sx, g.sy,                     // r2: the shadow's own point (the logical square in the chase)
                  PLAYER_SHADOW_RX_CELLS * g.sq * GHOST_SHADOW_SIZE_FRAC,
                  PLAYER_SHADOW_RY_CELLS * g.sq * GHOST_SHADOW_SIZE_FRAC, 0, 0, TAU);
      ctx.fill();
      /* R4: the turn-lean, about the sprite's BASE so the feet stay on the lane while the body tips.
       * The shadow above is drawn before it and stays flat on the square. */
      wsq *= (g.stretchX || 1); hsq *= (g.stretchY || 1);
      var lean = g.lean || 0;
      var seeA = striking ? ghostSeeAlpha(i) : 1, seeGa = ctx.globalAlpha;   // r2: see-through over the thief
      if (seeA < 1) ctx.globalAlpha = seeGa * seeA;
      if (lean) {
        var by = g.y - g.lift * g.sq + ra * hsq;
        ctx.save(); ctx.translate(g.x, by); ctx.rotate(lean); ctx.translate(-g.x, -by);
      }
      /* r2: the tik's coil and lunge lean turn about the body's CENTRE, so the pose never carries
       * the body along (verify-r1 MINOR-1); the R4 turn-lean above keeps its base pivot. */
      var act = g.actLean || 0;
      if (act) {
        var cyA = g.y - g.lift * g.sq;
        ctx.save(); ctx.translate(g.x, cyA); ctx.rotate(act); ctx.translate(-g.x, -cyA);
      }
      var fr = cl ? cl.frame : ghostWalkFrame(i);
      var sheet = cl ? art.ghostClip[GHOST_COLOURS[i]][cl.clip][g.dir] : art.ghost[GHOST_COLOURS[i]][g.dir];
      var sx = (fr % PLAYER_ART_COLS) * GHOST_ART_BOX;
      var sy = Math.floor(fr / PLAYER_ART_COLS) * GHOST_ART_BOX;
      var gdx = g.x - ra * wsq, gdy = g.y - g.lift * g.sq - ra * hsq;
      var gdw = 2 * ra * wsq, gdh = 2 * ra * hsq;
      /* S38c: the rect this ghost was last DRAWN into, so an instrument can photograph the
       * ghost the layer actually painted instead of re-deriving the geometry. Presentation
       * only, written by the paint, read by nothing in the game. */
      ghostRectDrawn[i] = [gdx, gdy, gdw, gdh];
      ctx.drawImage(sheet, sx, sy, GHOST_ART_BOX, GHOST_ART_BOX, gdx, gdy, gdw, gdh);
      /* S37 · THE LAVA BOUNCE. The ghosts are the reason this exists: artotty measured them
       * carrying none of the world's warm bounce, and `ghost-white-2x.png` is a white ghost one
       * square from open lava with not one warm pixel on its underside. Walk sheet only. */
      if (!cl) {
        drawLavaBounce(ctx, art.ghostWarm[GHOST_COLOURS[i]] && art.ghostWarm[GHOST_COLOURS[i]][g.dir],
                       sx, sy, GHOST_ART_BOX, gdx, gdy, gdw, gdh,
                       [play.ghosts[i].col, play.ghosts[i].row]);
        /* S38c item 3 -- THE BLINK, after the bounce (which re-blits the warm sheet and would
         * otherwise show the open eye through the lid) and inside the same lean transform. */
        if (ghostBlinkClosed(i, play.clockMs)) drawGhostLids(ctx, i, g.dir, fr, gdx, gdy, gdw, gdh);
      }
      if (act) ctx.restore();
      if (lean) ctx.restore();
      if (seeA < 1) ctx.globalAlpha = seeGa;
    }
    /* S44 display-cache housekeeping. The old board scan is now harness-only: no product path
     * assigns a scan request, and late-cell misses queue only their exact cell into the off-paint
     * slice. The shipped two-record set is created by actual demand. */
    if (s41()) {
      s41DispEvictStale();
      if (s41DispQueue.length) s41DispDrain(S41_DISP_PER_PAINT);
      if (s41DispShotQueue.length) s41DispDrainShots();   // (b) both ghost passes share this paint's deadline
    }
    ctx.restore();
  }

  /** S47 · THE WARDEN THROUGH THE TUNNEL. hunterPos() (the logical read, unchanged) slides him off
   *  the edge for the whole wrapped step and the next step starts at the far mouth: on screen a 925 px
   *  jump across the plate in one frame. Drawn instead as the tunnel works: he walks OUT of mouth a
   *  and, on the same step, IN through mouth b from beyond the edge, each copy clipped at its own
   *  mouth's outer edge, so the two visible parts always add up to one warden and nothing is ever
   *  drawn between the mouths. The more visible copy is drawn first. Paint only. */
  function drawHunterTunnel(ctx, g) {
    var sa = cellPx(g.a[0], g.a[1]), sb = cellPx(g.b[0], g.b[1]);
    var A = B.cellToScreen(g.a[0], g.a[1]), Bm = B.cellToScreen(g.b[0], g.b[1]);
    var d = g.d[0], big = 1e5;
    var edgeA = A[0] + d * sa * 0.5, edgeB = Bm[0] - d * sb * 0.5;
    var sides = [
      { x: A[0] + d * sa * g.p, y: A[1], s: sa, keepLeftOf: d > 0, edge: edgeA },
      { x: Bm[0] - d * sb * (1 - g.p), y: Bm[1], s: sb, keepLeftOf: d < 0, edge: edgeB },
    ];
    if (g.p >= 0.5) sides.reverse();
    for (var j = 0; j < 2; j++) {
      var c = sides[j];
      ctx.save();
      ctx.beginPath();
      if (c.keepLeftOf) ctx.rect(-big, -big, c.edge + big, 2 * big);
      else ctx.rect(c.edge, -big, big, 2 * big);
      ctx.clip();
      drawHunter(ctx, c.x, c.y, c.s);
      ctx.restore();
    }
  }

  /* r3a · PICKUP, BREATH, WARM. Paint only: logic never reads `fx`. Stamps are play.clockMs.
   * pick[idx]: when a pellet was eaten (the board draws it swelling 1 -> 1.4 and fading, FX_PICK_MS).
   * flare: the power pellet's cell + time (the board flares nearby path lights). lightAt: the board
   * was refilled (pellets re-light in cell order). breathAt: a round was committed; for FX_BREATH_MS
   * the last frame of the old round (snapshot taken at the commit event, before any new paint)
   * dissolves into the new one under a soft dim. The commit itself is not delayed. */
  var FX_BREATH_MS = 220, FX_BREATH_DIM = 0.2;
  var fx = { pick: new Float64Array(COLS * ROWS).fill(-1e9), flare: null, lightAt: -1e9, breathAt: -1e9,
             cv: null, snap: null, snapOk: false, rm: false, clock: function () { return play.clockMs; },
             /* r4e: the warden's lantern dim while a warden is on the board, else 0 (a commit clears the warden
              * before the next update refreshes imp.d); the one value both boards read */
             lanternDim: function () { return play.hunter && fx.dimLantern || 0; } };
  if (B.setMarksFx) B.setMarksFx(fx);
  function fxBreath() {
    fx.breathAt = fx.lightAt = play.clockMs; fx.flare = null; fx.snapOk = false;
    var c = fx.cv;
    if (!c || !c.width || !root.document) return;
    try {
      var s = fx.snap || (fx.snap = root.document.createElement('canvas'));
      if (s.width !== c.width || s.height !== c.height) { s.width = c.width; s.height = c.height; }
      var g = s.getContext('2d');
      g.globalCompositeOperation = 'copy'; g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-over';
      fx.snapOk = true;
    } catch (e) { fx.snapOk = false; }
  }
  function breathAge() { var d = play.clockMs - fx.breathAt; return d >= 0 && d < FX_BREATH_MS ? d : -1; }
  function drawBreath(ctx) {
    var d = breathAge();
    if (d <= 0 || !ctx.canvas) return;     // d 0: a repaint at the commit instant itself shows the new round as it is
    var u = d / FX_BREATH_MS, o = 1 - smooth01(u), v = fx.rm ? 0 : FX_BREATH_DIM * Math.sin(Math.PI * u);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (fx.snapOk && fx.snap.width === ctx.canvas.width && fx.snap.height === ctx.canvas.height && o > 0.004) {
      ctx.globalAlpha = o; ctx.drawImage(fx.snap, 0, 0);
    }
    if (v > 0.004) { ctx.globalAlpha = v; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); }
    ctx.restore();
  }

  /* r4a IMPACT + CUES: paint/camera only, value-blind; warden light is f(stage, h.t) (fake = real to the
   * reveal); a cue rises on the frame the picture shows it. Reduced motion: no punch, no hold.
   * cn: 8 of the 12 counters rise here in impAfterUpdate; commit, rope, power and dot rise inline where the
   * logic does that thing (the round's 'commit' and 'rope-drop' events, the power and dot eats in consumeHere).
   * Write-only: no logic reads cn. */
  var PUNCH_STRIKE = 0.012, PUNCH_CATCH = 0.02, PUNCH_CASH = 0.015, PUNCH_MS = 180, PUNCH_RISE_MS = 34, PUNCH_K = 7;
  var CASH_HOLD_MS = 80, CASH_FLARE_MS = 300;
  var WD_IN_MS = 240, WD_OUT_MS = 360, WD_CAUGHT_HOLD_MS = 500, WD_PATH = 0.5, WD_LANTERN = 0.6, WD_VIGNETTE = 0.32;
  var cn = { commit: 0, dot: 0, power: 0, rope: 0, ropeLive: 0, cashout: 0, strike: 0, step: 0, search: 0, lunge: 0, caught: 0, withdraw: 0 }, cueN = {};
  Object.keys(cn).forEach(function (k) { Object.defineProperty(cueN, k, { get: function () { return cn[k]; }, enumerable: true }); });
  Object.freeze(cueN);   // read-only view
  var imp = { at: -1e9, amp: 0, rise: 0, px: 0, py: 0, hit: -1e9, cheer: -1e9, h: null, st: '', foot: 0, live: false, d: 0, vg: null, vw: 0, cm: 0 };
  function impKick(amp, rise) {
    var v = B.view, p = screenPos();
    if (v.scale) { imp.at = play.clockMs; imp.amp = amp; imp.rise = rise; imp.cm = cn.commit; imp.px = (p[0] - v.x) / v.scale; imp.py = (p[1] - v.y) / v.scale; }
  }
  /* r4e: a punch belongs to the round it was kicked in. Once the commit cue has risen past imp.cm the punch is
   * exactly 1, from the first paint of the new round (boardxl reads this at paint time, see punchSource). */
  function impPunch() {
    var a = play.clockMs - imp.at, k = PUNCH_K * (a - imp.rise) / (PUNCH_MS - imp.rise);
    if (imp.cm !== cn.commit || !(a >= 0 && a < PUNCH_MS) || prefersReducedMotionXL()) return 1;
    return 1 + imp.amp * (a < imp.rise ? Math.sin(a / imp.rise * Math.PI / 2) : (1 + k) * Math.exp(-k));
  }
  function wardenDim(h) {
    var s = h && h.stage, W = h && h.withdrawSteps * HUNTER_STEP_MS;
    return !h ? 0 : s === 'approach' ? smooth01(h.t / WD_IN_MS) : s === 'caught' ? 1 - smooth01((h.t - WD_CAUGHT_HOLD_MS) / WD_OUT_MS)
      : s === 'withdraw' ? (W > 0 ? 1 - smooth01(h.t / Math.min(WD_OUT_MS, W)) : 0) : 1;
  }
  function impAfterUpdate() {
    var h = play.hunter, st = h ? h.stage : '', ff;
    if (play.hitAtMs !== imp.hit && (imp.hit = play.hitAtMs) > -1e8) { cn.strike++; impKick(PUNCH_STRIKE, PUNCH_RISE_MS); }
    if (play.celebrateAtMs !== imp.cheer && (imp.cheer = play.celebrateAtMs) > -1e8) { cn.cashout++; impKick(PUNCH_CASH, PUNCH_RISE_MS); }
    if (h !== imp.h || st !== imp.st) {
      imp.h = h; imp.st = st; imp.foot = 0;
      if (st === 'caught') impKick(PUNCH_CATCH, 0);
      if (cn[st] !== undefined) cn[st]++;   // search, lunge, caught, withdraw
    }
    if (st === 'approach' || st === 'approach2' || st === 'withdraw') {   // footfall per walk cycle, from 0
      ff = Math.floor(h.t / HUNTER_STEP_MS / HUNTER_WALK_CELLS_PER_CYCLE) + 1;
      if (ff > imp.foot) { cn.step += ff - imp.foot; imp.foot = ff; }
    }
    ff = !!((play.hudHold || { ropeLive: RD.ropeIsLive(round) }).ropeLive && play.ropeCell);   // = hud(), as drawn
    if (ff && !imp.live) cn.ropeLive++;
    imp.live = ff; imp.d = wardenDim(h); fx.dimPath = imp.d * WD_PATH; fx.dimLantern = imp.d * WD_LANTERN;
    if (B.camPunch) B.camPunch(impPunch(), imp.px, imp.py);
  }
  if (B.punchSource) B.punchSource(function () { return [impPunch(), imp.px, imp.py]; });   // r4e: read at paint time
  function drawVignette(ctx, a) {
    var c = ctx.canvas, w = c.width, ht = c.height, r = Math.hypot(w, ht) / 2;
    if (a <= 0.004) return;
    if (imp.vw !== w + 'x' + ht) {
      imp.vg = ctx.createRadialGradient(w / 2, ht / 2, r * 0.42, w / 2, ht / 2, r); imp.vw = w + 'x' + ht;
      imp.vg.addColorStop(0, 'rgba(0,0,0,0)'); imp.vg.addColorStop(1, '#000');
    }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = a; ctx.fillStyle = imp.vg; ctx.fillRect(0, 0, w, ht); ctx.restore();
  }
  function cashFlare() {
    var a = play.clockMs - play.celebrateAtMs, u = Math.max(0, a - CASH_HOLD_MS) / (CASH_FLARE_MS - CASH_HOLD_MS);
    return a >= 0 && a < CASH_FLARE_MS ? (1 - u) * (1 - u) : 0;
  }
  /* WARM (r3a hitch hunt): the first draw in a new paint state compiles a GPU pipeline, 70-160 ms in
   * one frame (trace: r3a/BUILD-LOG). A hidden canvas does not warm the screen's pipelines, so the board
   * calls fx.warm(ctx) on the SCREEN, between its bezel fill and the opaque plate that then covers it:
   * each state the game first reaches mid-round is drawn once at the spawn square, one slice per idle
   * paint, and never seen. r3d: one variant n of one step per paint, 42 paints. A single compile costs
   * 70-195 ms here and the compiles of one frame overlap, so one draw per paint measured no better. */
  var warmStep = 0, warmN = 0;
  function warmSlice(g) {
    if (warmStep > 6 || !playerArtReady()) return;
    var cell = [SPAWN[0], SPAWN[1]], c = B.cellToScreen(cell[0], cell[1]), s = cellPx(cell[0], cell[1]), x = c[0], y = c[1], n = warmN, f;
    var im = art.player[playerFacing()];
    g.save();
    try {
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = n & 1 ? 0.5 : 1;
      if (warmStep < 6 && n >> 1 === 1) { g.translate(x, y); g.scale(1.1, 0.9); g.translate(-x, -y); }
      if (warmStep < 6 && n >> 1 === 2) { g.translate(x, y); g.rotate(0.1); g.translate(-x, -y); }
      if (warmStep === 0) {
        // the hunter's sheets first, at the 'high' quality he is drawn with
        if (n === 0) { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
          PLAYER_ART_KEYS.forEach(function (k) { [art.hunter[k], art.loom[k], art.hunterWarm[k], art.loomWarm[k]].forEach(function (h) {
            if (h) g.drawImage(h, 0, 0, PLAYER_ART_BOX, PLAYER_ART_BOX, x - s, y - s, 2 * s, 2 * s); }); });
          g.imageSmoothingQuality = 'low'; }
        drawPlayer(g, x, y, s, g.globalAlpha);
      }
      else if (warmStep === 1) { drawSign(g, x, y, s, [0, -1], false, cell); drawSign(g, x, y, s, [0, -1], true, cell); }
      else if (warmStep === 2) { drawAppendixGlow(g, x, y, s); drawRope(g, x, y, s, n > 2, [0, -1], cell); }
      else if (warmStep === 3) {
        // r4a: the vignette as drawn, under a whole-pixel (scissor) clip at the canvas centre (always on screen, under the plate)
        if (!n) { g.save(); g.beginPath(); g.rect(g.canvas.width >> 1, g.canvas.height >> 1, 4, 4); g.clip(); drawVignette(g, 0.3); g.restore(); }
        for (f in HUNTER_LOOM_VISOR) drawVisorGlow(g, f, x, y - s, s, 1, 0);
      }
      else if (warmStep === 4) {
        g.lineWidth = 3; g.strokeStyle = 'rgba(255,160,60,.6)'; g.beginPath(); g.arc(x, y, s * 0.6, 0, TAU); g.stroke();
        g.beginPath(); g.rect(x - s, y - s, s * 1.5, s * 2); g.clip(); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x - s, y - s, s, s);
        if (im) g.drawImage(im, 0, 0, 64, 64, x - s * 0.5, y - s * 0.5, s, s);
      } else if (warmStep === 5) {
        if (im) { g.beginPath(); g.rect(x - s, y - s, 2 * s, 2 * s); g.arc(x, y, s * 0.2, 0, TAU, true); g.clip('evenodd');
          g.drawImage(im, 0, 0, 64, 64, x - s * 0.5, y - s * 0.5, s, s);
          g.globalCompositeOperation = 'lighter'; g.drawImage(im, 0, 0, 64, 64, x - s * 0.5, y - s * 0.5, s, s); }
      } else {
        /* r3d: the visor glow as the WITHDRAW draws it (drawHunter :6533): alpha < 1, 'high', the S47
         * uniform shrink, with and without the lean, glow weight full / fading / 0 */
        g.globalAlpha = 0.6; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
        g.translate(x, y); g.scale(0.86, 0.86); if (n & 1) g.rotate(0.1); g.translate(-x, -y);
        for (f in HUNTER_LOOM_VISOR) drawVisorGlow(g, f, x, y - s, s, [0.9, 0.3, 0][n >> 1], 0);
      }
    } catch (e) { /* a warm draw is never worth an error */ } finally { g.restore(); }
    if (++warmN > 5) { warmN = 0; warmStep++; }
  }
  /* r3c: start WARM_AFTER_MS (wall time) after all art is in, not during load: slow warm frames there
   * hit the 50 ms dt cap, shift the load-time clock and with it 1c's lava-flicker phase (r3c/BUILD-LOG).
   * r3d: no round/warden guard; a round committed before the queue is empty keeps one slice per paint. */
  var WARM_AFTER_MS = 1500, warmFrom = 0;
  fx.warm = function (g) {
    if (warmStep > 6) return;
    if (!root.SwoobahXLPlay.__artReady().all) { warmFrom = 0; return; }
    var t = performance.now(); if (!warmFrom) warmFrom = t;
    if (t - warmFrom > WARM_AFTER_MS) warmSlice(g);
  };

  /** Everything this layer puts on the board, in one call, over the board. Paint ownership is
   *  exception-safe: a failed canvas call cannot strand depth/deadline state across later paints. */
  function draw(ctx) {
    s41DispPaintDepth += 1;
    if (s41DispPaintDepth === 1) {
      s41DispShotDeadline = 0; s41DispShotAttempted = false; s41DispShotPaintMs = 0;
      s41DispPaintSeq += 1;              // the display cache's whole clock: one tick per top-level paint
      s41DispDrawSource[0] = s41DispDrawSource[1] = s41DispDrawSource[2] = s41DispDrawSource[3] = null;
    }
    try {
      /* DEV ONLY (`?layers=off` / __layersOff): the ghost layer alone, with its contact shadow and
       * its lava bounce suppressed — the bare-plate half of the S41 live capture, so the sprite's own
       * pixels can be read against the board with none of the S38 layers over them. It is off by
       * default, it is settable only from the URL or the export, and nothing in the game sets it. */
      if (layersOff) {
        drawGhosts(ctx, 'idle');
        drawGhosts(ctx, 'strike');
        return;
      }
      var view = hud();
      drawVignette(ctx, wardenDim(play.hunter) * WD_VIGNETTE);   // r4a
      drawGhosts(ctx, 'idle');

      if (play.ropeCell) {
        var rp = B.cellToScreen(play.ropeCell[0], play.ropeCell[1]);
        var rs = cellPx(play.ropeCell[0], play.ropeCell[1]);
        var rout = outwardAt(play.ropeCell);
        /* UNDER the rope: the opened square's warm glow. OVER it: the sign. Both
         * read `view.ropeLive` — the same frozen HUD snapshot the rope itself is
         * drawn from — so the three of them can never disagree about whether the
         * appendix is open, not even in the middle of a Buster. */
        if (view.ropeLive) drawAppendixGlow(ctx, rp[0], rp[1], rs);
        drawRope(ctx, rp[0], rp[1], rs, view.ropeLive, rout, play.ropeCell);
        drawSign(ctx, rp[0], rp[1], rs, rout, view.ropeLive, play.ropeCell);
      }

      var pp = screenPos();
      var alpha = roundRunning() || play.hunter ? 1 : PLAYER_IDLE_ALPHA;
      drawPlayer(ctx, pp[0], pp[1], cellPx(play.col, play.row), alpha);
      drawGhosts(ctx, 'strike');

      if (play.hunter) {
        var hp = hunterPos(play.hunter);
        /* sized off the square it is STANDING ON, not off the player's — the
         * plate is drawn in perspective, so a square at the top of the board is
         * smaller than one at the bottom and a hunter that kept one size while it
         * walked would visibly grow and shrink against the stone it is on. */
        var hg = hunterSegment(play.hunter);
        if (hg.wrapped) drawHunterTunnel(ctx, hg);
        else drawHunter(ctx, hp[0], hp[1], cellPx(hg.a[0], hg.a[1]));
      }
      drawBreath(ctx);                                    // r3a
      fx.cv = ctx.canvas; fx.rm = prefersReducedMotionXL();
    } finally {
      s41DispPaintDepth -= 1;
      if (s41DispPaintDepth === 0) {
        s41DispShotDeadline = 0; s41DispShotAttempted = false;
      }
      /* Residency runs only after ownership/deadline bookkeeping is restored. It is non-throwing. */
      touchResident(ctx);
    }
  }

  /* ═════════════════════════════════════════════════════════════════════════
   * THE CONTROLS
   * ═════════════════════════════════════════════════════════════════════════ */

  function resetWalker() {
    play.col = SPAWN[0]; play.row = SPAWN[1];
    play.dir = null; play.want = null; play.prog = 0;
    play.facing = PLAYER_FACING_AT_SPAWN;
    play.artFrame = 0; play.artRise = 0; play.walkCells = 0;   // S35 E: the odometer resets with the walker
    play.stalled = false;
    play.hunter = null;
    play.hunterFacing = HUNTER_FACING_AT_SPAWN;
    play.tik = null; play.tikCount = 0; play.ghosts = null;
    play.wasMoving = false; play.moveEdgeMs = -1e9; play.hitAtMs = -1e9; play.celebrateAtMs = -1e9;
    play.ropeCell = null; play.ropeNeighbourCell = null;
    play.ropeDropAtMs = 0;
    play.hudHold = null;
    play.tunnelWraps = 0;
  }

  /** Queue a turn. Pac-Man rules: it is taken at the next square where it is
   *  legal, and it is taken IMMEDIATELY if the player is standing still or is
   *  simply reversing along the lane it is already on. */
  function setWant(name) {
    var d = DIRS[name];
    if (!d) return false;
    play.want = d;
    if (!play.dir) { if (canGo(d)) { play.dir = d; play.prog = 0; } return true; }
    if (play.dir[0] === -d[0] && play.dir[1] === -d[1]) {
      /* A reversal mid-square: turn on the spot and keep the progress, which is
       * the same square measured from the other end. Standing exactly ON a
       * square there is nothing to re-measure, so just face the other way. */
      if (play.prog === 0) { if (canGo(d)) play.dir = d; return true; }
      var n = nextCell(play.col, play.row, play.dir);
      if (n && !n[2]) {
        play.col = n[0]; play.row = n[1];
        play.prog = 1 - play.prog;
        play.dir = d;
      }
      return true;
    }
    return true;
  }

  /** Open a new bet.
   *
   *  A LIVE ROUND IS NOT RESET FROM HERE. `RD.newRound` refuses one, and this
   *  layer does not reach for `RD.forfeitRound` on the player's behalf: the
   *  forfeit throws a stake away and that has to be somebody's deliberate
   *  choice, not the side effect of pressing the button that usually means
   *  "again". A live round is finished by the rope or by the Buster. */
  function startRound() {
    if (round.phase.kind === 'settled') RD.newRound(round);
    if (round.phase.kind !== 'bet-entry') return Promise.resolve(false);
    play.banner = '';
    return RD.commit(round);
  }

  function setWager(v) {
    if (round.phase.kind !== 'bet-entry') return false;
    if (typeof v !== 'bigint' || v < RD.MIN_WAGER || v > round.balanceLamports) return false;
    round.wagerLamports = v;
    return true;
  }

  function init(opts) {
    opts = opts || {};
    needsPaint = typeof opts.paint === 'function' ? opts.paint : null;
    /* boardxl.html calls init() BEFORE B.load(), so the rope, the sign and the
     * face are in flight before the plate is — which is what keeps a headless
     * run's `networkidle0` from resolving with the art still on the wire. */
    loadArt();
    resetWalker();
    return true;
  }

  /* ═════════════════════════════════════════════════════════════════════════
   * HARNESS SEAM — for _qa-xl-play.mjs, and for nothing else.
   *
   * Every entry point below either drives the same functions a player drives,
   * or hands back state to be measured. None of them can make the round pay
   * differently: the money lives in js/xlround.js and this file never writes a
   * field of it. `manual` exists so the gate can own the clock — a frame-by-
   * frame comparison of two runs is only meaningful at a fixed dt.
   * ═════════════════════════════════════════════════════════════════════════ */

  /* WHAT THE GATE IS ALLOWED TO SEE. The drawn point, the two squares it is
   * between, and the walk it was given — every one of them public data or a
   * consequence of public data. The sealed boolean is NOT in here and must
   * never be: a probe that hands out the answer would make the gate that proves
   * fake and real are identical a gate that could not be trusted. */
  function __hunterProbe() {
    var h = play.hunter;
    if (!h) return null;
    var p = hunterPos(h), g = hunterSegment(h);
    return {
      x: p[0], y: p[1], stage: h.stage, t: h.t, dot: h.dot,
      col: g.a[0], row: g.a[1],
      next: g.b ? [g.b[0], g.b[1]] : null,
      prog: g.p, wrapped: g.wrapped,
      spawn: [h.path[0][0], h.path[0][1]],
      target: [h.target[0], h.target[1]],
      path: h.path.map(function (c) { return [c[0], c[1]]; }),
      approachSteps: h.approachSteps, approachMs: h.approachMs,
      withdrawSteps: h.withdrawSteps, fellBack: h.fellBack, ringSize: h.ringSize,
      revealReads: h.__revealReads, revealedAtMs: h.__revealedAtMs,
      /* ⚠ Script B, 2026-08-27 — all public/derived data, same rule as
       * everything above: never the sealed boolean. */
      script: h.script,
      searchCell: h.searchCell ? [h.searchCell[0], h.searchCell[1]] : null,
      path2: h.path2 ? h.path2.map(function (c) { return [c[0], c[1]]; }) : null,
      approachSteps2: h.approachSteps2, approachMs2: h.approachMs2,
    };
  }

  root.SwoobahXLPlay = {
    /* the wiring */
    init: init, update: update, draw: draw, animating: animating,
    eatenMask: function () { return play.eaten; },
    /* r3a, read-only: a warden is walking or lunging (fake and real alike); false at 'caught' on purpose,
     * the hunter stays drawn until the next round. / the 220 ms round-start breath is running. */
    hunterBusy: function () { return !!play.hunter && play.hunter.stage !== 'caught'; },
    breathBusy: function () { return breathAge() >= 0; },
    /* r4a: sound cue counters, one frozen object */
    cues: function () { return cueN; },
    /* r4d, read-only: the warden's lantern dim (= imp.d * WD_LANTERN) while a warden is on the board, else 0
     * (a commit clears the warden before the next update refreshes imp.d) */
    lanternDim: function () { return fx.lanternDim(); },
    __imp: function () { return [impPunch(), imp.d, cashFlare()]; },
    hud: hud, banner: function () { return play.banner; },
    formatUnits: formatUnits,
    setWant: setWant, startRound: startRound, setWager: setWager,
    roundState: function () { return round; },
    roundRunning: roundRunning,
    ropeDropped: function () { return play.ropeCell !== null; },
    ropeCell: function () { return play.ropeCell ? [play.ropeCell[0], play.ropeCell[1]] : null; },
    /* DISPLAY/DERIVATION ONLY — the appendix's one lane neighbour, for a
     * caller that wants to draw a hint or steer a test walk TOWARDS the
     * appendix. Reading this to decide whether to grab the rope is exactly
     * the bug Tim's ruling closed; that decision is `play.ropeCell` alone,
     * inside onArrive(), and nowhere else. */
    ropeNeighbourCell: function () { return play.ropeNeighbourCell ? [play.ropeNeighbourCell[0], play.ropeNeighbourCell[1]] : null; },
    playerCell: function () { return [play.col, play.row]; },
    repaint: function () { if (needsPaint) needsPaint(); },

    /* the constants a caller may legitimately need */
    SPAWN: SPAWN, TUNNEL_ROWS: TUNNEL_ROWS,
    PLAYER_SPEED_CELLS_PER_S: PLAYER_SPEED_CELLS_PER_S,
    HUNTER_APPROACH_MS: HUNTER_APPROACH_MS, HUNTER_WITHDRAW_MS: HUNTER_WITHDRAW_MS,
    HUNTER_SPAWN_DIST: HUNTER_SPAWN_DIST, HUNTER_STEP_MS: HUNTER_STEP_MS,
    HUNTER_WITHDRAW_CELLS: HUNTER_WITHDRAW_CELLS,
    SEARCH_SCRIPT_ONE_IN: SEARCH_SCRIPT_ONE_IN, HUNTER_SEARCH_MS: HUNTER_SEARCH_MS,
    NOBODY_HERE_TEXT: NOBODY_HERE_TEXT,
    PLAYER_RADIUS_CELLS: PLAYER_RADIUS_CELLS, ROPE_RADIUS_CELLS: ROPE_RADIUS_CELLS,
    HUNTER_RADIUS_CELLS: HUNTER_RADIUS_CELLS, ROPE_RING_FRAC: ROPE_RING_FRAC,
    PLAYER_FILL: PLAYER_FILL, ROPE_DEAD_STROKE: ROPE_DEAD_STROKE,
    ROPE_LIVE_FILL: ROPE_LIVE_FILL, HUNTER_FILL: HUNTER_FILL,
    /* S38 · THE ROPE'S DRAW CONTRACT, exported so a gate can rebuild the sprite's own INK MASK
     * instead of guessing at a ring. `_qa-xl-play.mjs` 1b/7a/7b/7c invert exactly the transform
     * drawRope() applies — tile 256 px drawn at COIL_CELLS/COIL_TILE_FRAC squares, anchored so
     * ANCHOR_X/Y_FRAC land on the cell centre — and read the served sheet's alpha through it. That
     * inversion is only valid while ROPE_ART_OUT_CELLS and ROPE_ART_PLANE_FOLLOW are both 0, so
     * both travel with it and the gate checks them rather than assuming them. */
    ROPE_ART_BOX: ROPE_ART_BOX, ROPE_ART_COLS: ROPE_ART_COLS,
    ROPE_ART_FRAMES: ROPE_ART_FRAMES, ROPE_ART_FPS: ROPE_ART_FPS,
    ROPE_ART_ANCHOR_X_FRAC: ROPE_ART_ANCHOR_X_FRAC, ROPE_ART_ANCHOR_Y_FRAC: ROPE_ART_ANCHOR_Y_FRAC,
    ROPE_ART_COIL_TILE_FRAC: ROPE_ART_COIL_TILE_FRAC, ROPE_ART_COIL_CELLS: ROPE_ART_COIL_CELLS,
    ROPE_ART_OUT_CELLS: ROPE_ART_OUT_CELLS, ROPE_ART_PLANE_FOLLOW: ROPE_ART_PLANE_FOLLOW,
    ROPE_ART_HANG_SRC: ROPE_ART_HANG_SRC, ROPE_ART_DROP_SRC: ROPE_ART_DROP_SRC,
    MAX_FRAME_MS: MAX_FRAME_MS,
    /* the player's art contract, for a camera that wants to crop the sprite's
     * DRAWN box rather than the square it stands on */
    PLAYER_PLACEHOLDER_FILL: PLAYER_PLACEHOLDER_FILL,
    PLAYER_ART_RADIUS_CELLS: PLAYER_ART_RADIUS_CELLS, PLAYER_ART_LIFT_CELLS: PLAYER_ART_LIFT_CELLS,
    PLAYER_ART_FPS: PLAYER_ART_FPS, PLAYER_ART_FRAMES: PLAYER_ART_FRAMES,
    PLAYER_WALK_HZ: PLAYER_WALK_HZ, PLAYER_BOB_FRAC: PLAYER_BOB_FRAC,
    PLAYER_ART_LIGHT: PLAYER_ART_LIGHT, PLAYER_ART_LIGHT_ALPHA: PLAYER_ART_LIGHT_ALPHA,
    PLAYER_SHADOW_DROP_CELLS: PLAYER_SHADOW_DROP_CELLS,
    PLAYER_SHADOW_RX_CELLS: PLAYER_SHADOW_RX_CELLS, PLAYER_SHADOW_RY_CELLS: PLAYER_SHADOW_RY_CELLS,
    PLAYER_SHADOW_RISE_SHRINK: PLAYER_SHADOW_RISE_SHRINK, PLAYER_SHADOW_FILL: PLAYER_SHADOW_FILL,

    /* the seam */
    /* S41 · THE SPRITE-SET SWITCH. Read with no argument, set with 's38' / 's41'. Switching ON
     * calls the loader, so a page opened on s38 can be flipped without a reload; switching off
     * leaves the loaded sheets in the cache but stops every s41 branch being taken. */
    __castSet: function (v) {
      if (v === 's38' || v === 's41') {
        castSet = v;
        s41DispRecordBudgetInvalidate(0, true);
        if (v === 's41') s41Load();
        if (needsPaint) needsPaint();
      }
      return castSet;
    },
    /* S41 · which variant folder the s41 figures resolve through (`?variant=gloss`). Read with no
     * argument. A variant that is not in the manifest falls back to the base figure. */
    /* S44 - the display cache's harness hook: run the board scan and start EVERY queued build
     * now, so a capture never photographs a direct-blit fallback frame. Returns the census; the
     * caller then waits for `building === 0`. Dev/instrument only. */
    /* Round 18: pixel reference kernels are injected by the harness before product load. The
     * product exports no gate-only scratch surface. */
    __s41DispWarm: function (oneShotsToo) {
      /* S45 (b): the scan builds LOOPS only; a harness that must photograph a one-shot from the
       * cache before its first use passes true and gets the S44 all-sheets scan. THE PAINT RUNS THE
       * SAME SCAN on a lazy miss (`drawGhosts`' housekeeping) - round 12 wrote here that it no
       * longer ran it at all, while it did, and verify-r12 MAJOR 3 is that contradiction. */
      if (s41()) {
        /* Harness warm runs the scan through the SHIPPED caps: at most two records globally and
         * one width per sheet. Extra widths or a forced miss belong in evaluateOnNewDocument. */
        s41DispScan(!!oneShotsToo); s41DispDrain(1e9);
        /* S45 ROUND 12: a WARM cache is a FILLED cache. Records now fill one cell at a time as the
         * board asks for them, so a harness that photographs the cache - or walks every cell of it,
         * which is what `tools/s45/_probe-dispagree.mjs` does - must be handed the whole population
         * drawn, not the handful of cells this board happened to paint. This fills every body and
         * rim cell of every record through the same s41DispCell path the blit uses, so the gate
         * walks the product's own operation and not a harness re-implementation of it. */
        s41DispFillAll();
        /* S45 ROUND 13: AND A WARM CACHE HAS NOTHING LEFT WANTED. The fill moved off the paint into
         * a budgeted slice, so a harness that warms and then kills rAF could otherwise sit with
         * entries pending for ever. s41DispFillAll has already drawn every cell of every resident
         * record, so this only clears the marks and empties the queue - after it the census's
         * `fillQueued` reads 0, which is what `_probe-dispagree` waits on before it walks. */
        s41DispFillSlice(null, true);
        /* S45 round 11: a WARM cache carries its rims - a harness that asks for a warm cache and
         * then kills rAF gets no paints at all, so it must not be left waiting for a rim that
         * cannot arrive (the shape verify-r10 found in cache-breakdown's rim wait). s41DispFillAll
         * opens and fills every rim whose sheet has decoded; a sheet whose rim Image has not
         * decoded stays on the kernel, at the same pixels. */
      }
      return s41DispCensus();
    },
    __castVariant: function (v) {
      if (v !== undefined) {
        castVariant = v || null;
        s41DispRecordBudgetInvalidate(0, true);
        /* the variant's own sheets are loaded ON DEMAND — the page did not download them (S42
         * finding D), so switching to one is what fetches it */
        var C = CS41();
        if (C && s41()) s41BaseFigures().forEach(function (b) { C.ensure(C.figureFor(b, castVariant)); });
        if (needsPaint) needsPaint();
      }
      return castVariant;
    },
    /* S41 · what the second set has loaded, what it maps to, and the rig's setup-pose eye boxes —
     * for an instrument and for the gates. Presentation only; nothing here can be written to. */
    __castS41: function () {
      var C = CS41();
      var figs = {}, k;
      for (k in S41_GHOST_FIGURES) figs[k] = s41Figure(+k);
      return {
        set: castSet, variant: castVariant, on: s41(),
        tileBoardPx: s41TileBoardPx(),
        blink: s41BlinkCheck(),
        ghosts: figs, base: S41_GHOST_FIGURES,
        walkTilesPerCycle: S41_WALK_TILES_PER_CYCLE,
        rim: { frac: S41_RIM_FRAC, fade: S41_RIM_FADE, hueDeg: S41_RIM_HUE_DEG,
               chromaMul: S41_RIM_CHROMA_MUL, chromaAdd: S41_RIM_CHROMA_ADD, dL: S41_RIM_DL,
               alpha: S41_RIM_ALPHA, bands: LAVA_BOUNCE_BANDS.slice(), fill: s41RimFill },
        layersOff: layersOff, drawnArmed: s41DrawnOn,
        dispCache: s41DispCensus(),
        built: C ? C.__built() : null,
        ready: !!(C && s41() && (function () {
          for (var j in S41_GHOST_FIGURES) if (!s41Ready(s41Figure(+j))) return false;
          return true;
        })()),
        progress: C ? C.progress() : null,
        eyes: C ? C.eyes() : null,
        blinkRect: C && figs[0] ? C.blinkRect(figs[0], 'front') : null,
      };
    },
    /* S41 · the bare-plate flag. Dev only: the ghost layer alone, no contact shadow, no lava
     * bounce. It moves no actor, changes no money and is read in three places, all of them paint. */
    /* S41 · the sheet, the cell and the destination rect the paint last blitted for ghost `i`.
     * Presentation only; written by drawGhostS41, read by tools/s41/measure-live.py.
     *
     * S42: asking ARMS the record (it is not built on the hot path until something wants it), so
     * the FIRST call after a page load returns null and the call after the next paint returns the
     * record. `?drawn=on` arms it before the first paint. There is no reset hook any more: the
     * turn beat is a pure function of the walker's state, so there is no paint-side memo to
     * forget (S42 finding A2). */
    __s41Drawn: function (i) {
      s41DrawnOn = true;
      return s41Drawn[i] ? s41Drawn[i] : null;
    },
    __layersOff: function (v) { if (v !== undefined) { layersOff = !!v; if (needsPaint) needsPaint(); } return layersOff; },
    __setManual: function (on) { play.manual = !!on; },
    __play: function () { return play; },
    __pos: screenPos,
    __cellPx: cellPx,
    /* WHETHER THE ART IS ON THE BOARD, for a screenshot or a gate that must not
     * measure the fallback circle and call it the sprite. It reports the loader's
     * flags and nothing else — no seed, no seal, no outcome. */
    /* the walker's pose as the paint sees it — facing, moving, frame — for a
     * camera; it reads presentation state only */
    __playerPose: function () {
      var moving = playerMoving();
      return {
        facing: playerFacing(), moving: moving,
        /* S35 OPTION E: the SAME expression playerPose() uses — the walk phase off the odometer,
         * not the clock. `frame` and `rise` keep their names, their types and their ranges, so a
         * camera that reads this contract only has to know that the phase now comes from travel.
         * `walkCells` is reported beside them for an instrument that wants the raw odometer. */
        frame: moving ? Math.floor(playerWalkPhase() * PLAYER_ART_FRAMES) % PLAYER_ART_FRAMES : 0,
        rise: moving ? 0.5 - 0.5 * Math.cos(playerWalkPhase() * TAU) : 0,
        walkCells: play.walkCells,
      };
    },
    /* S38c item 2 · THE BREATH PROBE. Every actor's idle-breath sine at the current clock, from
     * the SAME breathSine() the paint calls — presentation only, no seed, no seal, no outcome,
     * and it cannot be written to. `_qa-breath-phase.mjs` reads it to prove no two peaks land
     * together; `sy` is what the number does to the sprite (1 +- ALIVE_BREATH * b). */
    __breath: function () {
      var gh = [];
      for (var i = 0; i < GHOST_COLOURS.length; i++) gh.push(breathSine(ALIVE_BREATH_HZ, i * GHOST_BREATH_PHASE_RAD));
      return {
        clockMs: play.clockMs,
        thief: breathSine(ALIVE_BREATH_HZ, PLAYER_BREATH_PHASE),
        warden: breathSine(HUNTER_BREATH_HZ, HUNTER_BREATH_PHASE),
        ghosts: gh,
        hz: { thief: ALIVE_BREATH_HZ, warden: HUNTER_BREATH_HZ, ghost: ALIVE_BREATH_HZ },
        phase: { thief: PLAYER_BREATH_PHASE, warden: HUNTER_BREATH_PHASE, ghostStep: GHOST_BREATH_PHASE_RAD },
        amp: { thief: ALIVE_BREATH, warden: HUNTER_BREATH, ghost: ALIVE_BREATH },
      };
    },
    /* S38c item 3 . THE BLINK PROBE. Presentation only: whether each ghost's eyes are closed at
     * the current clock, plus the schedule, for _qa-blink.mjs. Nothing here can be written to. */
    __blink: function () {
      var out = [];
      for (var i = 0; i < GHOST_COLOURS.length; i++) out.push(ghostBlinkClosed(i, play.clockMs));
      return { clockMs: play.clockMs, closed: out, colours: GHOST_COLOURS.slice(),
               periodMs: BLINK_PERIOD_MS.slice(), offsetMs: BLINK_OFFSET_MS.slice(),
               closedMs: BLINK_CLOSED_MS,
               eyeCounts: { U: GHOST_EYES.U.map(function (r) { return r.length; }),
                            D: GHOST_EYES.D.map(function (r) { return r.length; }),
                            L: GHOST_EYES.L.map(function (r) { return r.length; }),
                            R: GHOST_EYES.R.map(function (r) { return r.length; }) } };
    },
    __ghostRect: function (i) { return ghostRectDrawn[i] ? ghostRectDrawn[i].slice() : null; },
    /* S38c . THE PLAY-CLOCK PIN, the twin of window.pinDrift.
     *
     * window.pinDrift parks the BOARD's drift clock so two screenshots differ only by the thing
     * under test. Since S38c three presentation layers read the PLAY clock as well -- the warden's
     * idle breath (item 2), the ghosts' blink (item 3) and the lava-bounce rim flicker (item 4) --
     * and play.clockMs is written in exactly one place, `play.clockMs += dtMs` in update(), and is
     * reset by nothing: resetWalker() clears moveEdgeMs / hitAtMs / celebrateAtMs and leaves the
     * clock running. So a harness that drives two traces back to back runs the second one at a
     * clock the first one advanced, and any clock-driven pixel differs for that reason alone.
     *
     * This parks it, so a two-trace comparison can hold the clock as well as the frame. It is a
     * harness seam and nothing else: it moves no actor, changes no money, and reads nothing. A
     * player cannot rewind the clock, and a clock-driven pixel cannot carry a fake-vs-real bit,
     * because the clock is not a function of it. */
    __pinClock: function (ms) { play.clockMs = (+ms || 0); return play.clockMs; },
    __hunter: __hunterProbe,
    /* `forceScript` is the ONLY new parameter, and it is a harness-only
     * affordance — see buildWalk()'s own comment. A real Buster's `evt` never
     * carries it. */
    __forceBuster: function (fake, dot, forceScript) {
      onBuster({ type: 'buster', fake: !!fake, dot: dot, forceScript: forceScript });
    },
    __readout: readout,
    __resetWalker: resetWalker,
    __unsubscribeRound: function () { return unsubscribeRound(); },
    __placeAt: function (col, row) {
      /* Put the walker on a named square. It changes nothing a player could not
       * have reached by walking; it only saves the gate the walk. */
      play.col = col; play.row = row; play.prog = 0; play.dir = null; play.want = null;
    },
    /* S32: the ambient ghost layer (no money, no collision) hidden for the gate's INK
     * assertions — a ghost diving over the rope cell or a dot during a sample read as
     * darker rope / a missing dot (1b, 4a, 7a went red on it). Presentation only. */
    __ghostsVisible: function (on) { play.ghostsHidden = !on; },
    /* S32: everything drawn from a sheet is in and LIT. The gate waits for this after BOARD_XL_READY:
     * with the ghost sheets in the load queue the rope's lit copies can land after the first sample,
     * and a gate that samples the placeholder disc measures the wrong picture (1b/7a went red). */
    /* S32: ONE readiness report. `.player` is what _qa-player-art waits for (S31); `.all` is what
     * _qa-xl-play waits for after BOARD_XL_READY: every sheet in and lit, ghosts and pellets too. */
    __artReady: function () {
      var rope = !!(art.ropeDrop.dead && art.ropeDrop.live && art.ropeHang.dead && art.ropeHang.live);
      var pellets = !B.pelletsReady || B.pelletsReady();
      var r = { player: playerArtReady(), hunter: hunterArtReady(), loom: loomArtReady(), ghosts: ghostsReady(), rope: rope, pellets: pellets, clips: clipsReady(),
                hunterClips: hunterClipsReady(),
                loaded: art.playerLoaded, hunterLoaded: art.hunterLoaded, loomLoaded: art.loomLoaded, ghostLoaded: art.ghostLoaded,
                hunterClipLoaded: art.hclipLoaded,
                ghostClips: ghostClipsReady(), ghostClipLoaded: art.ghostClipLoaded,
                /* S45: the resident touch — sheets in the fixed set, draws in the last paint, its cost, the worst paint */
                touch: { off: touchOff, perCadence: TOUCH_PER_CADENCE, maxPerPaint: TOUCH_MAX_PER_PAINT, batch: touchLastBatch,
                         cadenceMs: TOUCH_CADENCE_MS, revisitMs: TOUCH_REVISIT_MS, clock: 'play', set: touchSet.length,
                         draws: touchLastDraws, labels: touchLastLabels.slice(), clockMs: touchLastClockMs,
                         totalDraws: touchDraws, warmRemaining: touchWarmRemaining, windows: touchLastWindows,
                         warmCovered: touchWarmCount, warmSweeps: touchWarmSweeps, warmLabels: Object.keys(touchWarmCovered).sort(),
                         lastMs: Math.round(touchLastMs * 1000) / 1000, maxMs: Math.round(touchMaxMs * 1000) / 1000, paints: touchPaints } };
      r.all = r.player && r.hunter && r.loom && r.ghosts && r.rope && r.pellets && r.clips && r.hunterClips && r.ghostClips;
      return r;
    },
    __ghostScreen: function (i) { return ghostScreen(i); },
    /* S37 · read-only seams for the lava bounce: what a square receives, and whether the ember
     * copies are in. Both are diagnostics for tools/cohesion-qc.py and the camera; neither can
     * change anything, and neither is read by the draw path. */
    __lavaBounce: function (c, r) { return lavaBounceAt(c, r); },
    /* S38c item 4 . the rim-flicker multiplier at a given clock (default: now), and its
     * schedule. Presentation only -- the same lavaBounceFlicker() the blit uses. */
    __lavaFlicker: function (t) {
      return { mul: lavaBounceFlicker(t === undefined ? play.clockMs : t),
               clockMs: play.clockMs,
               depth: LAVA_BOUNCE_FLICKER_DEPTH, harmonic: LAVA_BOUNCE_FLICKER_HARMONIC,
               periodMs: LAVA_BREATH_PERIOD_MS_XL / LAVA_BOUNCE_FLICKER_HARMONIC,
               breathMs: LAVA_BREATH_PERIOD_MS_XL, alpha: LAVA_BOUNCE_ALPHA };
    },
    __lavaBounceOff: function (v) { lavaBounceOff = !!v; return lavaBounceOff; },
    __lavaFlickerOff: function (v) { lavaFlickerOff = !!v; return lavaFlickerOff; },
    __warmReady: function () {
      var n = 0, k;
      for (k in art.playerWarm) if (art.playerWarm[k]) n += 1;
      for (k in art.hunterWarm) if (art.hunterWarm[k]) n += 1;
      for (k in art.loomWarm) if (art.loomWarm[k]) n += 1;
      var g = 0, c;
      for (c in art.ghostWarm) for (k in art.ghostWarm[c]) if (art.ghostWarm[c][k]) g += 1;
      return { walkers: n, ghosts: g };
    },
    __ghostClip: function (i) { return play.ghosts ? ghostClip(i, play.ghosts[i]) : null; },   // R7
    __hunterLoom: function () { return hunterLoomWeight(); },      // R5: the loom weight the paint is using now
    __ropeSpriteReady: function (isLive) { return !!ropeSprite(!!isLive); },
    __playerClip: function () { return playerClip(); },
    __hunterClip: function () { return hunterClip(play.hunter); },   // R6: the sheet + frame the Buster is painting now
    /* S38: the facing his shadow's drop is derived from (the ONE SHADOW RULE block). A pure read
     * of the same hunterFacing() the paint calls every frame, so it cannot disagree with it —
     * `_qa-warden-shadow.mjs` needs it to know WHICH row of ART_FOOT_FRAC is being drawn, and
     * mirroring the derivation in the gate is exactly the drift this file has been bitten by. */
    __hunterFacing: function () { return play.hunter ? hunterFacing(play.hunter) : null; },
  };
})(typeof window !== 'undefined' ? window : globalThis);
