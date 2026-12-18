/* ENVWORLD -- the modular living environment of the XL board, zone by zone (zone 1 top-right, zone 2 top-middle; assets/env-world/zones.json).
 *
 * LOADED ONLY UNDER ?env=new. boardxl.html injects this file from script, the way xlplay.js injects
 * castset-s41.js: a static <script> tag on the DEFAULT url once moved 694 rope-coil pixels (js/xlplay.js:1808),
 * so the default page keeps its exact resource graph and its single B.draw call. Nothing in here runs, loads or
 * allocates unless the page asked for it.
 *
 * THE SEAM (docs: output/env-world-20261001/recon/TECH-RECON.md section 8.1). The page paints, in order
 *     B.draw(marks:false, breath:false, lanterns:false)   layout + camera + bezel + plate, nothing else
 *     E.drawBack   clean patches, lava flow, base warmth, bubbles, the E1 dome, loose stones + rings, lanterns
 *     B.drawBoardMarks                                      pellets + path lights, byte for byte HEAD's code
 *     E.drawMid    rooted stems with lagging caps (pass "mid" layers)
 *     P.draw                                                the cast, untouched
 *     E.drawFront  sparks, steam, any "front" layer
 * Every coordinate is PLATE pixels (2752 x 1536) mapped through B.view, so the camera, the dpr and the portrait
 * follow-cam come for free. No file of the game is edited; this module reads B and nothing else.
 *
 * THE CLOCKS. One env clock, advanced by E.update(dt) with the same 50 ms cap as the play clock, and pinnable
 * (E.pin); it schedules the transients (eruptions, bubbles). Every continuous effect runs on a MOTION PHASE mt that advances at a speed r
 * (0 under reduced motion, a 0 -> 1 ramp after load and after reduced motion goes off; see 'the env clocks' below).
 * Neither is tNow: tNow wraps at 2600 ms, which is a visible jump for anything slower. The clocks are STATE
 * (mt, the load amplitude and the lantern phase are accumulated by update(), held under reduced motion);
 * every draw is a pure function of that state, and E.pin(ms) sets all of it from the one number, so a pinned
 * still is still reproducible at any time. Nothing here reads a round, a wager, a balance or a win (RG-C5).
 * The events (E1 eruption, P03/P10 bubbles) sit on a fixed schedule computed arithmetically from the env clock.
 *
 * ZONES (v7). The module draws a LIST of zones. assets/env-world/zones.json names them ({id, manifest}); every zone has its own manifest under assets/env-world/<zone>/ (cleanPatches, masks, layers, pools = the
 * lava-flow config of each lava mask, events, vents, groups = per-plant-group fields, box). Nothing about one particular zone is a constant of this file: the constants below that the manifests may override
 * (the event timings and signatures, the spark bands, the vent clamp) are DEFAULTS for a manifest that does not say. Loading is per zone and fails closed per zone: a zone that cannot be loaded (its manifest,
 * any of its images, a malformed sequence or config) is dropped whole, nothing of it stays registered, its plate stays as the board paints it and the other zones are not affected. The page stays on the old
 * board only when NO zone loads.
 *
 * CACHES. Scale-dependent surfaces (the pool textures, the warm halos, the plant and steam group canvases) key on the DRIFT-FREE size view.baseW / view.baseH, never on view.w (the 0.5 % camera breath would
 * rebuild them every frame). They are built LAZILY per zone, only while the zone's box (grown by ZONE_BUILD_MARGIN_PX) meets the canvas, and are released when the box (grown by ZONE_KEEP_MARGIN_PX) no
 * longer does, and on a layout change. They are counted in their own census (__envCensus), kept apart from the s41 character cache by construction: nothing here touches s41DispLateBytes or observedBytes.
 *
 * WHAT WAS REMOVED IN v7: the ?envtemp=1 debug mode (lava masks from a colour stencil, no stones, stems or patches) needed zone 1's pool boxes as constants; a missing manifest now always fails closed.
 *
 * v7b (M1b, closing the M1 second opinion): every manifest field the engine reads is range-checked before the zone's images load (validateManifest, the RANGE_* consts); the global load steps (transient
 * window, planner) run per zone and drop only the offending zone; the event planner is a hard gate (plannedStart: zone-aware jitter, shift or skip, never two eruptions within 1 s); vents carry laneAlpha;
 * each zone's cache build margin covers its measured reach (zoneReach). Zone 1 draws exactly what v7 drew.
 *
 * v7c (M1c, closing the M1b verifier round): the pool wave phases are range-checked (RANGE_PHASE_RAD), every list has a length cap (MAX_*), pool bubbles are range-checked against the zone box and
 * counted in zoneReach, the planner audit is inside the per-zone guard, and an event the planner skips in more than PLANNER_SKIP_WARN_SHARE of its scanned windows logs one warning. Zone 1 draws exactly what v7b drew.
 * (v7d corrects the v7c claim: v7c capped five lists, not every one.)
 *
 * v7d (M1d, closing the M1c second opinion): these manifest lists have a length cap (MAX_*): layers, pools, vents, events, bubbles, cleanPatches, flowExclude per mask, flash spots, sigs, reactsWith;
 * masks are bounded by pools, since every mask is a lava mask that needs its own pools[] entry (zones.json: see v8). No THROW OR REJECTION in a load step can leave the env
 * neither ready nor failed (hangs: see v8): a throw in one zone's buildStatic or in any of its
 * async load callbacks drops only that zone, each plate waiter runs in its own try, and a throw or a lost bitmap in the global steps (settle, buildSprites) fails closed to the old board. The lantern guard
 * checks that boardxl.js still exports lanternAlpha before it calls it. The draw loop allocates nothing new per frame (reused zone and event arrays, plain loops, the lane-clip key parsed once).
 * zoneReach counts the whole event (sprite half-size, dome-top offset, ripple ring) and an event must lie inside the manifest box. Zone 1 draws exactly what v7c drew.
 *
 * v8 (B2: zone 2 + the M1d backlog): zones.json has at most MAX_ZONES entries and all zones together at most MAX_TOTAL_EVENTS events (the planner's input). Every manifest must give a box. A LOAD WATCHDOG
 * (one timer, LOAD_STALL_MS) ends a load in which nothing settles for a whole window: before the index or during the global steps it fails closed, otherwise every unfinished zone is dropped and
 * the rest load; with it, no load step can leave the env neither ready nor failed (throws, rejections AND hangs), and anything that lands afterwards is a no-op that closes its bitmap. The JSON loader
 * calls back once; a throw in the index callback is one abort; abort clears every zone's ready, asks the host for one repaint and never lets a throwing host callback escape. flowExclude takes
 * code-cut polygons (poly, plate px) next to footprint files; a moving stone may give its contact ring its own box (ringBox). zoneReach and the draw code read the same event consts; the canvas-px
 * part of the reach (stroke minimum, anti-alias) is ZONE_CANVAS_PAD_PX in zoneNear. A lantern guard pending for LANTERN_PENDING_WARN_MS while unreduced warns once. Zone 1's manifest is unchanged.
 * v8 run 3 (B2 verify-r1 F1, F2, F4): each zone goes in on its own (load: the join), the watchdog is per zone and its first tick no longer re-arms for free, a dropped zone or an aborted load cancels
 * its requests still in flight, every request path stays under assets/env-world/ (safeEnvUrl), and the steam lane cut canvas is in the census. census().settled says every zone has finished.
 */
(function (root) {
  'use strict';

  var B = root.SwoobahBoardXL;
  if (!B) { console.error('EnvWorld: SwoobahBoardXL is missing; load js/boardxl.js first'); return; }
  var view = B.view;
  var PLATE_W = B.PLATE_W, PLATE_H = B.PLATE_H;
  var TAU = 6.283185307179586;
  var INDEX_URL = 'assets/env-world/zones.json';     /* the list of zones; every path inside a manifest is relative to that manifest's own folder */

  /* ───────────────────────────── timings and amplitudes (module consts, nothing reads state) ───────────────────────────── */
  var DT_CAP_MS = 50;                 /* the play clock's cap (MAX_FRAME_MS), so a stalled tab cannot fast-forward the world */
  var RAMP_MS = 3500;                 /* the SPEED of the motion phase ramps 0 -> 1 over this after load and after reduced motion is switched off (no cross-fade, no pose ever jumps); after LOAD only, the AMPLITUDE also grows 0 -> 1 over this (see LOAD AMPLITUDE) */
  var FADE_MS = 400;                  /* transients (sparks, bubbles, the eruption and its warmth, the S15 nudge) fade out over this when reduced motion is switched on; no new one starts */
  var MT_START_MS = 0;                /* the motion phase a fresh page starts from (SN1 frame 0 = the frame its clean patch matches). The steam's phase-0 arrangement is a full steady-state plume (12 of 13 puffs
                                       * visible, summed alpha 3.728 vs 3.731 for the v4 REST_CLOCK 4300 arrangement: t13r2 minors.json), so a page that loads reduced holds it; no separate rest arrangement */
  var FLOW_FADE_AMP = 0.12;           /* LOAD only: the flow layer's own alpha reaches 1 at this share of the load amplitude (the pool bitmap differs from the plate by a faint resampling shift even at amplitude 0: verotty AC6) */
  var TRANSIENT_MARGIN_MS = 200;      /* added to the longest transient period of the loaded zones to give transientMaxMs */
  var transientMaxMs = Infinity;      /* DERIVED, not a constant (F7): no transient is drawn longer than this after its start, so an older suppression interval can be forgotten. = max over the loaded zones of
                                       * (the longest event run, every bubble period) + TRANSIENT_MARGIN_MS, set in load() and checked by an assertion there (zone 1: max(4020, 13800) + 200 = 14000). Infinity until a zone is in: nothing is forgotten early */
  var LANTERN_MEAN = (B.LANTERN_BREATH_MIN + B.LANTERN_BREATH_MAX) / 2;      /* F3: ONE source. What HEAD draws under reduced motion is exactly this (boardxl.js lanternAlpha, reduced branch), so it is read from boardxl.js's own
                                       * exported MIN / MAX, not copied (0.10 today). The other lantern constants are not exported: lanternGuard() compares the whole formula with B.lanternAlpha and fails loudly on drift */
  var ZONE_BUILD_MARGIN_PX = 160, ZONE_KEEP_MARGIN_PX = 640;       /* plate px FLOORS: a zone's caches are built when its box grown by its build margin meets the canvas, released when its box grown by its keep margin does not (hysteresis: no thrash
                                       * at the edge). v7b (M1b minor 7): each zone's build margin = max(this floor, its measured REACH = how far anything it draws (halo pad, flash spots, cap glows, group and steam canvases,
                                       * sparks, stones) lies outside its box, zoneReach()); its keep margin keeps the same 480 px hysteresis above that. Zone 1's reach is 87 px (the steam canvas above the box), so its margins are the floors */
  var PLANNER_STAGGER_MS = 1700, PLANNER_MIN_GAP_MS = 1000, PLANNER_SCAN = 96;      /* the event planner: zone i starts its event stream i x STAGGER late (zone 1: 0); two eruptions of different events (any zones) never start or pop within MIN_GAP (a HARD gate since v7b, see plannedStart);
                                       * the load-time audit re-measures the first SCAN starts of every event and drops a zone that breaks the gate */
  var PLANNER_SHIFT_STEP_MS = 100, PLANNER_SHIFT_MAX_MS = 2000;      /* v7b: an event start that would come within MIN_GAP of an earlier-planned event is moved by +-k x STEP, at most MAX and never further than its own rest allows; no free slot = that one eruption is skipped */
  var PLANNER_MEMO_MAX = 4096;         /* planned starts are memoised per event (a pure function of the event index); the memo is cleared when it holds more than this */


  /* LAVA FLOW. Slow travelling displacement waves, one set per pool (own direction, period, phase, intensity).
   * Amplitudes are PLATE px; the texture is the pool's OWN pixels sampled at a displaced position, so veins and
   * crust plates drift and nothing is drawn that was not painted. rows = offsets that depend on y, cols = offsets
   * that depend on x; two separable passes make a smooth 2D field with no cell edges. */
  var FLOW_EDGE_R0 = 5, FLOW_EDGE_R1 = 17;   /* plate px: the flow fades to zero toward the pool's rim (distance from non-lava) */
  var STRIP_MIN_PX = 3, STRIP_MAX_N = 120;   /* strip height in cache px, and the cap on strips per pass */
  var FLOW_STEP_MS = 33, GROUP_STEP_MS = 33, STEAM_STEP_MS = 50;   /* the flow, the plant groups and the steam are rastered at 30 / 30 / 20 Hz and blitted every frame (see renderPoolFlow) */
  var NATIVE_PAD = 22;                       /* plate px of plate kept around a pool's mask, so a displaced sample never runs dry */
  /* the per-pool flow config (rows / cols waves, bubbles) is in the zone manifest, "pools": [{id, phaseMs, rows, cols, bubbles, bubblePeriod, bubbleMaxR}], matched to the lava masks by id */
  var BUBBLE_SWELL_MS = 1500, BUBBLE_POP_MS = 460;

  /* E1, the eruption: dome swells under tension, pops, 3-6 sparks rise slowly and die. The signatures below are
   * visited in order and adjacent ones differ in count, height and lean, so no event repeats the one before it;
   * the per-spark details come from a hash of the event index, so a signature seen twice is still not the same event. */
  /* DEFAULTS for a manifest event that does not give its own (zone 1's manifest gives them all): first start, period, jitter, the signature table, the spark bands */
  var EV_FIRST_MS = 2300, EV_PERIOD_MS = 9600, EV_JITTER_MS = 900;      /* start gaps are 7800..11400 ms; the longest event (signature 6: 880 + 150 + 5 x 66 x 2.8 + 150 + 1920 ms) lasts 4.02 s, so rest >= 3.77 s */
  var EV_TENSION_MS = 150, EV_BURST_MS = 130, EV_SETTLE_MS = 420;
  var EV_DOME_R0 = 2.0, EV_DOME_R1 = 17.0;                              /* plate px (r 17 plate = 9.4 desktop px) */
  var SPARK_LIFE_MIN = 1500, SPARK_LIFE_VAR = 420, SPARK_DRAG_MIN = 1.6, SPARK_DRAG_MAX = 3.8, SPARK_STAG_MUL = 2.8;  /* life 1.5-1.9 s, ease-out so the end of the rise is nearly still */
  var SPARK_RISE_MIN = 77, SPARK_RISE_MAX = 93;                       /* default band, plate px: the band every spark's rise lies in (37-45 desktop px at x0.4857, 42-51 at x0.5508) */
  var SPARK_R = 5.6;                                                    /* core radius, plate px */
  /* The rise of every spark lies in 77..93 plate px (SPARK_RISE_MIN/MAX) = 37-45 desktop px at the 1600x900 view (x0.4857) and 42-51 at the 1568x846 capture (x0.5508): ZONE-1.md's "37-51 px" holds
   * at both scales. Within an event the heights and the lateral slots are shuffled by a hash of the event index, so they never line up. A signature is only (count, lean, swell, stagger);
   * adjacent signatures, the wrap 6 -> 0 included, differ in count and lean (CHECKS.json eruptionVariety). */
  var E1_SIGS = [
    { n: 4, lean: -6, swell: 900, stag: 60 },
    { n: 6, lean: 9, swell: 760, stag: 44 },
    { n: 3, lean: -15, swell: 1000, stag: 86 },
    { n: 5, lean: 3, swell: 830, stag: 54 },
    { n: 3, lean: 11, swell: 950, stag: 72 },
    { n: 6, lean: -11, swell: 710, stag: 40 },
    { n: 5, lean: 14, swell: 880, stag: 66 }
  ];
  var SPARK_DX_MIN = -42, SPARK_DX_MAX = 26;     /* default lateral reach in plate px: the sparks stay west of lane col 49 (x >= ~2081 at their height) */
  var NUDGE_MS = 450, NUDGE_TILT_DEG = 6.0, NUDGE_SINK_PX = 2.0;       /* S15 rocks when E1 pops */
  var FLASH_TAU_MS = 380;                                              /* event warmth decays with this tau (env-warmth DELTA A) */

  /* WARM LIGHT. Base warmth from the pools on nearby stone: ADDITIVE, LOCAL, STATIC. No screen-wide filter, no pulse. */
  var HALO_RGB = '255,107,26', HALO_ALPHA = 0.25, HALO_PAD = 54;       /* plate px of reach beyond the pool */
  var HALO_SIGMA_NEAR = 9, HALO_SIGMA_FAR = 34, HALO_MIX_NEAR = 0.55;
  var FLASH_ALPHA = 0.26;
  /* per plant group (manifest "groups": {<group>: {capGlowScale, capGlowRadius, t2Mul, periodMul}}): capGlowScale scales the caps' glow, capGlowRadius = x the cap's width (F-N1's nine overlapping caps add up: the scale keeps the SUM under the +12 L* cap,
   * measured in BUILD-LOG, and at the old size and radius they read as an orange fringe on the phone), t2Mul slows the second harmonic of the stem, periodMul stretches a stem's fallback period. Defaults 1 / 0.95 / 1 / 1 */
  var CAP_GLOW_ALPHA = 0.27, CAP_GLOW_BREATHE = 0.70, CAP_GLOW_HZ = 0.05;   /* ZONE-1: cap glow breathes +-4 L*; measured in BUILD-LOG (alpha x (1 +- 0.70) at 0.05 Hz: measured swing +-4.2 L* by the max pixel, +-3.2 by p99) */

  /* STONES (S15 bobs; SN1 plays baked frames): heavy, slow, own phase. */
  var STONE_AMP_GAIN = 1.6;           /* manifest amp_px is the design number; this makes it read at x0.55 */
  /* ORCHESTRATOR RULING 2026-10-01 (zone 1): S08, S10, S11, S12, S14 are bank COBBLES, not loose bodies, and never move. Since 2026-10-02 their layers and under-patches are gone from the manifest (the plate
   * shows them) and the flow is kept off them by masks[P10].flowExclude. ONLY S15 (R-a) bobs, tilts and nudges on an E1 eruption. */
  var STONE_LAG_MS = 220;
  var RING_RIM = 'rgba(254,114,4,0.55)', RING_RX = 0.58, RING_RY = 1.0;

  /* PLANTS: stems bend from a fixed root, caps are rigid and follow with lag + follow-through. */
  var PLANT_SLICES = 14, PLANT_AMP_GAIN = 2.4;
  /* per layer (manifest layer field "ampScale", default 1): zone 1's FN1-stem1 has 0.3, its root sits at the lane edge (cells (56,13)/(56,14)) and its sway is kept off the lane pixels (lane check: 0 px > 2 L*) */
  var CAP_WN = TAU / 1.5, CAP_ZETA = 0.28;    /* the cap is a 2nd-order system driven by the stem tip: lag ~150-240 ms and an overshoot */
  var AFFINE_EPS = 1e-6;              /* rad / shear added to every S15, stem and cap draw: keeps them on the canvas's affine resampling path even at exactly zero pose (load amplitude 0). Without it the
                                       * first sub-pixel move after load switched from the scale-only path to the affine one: a one-frame raster step of max 19-24 levels on 19-329 px (t13r2 ampstep.json). 1e-6 rad = 0.003 plate px over the whole plate. */

  /* STEAM (one plume per manifest vent: {id, x, y, clampX: [min, max], pass, glowAlpha, phaseMs}) */
  var STEAM_N = 13, STEAM_LIFE_MS = 5600, STEAM_RISE = 190;
  var STEAM_R0 = 17, STEAM_R1 = 52, STEAM_ALPHA = 0.80;


  /* ───────────────────────────── manifest ranges (M1b major 2). A zone whose manifest carries a value outside these is dropped WHOLE before any of its images load (fail closed, never a half state). ───────────────────────────── */
  var COORD_SLACK_PX = 256;                                            /* plate px: a zone may hang off the plate by a sprite's motion padding, never further (a typo such as 23300 would put a cache far off the board) */
  var RANGE_X = [-COORD_SLACK_PX, PLATE_W + COORD_SLACK_PX], RANGE_Y = [-COORD_SLACK_PX, PLATE_H + COORD_SLACK_PX];
  var RANGE_T2_MUL = [1, 4];          /* a stem's 2nd harmonic (base 1.8-2.4 s) may only SLOW down (S47 law 5: no ambient motion at 0.5-3 Hz) and never reach 0 (T2 = 0 -> NaN pose, stems and caps vanish) */
  var RANGE_PERIOD_MUL = [0.8, 4];    /* the fallback stem period 3.6-4.8 s x this stays >= 2.88 s (< 0.35 Hz); 0 would be a 0 period (NaN) */
  var RANGE_CAP_GLOW_SCALE = [0, 1 / (CAP_GLOW_ALPHA * (1 + CAP_GLOW_BREATHE))];   /* the cap glow's globalAlpha = 0.27 x scale x (1 + 0.70 breath) must stay <= 1 at the top of the breath (canvas ignores > 1: the glow would jump); 0 = off */
  var RANGE_CAP_GLOW_RADIUS = [0.05, 2];   /* x the cap's opaque width; > 2 reaches past the group canvas pad and is cut off at its edge, <= 0 is no glow (use capGlowScale 0) */
  var RANGE_AMP_SCALE = [0, 2];       /* a stem's sway x this; 0 = still; > 2 swings the stem past the motion padding of its sprite */
  var RANGE_AMP_PX = [0, 12];         /* manifest motion.amp_px (plate px, before the gains 1.6 / 2.4): > 12 leaves the sprite's padding */
  var RANGE_TILT_DEG = [0, 20];       /* stone tilt: > 20 deg swings the sprite's corners out of its padding */
  var RANGE_STONE_HZ = [0, 0.5];      /* a stone's bob rate (0 = the hashed 6.7-12.5 s): S47 law 5, nothing ambient at 0.5-3 Hz */
  var RANGE_PERIOD_S = [2.5, 120];    /* a stem's design period when given (0 / absent = the fallback): x 0.82-1.22 stays >= 2.05 s (< 0.5 Hz) */
  var RANGE_SHEET_PERIOD_MS = [2000, 120000];   /* a baked sequence's loop: the whole bob below 0.5 Hz, at most two minutes */
  var RANGE_SHEET_COUNT = [1, 240], RANGE_SPRITE_PX = [1, 1024];       /* frames per baked sequence (memory: 240 x a 72 px frame); a ring frame's w / h */
  var RANGE_ALPHA = [0, 1];           /* every globalAlpha-like weight (vent glowAlpha, vent laneAlpha, a flash spot's weight): canvas ignores a value > 1, so the light would jump instead of saturating */
  var RANGE_PHASE_MS = [0, 600000];   /* phase offsets (vent / pool phaseMs, bubble off): ten minutes exceeds every period here and keeps float precision; negative phases are not used */
  var RANGE_PHASE_RAD = [-1e6, 1e6];  /* wave phase offsets in radians (pool rows / cols ph, phx, phy): wave() feeds ph x 1.7 to sin(); 1.8e308 x 1.7 overflows to Infinity -> NaN reaches drawImage. A phase only matters modulo 2 pi, 1e6 rad keeps sin() accurate to ~1e-10 and the product finite */
  var MAX_LAYERS = 120, MAX_POOLS = 8, MAX_VENTS = 16, MAX_EVENTS = 12, MAX_BUBBLES = 64;   /* list-length caps per zone (per pool for bubbles); over the cap the zone is dropped whole. Zone 1 has 30 layers, 2 pools, 1 vent, 1 event, 1-2 bubbles per pool; each cap is >= 4x that: layers = one decoded bitmap each (the phone memory budget is still open), pools = one flow canvas each, vents = one steam canvas each, events = the planner load cost grows ~E^2.2 (measured 224 ms at 16, 857 ms at 32), bubbles = a loop in every frame (20,000 measured p95 63 ms) */
  var MAX_PATCHES = 16;                /* cleanPatches per zone; zone 1 has 3, zone 2 plans 2 (S01-under, ST1-wall): one decoded bitmap each plus their share of the static composite (the phone memory budget is still open) */
  var MAX_FLOW_EXCLUDE = 24;           /* flowExclude footprints per mask; zone 1 has 5 on one mask, zone 2 plans 1 (S01 in P05): one decoded alpha PNG each, dilated once at load */
  var MAX_FLASH_SPOTS = 16;            /* flash spots per event; zone 1 has 2: one additive blit each on every flash frame (verotty measured 20,000 spots = 69.9 ms per env frame) */
  var MAX_SIGS = 32;                   /* signatures per event; zone 1 has 7: one is picked per eruption, the transient window and the validation loop over all of them at load */
  var MAX_ZONES = 12;                  /* B2 (M1d m-1): zones.json entries. The plan has 9 zones (Z1-Z9); 12 leaves room for 3 more. Each zone is one manifest XHR plus its images, so the index alone cannot ask for more than this */
  var MAX_TOTAL_EVENTS = 24;           /* B2 (M1d second opinion on m-1): the planner's cost grows with the events of ALL zones (12 x N possible), not with the zones: zones are planned in index order and a zone whose
                                        * events would take the total past this is dropped whole (dropReady). 24 = 2 per planned zone with headroom; MEASURED (B2 run 2, vv-planner-cost.json, Node, one-off at load, best-worst of 5): 24 events in 12 zones 303-362 ms,
                                        * 16 in 8 zones 179-197 ms, 8 in 8 zones 36-42 ms, zone 1 + zone 2 today (2 events) 1-3 ms; the cost grows faster than linear in the events */
  var LOAD_STALL_MS = 410000;          /* B2 (M1d m-2; run 3, F1): the load watchdog, PER ZONE. A zone that makes no progress of its own (its manifest's bytes or settle, one of its images or bitmaps, its
                                        * static layer, the plate it waits for) for this long is dropped (its requests are cancelled), the other zones go on; the index stage and the sprite stage
                                        * have their own tracker and fail closed. A slow but healthy zone keeps progressing, so it is never cut off for being slow overall.
                                        * MEASURED, phone at CDP CPU 4x + Slow 4G (562.5 ms, 180,000 B/s): run 2 saw 188 s between two settles of the WHOLE env (g6-throttle-nostall.json, 380000 was
                                        * 2 x that); per zone the gap is longer, zone 2 waits 200.3-200.6 s between its manifest and its first image (its 6 KB pngs queue behind the board's ~230
                                        * resources; the 3 loads of g6-throttle-nostall.json + g6-throttle-final.json, resource ends). 410000 = 2 x 200.6 s, rounded up to 10 s. A zone slower than that stays on the old board */
  var WD_SUBWINDOWS = 16;              /* B2 run 3 (F1): the watchdog ticks every LOAD_STALL_MS / 16 and drops a tracker after 16 ticks in a row without progress, so a stall is caught between
                                        * LOAD_STALL_MS and LOAD_STALL_MS x 17/16 after the last progress (410-436 s), and the first tick after a tracker starts never counts (run 2 re-armed it for free: 2 x) */
  var LANTERN_PENDING_WARN_MS = 10000; /* B2 (M1d second opinion INFO 4): a lantern guard still 'pending' this long while the env is NOT reduced logs one warning (the board answers its mean although nothing is reduced) */
  var MAX_POLY_PTS = 32;               /* B2: points of a flowExclude polygon (a code-cut in plate px, e.g. the B07 slab in P02) */
  /* B2 (M1d second opinion INFO 2): the event geometry that BOTH the draw code (sparkOf, sparkPos, drawSparks, drawE1Back) and zoneReach read, so a change to one cannot shrink the other's cover */
  var SPARK_SZ_MIN = 0.78, SPARK_SZ_VAR = 0.42;   /* spark sprite scale 0.78-1.20 (sparkOf) */
  var SPARK_SPRITE_HALF = 3.75;        /* the spark sprite's half-size / its core radius (24 / 6.4, halo included; drawSparks) */
  var SPARK_WOB_AMP = 1.4;             /* plate px: the spark's lateral wobble (sparkPos) */
  var EV_BURST_R = 31, EV_BURST_W = 2.4, EV_SETTLE_R = 44, EV_SETTLE_W = 1.2, EV_RIPPLE_MIN_W_CPX = 0.8;   /* drawE1Back: burst ripple to r 31 (stroke 2.4), settle ripple r 31 -> 44 (stroke 1.2), every stroke >= 0.8 CANVAS px */
  var EV_CRATER_RX = 11, EV_CRATER_RY = 9.6, EV_CRATER_W = 3.2;   /* drawE1Back: the healing crater ring */
  var ZONE_CANVAS_PAD_PX = 2;          /* CANVAS px added around a zone's box in zoneNear: the canvas-px part of the reach (half the 0.8 px minimum stroke + 1 px anti-alias = 1.4, rounded up), kept out of the plate-px reach so it is exact at every scale */
  var MAX_REACTS = 16;                 /* reactsWith ids per event; zone 1 has 1, zone 2 plans 1 (S01): an indexOf over the list for every stone of the zone on every frame */
  var EV_SPARK_HALF_PX = SPARK_R * (SPARK_SZ_MIN + SPARK_SZ_VAR) * SPARK_SPRITE_HALF, SPARK_WOB_PX = SPARK_WOB_AMP;      /* zoneReach of an event (drawSparks), from the SAME consts the draw code reads: the largest spark sprite's
                                                                                         * half-size = core radius x the largest size x the sprite ratio = 25.2 plate px, and the lateral wobble of sparkPos */
  var EV_RING_REACH_PX = Math.max(EV_BURST_R + EV_BURST_W / 2, EV_SETTLE_R + EV_SETTLE_W / 2, EV_CRATER_RX + EV_CRATER_W / 2, EV_DOME_R1 * 1.2);      /* zoneReach of an event (drawE1Back): the widest ring in PLATE px
                                                                                         * (the settle ripple, 44.6); its 0.8 canvas-px minimum stroke and the anti-alias are canvas px: ZONE_CANVAS_PAD_PX */
  var BUBBLE_REACH_PAD_PX = 11;       /* a bubble can paint this far past bubbleMaxR x 1.9 (its ripple at the end of the pop): jitter +-8 plate px + about 3 px of stroke and anti-alias */
  var PLANNER_SKIP_WARN_SHARE = 0.25;  /* the planner skips an eruption it cannot place; an event that loses more than this share of its scanned windows is starved and logs one warning (measured: zone 1 skips 0 %, a sane second zone 0-7 %) */
  var RANGE_EV_FIRST_MS = [0, 600000], RANGE_EV_OFFSET_MS = [-600000, 600000], RANGE_EV_PERIOD_MS = [2000, 600000];   /* event schedule (first start >= 0 after the offset; a period shorter than 2 s cannot hold one run plus rest) */
  var RANGE_EV_JITTER_MS = [0, 300000];    /* jitter is a +- half-width, so it is >= 0 (minor 3: a negative one passed the rest check and broke the eventAt +-1 search); its upper bound is the rest check: period - 2 x jitter >= the longest run */
  var RANGE_SIG_N = [1, 12], RANGE_SIG_LEAN = [-45, 45], RANGE_SIG_SWELL = [1, 5000], RANGE_SIG_STAG = [0, 500];   /* signature: sparks per eruption, lean deg (tan stays finite), dome swell ms, launch stagger ms */
  var RANGE_RISE_PX = [1, 400], RANGE_DX_PX = [-400, 400], RANGE_FLASH_R = [1, 400];    /* spark rise / lateral reach and flash-spot radius, plate px: past these the event leaves its zone */
  /* a pool's summed rows + cols amplitude per axis must stay <= LANE_DILATE_PX (8.6, the lane cut's reach), or displaced lava lands on a lane (checked in validateManifest) */
  var RANGE_FLOW_LAM = [8, 4000], RANGE_FLOW_PER = [4000, 600000];    /* flow wave length (plate px) and period (ms): the second voice runs at period x 0.57, >= 2.28 s (< 0.5 Hz) */
  var RANGE_BUBBLE_PERIOD_MS = [BUBBLE_SWELL_MS + BUBBLE_POP_MS + 1, 60000], RANGE_BUBBLE_R = [0.5, 40];   /* one bubble fits its period; the transient window derives from the longest period (blocks memory) */
  var RANGE_DILATE_PX = [0, 40];      /* flowExclude dilation: the field displaces <= 8.6 px; past 40 the cut eats the pool */
  var LAYER_KINDS = ['stone', 'stem', 'cap'], PASSES = ['back', 'mid', 'front'], MASK_KINDS = ['lava'], GROUP_KEYS = ['capGlowScale', 'capGlowRadius', 't2Mul', 'periodMul'];   /* anything else would be loaded and silently not drawn */
  /* ─────────────────────────────────── small helpers ─────────────────────────────────── */
  function nowMs() { return (root.performance && root.performance.now) ? root.performance.now() : Date.now(); }
  function sat(x) { return x < 0 ? 0 : (x > 1 ? 1 : x); }
  /* a manifest number: a 0 in the file is a 0, not "missing" (SN1 says amp_px 0 because its motion is baked into the frames) */
  function num(v, dflt) { return (typeof v === 'number' && isFinite(v)) ? v : dflt; }
  function smooth(x) { x = sat(x); return x * x * (3 - 2 * x); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function hash01(a, b) {
    var h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return ((h >>> 0) % 100003) / 100003;
  }
  function hashId(id) { var h = 2166136261; for (var i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); } return h | 0; }
  function mkCanvas(w, h) {
    w = Math.max(1, Math.ceil(w)); h = Math.max(1, Math.ceil(h));
    if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
    var c = document.createElement('canvas'); c.width = w; c.height = h; return c;
  }
  /* an ImageBitmap lands a frame or two after the canvas that made it: when the page is idle (pinned, reduced motion) nobody would paint it, so say so */
  var paintHook = null, bmSeq = 0, paintedBmSeq = 0;      /* bmSeq counts landed bitmaps, paintedBmSeq is what the last env paint had seen: unequal = the screen shows a frame without something that has landed */
  function needPaint() { bmSeq++; if (paintHook) paintHook(); }
  function bmpOf(canvas, cb) {
    if (root.createImageBitmap) root.createImageBitmap(canvas).then(function (bm) { cb(bm); needPaint(); }, function (e) { console.error('EnvWorld: createImageBitmap failed', e); });
  }

  /* ONE reduced-motion reader (TECH-RECON 7.1: the three existing ones disagree). Rule (user ruling, fix round t13): continuous effects HOLD their current pose (the motion phase stops at once),
   * transients fade out within FADE_MS and no new one starts, the constant base warmth stays. Cached, and kept current by the query's own change event. */
  var reduced = false, rmHook = null, rmAt = -1e9, rmW = 1;      /* rmAt: the env clock at which reduced motion was switched on (-1e9 = on from load); rmW: the transient weight at that moment (1 unless it was switched on again during a resume fade) */
  var blocks = [], resume = null;      /* transients whose start lies in one of the (lo, hi] intervals of `blocks` are never shown (they were suppressed or faded out); resume = {t0, w0}: weight rising back to 1 if reduced motion went off during the fade */
  (function () {
    var mq = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : null;
    reduced = !!(mq && mq.matches);
    var on = function (e) {
      var r = !!e.matches; if (r === reduced) return;
      var t0 = now(), w0 = twAt(t0);                     /* the transient weight at this very moment, read before the flag flips */
      reduced = r;
      if (!lanAligned) lwT = reduced ? 0 : RAMP_MS;      /* F2: until the first env paint aligns them, the lanterns on screen are HEAD's, which jump to the mean under reduce and back to the full breath at once; lwT follows that (it was set once at script load) */
      if (reduced) { rmAt = t0; rmW = w0; }
      else {
        blocks = blocks.filter(function (b) { return b[1] >= t0 - transientMaxMs; });      /* intervals no transient in flight can still start in are dropped (blocks stays bounded) */
        blocks.push([w0 > 0 ? rmAt : -1e9, t0]);       /* nothing that started while reduced was on; if the fade had finished, nothing that was in flight either */
        resume = w0 > 0 ? { t0: t0, w0: w0 } : null; rampT = 0; lanRampT = 0;     /* the motion phase AND the lantern phase resume with the speed ramp; the load amplitude is NOT reset */
      }
      if (rmHook) rmHook();
    };
    if (mq && mq.addEventListener) mq.addEventListener('change', on); else if (mq && mq.addListener) mq.addListener(on);
  })();

  /* ───────────────────────────── the env clocks ─────────────────────────────
   * clock (now()): the real env time. It schedules the TRANSIENTS (eruptions, bubbles) and the board's lanterns.
   * mt (the motion phase): drives every CONTINUOUS effect (lava flow, plants and caps, cap-glow breath, S15, SN1 frame, steam). It advances at a rate r:
   *   reduced motion ON  -> r = 0 at once: every continuous effect HOLDS its pose (nothing snaps to a rest pose);
   *   reduced motion OFF -> mt resumes from the held value and r ramps 0 -> 1 over RAMP_MS (a speed ramp: no pose jump, no overlay, no cross-fade);
   *   a fresh page starts from MT_START_MS with the same speed ramp.
   * LOAD AMPLITUDE (ampT, LOAD ONLY): on a fresh page the continuous POSES (S15 bob/tilt and its ripple, stem tips and caps, the cap-glow breath, the flow displacement and the flow layer's alpha)
   *   also grow from rest (= the plate) over RAMP_MS of motion phase (it advances at the same ramped speed as mt), so the first env frame is the plate's pose and nothing pops. ampT is never reset: un-reduce continues the HELD
   *   pose with the speed ramp only (no dip toward rest). A page that loads under reduced motion holds amplitude 0 (= the plate's pose) until reduced motion goes off.
   * LANTERNS (lt, the board's lanterns redrawn by oldLanterns): their own phase, aligned to the board's tNow on the first env paint (so the swap to the env path does not step them); full speed
   *   from load (HEAD's lanterns were already breathing), held under reduced motion, resumed with the speed ramp. lw = their breath weight: 0 when the page loads reduced (HEAD's reduced picture is
   *   the mean), growing like the load amplitude once reduced motion goes off; 1 otherwise.
   * A pinned clock (harnesses) sets every phase from the pinned time (mt = lantern phase = the pinned time, load amplitude = full after RAMP_MS) unless reduced motion holds them. */
  var clock = 0, pinnedAt = null, mt = MT_START_MS, rampT = 0, ampT = 0;
  var lc = 0, lanRampT = RAMP_MS, lwT = reduced ? 0 : RAMP_MS, lanOff = 0, lanAligned = false;
  function update(dt) {
    if (pinnedAt !== null || !(dt > 0)) return;
    dt = Math.min(dt, DT_CAP_MS);
    if (!reduced) {
      clock += dt; rampT = Math.min(RAMP_MS, rampT + dt);
      var r = smooth(rampT / RAMP_MS); mt += r * dt; ampT = Math.min(RAMP_MS, ampT + r * dt);       /* the load amplitude grows at the same ramped speed: on un-reduce every velocity starts from 0 */
      lanRampT = Math.min(RAMP_MS, lanRampT + dt); var rl = smooth(lanRampT / RAMP_MS); lc = (lc + rl * dt) % 2600; lwT = Math.min(RAMP_MS, lwT + rl * dt);
    }
    else if (clock < rmAt + FADE_MS) clock = Math.min(rmAt + FADE_MS, clock + dt);        /* the transients run out (they are faded), then the clock stops too */
  }
  /* a pin moves the env clock to one number. The history that clock had (the reduce toggle rmAt, the suppressed intervals, a resume fade) is kept consistent with it: a pin to a time before
   * the toggle means "reduced since before this time" (no transient at any weight), intervals after the pinned time are dropped (fix t13r2, second-opinion minor 4). */
  function rebaseHistory(t) {
    blocks = blocks.filter(function (b) { return b[0] < t; }).map(function (b) { return [b[0], Math.min(b[1], t)]; });
    if (resume && resume.t0 > t) resume = null;
    if (reduced && rmAt > t) { rmAt = -1e9; rmW = 1; }
  }
  function pin(ms) {
    pinnedAt = (ms === null || ms === undefined) ? null : (+ms || 0);
    if (pinnedAt !== null) {
      rebaseHistory(pinnedAt); clock = pinnedAt;
      if (!reduced) { mt = pinnedAt; ampT = Math.max(0, Math.min(RAMP_MS, pinnedAt)); lc = ((pinnedAt % 2600) + 2600) % 2600; lanOff = 0; lanAligned = true; lwT = RAMP_MS; }
    }
    return pinnedAt;
  }
  function now() { return pinnedAt !== null ? pinnedAt : clock; }
  function ampNow() { return Math.round(smooth(ampT / RAMP_MS) * 64) / 64; }      /* quantised to 1/64 (<= 0.06 plate px of pose per step) so the cached rasters (flow, plant groups) re-render at most ~28 times a second during the ramp, like their 30 Hz clock */
  function twAt(t) {            /* the weight of every transient: 1; falling to 0 over FADE_MS after reduced motion is switched on; rising back if it is switched off again during that fade */
    if (reduced) return rmW * (1 - sat((t - rmAt) / FADE_MS));
    return resume && t < resume.t0 + FADE_MS ? lerp(resume.w0, 1, sat((t - resume.t0) / FADE_MS)) : 1;
  }
  function blocked(start) { for (var i = 0; i < blocks.length; i++) if (start > blocks[i][0] && start <= blocks[i][1]) return true; return reduced && start > rmAt; }
  /* the loop needs to run for the env only when the clock can move */
  function animating() { return S.ready && pinnedAt === null && (!reduced || clock < rmAt + FADE_MS); }

  /* ───────────────────────────── census (decoded bytes, load, build, per-pass draw ms) ───────────────────────────── */
  var surfaces = {};          /* id -> {kind, w, h, bytes}; a zone's ids are prefixed "<zone>:" so a zone that fails or is released takes exactly its own out */
  function addSurface(id, kind, w, h, bpp) { surfaces[id] = { kind: kind, w: w, h: h, bytes: Math.round(w * h * (bpp || 4)) }; }
  function dropSurface(id) { delete surfaces[id]; }
  function dropZoneSurfaces(Z) { var pre = Z.id + ':'; Object.keys(surfaces).forEach(function (k) { if (k.indexOf(pre) === 0) delete surfaces[k]; }); }
  function mkLog() { return { a: new Float32Array(1500), n: 0, i: 0, last: 0, draws: 0 }; }
  var passLog = { back: mkLog(), mid: mkLog(), front: mkLog() };
  function logPass(L, ms) { L.a[L.i] = ms; L.i = (L.i + 1) % L.a.length; if (L.n < L.a.length) L.n++; L.last = ms; }
  function statsOf(L) {
    var n = L.n, v = Array.prototype.slice.call(L.a, 0, n).sort(function (x, y) { return x - y; });
    var q = function (p) { return n ? v[Math.min(n - 1, Math.max(0, Math.ceil(p * n) - 1))] : 0; };
    var sum = 0; for (var i = 0; i < n; i++) sum += v[i];
    return { n: n, mean: n ? sum / n : 0, p50: q(0.5), p95: q(0.95), max: n ? v[n - 1] : 0, last: L.last, drawImageLast: L.draws };
  }

  /* ───────────────────────────── state ───────────────────────────── */
  var S = {
    ready: false, failed: null, aborted: false, settled: false, settleMs: 0, reqs: [], loadStartMs: 0, loadMs: 0, buildMs: [], evictions: 0, cacheBuilds: 0,
    cacheKey: '', zones: [], zoneById: {}, notes: [], sprites: {}, spritesReady: false, planner: null, lanternGuard: 'not run', lanternDrift: false
  };
  var active = [];            /* the ready zones that hold caches this frame (set in drawBack, read by drawMid / drawFront) */
  /* diagnostic switches (default all on): the must-fail controls and the "amount of steam vs the baked plume" measurement turn one effect off at a time */
  var optGen = 0;      /* bumped by setOpt: the cached rasters (flow, plant groups, steam) key on it, so a switch is seen even at the same pinned time */
  var opt = { flow: true, halo: true, flash: true, bubbles: true, events: true, stones: true, plants: true, steam: true, patches: true, oldAmbience: true, capGlow: true };

  /* ─────────────────────────────────── LOADING (per zone: all in or all out) ─────────────────────────────────── */
  /* B2 run 3 (F1): every request the env makes is registered in a list (the zone's own, or the load's global one) until it settles, so a dropped zone or an aborted load can cancel what it
   * still has in flight: an image gets its handlers removed and its src cleared (the browser cancels the request and frees the socket), an XHR is abort()ed. A cancelled request never calls back. */
  function untrack(list, h) { if (!list) return; var i = list.indexOf(h); if (i >= 0) list.splice(i, 1); }
  function cancelAll(list) { if (!list) return; var l = list.slice(); list.length = 0; for (var i = 0; i < l.length; i++) { try { l[i].cancel(); } catch (e) { /* already gone */ } } }
  function loadImage(url, cb, list) {
    var im = new Image(), done = false, h = { url: url, cancel: function () { if (done) return; done = true; im.onload = null; im.onerror = null; untrack(list, h); im.src = ''; } };
    var fin = function (e) { if (done) return; done = true; im.onload = null; im.onerror = null; untrack(list, h); if (e) cb(e); else cb(null, im); };
    im.onload = function () { fin(null); };
    im.onerror = function () { fin(new Error(url)); };
    if (list) list.push(h);
    /* load weight r1-r3: the ?img= tier of js/boardxl.js, ON by default (ship) since r2; ?img=png turns it off and every path loads its PNG.
     * r3: a tier copy is used only for an env path whose copy is a string that passes safeEnvUrl too, or for the plate (B.PLATE_SRC, a code
     * constant outside ENV_DIR, whose copy tierUrl builds from plain segments). Any other URL, and any URL tierUrl does not map (null), takes
     * the plain `im.src = url` line, unchanged from before r1. safeEnvUrl is only ever handed a string here. */
    var IT = root.SwoobahImgTier, envPath = typeof url === 'string' && safeEnvUrl(url), tu = null;
    if (IT && IT.active && (envPath || url === B.PLATE_SRC)) tu = IT.tierUrl(url);
    if (typeof tu === 'string' && (!envPath || safeEnvUrl(tu))) IT.setSrc(im, url); else im.src = url;
    return h;
  }
  function loadJSON(url, cb, list, onBytes) {
    var x = new XMLHttpRequest(), done = false, h = { url: url, cancel: function () { if (done) return; done = true; x.onload = null; x.onerror = null; x.onprogress = null; untrack(list, h); if (x.abort) x.abort(); } };
    x.open('GET', url, true);
    if (onBytes) x.onprogress = function () { if (!done) onBytes(); };      /* B2 run 3 (F1): bytes arriving are progress for the watchdog */
    x.onload = function () {
      if (done) return; done = true; untrack(list, h);
      if (x.status !== 200) { cb({ status: x.status }); return; }
      var v; try { v = JSON.parse(x.responseText); } catch (e) { cb(e); return; }
      cb(null, v);      /* B2 (M1d i-2): parse first, call once; a throw in cb is the caller's (both callers guard their own body) */
    };
    x.onerror = function () { if (done) return; done = true; untrack(list, h); cb({ status: 0 }); };
    if (list) list.push(h);
    x.send();
    return h;
  }
  function dirOf(url) { return url.slice(0, url.lastIndexOf('/') + 1); }
  /* B2 run 3 (F2): every env request stays under the folder of zones.json. A request path is ENV_DIR + a relative path of plain segments ([A-Za-z0-9_.-], no '.' or '..' segment, no empty
   * segment): no scheme or other origin (':'), no absolute path (leading '/'), no traversal, no '%' (a browser decodes %2e%2e to '..'), no '\', '?', '#'. A zone with one path outside it is dropped
   * whole before it makes any request (an index entry: before its manifest is asked for; a manifest: before any of its images is). */
  var ENV_DIR = INDEX_URL.slice(0, INDEX_URL.lastIndexOf('/') + 1);
  function safeEnvUrl(u) {
    if (typeof u !== 'string' || u.indexOf(ENV_DIR) !== 0) return false;
    var rest = u.slice(ENV_DIR.length);
    if (!/^[A-Za-z0-9_.\-\/]+$/.test(rest)) return false;
    var seg = rest.split('/');
    for (var i = 0; i < seg.length; i++) if (seg[i] === '' || seg[i] === '.' || seg[i] === '..') return false;
    return true;
  }
  function httpWhat(err) { return err.status === 0 ? 'network error' : err.status ? 'HTTP ' + err.status : (err.message || String(err)); }
  function bad(msg) { throw new Error(msg); }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function numArr(a, n) { if (!Array.isArray(a) || a.length !== n) return false; for (var i = 0; i < n; i++) if (!isNum(a[i])) return false; return true; }

  /* M1b major 2: every field the engine reads from a zone manifest is range-checked here, BEFORE any image of the zone is requested. One bad value throws, and loadZone drops the zone whole (the other zones
   * are not affected). Fields the engine does not read (notes, w / h / fill / shift of patches, lag_ms, glow_breathe_L, ...) are not checked: they cannot reach the canvas. */
  function inR(v, r, what) { if (!isNum(v) || v < r[0] || v > r[1]) bad(what + ' = ' + JSON.stringify(v) + ' (allowed ' + r[0] + '..' + r[1] + ')'); return v; }
  function optR(o, k, r, what) { if (o[k] !== undefined) inR(o[k], r, what + '.' + k); }
  function isId(v) { return typeof v === 'string' && v.length > 0 && v.indexOf(':') < 0; }
  function xy(o, what) { inR(o.x, RANGE_X, what + '.x'); inR(o.y, RANGE_Y, what + '.y'); }
  function listOf(man, k) { if (man[k] === undefined) return []; if (!Array.isArray(man[k])) bad(k + ' must be a list'); return man[k]; }
  function capLen(list, max, what) { if (list.length > max) bad(what + ' has ' + list.length + ' entries (max ' + max + ')'); }
  function inBox(o, bx, what) { if (!(o.x >= bx[0] && o.x <= bx[2] && o.y >= bx[1] && o.y <= bx[3])) bad(what + ' lies outside the zone box ' + JSON.stringify(bx)); }
  function uniq(list, what) { var seen = {}; list.forEach(function (o, i) { if (!o || typeof o !== 'object' || !isId(o.id)) bad(what + '[' + i + '].id'); if (seen[o.id]) bad(what + ' id ' + o.id + ' repeats'); seen[o.id] = 1; }); return seen; }
  function validateManifest(man, zid) {
    if (man.version !== undefined && man.version !== 1) bad('version ' + JSON.stringify(man.version));
    if (man.zone !== undefined && man.zone !== zid) bad('zone ' + JSON.stringify(man.zone) + ' is not the index id ' + zid);
    if (man.box === undefined) bad('box is required (B2, M1d m-3: [x0, y0, x1, y1] in plate px; every event and bubble must lie in it)');
    if (!numArr(man.box, 4) || !(man.box[0] < man.box[2] && man.box[1] < man.box[3])) bad('box'); xy({ x: man.box[0], y: man.box[1] }, 'box'); xy({ x: man.box[2], y: man.box[3] }, 'box');
    var pa = listOf(man, 'cleanPatches'), ma = listOf(man, 'masks'), la = listOf(man, 'layers'), va = listOf(man, 'vents'), ea = listOf(man, 'events'), po = listOf(man, 'pools');
    capLen(la, MAX_LAYERS, 'layers'); capLen(po, MAX_POOLS, 'pools'); capLen(va, MAX_VENTS, 'vents'); capLen(ea, MAX_EVENTS, 'events');       /* M1c minor 4 */
    capLen(pa, MAX_PATCHES, 'cleanPatches');       /* M1d: the lists v7c left uncapped (masks are bounded by pools: each is a lava mask with its own pools[] entry) */
    uniq(pa, 'cleanPatches'); pa.forEach(function (p) { var w = 'patch ' + p.id; if (typeof p.file !== 'string' || !p.file) bad(w + '.file'); xy(p, w); });
    var maskIds = uniq(ma, 'masks'), lava = {};
    ma.forEach(function (m) {
      var w = 'mask ' + m.id; if (typeof m.file !== 'string' || !m.file) bad(w + '.file'); xy(m, w);
      if (MASK_KINDS.indexOf(m.kind) < 0) bad(w + '.kind ' + JSON.stringify(m.kind)); if (m.kind === 'lava') lava[m.id] = 1;
      if (m.flowExclude !== undefined && !Array.isArray(m.flowExclude)) bad(w + '.flowExclude must be a list');
      if (m.flowExclude !== undefined) capLen(m.flowExclude, MAX_FLOW_EXCLUDE, w + '.flowExclude');
      (m.flowExclude || []).forEach(function (ex, i) {
        var wx = w + '.flowExclude[' + i + ']'; if (!ex || typeof ex !== 'object') bad(wx);
        if (ex.poly !== undefined) {      /* B2: a code-cut polygon in plate px (no file), e.g. the B07 slab inside P02 */
          if (ex.file !== undefined) bad(wx + ': poly OR file, not both');
          if (!Array.isArray(ex.poly) || ex.poly.length < 3) bad(wx + '.poly must be a list of >= 3 [x, y]'); capLen(ex.poly, MAX_POLY_PTS, wx + '.poly');
          ex.poly.forEach(function (pt, k) { if (!numArr(pt, 2)) bad(wx + '.poly[' + k + ']'); xy({ x: pt[0], y: pt[1] }, wx + '.poly[' + k + ']'); });
        } else { if (typeof ex.file !== 'string' || !ex.file) bad(wx + '.file'); xy(ex, wx); }
        optR(ex, 'dilate', RANGE_DILATE_PX, wx);
      });
    });
    var lay = uniq(la, 'layers'), byId = {}, groupsUsed = {};
    la.forEach(function (l) { byId[l.id] = l; });
    la.forEach(function (l) {
      var w = 'layer ' + l.id, kind = l.kind === undefined ? 'stone' : l.kind, mo = l.motion === undefined ? {} : l.motion;
      if (LAYER_KINDS.indexOf(kind) < 0) bad(w + '.kind ' + JSON.stringify(l.kind));
      if (l.pass !== undefined && PASSES.indexOf(l.pass) < 0) bad(w + '.pass ' + JSON.stringify(l.pass));
      if (l.group !== undefined && !isId(l.group)) bad(w + '.group'); groupsUsed[l.group || l.id] = 1;
      xy(l, w); if (l.pivot !== undefined) { if (!numArr(l.pivot, 2)) bad(w + '.pivot'); xy({ x: l.pivot[0], y: l.pivot[1] }, w + '.pivot'); }
      if (l.depthRow !== undefined && !isNum(l.depthRow)) bad(w + '.depthRow');
      if (!mo || typeof mo !== 'object' || Array.isArray(mo)) bad(w + '.motion');
      if (kind === 'cap') { if (!isId(l.parent) || !byId[l.parent] || (byId[l.parent].kind || 'stone') !== 'stem') bad(w + '.parent ' + JSON.stringify(l.parent) + ' is not a stem of this zone'); }
      else if (l.parent !== undefined && l.parent !== null) bad(w + '.parent: only a cap follows a parent');
      if (l.ampScale !== undefined) { if (kind !== 'stem') bad(w + '.ampScale on a ' + kind + ' (only a stem reads it)'); inR(l.ampScale, RANGE_AMP_SCALE, w + '.ampScale'); }
      if (l.ringBox !== undefined) {      /* B2 (S01 ruling): the contact ring's box in the sprite's own px, instead of opaqueBox(alpha > 60); checked against the decoded size in assembleZone */
        if (kind !== 'stone' || l.sheet !== undefined) bad(w + '.ringBox: only a moving (unbaked) stone has a ring box');
        if (!numArr(l.ringBox, 4) || !(l.ringBox[0] >= 0 && l.ringBox[1] >= 0 && l.ringBox[0] < l.ringBox[2] && l.ringBox[1] < l.ringBox[3] && l.ringBox[2] <= RANGE_SPRITE_PX[1] && l.ringBox[3] <= RANGE_SPRITE_PX[1])) bad(w + '.ringBox must be [x0, y0, x1, y1] with x0 < x1, y0 < y1');
      }
      optR(mo, 'amp_px', RANGE_AMP_PX, w + '.motion'); optR(mo, 'tilt_deg', RANGE_TILT_DEG, w + '.motion'); optR(mo, 'hz', RANGE_STONE_HZ, w + '.motion');
      if (mo.period_s !== undefined && mo.period_s !== 0) inR(mo.period_s, RANGE_PERIOD_S, w + '.motion.period_s');
      if (l.sheet !== undefined) {
        var sh = l.sheet; if (kind !== 'stone') bad(w + ': a baked sheet is a stone');
        if (!sh || typeof sh.pattern !== 'string' || !/%0?\d*d/.test(sh.pattern) || (sh.dir !== undefined && typeof sh.dir !== 'string')) bad(w + '.sheet dir / pattern');
        inR(sh.count, RANGE_SHEET_COUNT, w + '.sheet.count'); if (sh.count !== Math.floor(sh.count)) bad(w + '.sheet.count');
        optR(mo, 'period_ms', RANGE_SHEET_PERIOD_MS, w + '.motion');
        if (l.ring !== undefined) {
          var rg = l.ring; if (!rg || typeof rg.pattern !== 'string' || !/%0?\d*d/.test(rg.pattern)) bad(w + '.ring pattern'); xy(rg, w + '.ring');
          if (rg.count !== sh.count) bad(w + '.ring.count != sheet.count'); optR(rg, 'w', RANGE_SPRITE_PX, w + '.ring'); optR(rg, 'h', RANGE_SPRITE_PX, w + '.ring');
        }
      } else { if (typeof l.file !== 'string' || !l.file) bad(w + '.file'); if (l.ring !== undefined) bad(w + '.ring without a sheet'); }
    });
    if (man.groups !== undefined) {
      if (!man.groups || typeof man.groups !== 'object' || Array.isArray(man.groups)) bad('groups must be an object');
      Object.keys(man.groups).forEach(function (g) {
        var gc = man.groups[g], w = 'groups.' + g;
        if (!groupsUsed[g]) bad(w + ' names no layer group of this zone');
        if (!gc || typeof gc !== 'object' || Array.isArray(gc)) bad(w);
        Object.keys(gc).forEach(function (k) { if (GROUP_KEYS.indexOf(k) < 0) bad(w + '.' + k + ' is not a group field'); });
        optR(gc, 'capGlowScale', RANGE_CAP_GLOW_SCALE, w); optR(gc, 'capGlowRadius', RANGE_CAP_GLOW_RADIUS, w); optR(gc, 't2Mul', RANGE_T2_MUL, w); optR(gc, 'periodMul', RANGE_PERIOD_MUL, w);
      });
    }
    uniq(va, 'vents');
    va.forEach(function (v) {
      var w = 'vent ' + v.id; xy(v, w);
      if (v.clampX !== undefined) { if (!numArr(v.clampX, 2) || !(v.clampX[0] <= v.x && v.x <= v.clampX[1])) bad(w + '.clampX must be [min, max] around x'); inR(v.clampX[0], RANGE_X, w + '.clampX'); inR(v.clampX[1], RANGE_X, w + '.clampX'); }
      if (v.pass !== undefined && PASSES.indexOf(v.pass) < 0) bad(w + '.pass ' + JSON.stringify(v.pass));
      optR(v, 'glowAlpha', RANGE_ALPHA, w); optR(v, 'laneAlpha', RANGE_ALPHA, w); optR(v, 'phaseMs', RANGE_PHASE_MS, w);
    });
    uniq(ea, 'events');
    ea.forEach(function (e) {
      var w = 'event ' + e.id, maxTotal = 0; xy(e, w);
      if (man.box !== undefined) inBox(e, man.box, w);       /* M1d minor 5: when the manifest gives a box, an event lies in it, like the bubbles (without a box the derived box is built from the events, so the after-assembly check cannot fail) */
      if (e.reactsWith !== undefined) { if (!Array.isArray(e.reactsWith)) bad(w + '.reactsWith'); capLen(e.reactsWith, MAX_REACTS, w + '.reactsWith'); e.reactsWith.forEach(function (id) { if (!lay[id] || (byId[id].kind || 'stone') !== 'stone') bad(w + '.reactsWith ' + JSON.stringify(id) + ' is not a stone of this zone'); }); }
      optR(e, 'firstMs', RANGE_EV_FIRST_MS, w); optR(e, 'offsetMs', RANGE_EV_OFFSET_MS, w); optR(e, 'periodMs', RANGE_EV_PERIOD_MS, w); optR(e, 'jitterMs', RANGE_EV_JITTER_MS, w);
      if (num(e.firstMs, EV_FIRST_MS) + num(e.offsetMs, 0) < 0) bad(w + ': firstMs + offsetMs < 0');
      if (e.sigs !== undefined && (!Array.isArray(e.sigs) || !e.sigs.length)) bad(w + '.sigs');
      if (e.sigs !== undefined) capLen(e.sigs, MAX_SIGS, w + '.sigs');
      (e.sigs || E1_SIGS).forEach(function (g, i) {
        var ws = w + '.sigs[' + i + ']'; if (!g || typeof g !== 'object') bad(ws);
        inR(g.n, RANGE_SIG_N, ws + '.n'); if (g.n !== Math.floor(g.n)) bad(ws + '.n'); inR(g.lean, RANGE_SIG_LEAN, ws + '.lean'); inR(g.swell, RANGE_SIG_SWELL, ws + '.swell'); inR(g.stag, RANGE_SIG_STAG, ws + '.stag');
        maxTotal = Math.max(maxTotal, sigTotal(g));
      });
      var P = num(e.periodMs, EV_PERIOD_MS), J = num(e.jitterMs, EV_JITTER_MS);
      if (!(P - 2 * Math.abs(J) >= maxTotal)) bad(w + ': period ' + P + ' - 2 x |jitter ' + J + '| leaves less rest than its longest run (' + Math.round(maxTotal) + ' ms)');
      optR(e, 'riseMin', RANGE_RISE_PX, w); optR(e, 'riseMax', RANGE_RISE_PX, w); optR(e, 'dxMin', RANGE_DX_PX, w); optR(e, 'dxMax', RANGE_DX_PX, w);
      if (e.flash !== undefined) {
        var fl = e.flash; if (!fl || !Array.isArray(fl.spots) || !numArr(fl.laneRect, 4)) bad(w + '.flash {spots, laneRect}');
        capLen(fl.spots, MAX_FLASH_SPOTS, w + '.flash.spots');
        fl.spots.forEach(function (s, i) { var wf = w + '.flash.spots[' + i + ']'; if (!numArr(s, 4)) bad(wf); xy({ x: s[0], y: s[1] }, wf); inR(s[2], RANGE_FLASH_R, wf + ' r'); inR(s[3], RANGE_ALPHA, wf + ' weight'); });
        var lr = fl.laneRect; lr.forEach(function (q) { if (q !== Math.floor(q) || q < 0) bad(w + '.flash.laneRect'); });
        if (!(lr[0] <= lr[2] && lr[1] <= lr[3] && lr[2] <= B.MOVE.cols && lr[3] <= B.MOVE.rows)) bad(w + '.flash.laneRect ' + JSON.stringify(lr) + ' is not [col0, row0, col1, row1] on the move grid (one past its edge allowed: laneAt is false there)');
      }
    });
    uniq(po, 'pools');
    po.forEach(function (c) {
      var w = 'pool ' + c.id; if (!lava[c.id]) bad(w + ' has no lava mask of that id');
      optR(c, 'phaseMs', RANGE_PHASE_MS, w);
      [['rows', 'lamx', 'perx'], ['cols', 'lamy', 'pery']].forEach(function (q) {
        var o = c[q[0]], wq = w + '.' + q[0]; if (!o || typeof o !== 'object') bad(wq);
        inR(o.lam, RANGE_FLOW_LAM, wq + '.lam'); inR(o[q[1]], RANGE_FLOW_LAM, wq + '.' + q[1]); inR(o.per, RANGE_FLOW_PER, wq + '.per'); inR(o[q[2]], RANGE_FLOW_PER, wq + '.' + q[2]);
        if (o.dir !== 1 && o.dir !== -1) bad(wq + '.dir must be 1 or -1');
        ['ax', 'ay'].forEach(function (k) { if (o[k] !== undefined && !isNum(o[k])) bad(wq + '.' + k); });
        ['ph', 'phx', 'phy'].forEach(function (k) { optR(o, k, RANGE_PHASE_RAD, wq); });       /* M1c major: finite-but-huge phases overflowed in wave() */
      });
      ['ax', 'ay'].forEach(function (k) { var s = Math.abs(num(c.rows[k], 0)) + Math.abs(num(c.cols[k], 0)); if (!(s <= LANE_DILATE_PX)) bad(w + ': |rows.' + k + '| + |cols.' + k + '| = ' + s + ' exceeds the lane cut (' + LANE_DILATE_PX + ' px)'); });
      inR(c.bubblePeriod, RANGE_BUBBLE_PERIOD_MS, w + '.bubblePeriod'); inR(c.bubbleMaxR, RANGE_BUBBLE_R, w + '.bubbleMaxR');
      if (!Array.isArray(c.bubbles)) bad(w + '.bubbles');
      capLen(c.bubbles, MAX_BUBBLES, w + '.bubbles');
      c.bubbles.forEach(function (b, i) { var wb = w + '.bubbles[' + i + ']'; if (!b) bad(wb); xy(b, wb); if (man.box !== undefined) inBox(b, man.box, wb); inR(b.off, RANGE_PHASE_MS, wb + '.off'); });       /* M1c minor 3: against the zone box (without a box: after assembly, against the derived one) */
    });
    Object.keys(lava).forEach(function (id) { if (!po.some(function (c) { return c && c.id === id; })) bad('lava mask ' + id + ' has no pools[] entry'); });
    return maskIds;
  }

  /* F3: the lantern formula is copied from boardxl.js (only MIN / MAX / the period are exported). Compare the whole formula with B.lanternAlpha over a grid; on drift say so LOUDLY (console.error, census
   * lanternDrift) and draw the lanterns through B.lanternAlpha instead of the copy (that loses only the hold under reduced motion). B.lanternAlpha answers the mean for everything while the board is reduced:
   * then the check cannot see the formula and is retried on the first frame after reduced motion goes off.
   * M1d: the export is checked BEFORE it is called. lanternAlpha gone but MIN / MAX there = DRIFT, said loudly, and the env keeps its own copy (there is no board formula left to follow). Both gone = FATAL
   * (no lantern formula can be trusted): load() then fails closed to the old board. Any throw = ERROR, said once; at load that also fails closed, after load the copy stays in use. Every outcome but 'pending'
   * is final (lanternGuardDone): once final, the per-frame retry is one boolean test; while 'pending' (board reduced) the whole probe runs every frame (a typeof, an isNum, one B.lanternAlpha call, no allocation). The probe point (t 0, phase 0) is the bottom of the breath, LANTERN_BREATH_MIN = the mean - 0.05: an unreduced board cannot
   * answer the mean there, so 'pending' really means "the board is reduced". */
  var lanternGuardDone = false, lanternPendSince = -1, lanternPendWarned = false;
  function lanternGuard() {
    if (lanternGuardDone) return;
    try {
      var fnOk = typeof B.lanternAlpha === 'function', meanOk = isNum(LANTERN_MEAN);
      if (!fnOk || !meanOk) {
        S.lanternGuard = fnOk || meanOk ? 'DRIFT' : 'FATAL'; S.lanternDrift = fnOk; lanternGuardDone = true;
        console.error('EnvWorld: LANTERN GUARD: boardxl.js no longer exports ' + (fnOk ? 'LANTERN_BREATH_MIN / MAX' : meanOk ? 'lanternAlpha' : 'lanternAlpha nor LANTERN_BREATH_MIN / MAX') + '; the lantern constants of the env cannot follow them' +
          (fnOk ? '; the env now draws the lanterns through B.lanternAlpha' : meanOk ? '; the env keeps its own copy of the formula' : '; the env stays on the old board'));
        return;
      }
      var p0 = B.lanternAlpha(0, 0);
      if (!isNum(p0)) { S.lanternGuard = 'DRIFT'; S.lanternDrift = true; lanternGuardDone = true; console.error('EnvWorld: LANTERN GUARD: boardxl.js lanternAlpha answers ' + p0 + '; the lantern constants of the env cannot follow it'); return; }
      if (Math.abs(p0 - LANTERN_MEAN) < 1e-12) {
        S.lanternGuard = 'pending (the board is reduced)';
        /* B2 (INFO 4): pending while the env itself is NOT reduced is suspicious (the board answers its mean anyway); after LANTERN_PENDING_WARN_MS of that, one warning, never again */
        if (reduced) lanternPendSince = -1;
        else if (lanternPendSince < 0) lanternPendSince = nowMs();
        else if (!lanternPendWarned && nowMs() - lanternPendSince > LANTERN_PENDING_WARN_MS) { lanternPendWarned = true; S.notes.push('lantern guard pending > ' + LANTERN_PENDING_WARN_MS + ' ms while unreduced'); console.warn('EnvWorld: LANTERN GUARD: boardxl.js lanternAlpha has answered its mean for ' + LANTERN_PENDING_WARN_MS + ' ms although reduced motion is off; the lantern formula is not checked (the env keeps its own copy)'); }
        return;
      }
      var worst = 0;
      for (var ti = 0; ti < 40; ti++) for (var pi = 0; pi < 12; pi++) {
        var t = ti * 65, ph = pi / 12 + 0.013 * pi, d = Math.abs(lanternAlphaHeld(t, ph, 1) - B.lanternAlpha(t, ph));
        if (d > worst) worst = d;
      }
      if (worst > 1e-9) { S.lanternGuard = 'DRIFT'; S.lanternDrift = true; console.error('EnvWorld: LANTERN GUARD: the env copy of the lantern formula differs from boardxl.js lanternAlpha by ' + worst + '; the env now draws the lanterns through B.lanternAlpha'); }
      else S.lanternGuard = 'ok';
      lanternGuardDone = true;
    } catch (e) {
      S.lanternGuard = 'ERROR'; S.lanternDrift = false; lanternGuardDone = true;
      console.error('EnvWorld: LANTERN GUARD threw (' + (e && e.message) + '); ' + (S.ready ? 'the env keeps its own copy of the lantern formula' : 'the env stays on the old board'));
    }
  }

  /* B2 run 3 (F1): a watchdog tracker counts progress events; the watchdog tick compares the count with the one it saw last. A COUNTER, not a clock: a tick that sees no new event is an idle
   * sub-window whatever the clock does (the vm harnesses run with a frozen performance.now). t / gap are diagnostics only (the longest wait between two progress events, for the census). */
  function wdTrack() { var t = nowMs(); return { n: 0, seen: 0, idle: 0, fresh: true, on: false, done: false, t: t, gap: 0 }; }
  function wdBump(tr) { tr.n++; var t = nowMs(); if (t - tr.t > tr.gap) tr.gap = t - tr.t; tr.t = t; }
  function wdIdle(tr) {      /* one tick: true when this tracker has now seen WD_SUBWINDOWS ticks in a row without progress. Its first tick only takes the count (it may cover part of a sub-window) */
    if (tr.fresh) { tr.fresh = false; tr.seen = tr.n; tr.idle = 0; return false; }
    if (tr.n !== tr.seen) { tr.seen = tr.n; tr.idle = 0; return false; }
    return ++tr.idle >= WD_SUBWINDOWS;
  }
  function load(cb) {
    S.loadStartMs = nowMs();
    var plate = { img: null, err: null, done: false, waiters: [] }, stage = 'zones.json';
    var tell = function (ok) { if (!cb) return; try { cb(ok); } catch (e) { console.error('EnvWorld: the host load callback threw', e); } };      /* B2 (M1d i-3): a host callback that throws is said, never left uncaught */
    var abort = function (what) {
      if (S.aborted || S.ready) return;
      S.aborted = true; S.failed = what; console.error('EnvWorld: could not load ' + what + '; staying on the old board');
      S.zones.forEach(function (Z) { Z.ready = false; try { zoneRelease(Z); } catch (e) { console.error('EnvWorld: releasing zone ' + Z.id + ' after the abort threw', e); } });      /* B2 (M1d i-1, i-3): no zone stays 'ready' in the census; run 3: zoneRelease cancels the zone's requests */
      cancelAll(S.reqs); plate.img = null;      /* B2 run 3 (F1): the index and the plate request too */
      wdStop(); needPaint();      /* B2 (M1d i-6): the host repaints once now, so the old board on screen is a fresh paint and not the one from before the abort */
      tell(false);
    };
    /* B2 (M1d m-2; run 3, F1): THE LOAD WATCHDOG. One timer, ticking every LOAD_STALL_MS / WD_SUBWINDOWS while something is unfinished. Trackers: G for the index stage and the sprite stage (a stall
     * there fails closed), and one per zone (a stall drops THAT zone through its own fail(): its requests are cancelled, the other zones go on). A tracker is stalled after WD_SUBWINDOWS ticks in a row
     * without progress, i.e. LOAD_STALL_MS to LOAD_STALL_MS x 17/16 after its last progress event. Anything that lands after that is a no-op (a finished zone ignores its callbacks; cancelled
     * requests never call back; a late bitmap is closed). */
    var G = wdTrack(), wdTimer = null, hasTimer = typeof root.setTimeout === 'function';
    G.on = true;
    var progress = function () { wdBump(G); };
    function wdStop() { if (wdTimer !== null && typeof root.clearTimeout === 'function') root.clearTimeout(wdTimer); wdTimer = null; }
    function watched(Z) { return !!(Z.wd && Z.wd.on && !Z.wd.done); }
    function wdArm() {
      if (!hasTimer || wdTimer !== null || S.aborted) return;
      if (!G.on && !S.zones.some(watched)) return;
      wdTimer = root.setTimeout(wdTick, Math.max(1, Math.floor(LOAD_STALL_MS / WD_SUBWINDOWS)));
    }
    function stallText(tr, where) { var dt = Math.round(nowMs() - tr.t); return 'load timed out (no progress for ' + LOAD_STALL_MS + ' ms' + (dt > 0 ? ', ' + dt + ' ms measured' : '') + '; stage: ' + where + ')'; }
    function wdTick() {
      wdTimer = null;
      if (S.aborted) return;
      if (G.on && wdIdle(G)) { abort(stallText(G, stage)); return; }
      for (var i = 0; i < S.zones.length; i++) {
        var Z = S.zones[i];
        if (watched(Z) && wdIdle(Z.wd) && Z.wdFail) { try { Z.wdFail(stallText(Z.wd, 'zone ' + Z.id)); } catch (e) { console.error('EnvWorld: zone ' + Z.id + ' could not be failed by the watchdog', e); } }
        if (S.aborted) return;
      }
      wdArm();
    }
    wdArm();
    lanternGuard();
    if (S.lanternGuard === 'FATAL' || S.lanternGuard === 'ERROR') { abort('the lantern guard (' + S.lanternGuard + ')'); return; }      /* M1d major 1: a global step, so it fails closed */
    loadImage(B.PLATE_SRC, function (e, im) {
      progress(); S.zones.forEach(function (Z) { if (watched(Z)) wdBump(Z.wd); });      /* every zone still loading may be waiting for the plate */
      plate.done = true; if (e) plate.err = e; else plate.img = S.settled ? null : im;
      /* M1d major 1: each waiter in its own try, so one bad waiter cannot stop the others; a waiter that throws anyway drops its own zone (w.fail), so no zone is left unfinished */
      var w = plate.waiters; plate.waiters = [];
      for (var wi = 0; wi < w.length; wi++) { try { w[wi].go(); } catch (err) { try { w[wi].fail('plate waiter: ' + (err && err.message)); } catch (err2) { console.error('EnvWorld: a plate waiter failed twice', err2); } } }
    }, S.reqs);
    loadJSON(INDEX_URL, function (err, idx) {
      progress();
      try { indexed(err, idx); } catch (e) { abort('zones.json (' + (e && e.message) + ')'); }      /* B2 (M1d second opinion INFO 1): a throw in the index callback ends in ONE abort, never uncaught */
    }, S.reqs, progress);
    function indexed(err, idx) {
      if (S.aborted) return;
      if (err) { abort('zones.json (' + httpWhat(err) + ')'); return; }
      if (!idx || !Array.isArray(idx.zones) || !idx.zones.length) { abort('zones.json (no zones)'); return; }
      if (idx.zones.length > MAX_ZONES) { abort('zones.json (' + idx.zones.length + ' zones, max ' + MAX_ZONES + ')'); return; }      /* B2 (M1d m-1) */
      var seen = {}, i;
      for (i = 0; i < idx.zones.length; i++) {
        var ze = idx.zones[i];
        if (!ze || typeof ze.id !== 'string' || !ze.id || typeof ze.manifest !== 'string' || seen[ze.id] || ze.id.indexOf(':') >= 0) { abort('zones.json (entry ' + i + ' is not {id, manifest} or repeats an id)'); return; }
        seen[ze.id] = 1;
      }
      idx.zones.forEach(function (ze, zi) {
        var Z = { id: ze.id, idx: zi, url: ENV_DIR + ze.manifest, base: '', man: null, box: null, ready: false, loaded: false, finished: false, failed: null, patches: [], layers: [], layerById: {}, pools: {}, vents: [], events: [], flowExclude: {},
          staticUnder: null, groups: {}, cache: null, evs: [], bitmaps: [], inflight: [], wd: wdTrack(), joinMs: null };
        S.zones.push(Z); S.zoneById[Z.id] = Z;
      });
      stage = 'zones'; G.on = false;
      S.zones.forEach(function (Z) { Z.wd.on = true; });
      wdArm();
      S.zones.forEach(function (Z) { if (!S.aborted) loadZone(Z, plate, function () { zoneDone(Z); }, function () { wdBump(Z.wd); }); });
    }
    /* B2 run 3 (F1): EACH ZONE GOES IN ON ITS OWN. A zone that has loaded joins at once; it never waits for another zone, and a slow or hung zone delays nobody. A join re-runs the global steps
     * (pool ownership, transient window, event cap, planner) over the joined zones + the newcomers, IN INDEX ORDER, so the state after every zone is in is the state the all-at-once load gave
     * (and with zone 2 at 404, zone 1 alone, the state v6 had). The first join also builds the sprites; the env goes ready (the host's one callback, the swap to the env path) when they are in.
     * A zone that joins after that appears on the next paint, in one frame, the way the first load appears; its continuous effects take the page's current motion phase and load amplitude
     * (the ramp is not replayed), and it takes its old-board lava breath off its own cells in the same frame. A late zone with a LOWER index re-plans the higher-index zones already on screen
     * (their later eruptions may move by up to PLANNER_SHIFT_MAX_MS, as the all-at-once plan has them). Before ready, a throw in the global steps fails closed; after it, it drops the joining
     * zones and the steps run again over the zones that were in. */
    var queue = [], joining = false;
    function byIdx(a, b) { return a.idx - b.idx; }
    function whyNone() { return S.zones.map(function (Z) { return Z.id + ': ' + Z.failed; }).join('; '); }
    function globalSteps(okZ) {
      okZ = ownPools(okZ);
      okZ = deriveTransientWindow(okZ);
      okZ = capEvents(okZ);
      return planZones(okZ);
    }
    function zoneDone(Z) {
      Z.finished = true; Z.wd.done = true;
      if (S.aborted) return;
      if (Z.loaded && !Z.failed && !Z.dead) queue.push(Z);
      pump();
    }
    function pump() {
      if (S.aborted || joining) return;
      var batch = queue.filter(function (Z) { return Z.loaded && !Z.failed && !Z.dead; }); queue = [];
      if (batch.length) {
        var prev = S.zones.filter(function (Z) { return Z.ready; });
        batch.forEach(function (Z) { Z.ready = true; });
        try { globalSteps(prev.concat(batch).sort(byIdx)); }
        catch (e) {
          var msg = e && e.message;
          if (!S.ready) { abort('the global load steps (' + msg + ')'); return; }
          batch.forEach(function (Z) { if (!Z.dead) dropReady(Z, 'the global load steps while it joined (' + msg + ')'); });
          try { globalSteps(prev.filter(function (Z) { return Z.ready; })); }
          catch (e2) { prev.forEach(function (Z) { if (Z.ready) dropReady(Z, 'the global load steps (' + (e2 && e2.message) + ')'); }); }
        }
        var tj = nowMs() - S.loadStartMs;
        batch.forEach(function (Z) { if (Z.ready) Z.joinMs = tj; });
        oldQuads = null;      /* the old-board lava breath is rebuilt for the new set of zone cells */
        if (!S.spritesReady) { if (readyZones().length) { startSprites(); return; } }
        else if (S.ready) needPaint();
        else goReady();
      }
      finishIfSettled();
    }
    function startSprites() {
      joining = true; stage = 'sprites'; G.on = true; G.fresh = true; G.idle = 0; wdArm();
      try {
        buildSprites(function () {
          if (S.aborted) return;
          G.on = false; S.spritesReady = true; joining = false;
          pump();      /* zones that loaded while the sprites were built join before the first env frame */
          if (S.aborted) return;
          goReady(); finishIfSettled();
        }, function (what) { abort('sprites (' + what + ')'); }, progress);
      } catch (e) { abort('sprites (' + (e && e.message) + ')'); }      /* B2 run 4 (verify-r2 M1): the sprites are shared and built before ready, so a sync throw here fails closed AT ONCE with its own reason (as on 911f7ebe), never uncaught */
    }
    function goReady() {
      if (S.ready || S.aborted || !S.spritesReady || !readyZones().length) return;
      S.ready = true; S.loadMs = nowMs() - S.loadStartMs;
      tell(true);
    }
    /* every zone has finished (in or dropped): the load is settled. Nothing joined = the old board (fail closed) */
    function finishIfSettled() {
      if (S.aborted || S.settled || joining || queue.length) return;
      if (S.zones.some(function (Z) { return !Z.finished; })) return;
      if (!S.ready) {
        if (!readyZones().length) abort((S.zones.some(function (Z) { return Z.loaded; }) ? 'no zone after the global checks (' : 'no zone (') + whyNone() + ')');
        return;
      }
      S.settled = true; S.settleMs = nowMs() - S.loadStartMs; G.on = false; plate.img = null; wdStop(); cancelAll(S.reqs);      /* the whole plate was only needed for the crops; the board keeps its own copy */
      var lost = S.zones.filter(function (Z) { return !Z.ready; });
      if (lost.length) S.notes.push('zones not loaded: ' + lost.map(function (Z) { return Z.id; }).join(', '));
    }
  }

  /* B2 run 2 (zone-2 fault gate): a pool id belongs to ONE zone (census pools, innerAlpha and the ownership of the old breath read pools by id). Zones are taken in
   * index order; a zone that declares a pool id an earlier kept zone already owns is dropped whole, the earlier zone keeps it. */
  function ownPools(okZ) {
    var owner = {}, keep = [];
    okZ.forEach(function (Z) {
      var clash = Object.keys(Z.pools).filter(function (id) { return owner[id]; });
      if (clash.length) { dropReady(Z, 'pool ' + clash.join(', ') + ' already belongs to ' + owner[clash[0]]); return; }
      Object.keys(Z.pools).forEach(function (id) { owner[id] = Z.id; }); keep.push(Z);
    });
    return keep;
  }
  /* B2 (M1d second opinion on m-1): the planner's input is bounded by the events of ALL zones. Zones are taken in index order; a zone whose events would take the total past MAX_TOTAL_EVENTS is dropped whole. */
  function capEvents(okZ) {
    var n = 0, keep = [];
    okZ.forEach(function (Z) { if (n + Z.events.length > MAX_TOTAL_EVENTS) dropReady(Z, 'its ' + Z.events.length + ' events would take the total to ' + (n + Z.events.length) + ' (max ' + MAX_TOTAL_EVENTS + ')'); else { n += Z.events.length; keep.push(Z); } });
    return keep;
  }

  /* F7: the window after which a suppression interval can be forgotten is DERIVED from the loaded zones: the longest event run, every bubble period (a bubble recurs every period, a start is never older than that), + a margin.
   * The assertion checks it against every transient the zones really have. v7b (M1b minor 6): checked PER ZONE; a zone that fails is dropped, the others keep running. */
  function zoneTransientMax(Z) {
    var m = 0;
    Z.events.forEach(function (c) { m = Math.max(m, c.maxTotal); });
    Object.keys(Z.pools).forEach(function (id) { m = Math.max(m, Z.pools[id].cfg.bubblePeriod); });
    return m;
  }
  /* a ready zone that fails a global step after its own load: dropped whole like a load failure (nothing of it stays registered), the other zones are not affected */
  function dropReady(Z, what) {
    Z.failed = what; Z.ready = false; zoneRelease(Z);
    S.notes.push('zone ' + Z.id + ' dropped: ' + what);
    console.error('EnvWorld: zone ' + Z.id + ': ' + what + '; this zone stays on the old board (the other zones are not affected)');
  }
  /* one zone's own transient check: its longest transient is a finite, non-negative number and every event run / bubble period of it fits it */
  function zoneTransientCheck(Z) {
    var m = zoneTransientMax(Z);
    if (!(isFinite(m) && m >= 0)) bad('its longest transient is not a number (' + m + ')');
    Z.events.forEach(function (c) { c.sigs.forEach(function (g) { if (!(sigTotal(g) <= m)) bad('an event run of ' + c.id + ' is longer than the zone window'); }); });
    Object.keys(Z.pools).forEach(function (id) { var cf = Z.pools[id].cfg; if (!(BUBBLE_SWELL_MS + BUBBLE_POP_MS <= cf.bubblePeriod && cf.bubblePeriod <= m)) bad('the bubble period of ' + id + ' does not fit the zone window'); });
    return m;
  }
  /* returns the zones that pass. The window = the largest zone window + the margin. No transient in any zone (m = 0) or a non-finite result = the SAFE value Infinity (nothing is ever forgotten early), not a failure */
  function deriveTransientWindow(okZ) {
    var m = 0, keep = [];
    okZ.forEach(function (Z) { try { m = Math.max(m, zoneTransientCheck(Z)); keep.push(Z); } catch (e) { dropReady(Z, 'transient window: ' + e.message); } });
    transientMaxMs = m > 0 ? m + TRANSIENT_MARGIN_MS : Infinity;
    if (!(transientMaxMs > TRANSIENT_MARGIN_MS)) transientMaxMs = Infinity;
    if (!isFinite(transientMaxMs)) S.notes.push('transient window: no transient in the loaded zones; window = Infinity (safe: no suppression interval is forgotten)');
    return keep;
  }

  /* ── THE EVENT PLANNER (b4 / plan 2.2 item 3; v7b: a HARD gate). Every event of every loaded zone gets a place in ONE global order (zones in zones.json order, events in manifest order). Start i of an
   * event is its nominal start (firstMs + i x period + a jitter hashed from the event index AND, for every event but the very first one, from its zone id and event id: v7 hashed the index only, so two
   * zones with the same period jittered in lockstep) moved by the smallest +-k x PLANNER_SHIFT_STEP_MS that keeps BOTH its start and its pop (start + swell + tension) at least PLANNER_MIN_GAP_MS from the
   * start and the pop of every EARLIER event in the order. The shift is bounded by the event's own rest (period - 2 x (jitter + shift) >= its longest run), so the eventAt +-1 search and "rest >= run"
   * still hold; when no shift inside the bound clears, that one eruption is skipped (rejected). The first event of the first zone never moves and keeps v6's jitter key: zone 1 is v6's schedule bit for
   * bit. A pure function of (event, index): the memo only saves work. ── */
  function nominalStart(c, i) { return c.firstMs + i * c.periodMs + (hash01(i, 7 + c.salt) - 0.5) * 2 * c.jitterMs; }
  function popOf(c, i, s) { return s + c.sigs[i % c.sigs.length].swell + EV_TENSION_MS; }
  function plannedStart(c, i) {
    if (i < 0) return null;
    var m = c.memo[i]; if (m !== undefined) return m;
    var s0 = nominalStart(c, i), out = s0;
    if (c.prior.length) {
      out = null;
      for (var k = 0; k * PLANNER_SHIFT_STEP_MS <= c.shiftMax; k++) {
        var sh = k * PLANNER_SHIFT_STEP_MS;
        if (plannerClear(c, i, s0 + sh)) { out = s0 + sh; break; }
        if (k && s0 - sh >= 0 && plannerClear(c, i, s0 - sh)) { out = s0 - sh; break; }
      }
    }
    if (c.memoN >= PLANNER_MEMO_MAX) { c.memo = {}; c.memoN = 0; }
    c.memo[i] = out; c.memoN++;
    return out;
  }
  function plannerClear(c, i, s) {
    var pop = popOf(c, i, s), G = PLANNER_MIN_GAP_MS;
    for (var p = 0; p < c.prior.length; p++) {
      var q = c.prior[p], reach = G + q.jitterMs + q.shiftMax + RANGE_SIG_SWELL[1] + EV_TENSION_MS;
      var j0 = Math.floor((s - reach - q.firstMs) / q.periodMs), j1 = Math.ceil((s + reach - q.firstMs) / q.periodMs);
      for (var j = Math.max(0, j0); j <= j1; j++) {
        var sj = plannedStart(q, j); if (sj === null) continue;
        if (Math.abs(sj - s) < G || Math.abs(popOf(q, j, sj) - pop) < G) return false;
      }
    }
    return true;
  }
  /* one zone's events joined to the global order (pushed to `prior` only when the whole zone passed). A throw drops this zone only. */
  function planZone(Z, prior) {
    var mine = [];
    Z.events.forEach(function (c, ei) {
      c.salt = (Z.idx === 0 && ei === 0) ? 0 : ((hashId(Z.id + '/' + c.id) >>> 1) % 65521) + 1;
      c.shiftMax = Math.max(0, Math.min(PLANNER_SHIFT_MAX_MS, Math.floor((c.periodMs - c.maxTotal) / 2 - c.jitterMs)));
      if (!(isFinite(c.shiftMax) && c.periodMs - 2 * (c.jitterMs + c.shiftMax) >= c.maxTotal)) bad('planner: event ' + c.id + ' has no valid shift bound');
      c.prior = prior.concat(mine); c.memo = {}; c.memoN = 0;
      mine.push(c);
    });
    mine.forEach(function (c) { prior.push(c); });
  }
  /* plan every zone in order, then the audit re-measures the first PLANNER_SCAN starts of every event: two starts or two pops of different events closer than PLANNER_MIN_GAP_MS drop the LATER zone of the
   * pair and the rest is re-planned without it. By construction this never fires; it is the gate's own check. Returns the zones that pass. */
  function planZones(okZ) {
    var rounds = okZ.length + 1;
    for (var round = 0; round <= rounds; round++) {
      var prior = [], keep = [];
      okZ.forEach(function (Z) { try { planZone(Z, prior); keep.push(Z); } catch (e) { dropReady(Z, 'planner: ' + e.message); } });
      okZ = keep;
      var a;
      try { a = planAudit(okZ); if (!a.violation) { planWarn(okZ); return okZ; } }       /* M1c minor 2: the audit is inside the per-zone guard */
      catch (e) { okZ = dropAuditCulprit(okZ, e); if (!okZ.length) return okZ; continue; }
      dropReady(a.violation, 'planner: ' + a.text);
      okZ = okZ.filter(function (Z) { return Z.ready; });
    }
    return okZ;
  }
  /* the audit threw: audit every zone alone; the zone(s) whose solo audit throws are dropped. If none does (a fault only the combination shows), or every one does (the audit itself is broken), the LATEST zone is
   * dropped and the loop audits the rest again; a zone is never kept unaudited. */
  function dropAuditCulprit(okZ, err) {
    if (!okZ.length) return okZ;       /* nothing left to drop (the audit throws even for an empty list): the caller stops */
    var bads = okZ.filter(function (Z) { try { planAudit([Z]); return false; } catch (e2) { return true; } });
    if (!bads.length || bads.length === okZ.length) bads = [okZ[okZ.length - 1]];
    bads.forEach(function (Z) { dropReady(Z, 'planner audit: ' + err.message); });
    return okZ.filter(function (Z) { return Z.ready; });
  }
  /* M1c minor 5: an event the planner skips in more than PLANNER_SKIP_WARN_SHARE of its scanned windows is starved (the hard gate is met by skipping): one warning naming it, one note, and S.planner.starved */
  function planWarn(okZ) {
    var starved = [];
    okZ.forEach(function (Z) {
      Z.events.forEach(function (c) {
        var share = c.scanSkipped / PLANNER_SCAN; if (!(share > PLANNER_SKIP_WARN_SHARE)) return;
        var msg = 'planner: event ' + Z.id + '/' + c.id + ' loses ' + c.scanSkipped + ' of its first ' + PLANNER_SCAN + ' eruptions (' + Math.round(share * 100) + ' % > ' + Math.round(PLANNER_SKIP_WARN_SHARE * 100) + ' %) to the 1 s spacing gate; give it a period that clears the other events';
        starved.push({ event: Z.id + '/' + c.id, skipped: c.scanSkipped, of: PLANNER_SCAN }); S.notes.push(msg); console.warn('EnvWorld: ' + msg);
      });
    });
    S.planner.starved = starved;
  }
  /* the scan of the first PLANNER_SCAN planned starts of every event (rejected ones are absent); fills S.planner for the census */
  function planAudit(okZ) {
    var starts = [], minGap = Infinity, minPop = Infinity, minPair = null, viol = null, txt = '', rej = 0, shf = 0, span = PLANNER_MIN_GAP_MS + RANGE_SIG_SWELL[1] + EV_TENSION_MS;
    okZ.forEach(function (Z) { Z.events.forEach(function (c) { c.scanSkipped = 0; for (var i = 0; i < PLANNER_SCAN; i++) { var s = plannedStart(c, i); if (s === null) { rej++; c.scanSkipped++; continue; } if (s !== nominalStart(c, i)) shf++; starts.push({ t: s, pop: popOf(c, i, s), c: c, Z: Z, who: Z.id + '/' + c.id }); } }); });
    starts.sort(function (a, b) { return a.t - b.t; });
    for (var k = 0; k < starts.length; k++) for (var l = k + 1; l < starts.length && starts[l].t - starts[k].t < span; l++) {
      if (starts[l].c === starts[k].c) continue;
      var g = starts[l].t - starts[k].t, gp = Math.abs(starts[l].pop - starts[k].pop);
      if (g < minGap) { minGap = g; minPair = [starts[k].who, starts[l].who, Math.round(starts[k].t)]; }
      if (gp < minPop) minPop = gp;
      if (!viol && (g < PLANNER_MIN_GAP_MS || gp < PLANNER_MIN_GAP_MS)) { viol = starts[l].Z.idx >= starts[k].Z.idx ? starts[l].Z : starts[k].Z; txt = 'two eruptions ' + Math.round(Math.min(g, gp)) + ' ms apart (' + starts[k].who + ' / ' + starts[l].who + ')'; }
    }
    S.planner = { gate: 'hard', events: okZ.reduce(function (n, Z) { return n + Z.events.length; }, 0), scan: PLANNER_SCAN, minGapMs: isFinite(minGap) ? Math.round(minGap) : null, minPopGapMs: isFinite(minPop) ? Math.round(minPop) : null,
      pair: minPair, minAllowedMs: PLANNER_MIN_GAP_MS, shiftedInScan: shf, rejectedInScan: rej };
    return { violation: viol, text: txt };
  }

  /* one zone: manifest -> images -> bitmaps -> assemble. Any failure drops THIS zone whole (zoneRelease) and calls done; it never throws into another zone. */
  function loadZone(Z, plate, done, progress) {
    var finished = false, t0z = nowMs();
    progress = progress || function () {};
    var end = function () { if (finished) return; finished = true; done(); };
    var fail = function (what) {
      if (finished) return;
      Z.failed = what; Z.ready = false;
      try { zoneRelease(Z); } catch (e) { /* a half-built zone: what could be freed is freed; end() still runs */ }
      console.error('EnvWorld: zone ' + Z.id + ': could not load ' + what + '; this zone stays on the old board' + (S.zones.length > 1 ? ' (the other zones are not affected)' : ''));
      end();
    };
    /* M1d major 1: every async step of the zone runs through guard(), so a throw in any of them (assembly, buildStatic, a bitmap callback, the plate waiter) drops THIS zone and still calls done */
    /* B2: a callback that lands after the zone finished (failed, e.g. by the watchdog) is a no-op */
    var guard = function (what, fn) { return function () { if (finished) return; try { return fn.apply(null, arguments); } catch (e) { fail(what + ': ' + (e && e.message)); } }; };
    Z.wdFail = fail;      /* the load watchdog fails an unfinished zone through this (a finished zone ignores it) */
    var onManifest = guard('manifest', function (err, man) {
      if (S.aborted) { end(); return; }
      if (err) { fail(Z.url + ' (' + httpWhat(err) + ')'); return; }
      if (!man || typeof man !== 'object' || Array.isArray(man)) { fail(Z.url + ' (not an object)'); return; }
      try { validateManifest(man, Z.id); } catch (e) { fail(Z.url + ' (' + e.message + ')'); return; }      /* M1b major 2: a bad value drops the zone before any of its images is requested */
      Z.man = man; Z.base = dirOf(Z.url);
      var jobs = [];
      var pa = man.cleanPatches || [], ma = man.masks || [], la = man.layers || [];
      if (!Array.isArray(pa) || !Array.isArray(ma) || !Array.isArray(la)) { fail(Z.url + ' (cleanPatches / masks / layers must be lists)'); return; }
      pa.forEach(function (p) { jobs.push({ key: 'patch:' + p.id, url: Z.base + p.file, meta: p, kind: 'patch' }); });
      ma.forEach(function (m) {
        jobs.push({ key: 'mask:' + m.id, url: Z.base + m.file, meta: m, kind: 'mask' });
        /* flowExclude: footprints (alpha PNGs, plate x/y, dilate in plate px) that the lava flow must never move: the bank cobbles that were cut out of the plate */
        (m.flowExclude || []).forEach(function (ex, xi) { if (ex.poly === undefined) jobs.push({ key: 'flowex:' + m.id + ':' + xi, url: Z.base + ex.file, meta: m, ex: ex, kind: 'flowexclude' }); });      /* a poly (B2) loads nothing */
      });
      la.forEach(function (l) {
        if (l.sheet) {
          /* a BAKED FRAME SEQUENCE (SN1, rendered in Blender): the frames ARE the layer, so the manifest's own "file" (frame 0) is not loaded a second time, and its ring frames ride below it on the same index */
          for (var fi = 0; fi < (l.sheet.count | 0); fi++) jobs.push({ key: 'sheet:' + l.id + ':' + fi, url: Z.base + frameUrl(l.sheet.dir, l.sheet.pattern, fi), meta: l, kind: 'sheetframe', i: fi, ring: false });
          if (l.ring) for (var ri = 0; ri < (l.ring.count | 0); ri++) jobs.push({ key: 'ring:' + l.id + ':' + ri, url: Z.base + frameUrl(l.ring.dir, l.ring.pattern, ri), meta: l, kind: 'sheetframe', i: ri, ring: true });
        } else jobs.push({ key: 'layer:' + l.id, url: Z.base + l.file, meta: l, kind: 'layer' });
      });
      var outside = jobs.filter(function (j) { return !safeEnvUrl(j.url); })[0];      /* B2 run 3 (F2): one path outside ENV_DIR drops the zone before any of its images is requested */
      if (outside) { fail(Z.url + ' (' + outside.key + ' path ' + JSON.stringify(outside.url) + ' is not a plain path under ' + ENV_DIR + ')'); return; }
      var left = jobs.length, badUrl = null;
      var next = guard('bitmaps', function () {
        if (badUrl) { fail(badUrl); return; }
        var pending = 0, fired = false;
        var one = function () { if (--pending === 0 && !fired) { fired = true; withPlate(); } };
        /* layers and patches live as ImageBitmaps: uploaded once, blitted forever, no canvas-onto-board blits */
        jobs.forEach(function (j) {
          if (j.kind !== 'layer' && j.kind !== 'patch' && j.kind !== 'sheetframe') return;
          pending++;
          root.createImageBitmap(j.img).then(function (bm) { progress(); if (finished || Z.dead) { if (bm && bm.close) bm.close(); return; } j.bm = bm; Z.bitmaps.push(bm); one(); }, function () { progress(); badUrl = badUrl || j.url; one(); });      /* B2 (M1d i-4): a late bitmap of a finished zone is closed */
        });
        pending++; one();            /* releases the guard when there were no bitmaps to wait for */
      });
      var withPlate = guard('assembly', function () {
        if (badUrl) { fail('bitmap ' + badUrl); return; }
        var go = guard('assembly', function () {
          if (S.aborted) { zoneRelease(Z); end(); return; }
          if (!plate.img) { fail('plate ' + B.PLATE_SRC); return; }
          try { assembleZone(Z, jobs, plate.img); } catch (e) { fail(e.message); return; }
          try { buildStatic(Z, function () { if (finished) return; Z.loaded = true; Z.loadMs = nowMs() - t0z; S.buildMs.push({ what: 'zone ' + Z.id + ' (load, pools, masks, native crops)', ms: Z.loadMs }); end(); }, progress); }
          catch (e) { fail('static layer: ' + (e && e.message)); }      /* M1d major 1: v7c called buildStatic outside any try */
        });
        if (plate.done) go(); else plate.waiters.push({ go: go, fail: fail });
      });
      if (!left) { next(); return; }
      jobs.forEach(function (j) {
        loadImage(j.url, function (e, im) {
          progress(); if (finished) return;
          if (e) badUrl = badUrl || j.url; else j.img = im;
          if (--left === 0) next();
        }, Z.inflight);
      });
    });
    if (!safeEnvUrl(Z.url)) { fail('manifest path ' + JSON.stringify(Z.url) + ' (not a plain path under ' + ENV_DIR + ')'); return; }      /* B2 run 3 (F2): before any request */
    loadJSON(Z.url, function (err, man) { progress(); onManifest(err, man); }, Z.inflight, progress);      /* after onManifest exists, even for a loader that answers synchronously */
  }

  /* drop a zone whole: its bitmaps, its caches, its census surfaces; nothing half-registered. A released zone is DEAD: a bitmap of it that lands later is closed (B2) */
  function zoneRelease(Z) {
    Z.dead = true; Z.wdFail = null;
    cancelAll(Z.inflight);      /* B2 run 3 (F1): its requests still in flight are cancelled (no socket stays held by a dropped zone) */
    if (Z.cache) evictZone(Z, true);
    Z.bitmaps.forEach(function (b) { if (b && b.close) { try { b.close(); } catch (e) { /* already closed */ } } });
    Z.bitmaps.length = 0;
    if (Z.staticUnder && Z.staticUnder.bm && Z.staticUnder.bm.close) Z.staticUnder.bm.close();
    Z.patches.length = 0; Z.layers.length = 0; Z.layerById = {}; Z.pools = {}; Z.vents = []; Z.events = []; Z.groups = {}; Z.staticUnder = null; Z.flowExclude = {}; Z.evs = [];
    dropZoneSurfaces(Z);
  }

  /* "frame_%02d.png" + 7 -> "frame_07.png" (the only printf the manifest uses) */
  function frameUrl(dir, pattern, i) {
    return (dir || '') + String(pattern).replace(/%0?(\d*)d/, function (m, w) { var n = String(i); w = w ? +w : 0; while (n.length < w) n = '0' + n; return n; });
  }

  /* validate and register one zone from its decoded jobs. Throws (the caller drops the zone) on anything malformed. */
  function assembleZone(Z, jobs, plateImg) {
    var man = Z.man, t0 = nowMs();
    jobs.forEach(function (j) {
      if (j.kind === 'patch') {
        var p = { id: j.meta.id, x: j.meta.x | 0, y: j.meta.y | 0, w: j.img.naturalWidth, h: j.img.naturalHeight, bm: j.bm };
        Z.patches.push(p); addSurface(Z.id + ':patch:' + p.id, 'clean-patch', p.w, p.h);
      } else if (j.kind === 'layer') {
        var m = j.meta;
        var L = { id: m.id, kind: m.kind || 'stone', group: m.group || m.id, parent: m.parent || null, pass: m.pass || 'back', depthRow: m.depthRow || 0,
          x: m.x | 0, y: m.y | 0, w: j.img.naturalWidth, h: j.img.naturalHeight, pivot: m.pivot || [m.x + j.img.naturalWidth / 2, m.y + j.img.naturalHeight], motion: m.motion || {}, bm: j.bm,
          ampScale: num(m.ampScale, 1), gcfg: (man.groups && man.groups[m.group || m.id]) || {} };
        L.ob = opaqueBox(j.img);
        if (m.ringBox !== undefined) { if (!(m.ringBox[2] <= L.w && m.ringBox[3] <= L.h)) bad('layer ' + L.id + '.ringBox ' + JSON.stringify(m.ringBox) + ' does not fit its ' + L.w + ' x ' + L.h + ' sprite'); L.rb = m.ringBox.slice(); }
        else L.rb = L.ob;      /* the ring hangs off this box: the manifest's ringBox, else the opaque box (zone 1) */
        L.passEff = L.pass;
        if (Z.layerById[L.id]) bad('layer id ' + L.id + ' repeats');
        Z.layers.push(L); Z.layerById[L.id] = L; addSurface(Z.id + ':layer:' + L.id, 'layer-' + L.kind, L.w, L.h);
      }
    });
    /* baked sequences: gather the frames (and ring frames) of each sheet layer in index order */
    (man.layers || []).forEach(function (m) {
      if (!m.sheet) return;
      var fr = [], rf = [], first = null;
      jobs.forEach(function (j) { if (j.kind === 'sheetframe' && j.meta === m) { (j.ring ? rf : fr)[j.i] = j.bm; if (!j.ring && j.i === 0) first = j; } });
      /* a sequence is all-in or all-out too: every frame present, the ring (when there is one) with exactly as many frames, a positive period; otherwise the zone is dropped */
      var n = m.sheet.count | 0, mo0 = m.motion || {}, badSeq = null;
      if (n < 1 || !first) badSeq = 'no frames';
      else { for (var q = 0; q < n && !badSeq; q++) if (!fr[q]) badSeq = 'frame ' + q + ' missing'; }
      if (!badSeq && m.ring && (m.ring.count | 0) !== n) badSeq = 'ring.count ' + (m.ring.count | 0) + ' != sheet.count ' + n;
      if (!badSeq && m.ring) { for (var r2 = 0; r2 < n && !badSeq; r2++) if (!rf[r2]) badSeq = 'ring frame ' + r2 + ' missing'; }
      if (!badSeq && !(num(mo0.period_ms, 8400) > 0)) badSeq = 'period_ms <= 0';
      if (badSeq) bad('bad baked sequence (sheet ' + m.id + ': ' + badSeq + ')');
      var w0 = first.img.naturalWidth, h0 = first.img.naturalHeight, mo = m.motion || {};
      var L = { id: m.id, kind: m.kind || 'stone', group: m.group || m.id, parent: null, pass: m.pass || 'mid', depthRow: m.depthRow || 0, baked: true,
        x: m.x | 0, y: m.y | 0, w: w0, h: h0, pivot: m.pivot || [m.x + w0 / 2, m.y + h0], motion: mo, bm: fr[0], ampScale: 1, gcfg: {},
        sheet: { frames: fr, count: fr.length, periodMs: mo.period_ms || 8400, ring: m.ring ? { frames: rf, x: m.ring.x | 0, y: m.ring.y | 0, w: m.ring.w || w0, h: m.ring.h || h0 } : null } };
      L.ob = opaqueBox(first.img); L.passEff = L.pass;
      if (Z.layerById[L.id]) bad('layer id ' + L.id + ' repeats');
      Z.layers.push(L); Z.layerById[L.id] = L;
      fr.forEach(function (b, i) { addSurface(Z.id + ':sheet:' + L.id + ':' + i, 'layer-sheet', w0, h0); });
      rf.forEach(function (b, i) { addSurface(Z.id + ':ring:' + L.id + ':' + i, 'layer-ring', L.sheet.ring.w, L.sheet.ring.h); });
    });
    Z.layers.sort(function (a, b) { return a.depthRow - b.depthRow; });
    Z.vents = (man.vents || []).map(function (v) { return parseVent(Z, v); });
    Z.events = (man.events || []).map(function (e) { return parseEvent(Z, e); });
    jobs.forEach(function (j) { if (j.kind === 'flowexclude') (Z.flowExclude[j.meta.id] = Z.flowExclude[j.meta.id] || []).push({ img: j.img, x: j.ex.x, y: j.ex.y, dilate: j.ex.dilate }); });
    (man.masks || []).forEach(function (m) { (m.flowExclude || []).forEach(function (ex) { if (ex.poly !== undefined) (Z.flowExclude[m.id] = Z.flowExclude[m.id] || []).push({ poly: ex.poly, dilate: ex.dilate }); }); });      /* B2: code-cut polygons */
    buildPools(Z, jobs, man, plateImg);
    Z.box = zoneBox(Z, man);
    Object.keys(Z.pools).forEach(function (id) { Z.pools[id].cfg.bubbles.forEach(function (b, i) { inBox(b, Z.box, 'pool ' + id + '.bubbles[' + i + ']'); }); });       /* M1c minor 3: also when the box is derived */
    Z.events.forEach(function (c) { inBox(c, Z.box, 'event ' + c.id); });       /* M1d minor 5: for the events this repeats the validator's check when the manifest has a box, and cannot fail without one (the derived box contains every event); a tripwire only */
    Z.reach = zoneReach(Z);
    Z.buildMargin = Math.max(ZONE_BUILD_MARGIN_PX, Math.ceil(Z.reach)); Z.keepMargin = Math.max(ZONE_KEEP_MARGIN_PX, Z.buildMargin + (ZONE_KEEP_MARGIN_PX - ZONE_BUILD_MARGIN_PX));
    if (!(isFinite(Z.reach) && Z.buildMargin >= Z.reach && Z.keepMargin > Z.buildMargin)) bad('build margin ' + Z.buildMargin + ' does not cover the reach ' + Z.reach);
    S.buildMs.push({ what: 'assemble ' + Z.id + ' (pools, masks, native crops)', ms: nowMs() - t0 });
  }

  /* the zone's box in plate px: the manifest's, else the union of everything it draws */
  function zoneBox(Z, man) {
    if (numArr(man.box, 4)) return man.box.slice();      /* B2: always (box is required by validateManifest); the union below is kept only for a caller that skips validation */
    var b = [1e9, 1e9, -1e9, -1e9], grow = function (x0, y0, x1, y1) { b[0] = Math.min(b[0], x0); b[1] = Math.min(b[1], y0); b[2] = Math.max(b[2], x1); b[3] = Math.max(b[3], y1); };
    Z.patches.forEach(function (p) { grow(p.x, p.y, p.x + p.w, p.y + p.h); });
    Z.layers.forEach(function (L) { grow(L.x, L.y, L.x + L.w, L.y + L.h); });
    Object.keys(Z.pools).forEach(function (id) { var m = Z.pools[id].mk; grow(m.ox, m.oy, m.ox + m.w, m.oy + m.h); });
    Z.vents.forEach(function (v) { grow(v.x - 58, v.y - STEAM_RISE - STEAM_R1 - 14, v.x + 82, v.y + 12); });
    Z.events.forEach(function (c) { grow(c.x - 60, c.y - 140, c.x + 60, c.y + 30); });
    return b[0] > b[2] ? [0, 0, 0, 0] : b;
  }

  /* minor 7: how far (plate px) anything the zone draws can lie outside its box. Everything the zone puts on the canvas: the pools grown by the halo pad (HALO_PAD), the flash spots (r x 1, r x 0.8), every cap
   * glow (capGlowRadius x its opaque width, plus its stem's full sway), every plant group and steam canvas (their boxes + GROUP_PAD), the spark field of every event (dx band, rise, + the 48 px sprite),
   * every stone (its sprite + its bob + half its diagonal for tilt and ring), the patches, the pool bubbles (M1c). The zone's build margin is max(ZONE_BUILD_MARGIN_PX, this): no pixel of a zone can reach the canvas before its cache is built. */
  function zoneReach(Z) {
    var b = Z.box, r = 0, out = function (x0, y0, x1, y1) { r = Math.max(r, b[0] - x0, b[1] - y0, x1 - b[2], y1 - b[3]); };
    Object.keys(Z.pools).forEach(function (id) { var m = Z.pools[id].mk; out(m.ox - HALO_PAD, m.oy - HALO_PAD, m.ox + m.w + HALO_PAD, m.oy + m.h + HALO_PAD); });
    Object.keys(Z.pools).forEach(function (id) { var cf = Z.pools[id].cfg, bp = BUBBLE_REACH_PAD_PX + cf.bubbleMaxR * 1.9; cf.bubbles.forEach(function (bb) { out(bb.x - bp, bb.y - bp, bb.x + bp, bb.y + bp); }); });       /* M1c minor 3: pool bubbles */
    Z.events.forEach(function (c) {
      (c.flash ? c.flash.spots : []).forEach(function (sp) { out(sp[0] - sp[2], sp[1] - sp[2] * 0.8, sp[0] + sp[2], sp[1] + sp[2] * 0.8); });
      /* M1d minor 5: the sparks (centre c.x + dx x q + the 1.4 px wobble, at the dome top c.y - EV_DOME_R1 x 0.7 minus the rise; q runs 0..1, so 0 is in the band) plus the sprite half-size, and the dome /
       * ripple / crater around (c.x, c.y), whose widest ring is the settle ripple */
      var sx = SPARK_WOB_PX + EV_SPARK_HALF_PX, ring = EV_RING_REACH_PX;
      out(c.x + Math.min(-ring, Math.min(0, c.dxMin) - sx), c.y + Math.min(-ring, -EV_DOME_R1 * 0.7 - c.riseMax - EV_SPARK_HALF_PX),
        c.x + Math.max(ring, Math.max(0, c.dxMax) + sx), c.y + ring);
    });
    var groups = {};
    Z.layers.forEach(function (L) {
      if (L.kind === 'stem' || L.kind === 'cap') {
        var gb = groups[L.group + ':' + L.passEff] = groups[L.group + ':' + L.passEff] || [1e9, 1e9, -1e9, -1e9];
        gb[0] = Math.min(gb[0], L.x); gb[1] = Math.min(gb[1], L.y); gb[2] = Math.max(gb[2], L.x + L.w); gb[3] = Math.max(gb[3], L.y + L.h);
        if (L.kind === 'cap') {
          var par = Z.layerById[L.parent], sway = par ? plantParams(par).A : 0, gr = (L.ob[2] - L.ob[0]) * num(L.gcfg.capGlowRadius, 0.95), cx = L.x + (L.ob[0] + L.ob[2]) * 0.5, cy = L.y + L.ob[3] - (L.ob[3] - L.ob[1]) * 0.3;
          out(cx - gr - sway, cy - gr * 0.8, cx + gr + sway, cy + gr * 0.8);
        }
      } else {
        var bob = L.baked ? 0 : num(L.motion.amp_px, 2) * STONE_AMP_GAIN + NUDGE_SINK_PX, half = Math.sqrt(L.w * L.w + L.h * L.h) * 0.5;
        out(L.x - half - bob, L.y - half - bob, L.x + L.w + half + bob, L.y + L.h + half + bob);
        if (L.sheet && L.sheet.ring) out(L.sheet.ring.x, L.sheet.ring.y, L.sheet.ring.x + L.sheet.ring.w, L.sheet.ring.y + L.sheet.ring.h);
      }
    });
    Object.keys(groups).forEach(function (k) { var gb = groups[k]; out(gb[0] - GROUP_PAD, gb[1] - GROUP_PAD, gb[2] + GROUP_PAD, gb[3] + GROUP_PAD); });
    Z.vents.forEach(function (v) { out(v.x - 58 - GROUP_PAD, v.y - STEAM_RISE - STEAM_R1 - 14 - GROUP_PAD, v.x + 82 + GROUP_PAD, v.y + 12 + GROUP_PAD); });
    Z.patches.forEach(function (p) { out(p.x, p.y, p.x + p.w, p.y + p.h); });
    return Math.max(0, r);
  }

  /* a vent: {id, x, y, clampX: [min, max], pass: back|mid|front, glowAlpha, phaseMs, laneAlpha}. Defaults: the clamp is x - 38 .. x + 78 (zone 1's 2292..2408 around 2330), the front pass, glow 0.09, phase 0,
   * laneAlpha 1. laneAlpha (plan 2.2 item 4, M1b minor 5) caps the steam and its underlight over LANE cells: there they are drawn at x laneAlpha (<= laneAlpha). 1 = no lane treatment at all (zone 1). */
  function parseVent(Z, v) {
    if (!v || !isNum(v.x) || !isNum(v.y)) bad('vent ' + (v && v.id) + ': x / y');
    var cl = v.clampX === undefined ? [v.x - 38, v.x + 78] : v.clampX;
    if (!numArr(cl, 2) || cl[0] > cl[1]) bad('vent ' + v.id + ': clampX');
    var pass = v.pass === undefined ? 'front' : v.pass;
    if (pass !== 'back' && pass !== 'mid' && pass !== 'front') bad('vent ' + v.id + ': pass');
    return { id: String(v.id || 'V'), x: v.x, y: v.y, clampX: cl.slice(), pass: pass, glowAlpha: num(v.glowAlpha, 0.09), phaseMs: num(v.phaseMs, 0), laneAlpha: num(v.laneAlpha, 1) };
  }

  /* an event: {id, x, y, reactsWith, firstMs, periodMs, jitterMs, offsetMs, sigs, riseMin, riseMax, dxMin, dxMax, flash: {spots, laneRect}}; every timing default is the constant above. The planner stagger of the zone is added to firstMs;
   * the starts themselves come from plannedStart (the planner). */
  function sigTotal(g) { return g.swell + EV_TENSION_MS + g.n * g.stag * SPARK_STAG_MUL + 150 + (SPARK_LIFE_MIN + SPARK_LIFE_VAR); }
  function parseEvent(Z, e) {
    if (!e || !isNum(e.x) || !isNum(e.y)) bad('event ' + (e && e.id) + ': x / y');
    var sigs = Array.isArray(e.sigs) && e.sigs.length ? e.sigs : E1_SIGS, maxTotal = 0;
    sigs.forEach(function (g) {
      if (!g || !isNum(g.n) || g.n < 1 || g.n !== Math.floor(g.n) || !isNum(g.lean) || !isNum(g.swell) || g.swell <= 0 || !isNum(g.stag) || g.stag < 0) bad('event ' + e.id + ': a signature is malformed');
      maxTotal = Math.max(maxTotal, sigTotal(g));
    });
    var c = { id: String(e.id || 'E'), x: e.x, y: e.y, reactsWith: Array.isArray(e.reactsWith) ? e.reactsWith.slice() : [],
      firstMs: num(e.firstMs, EV_FIRST_MS) + num(e.offsetMs, 0) + Z.idx * PLANNER_STAGGER_MS, periodMs: num(e.periodMs, EV_PERIOD_MS), jitterMs: num(e.jitterMs, EV_JITTER_MS),
      sigs: sigs, maxTotal: maxTotal, riseMin: num(e.riseMin, SPARK_RISE_MIN), riseMax: num(e.riseMax, SPARK_RISE_MAX), dxMin: num(e.dxMin, SPARK_DX_MIN), dxMax: num(e.dxMax, SPARK_DX_MAX), flash: null };
    if (!(c.jitterMs >= 0 && c.periodMs - 2 * c.jitterMs >= maxTotal)) bad('event ' + c.id + ': jitter must be >= 0 and its period must leave rest for its longest run (' + Math.round(maxTotal) + ' ms)');      /* minor 3: a negative jitter is rejected */
    c.salt = 0; c.shiftMax = 0; c.prior = []; c.memo = {}; c.memoN = 0; c.scanSkipped = 0;      /* set for real by planZone */
    if (!(c.riseMin > 0 && c.riseMax >= c.riseMin) || !(c.dxMax - c.dxMin > 4)) bad('event ' + c.id + ': spark bands');
    if (e.flash) {
      var sp = e.flash.spots, lr = e.flash.laneRect;
      if (!Array.isArray(sp) || sp.some(function (s) { return !numArr(s, 4); }) || !numArr(lr, 4)) bad('event ' + c.id + ': flash {spots, laneRect}');
      c.flash = { spots: sp, laneRect: lr, laneKey: lr.join(',') };      /* M1d minor 2: the lane-clip key, built once here instead of on every flash frame */
    }
    c.run = { cfg: c, ev: null };      /* M1d minor 2: this event's entry in Z.evs, reused every frame */
    return c;
  }

  /* the opaque bounding box of a layer sprite (alpha > 60), in the sprite's own pixels: the sprite is cropped with padding for its own motion, so rings and
   * glows must hang off the visible body and not off the padded rectangle */
  function opaqueBox(img) {
    var w = img.naturalWidth, h = img.naturalHeight, c = mkCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    var d = g.getImageData(0, 0, w, h).data, x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 60) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return x1 < 0 ? [0, 0, w, h] : [x0, y0, x1 + 1, y1 + 1];
  }

  /* STATIC LAYER. The clean patches never change, so they are composited ONCE into a plate-resolution bitmap (async, then blitted: 1 draw per frame instead of one per patch). Until the bitmap lands the patches are
   * drawn singly, so there is never a frame without them. It goes UNDER the flow. v7: the zone is not counted ready until the bitmap has landed, so the first env paint already draws the composite. */
  function buildStatic(Z, then, progressOf) {
    if (!Z.patches.length) { then(); return; }
    var u = [1e9, 1e9, -1e9, -1e9];
    Z.patches.forEach(function (q) { u[0] = Math.min(u[0], q.x); u[1] = Math.min(u[1], q.y); u[2] = Math.max(u[2], q.x + q.w); u[3] = Math.max(u[3], q.y + q.h); });
    var uc = mkCanvas(u[2] - u[0], u[3] - u[1]), ug = uc.getContext('2d');
    Z.patches.forEach(function (q) { ug.drawImage(q.bm, q.x - u[0], q.y - u[1]); });
    addSurface(Z.id + ':static-under', 'static-layer', uc.width, uc.height);
    if (!root.createImageBitmap) { then(); return; }
    root.createImageBitmap(uc).then(function (bm) { if (progressOf) progressOf(); if (Z.dead) { if (bm && bm.close) bm.close(); return; } Z.staticUnder = { bm: bm, x: u[0], y: u[1], w: uc.width, h: uc.height }; Z.bitmaps.push(bm); then(); },
      function (e) { if (progressOf) progressOf(); console.error('EnvWorld: createImageBitmap failed', e); then(); });
  }

  /* ── pool masks. The manifest gives 8-bit alpha = lava membership; without it, the plate's own colour rule. ── */
  function readAlpha(img, ox, oy) {
    var c = mkCanvas(img.naturalWidth, img.naturalHeight), g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    var d = g.getImageData(0, 0, c.width, c.height).data, a = new Uint8Array(c.width * c.height), i, minA = 255;
    for (i = 0; i < a.length; i++) { a[i] = d[i * 4 + 3]; if (a[i] < minA) minA = a[i]; }
    /* the manifest says "8-bit alpha", but a mask delivered as an 8-bit grey PNG has no alpha channel and decodes fully opaque: then the grey IS the membership */
    if (minA === 255) for (i = 0; i < a.length; i++) a[i] = d[i * 4];
    return { w: c.width, h: c.height, ox: ox, oy: oy, a: a };
  }


  /* chamfer distance (3-4) from the nearest non-member; the inner mask is 0 at the rim and 1 FLOW_EDGE_R1 plate px inside */
  function innerRamp(mk) {
    var w = mk.w, h = mk.h, INF = 1e9, d = new Float32Array(w * h), i, x, y;
    for (i = 0; i < d.length; i++) d[i] = mk.a[i] >= 128 ? INF : 0;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      i = y * w + x; if (d[i] === 0) continue;
      var v = (x === 0 || y === 0) ? 3 : INF;
      if (x > 0) v = Math.min(v, d[i - 1] + 3);
      if (y > 0) v = Math.min(v, d[i - w] + 3);
      if (x > 0 && y > 0) v = Math.min(v, d[i - w - 1] + 4);
      if (x < w - 1 && y > 0) v = Math.min(v, d[i - w + 1] + 4);
      d[i] = v;
    }
    for (y = h - 1; y >= 0; y--) for (x = w - 1; x >= 0; x--) {
      i = y * w + x; if (d[i] === 0) continue;
      var v2 = d[i];
      if (x === w - 1 || y === h - 1) v2 = Math.min(v2, 3);
      if (x < w - 1) v2 = Math.min(v2, d[i + 1] + 3);
      if (y < h - 1) v2 = Math.min(v2, d[i + w] + 3);
      if (x < w - 1 && y < h - 1) v2 = Math.min(v2, d[i + w + 1] + 4);
      if (x > 0 && y < h - 1) v2 = Math.min(v2, d[i + w - 1] + 4);
      d[i] = v2;
    }
    var out = new Uint8ClampedArray(w * h * 4);
    for (i = 0; i < d.length; i++) {
      var dist = d[i] / 3;
      var k = smooth((dist - FLOW_EDGE_R0) / (FLOW_EDGE_R1 - FLOW_EDGE_R0));
      out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = 255; out[i * 4 + 3] = Math.round(k * 255);
    }
    return out;
  }

  var LANE_DILATE_PX = 8.6, LANE_FEATHER_PX = 3.0;   /* plate px: the flow field displaces its own mask by up to ~8 px (rows + cols passes), so the lane cut must reach that far or displaced alpha lands on a lane */
  /* multiply the flow mask by (1 - cut), the cut canvas feathered by `feather` plate px */
  function multiplyCut(inner, mk, cutCanvas, feather) {
    var out = cutCanvas, g = cutCanvas.getContext('2d', { willReadFrequently: true });
    if ('filter' in g) { out = mkCanvas(mk.w, mk.h); var og = out.getContext('2d', { willReadFrequently: true }); og.filter = 'blur(' + feather + 'px)'; og.drawImage(cutCanvas, 0, 0); og.filter = 'none'; g = og; }
    var d2 = g.getImageData(0, 0, mk.w, mk.h).data;
    for (var i = 0; i < mk.w * mk.h; i++) inner[i * 4 + 3] = Math.round(inner[i * 4 + 3] * (1 - d2[i * 4 + 3] / 255));
  }

  /* FLOW EXCLUDE: each footprint's opaque pixels (alpha >= 40), dilated by `dilate` plate px (default 10; the field displaces its own mask by up to ~8 px, so the cut must reach past that) and feathered
   * 3 px, are subtracted from the flow mask: whatever stood there (a bank cobble) is plate, and the plate does not move. Dilation = the silhouette drawn at 3 rings of 16 offsets. */
  var EXCLUDE_FEATHER_PX = 3.0, EXCLUDE_ALPHA_MIN = 40;
  function applyExcludeCut(inner, mk, list) {
    if (!list || !list.length) return;
    var c = mkCanvas(mk.w, mk.h), g = c.getContext('2d'), n = 0;
    list.forEach(function (e) {
      if (e.poly) {      /* B2: a polygon in plate px, filled, and dilated EXACTLY by a round-joined stroke of width 2 x dilate (the lane cut's method) */
        var Rp = e.dilate != null ? +e.dilate : 10;
        g.save(); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineJoin = 'round'; g.lineWidth = 2 * Rp; g.beginPath();
        for (var k = 0; k < e.poly.length; k++) { var px = e.poly[k][0] - mk.ox, py = e.poly[k][1] - mk.oy; if (k) g.lineTo(px, py); else g.moveTo(px, py); }
        g.closePath(); g.fill(); if (Rp > 0) g.stroke(); g.restore(); n++;
        return;
      }
      var w = e.img.naturalWidth, h = e.img.naturalHeight, t = mkCanvas(w, h), tg = t.getContext('2d', { willReadFrequently: true });
      tg.drawImage(e.img, 0, 0);
      var id = tg.getImageData(0, 0, w, h), d = id.data;
      for (var i = 0; i < w * h; i++) { var on = d[i * 4 + 3] >= EXCLUDE_ALPHA_MIN; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 255; d[i * 4 + 3] = on ? 255 : 0; }
      tg.putImageData(id, 0, 0);
      var ox = (e.x | 0) - mk.ox, oy = (e.y | 0) - mk.oy, R = e.dilate != null ? +e.dilate : 10;
      g.drawImage(t, ox, oy);
      for (var ring = 1; ring <= 3; ring++) for (var a = 0; a < 16; a++) { var rr = R * ring / 3, an = a / 16 * TAU; g.drawImage(t, ox + Math.cos(an) * rr, oy + Math.sin(an) * rr); }
      n++;
    });
    multiplyCut(inner, mk, c, EXCLUDE_FEATHER_PX);
    S.notes.push('flow exclude: ' + n + ' footprints subtracted from the flow of ' + mk.ox + ',' + mk.oy);
  }

  function applyLaneCut(inner, mk) {
    var c = mkCanvas(mk.w, mk.h), g = c.getContext('2d', { willReadFrequently: true }), n = 0;
    g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineWidth = LANE_DILATE_PX * 2; g.lineJoin = 'round';
    var toPlate = function (i, j) { var p = B.moveToCanvas(i, j); return [(p[0] - view.x) / view.scale - mk.ox, (p[1] - view.y) / view.scale - mk.oy]; };
    for (var r = 0; r < B.MOVE.rows; r++) for (var cc = 0; cc < B.MOVE.cols; cc++) {
      if (!B.laneAt(cc, r)) continue;
      var a = toPlate(cc, r), b = toPlate(cc + 1, r), d = toPlate(cc + 1, r + 1), e = toPlate(cc, r + 1);
      var x0 = Math.min(a[0], b[0], d[0], e[0]), x1 = Math.max(a[0], b[0], d[0], e[0]), y0 = Math.min(a[1], b[1], d[1], e[1]), y1 = Math.max(a[1], b[1], d[1], e[1]);
      if (x1 < -6 || y1 < -6 || x0 > mk.w + 6 || y0 > mk.h + 6) continue;
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(d[0], d[1]); g.lineTo(e[0], e[1]); g.closePath(); g.fill(); g.stroke(); n++;
    }
    multiplyCut(inner, mk, c, LANE_FEATHER_PX);
    S.notes.push('lane cut: ' + n + ' lane cells subtracted from the flow of ' + mk.ox + ',' + mk.oy);
  }

  /* the flow config of a pool, from the manifest "pools" list (matched to the lava mask by id). Missing or malformed = the zone is dropped (there is no built-in table). */
  function parsePool(man, id) {
    var c = (man.pools || []).filter(function (q) { return q && q.id === id; })[0];
    if (!c) bad('no pools[] entry (flow config) for the lava mask ' + id);
    var chk = function (w, name, pos) {
      if (!w || typeof w !== 'object') bad('pool ' + id + ': ' + name + ' missing');
      ['ax', 'ay', 'ph', 'phx', 'phy', 'dir'].forEach(function (k) { if (w[k] !== undefined && !isNum(w[k])) bad('pool ' + id + ': ' + name + '.' + k); });
      ['ph', 'phx', 'phy'].forEach(function (k) { if (w[k] !== undefined && (w[k] < RANGE_PHASE_RAD[0] || w[k] > RANGE_PHASE_RAD[1])) bad('pool ' + id + ': ' + name + '.' + k + ' = ' + w[k] + ' (allowed ' + RANGE_PHASE_RAD[0] + '..' + RANGE_PHASE_RAD[1] + ')'); });       /* M1c major */
      pos.forEach(function (k) { if (!isNum(w[k]) || !(w[k] > 0)) bad('pool ' + id + ': ' + name + '.' + k + ' must be a positive number'); });
      ['ax', 'ay', 'ph', 'dir'].forEach(function (k) { if (!isNum(w[k])) bad('pool ' + id + ': ' + name + '.' + k); });
    };
    chk(c.rows, 'rows', ['lam', 'per', 'lamx', 'perx']);
    chk(c.cols, 'cols', ['lam', 'per', 'lamy', 'pery']);
    ['phx'].forEach(function (k) { if (!isNum(c.rows[k])) bad('pool ' + id + ': rows.' + k); });
    ['phy'].forEach(function (k) { if (!isNum(c.cols[k])) bad('pool ' + id + ': cols.' + k); });
    if (Array.isArray(c.bubbles) && c.bubbles.length > MAX_BUBBLES) bad('pool ' + id + ': ' + c.bubbles.length + ' bubbles (max ' + MAX_BUBBLES + ')');
    if (!Array.isArray(c.bubbles) || c.bubbles.some(function (b) { return !b || !isNum(b.x) || !isNum(b.y) || !isNum(b.off); })) bad('pool ' + id + ': bubbles');
    if (!isNum(c.bubblePeriod) || !(c.bubblePeriod > BUBBLE_SWELL_MS + BUBBLE_POP_MS) || !isNum(c.bubbleMaxR) || !(c.bubbleMaxR > 0)) bad('pool ' + id + ': bubblePeriod / bubbleMaxR');
    return { rows: c.rows, cols: c.cols, bubbles: c.bubbles, bubblePeriod: c.bubblePeriod, bubbleMaxR: c.bubbleMaxR, phaseMs: num(c.phaseMs, 0) };
  }

  function buildPools(Z, jobs, man, plateImg) {
    var maskJob = {}, order = [];
    jobs.forEach(function (j) { if (j.kind === 'mask' && j.meta.kind === 'lava') { maskJob[j.meta.id] = j; order.push(j.meta.id); } });
    order.forEach(function (id) {
      var cfg = parsePool(man, id), mk = readAlpha(maskJob[id].img, maskJob[id].meta.x | 0, maskJob[id].meta.y | 0);
      addSurface(Z.id + ':mask:' + id, 'mask-alpha', mk.w, mk.h, 1);
      /* the native region: the mask's rectangle plus NATIVE_PAD of plate on each side, clamped */
      var rx0 = Math.max(0, mk.ox - NATIVE_PAD), ry0 = Math.max(0, mk.oy - NATIVE_PAD);
      var rx1 = Math.min(PLATE_W, mk.ox + mk.w + NATIVE_PAD), ry1 = Math.min(PLATE_H, mk.oy + mk.h + NATIVE_PAD);
      var nw = rx1 - rx0, nh = ry1 - ry0;
      /* native texture = the plate with the clean patches over it: S is built from what the board LOOKS like after the cuts,
       * or a stone cut out of the pool would be warped along with the lava */
      var nat = mkCanvas(nw, nh), g = nat.getContext('2d');
      g.drawImage(plateImg, rx0, ry0, nw, nh, 0, 0, nw, nh);
      Z.patches.forEach(function (p) { g.drawImage(p.bm, p.x - rx0, p.y - ry0); });
      addSurface(Z.id + ':native:' + id, 'pool-native', nw, nh);
      /* the inner (flow) mask, in the native region's own pixels. LANES ARE FLAT: the lava membership overlaps some lane cells (the traced lane grid is an
       * approximation of the painted bank, so a lava gap between two cobbles can sit inside a lane cell); the flow is cut out of every lane cell, dilated and
       * feathered, so the time-varying part is zero on lanes, route and dots (ZONE-1.md, STYLE-REFERENCE 5). */
      var inner = innerRamp(mk), ic = mkCanvas(mk.w, mk.h), ig = ic.getContext('2d');
      applyLaneCut(inner, mk);
      applyExcludeCut(inner, mk, Z.flowExclude[id]);
      ig.putImageData(new ImageData(inner, mk.w, mk.h), 0, 0);
      addSurface(Z.id + ':inner:' + id, 'pool-inner', mk.w, mk.h);
      Z.pools[id] = { id: id, cfg: cfg, mk: mk, rx: rx0, ry: ry0, nw: nw, nh: nh, native: nat, innerCanvas: ic, full: null };
      /* the FULL membership mask (for the halo and the old-breath exclusion) as an alpha canvas */
      var fc = mkCanvas(mk.w, mk.h), fg = fc.getContext('2d'), fd = new Uint8ClampedArray(mk.w * mk.h * 4);
      for (var i = 0; i < mk.a.length; i++) { fd[i * 4] = fd[i * 4 + 1] = fd[i * 4 + 2] = 255; fd[i * 4 + 3] = mk.a[i]; }
      fg.putImageData(new ImageData(fd, mk.w, mk.h), 0, 0);
      Z.pools[id].full = fc;
      addSurface(Z.id + ':full:' + id, 'pool-full', mk.w, mk.h);
    });
  }

  /* ───────────────────────────── scale-independent sprites (bitmaps, built once) ───────────────────────────── */
  /* M1d major 1: `failed` is called once when a sprite bitmap cannot be made (no createImageBitmap, or it rejects); v7c waited for it forever. A synchronous throw goes to the caller (settle), which fails closed. */
  function buildSprites(done, failed, progress) {
    var todo = 0, fin = false, lost = null;
    var put = function (name, canvas) {
      todo++;
      if (!root.createImageBitmap) { lost = lost || 'no createImageBitmap'; return; }
      root.createImageBitmap(canvas).then(function (bm) {
        if (progress) progress();
        if (lost || S.aborted) { if (bm && bm.close) bm.close(); return; }      /* B2 (M1d i-4 / second opinion INFO 6): after an abort (a sync throw in here, a timeout, another sprite) a late sprite is closed, never registered */
        S.sprites[name] = bm; addSurface('sprite:' + name, 'sprite', bm.width, bm.height);
        if (--todo === 0 && fin) done();
        needPaint();      /* the same order as bmpOf */
      },function (e) { console.error('EnvWorld: createImageBitmap failed', e); if (!lost) { lost = 'sprite ' + name; failed(lost); } });
    };
    /* soft radial glow, white-hot core to transparent; tinted at draw time through 'lighter' + globalAlpha */
    var c = mkCanvas(128, 128), g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,120,40,1)'); gr.addColorStop(0.3, 'rgba(255,107,26,0.55)'); gr.addColorStop(0.65, 'rgba(255,100,20,0.14)'); gr.addColorStop(1, 'rgba(255,100,20,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); put('glow', c);
    /* spark: dark edge (so the core survives on the brightest vein), hot halo, core capped at #ff980c */
    c = mkCanvas(48, 48); g = c.getContext('2d');
    var e = g.createRadialGradient(24, 24, 3, 24, 24, 11); e.addColorStop(0, 'rgba(97,17,20,0.7)'); e.addColorStop(1, 'rgba(97,17,20,0)');
    g.fillStyle = e; g.fillRect(0, 0, 48, 48);
    var h = g.createRadialGradient(24, 24, 0, 24, 24, 15); h.addColorStop(0, 'rgba(254,114,4,0.85)'); h.addColorStop(0.45, 'rgba(254,114,4,0.32)'); h.addColorStop(1, 'rgba(254,114,4,0)');
    g.globalCompositeOperation = 'lighter'; g.fillStyle = h; g.fillRect(0, 0, 48, 48);
    g.globalCompositeOperation = 'source-over';
    var k = g.createRadialGradient(24, 24, 0, 24, 24, 6.4); k.addColorStop(0, 'rgba(255,152,12,1)'); k.addColorStop(0.7, 'rgba(255,140,10,0.95)'); k.addColorStop(1, 'rgba(255,120,8,0)');
    g.fillStyle = k; g.fillRect(0, 0, 48, 48); put('spark', c);
    /* steam puffs: three curl variants, each a short spiral of overlapping soft blobs in desaturated warm grey (never white, never blue) */
    for (var v = 0; v < 3; v++) {
      c = mkCanvas(128, 128); g = c.getContext('2d');
      for (var i = 0; i < 7; i++) {
        var a = i * 0.95 + v * 1.9, rad = 6 + i * 6.2, bx = 64 + Math.cos(a) * rad * 0.85, by = 64 + Math.sin(a) * rad * 0.7, br = 34 - i * 2.6;
        var pg = g.createRadialGradient(bx, by, 0, bx, by, br);
        pg.addColorStop(0, 'rgba(178,128,118,0.62)'); pg.addColorStop(0.55, 'rgba(160,112,106,0.30)'); pg.addColorStop(1, 'rgba(150,104,100,0)');
        g.fillStyle = pg; g.fillRect(0, 0, 128, 128);
      }
      put('puff' + v, c);
    }
    fin = true;
    if (lost) { failed(lost); return; }
    if (todo === 0) done();
  }

  /* ─────────────────────────── the scale-dependent caches (one per zone; lazy; evicted on layout change or when the zone is far) ─────────────────────────── */
  function cacheKey() { return Math.round(view.baseW * 4) + 'x' + Math.round(view.baseH * 4); }

  function evictZone(Z, quiet) {
    var cache = Z.cache; if (!cache) return;
    Object.keys(cache.pools).forEach(function (id) {
      dropSurface(Z.id + ':S:' + id); dropSurface(Z.id + ':T:' + id); dropSurface(Z.id + ':halo:' + id); dropSurface(Z.id + ':out:' + id);
      var h = cache.pools[id].halo; if (h) { h.cv = null; if (h.bm && h.bm.close) h.bm.close(); }
      if (cache.pools[id].bmOut && cache.pools[id].bmOut.close) cache.pools[id].bmOut.close();
    });
    Object.keys(cache.groups || {}).forEach(function (k) { dropGroup(Z, cache.groups[k]); });
    (cache.steams || []).forEach(function (g) { dropGroup(Z, g); });
    Z.cache = null; if (!quiet) S.evictions++;
  }

  function buildCache(Z) {
    var t0 = nowMs();
    evictZone(Z);
    var cs = view.baseW / PLATE_W, cache = { key: cacheKey(), cs: cs, pools: {}, builtAt: nowMs(), groups: {}, steams: [] };
    Z.cache = cache;
    Object.keys(Z.pools).forEach(function (id) {
      var P = Z.pools[id], W = Math.max(1, Math.ceil(P.nw * cs)), H = Math.max(1, Math.ceil(P.nh * cs));
      var sc = mkCanvas(W, H), g = sc.getContext('2d');
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(P.native, 0, 0, P.nw, P.nh, 0, 0, W, H);
      /* the flow mask: inner ramp, placed where the mask sits inside the native region */
      g.globalCompositeOperation = 'destination-in';
      g.drawImage(P.innerCanvas, 0, 0, P.mk.w, P.mk.h, (P.mk.ox - P.rx) * W / P.nw, (P.mk.oy - P.ry) * H / P.nh, P.mk.w * W / P.nw, P.mk.h * H / P.nh);
      /* destination-in clears everything outside the mask rect too (it composites with transparent there): intended */
      var tc = mkCanvas(W, H), tg = tc.getContext('2d');
      var stepY = Math.max(STRIP_MIN_PX, Math.ceil(H / STRIP_MAX_N)), stepX = Math.max(STRIP_MIN_PX, Math.ceil(W / STRIP_MAX_N));
      cache.pools[id] = { S: sc, T: tc, tg: tg, W: W, H: H, stepY: stepY, stepX: stepX, halo: null, bmOut: null, tq: NaN, updates: 0, canTransfer: typeof tc.transferToImageBitmap === 'function' };
      addSurface(Z.id + ':S:' + id, 'pool-surface', W, H); addSurface(Z.id + ':T:' + id, 'pool-scratch', W, H); addSurface(Z.id + ':out:' + id, 'pool-output', W, H);
      buildHalo(Z, P, cache.pools[id], cs, id);
    });
    /* group canvases: one per plant group and pass (members in depth order), one per vent for the steam window */
    var byKey = {};
    Z.layers.forEach(function (L) { if (L.kind === 'stem' || L.kind === 'cap') (byKey[L.group + ':' + L.passEff] = byKey[L.group + ':' + L.passEff] || []).push(L); });
    Object.keys(byKey).forEach(function (key) {
      var m = byKey[key], b = [1e9, 1e9, -1e9, -1e9];
      m.forEach(function (L) { b[0] = Math.min(b[0], L.x); b[1] = Math.min(b[1], L.y); b[2] = Math.max(b[2], L.x + L.w); b[3] = Math.max(b[3], L.y + L.h); });
      cache.groups[key] = newGroup(Z, key, 'plants', m[0].passEff, b, m, cs);
    });
    Z.vents.forEach(function (v) {
      var g = newGroup(Z, 'steam' + (Z.vents.length > 1 ? ':' + v.id : ''), 'steam', v.pass, [v.x - 58, v.y - STEAM_RISE - STEAM_R1 - 14, v.x + 82, v.y + 12], [], cs);
      g.vent = v; cache.steams.push(g);
      if (v.laneAlpha < 1) g.laneQuads = laneQuadsIn([g.x0, g.y0, g.x1, g.y1]);      /* minor 5: the lane cells under this plume, in plate px (laneAlpha 1 = none, zone 1) */
    });
    S.cacheBuilds++; S.cacheKey = cache.key;
    S.buildMs.push({ what: 'cache ' + Z.id + ' ' + cache.key, ms: nowMs() - t0 });
  }

  /* is the zone's box (grown by `margin` plate px) on the canvas? */
  function zoneNear(Z, cw, ch, margin) {
    var b = Z.box, s = view.scale, P = ZONE_CANVAS_PAD_PX;      /* B2: the plate-px margin (reach) and the canvas-px pad (stroke, anti-alias) in their own units */
    return !(view.x + (b[0] - margin) * s - P > cw || view.y + (b[1] - margin) * s - P > ch || view.x + (b[2] + margin) * s + P < 0 || view.y + (b[3] + margin) * s + P < 0);
  }
  /* once per frame: a layout change releases every cache; then each ready zone builds its cache when it is near and releases it when it is far. Fills `active` (the zones that hold a cache) in place.
   * M1d minor 2: one reused array and a plain loop, so nothing is allocated per frame. */
  function manageZones(cw, ch) {
    var key = cacheKey();
    active.length = 0;
    for (var zi = 0; zi < S.zones.length; zi++) {
      var Z = S.zones[zi];
      if (!Z.ready) continue;
      if (Z.cache && Z.cache.key !== key) evictZone(Z);
      if (Z.cache && !zoneNear(Z, cw, ch, Z.keepMargin)) evictZone(Z);
      if (!Z.cache && zoneNear(Z, cw, ch, Z.buildMargin)) buildCache(Z);
      if (Z.cache) active.push(Z);
    }
  }

  /* the base warmth: the pool mask blurred twice (near + far, plate sigmas 9 / 34), the pool itself punched out so lava is never lit, tinted, one bitmap */
  function buildHalo(Z, P, pc, cs, id) {
    var res = Math.max(0.18, cs * 0.5), padPx = HALO_PAD;
    var wP = P.mk.w + 2 * padPx, hP = P.mk.h + 2 * padPx, W = Math.max(2, Math.ceil(wP * res)), H = Math.max(2, Math.ceil(hP * res));
    var m = mkCanvas(W, H), mg = m.getContext('2d');
    mg.imageSmoothingEnabled = true; mg.imageSmoothingQuality = 'high';
    mg.drawImage(P.full, 0, 0, P.mk.w, P.mk.h, padPx * res, padPx * res, P.mk.w * res, P.mk.h * res);
    var out = mkCanvas(W, H), og = out.getContext('2d');
    var hasFilter = ('filter' in og);
    og.globalCompositeOperation = 'lighter';
    var layer = function (sigma, a) {
      og.globalAlpha = a;
      if (hasFilter) { og.filter = 'blur(' + (sigma * res).toFixed(2) + 'px)'; og.drawImage(m, 0, 0); og.filter = 'none'; }
      else { og.drawImage(m, 0, 0); }
    };
    layer(HALO_SIGMA_NEAR, HALO_MIX_NEAR); layer(HALO_SIGMA_FAR, 1 - HALO_MIX_NEAR);
    og.globalAlpha = 1;
    og.globalCompositeOperation = 'destination-out';
    og.drawImage(m, 0, 0);                                   /* punch the pool itself out: warmth goes on the stone, never on the lava */
    og.globalCompositeOperation = 'source-in';
    og.fillStyle = 'rgb(' + HALO_RGB + ')'; og.fillRect(0, 0, W, H);
    pc.halo = { bm: null, cv: out, W: W, H: H, res: res, pad: padPx };      /* F1: `cv` is drawn until the bitmap lands, so the first env paint already has the warmth (no blink-in one paint later) */
    addSurface(Z.id + ':halo:' + id, 'halo', W, H);
    bmpOf(out, function (bm) { if (Z.cache && Z.cache.pools[id] === pc) { pc.halo.bm = bm; pc.halo.cv = null; } else bm.close(); });
  }

  /* ─────────────────────────────────── per-frame helpers ─────────────────────────────────── */
  /* a travelling wave in one coordinate: two voices so the period never reads */
  function wave(coord, t, amp, lam, per, ph, dir) {
    var a = TAU * (coord / lam * dir - t / per) + ph;
    var b = TAU * (coord / (lam * 0.53) * dir - t / (per * 0.57)) + ph * 1.7;
    return amp * (0.66 * Math.sin(a) + 0.34 * Math.sin(b));
  }

  function eventAt(c, t) {
    /* the start of event i is its nominal start (arithmetic in i) moved by at most jitter + shiftMax, and period - 2 x (jitter + shiftMax) >= the longest run: event i0 or i0 + 1 is the only candidate; i0 - 1 is kept as in v6 */
    var i0 = Math.floor((t - c.firstMs) / c.periodMs);
    for (var i = i0 + 1; i >= i0 - 1; i--) {
      if (i < 0) continue;
      var sig = c.sigs[i % c.sigs.length], start = plannedStart(c, i);
      if (start === null) continue;                          /* the planner skipped this eruption (no free slot) */
      var tb = start + sig.swell + EV_TENSION_MS;
      var total = sigTotal(sig);
      var u = t - start;
      if (u >= 0 && u <= total) return { i: i, sig: sig, start: start, u: u, tb: tb, ub: t - tb, cfg: c };
    }
    return null;
  }

  function sparkOf(ev, j) {
    var sig = ev.sig, i = ev.i, n = sig.n, cf = ev.cfg;
    /* the n sparks of an event share one lateral WINDOW (centre = the signature's lean at its height, width grows with the count) shifted to lie inside the lane-safe reach, and take distinct slots of it in a
     * hash-shuffled order: no two on the same x and no monotone launch order, so they read as a burst, not as a row of beads (a clamp on each spark did pile several onto the limit) */
    var W = Math.min(cf.dxMax - cf.dxMin - 4, 22 + 8 * (n - 1)), c = 85 * Math.tan(sig.lean * Math.PI / 180);
    c = Math.max(cf.dxMin + W / 2, Math.min(cf.dxMax - W / 2, c));
    var slots = [], q, k;
    for (q = 0; q < n; q++) slots.push(q);
    for (q = n - 1; q > 0; q--) { k = Math.floor(hash01(i * 31 + q, 41) * (q + 1)); var tmp = slots[q]; slots[q] = slots[k]; slots[k] = tmp; }
    /* the apex heights are spread over their own band, in another hash-shuffled order than the lateral slots, so the sparks do not line up in a row at the top either: every rise lies in
     * SPARK_RISE_MIN..SPARK_RISE_MAX (77..93 plate px = 37-51 desktop px at both scales) */
    var hs = [];
    for (q = 0; q < n; q++) hs.push(q);
    for (q = n - 1; q > 0; q--) { k = Math.floor(hash01(i * 37 + q, 43) * (q + 1)); var tmp2 = hs[q]; hs[q] = hs[k]; hs[k] = tmp2; }
    var slot = slots[j], u = n > 1 ? hs[j] / (n - 1) : 0.5, H = cf.riseMin + (cf.riseMax - cf.riseMin) * (0.01 + 0.98 * u);   /* evenly spaced apex heights (>= 3.2 plate px apart for 6 sparks), shuffled */
    var dx = c + (n > 1 ? (slot / (n - 1) - 0.5) * W : 0) + (hash01(i * 17 + j, 3) - 0.5) * 4;
    dx = Math.max(cf.dxMin, Math.min(cf.dxMax, dx));
    return { sz: SPARK_SZ_MIN + SPARK_SZ_VAR * hash01(i * 23 + j, 47), a: Math.atan2(dx, H) * 180 / Math.PI, H: H, dx: dx, life: SPARK_LIFE_MIN + SPARK_LIFE_VAR * hash01(i * 7 + j, 11), k: SPARK_DRAG_MIN + (SPARK_DRAG_MAX - SPARK_DRAG_MIN) * hash01(i * 5 + j, 53), hold: 0.1 + 0.3 * hash01(i * 3 + j, 59), launch: j * sig.stag * SPARK_STAG_MUL + 150 * hash01(i * 19 + j, 61), wob: hash01(i * 3 + j, 19) * TAU };
  }
  function sparkPos(sp, tau) {          /* tau ms after launch -> plate offset from the dome top, envelope 0..1 */
    var k = sp.k, q = (1 - Math.exp(-k * Math.min(tau, sp.life) / 1000)) / (1 - Math.exp(-k * sp.life / 1000));
    var v = tau / sp.life, env = v < 0 || v >= 1 ? 0 : (v < sp.hold ? 1 : Math.pow(1 - (v - sp.hold) / (1 - sp.hold), 2));
    return { x: sp.dx * q + SPARK_WOB_AMP * Math.sin(tau / 190 + sp.wob) * q, y: -sp.H * q, env: env, v: v };
  }

  /* ─────────────────────────────────── drawing ─────────────────────────────────── */
  var fr = { t: 0, mt: 0, tw: 1, amp: 1, lt: 0, lw: 1 };      /* the frame's shared facts, computed once in drawBack: t = env clock (transients), mt = motion phase (continuous effects), tw = transient weight,
                                                                       amp = load amplitude (quantised), lt / lw = lantern phase / breath weight; the running events are per zone (Z.evs) */
  var TW = 1;                                      /* = fr.tw while a frame is drawn: every transient draw multiplies its alpha by it */
  var MA = 1;                                      /* = fr.amp while a frame is drawn: every continuous POSE (not light that is constant, not SN1's baked frames, not the steam) multiplies its amplitude by it */

  function frameFacts(tNow) {
    if (!lanAligned) { lanOff = (+tNow || 0) - lc; lanAligned = true; }      /* the first env paint: the lanterns continue from the phase HEAD's board just drew them at */
    if (!lanternGuardDone) lanternGuard();      /* retried while the board was reduced at load (see lanternGuard) */
    fr.t = now(); fr.mt = mt; fr.tw = TW = twAt(fr.t); fr.amp = MA = ampNow();
    fr.lt = (((lanOff + lc) % 2600) + 2600) % 2600; fr.lw = smooth(lwT / RAMP_MS);
  }
  /* the events of a zone running at the env clock clk (weight w), into `out`: [{cfg, ev}]. M1d minor 2: a frame passes Z.evs, which is reused, and each event's entry is its own reused wrapper (c.run, made
   * in parseEvent), so a frame allocates nothing beyond what v6 did (eventAt's result). Any other `out` (the poses() diagnostic) gets fresh wrappers and leaves the frame's Z.evs alone. */
  function zoneEvs(Z, clk, w, out) {
    var reuse = out === Z.evs;
    out.length = 0;
    if (!opt.events || !(w > 0)) return out;
    for (var i = 0; i < Z.events.length; i++) {
      var ev = eventAt(Z.events[i], clk);
      if (ev && blocked(ev.start)) ev = null;                  /* none starts while reduced motion is on; one that was faded out is not brought back mid-flight */
      if (ev) { var run = reuse ? Z.events[i].run : { cfg: Z.events[i], ev: null }; run.ev = ev; out.push(run); }
    }
    return out;
  }

  /* plate px -> destination px. Normally the board's view; while a group canvas is being rendered (below) the mapping is that canvas's own, then mapView() restores it. */
  var mOx = 0, mOy = 0, mS = 1;
  function mapView() { mOx = view.x; mOy = view.y; mS = view.scale; }
  function X(px) { return mOx + px * mS; }
  function Y(py) { return mOy + py * mS; }

  /* the quantised clock of a cached raster: floor((t + phase) / step) * step - phase. Each cache gets its own phase so the 30 Hz updates of the two pools, the plant groups and the steam land on
   * DIFFERENT frames instead of piling into one (the first A/B showed the P95 frame carrying all of them). Still a pure function of t. */
  function qclock(t, step, phase) { return Math.floor((t + phase) / step) * step - phase; }

  /* THE FLOW IS RENDERED AT 30 Hz AND BLITTED EVERY FRAME. The motion is slow (peak ~2 plate px/s), so a 33 ms step moves it by 0.07 px: invisible. What it buys is the draw count: the two strip passes are ~240
   * drawImage calls per pool, and a frame interval A/B (same page, old/new path alternating) showed the real per-frame cost of drawing them every frame was ~1.4 ms of frame time
   * although the JS callback only showed ~0.45 ms: the raster/commit of hundreds of small draws is not in the callback. Rendered per quantised clock tq = floor(t / FLOW_STEP_MS) * FLOW_STEP_MS, so a
   * pinned still is still a pure function of the pinned time (the cache only remembers which tq it holds). */
  function renderPoolFlow(Z, id, tq, amp) {
    var P = Z.pools[id], pc = Z.cache.pools[id], cs = Z.cache.cs, W = pc.W, H = pc.H, cfg = P.cfg, tg = pc.tg, S0 = pc.S, y, x, n = 0;
    tg.imageSmoothingEnabled = true; tg.imageSmoothingQuality = 'low';
    tg.clearRect(0, 0, W, H);
    var R = cfg.rows, C = cfg.cols;
    for (y = 0; y < H; y += pc.stepY) {            /* pass 1: rows. dest row strip y takes source rows displaced by dy, shifted by dx */
      var hh = Math.min(pc.stepY, H - y), Yp = P.ry + (y + hh * 0.5) / cs;
      var dy = wave(Yp, tq, R.ay * amp, R.lam, R.per, R.ph, R.dir) * cs;
      var dx = wave(Yp, tq, R.ax * amp, R.lamx, R.perx, R.phx, 1) * cs;
      tg.drawImage(S0, 0, y + dy, W, hh, -dx, y, W, hh); n++;
    }
    var mid = tg.canvas.transferToImageBitmap();      /* the rows pass as a bitmap; the canvas is blank again and takes the columns pass */
    tg.imageSmoothingEnabled = true; tg.imageSmoothingQuality = 'low';
    for (x = 0; x < W; x += pc.stepX) {            /* pass 2: columns (whole-pixel strips, so they tile with no seams) */
      var ww = Math.min(pc.stepX, W - x), Xp = P.rx + (x + ww * 0.5) / cs;
      var cdx = wave(Xp, tq, C.ax * amp, C.lam, C.per, C.ph, C.dir) * cs;
      var cdy = wave(Xp, tq, C.ay * amp, C.lamy, C.pery, C.phy, 1) * cs;
      tg.drawImage(mid, x + cdx, cdy, ww, H, x, 0, ww, H); n++;
    }
    mid.close();
    var out = tg.canvas.transferToImageBitmap();
    if (pc.bmOut) pc.bmOut.close();
    pc.bmOut = out; pc.tq = tq; pc.updates++; passLog.back.draws += n;
  }

  function drawPoolFlow(ctx, Z, id, t) {
    var P = Z.pools[id], pc = Z.cache.pools[id];
    if (!P || !pc || !pc.canTransfer) return;      /* no OffscreenCanvas.transferToImageBitmap: no flow, the plate shows (every other effect still works) */
    var cs = Z.cache.cs, k = view.scale / cs, W = pc.W, H = pc.H;
    var X0 = view.x + P.rx * view.scale, Y0 = view.y + P.ry * view.scale, cw = ctx.canvas.width, ch = ctx.canvas.height;
    if (X0 > cw || Y0 > ch || X0 + W * k < 0 || Y0 + H * k < 0) return;
    var tq = qclock(t, FLOW_STEP_MS, P.cfg.phaseMs || 0);
    if (MA <= 0) return;                                        /* load amplitude 0 (first frames of a fresh page, or a page that loaded reduced): the plate shows */
    if (pc.tq !== tq || pc.aq !== MA || pc.og !== optGen || !pc.bmOut) { renderPoolFlow(Z, id, tq, MA); pc.aq = MA; pc.og = optGen; }
    if (pc.bmOut) {
      /* LOAD only (verotty AC6, restored in t13r2): the pool bitmap is the plate's own pixels resampled, so even at a tiny amplitude it differs from the plate by a faint shift; it fades in with
       * the first FLOW_FADE_AMP of the load amplitude so the first live frames never step. After that MA stays 1 for the life of the page (un-reduce does not touch it). */
      var fa = sat(MA / FLOW_FADE_AMP); if (fa < 1) ctx.globalAlpha = fa;
      ctx.drawImage(pc.bmOut, X0, Y0, W * k, H * k); ctx.globalAlpha = 1; passLog.back.draws++;
    }
  }

  function drawHalo(ctx, Z, id) {
    var P = Z.pools[id], pc = Z.cache.pools[id];
    if (!pc || !pc.halo || !(pc.halo.bm || pc.halo.cv)) return;
    var h = pc.halo, s = view.scale;
    var px = P.mk.ox - h.pad, py = P.mk.oy - h.pad, w = P.mk.w + 2 * h.pad, hh = P.mk.h + 2 * h.pad;
    ctx.drawImage(h.bm || h.cv, X(px), Y(py), w * s, hh * s); passLog.back.draws++;
  }

  /* a lava dome (bubble / E1): dark stretched skin, orange body, rim highlight. r in plate px, a = alpha. */
  function drawDome(ctx, x, y, r, a) {
    var s = view.scale, cx = X(x), cy = Y(y), R = r * s;
    a *= TW;
    if (R < 0.6 || a <= 0) return;
    ctx.save();
    ctx.globalAlpha = 0.5 * a; ctx.fillStyle = 'rgb(122,15,16)';
    ctx.beginPath(); ctx.ellipse(cx, cy + R * 0.06, R * 1.2, R * 1.02, 0, 0, TAU); ctx.fill();
    var gr = ctx.createRadialGradient(cx - R * 0.28, cy - R * 0.34, R * 0.05, cx, cy, R);
    gr.addColorStop(0, 'rgb(255,152,12)'); gr.addColorStop(0.55, 'rgb(250,98,10)'); gr.addColorStop(1, 'rgb(200,28,4)');
    ctx.globalAlpha = 0.9 * a; ctx.fillStyle = gr;
    ctx.beginPath(); ctx.ellipse(cx, cy, R, R * 0.9, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.75 * a; ctx.strokeStyle = 'rgb(255,152,12)'; ctx.lineWidth = Math.max(1, R * 0.12);
    ctx.beginPath(); ctx.ellipse(cx, cy, R * 0.92, R * 0.82, 0, Math.PI * 1.08, Math.PI * 1.78); ctx.stroke();
    ctx.restore();
  }
  function drawRipple(ctx, x, y, r, a, w) {          /* the pop: an expanding hot ring */
    var s = view.scale; a *= TW; if (a <= 0) return;
    ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = 'rgb(255,140,20)'; ctx.lineWidth = Math.max(EV_RIPPLE_MIN_W_CPX, w * s);
    ctx.beginPath(); ctx.ellipse(X(x), Y(y), r * s, r * s * 0.82, 0, 0, TAU); ctx.stroke(); ctx.restore();
  }

  function drawBubbles(ctx, Z, id, t) {
    var cfg = Z.pools[id] && Z.pools[id].cfg; if (!cfg || TW <= 0) return;
    for (var b = 0; b < cfg.bubbles.length; b++) {
      var bb = cfg.bubbles[b], rel = t - bb.off; if (rel < 0) continue;
      var n = Math.floor(rel / cfg.bubblePeriod), u = rel - n * cfg.bubblePeriod;
      var bStart = bb.off + n * cfg.bubblePeriod;
      if (blocked(bStart)) continue;       /* none starts while reduced motion is on; one that was faded out is not brought back mid-flight */
      var jx = (hash01(n, b * 5 + 1) - 0.5) * 16, jy = (hash01(n, b * 5 + 2) - 0.5) * 12;
      var R = cfg.bubbleMaxR * (0.8 + 0.2 * hash01(n, b * 5 + 3));
      if (u < BUBBLE_SWELL_MS) { var e = smooth(u / BUBBLE_SWELL_MS); drawDome(ctx, bb.x + jx, bb.y + jy, lerp(1.2, R, e), 0.35 + 0.65 * e); }
      else if (u < BUBBLE_SWELL_MS + BUBBLE_POP_MS) {
        var v = (u - BUBBLE_SWELL_MS) / BUBBLE_POP_MS;
        drawRipple(ctx, bb.x + jx, bb.y + jy, R * (1 + 0.9 * v), 0.6 * (1 - v) * (1 - v), 1.6 * (1 - v) + 0.5);
      }
    }
  }

  function drawE1Back(ctx, e) {
    var ev = e.ev, c = e.cfg;
    var sig = ev.sig, u = ev.u, t1 = sig.swell, t2 = sig.swell + EV_TENSION_MS;
    if (u < t1) {
      var k = smooth(u / t1);
      drawDome(ctx, c.x, c.y, lerp(EV_DOME_R0, EV_DOME_R1, k), 0.35 + 0.65 * k);
    } else if (u < t2) {
      drawDome(ctx, c.x, c.y, EV_DOME_R1 + 0.7 * Math.sin((u - t1) * 0.13), 1);
    } else if (u < t2 + EV_SETTLE_MS) {
      var v = (u - t2) / EV_SETTLE_MS;
      if (u < t2 + EV_BURST_MS) drawRipple(ctx, c.x, c.y, lerp(EV_DOME_R1, EV_BURST_R, (u - t2) / EV_BURST_MS), 0.85 * (1 - (u - t2) / EV_BURST_MS) + 0.1, EV_BURST_W);
      else drawRipple(ctx, c.x, c.y, lerp(EV_BURST_R, EV_SETTLE_R, (u - t2 - EV_BURST_MS) / (EV_SETTLE_MS - EV_BURST_MS)), 0.35 * (1 - v) * (1 - v), EV_SETTLE_W);
      /* the crater: a dark ring that heals */
      var s = view.scale; ctx.save(); ctx.globalAlpha = TW * 0.42 * (1 - v) * (1 - v); ctx.strokeStyle = 'rgb(60,8,12)'; ctx.lineWidth = Math.max(1, EV_CRATER_W * s);
      ctx.beginPath(); ctx.ellipse(X(c.x), Y(c.y), EV_CRATER_RX * s, EV_CRATER_RY * s, 0, 0, TAU); ctx.stroke(); ctx.restore();
    }
  }

  function drawSparks(ctx, e) {
    var sp = S.sprites.spark; if (!e || !sp) return;
    var ev = e.ev, c = e.cfg, s = view.scale, domeTop = c.y - EV_DOME_R1 * 0.7;
    for (var j = 0; j < ev.sig.n; j++) {
      var k = sparkOf(ev, j), tau = ev.ub - k.launch;
      if (tau < 0) continue;
      var p = sparkPos(k, tau); if (p.env <= 0) continue;
      var r = SPARK_R * k.sz * (1 - 0.3 * p.v) * s * SPARK_SPRITE_HALF;         /* the sprite's half-size is 3.75 x its core radius (24 / 6.4), halo included */
      ctx.globalAlpha = p.env * TW;
      ctx.drawImage(sp, X(c.x + p.x) - r, Y(domeTop + p.y) - r, 2 * r, 2 * r);
    }
    ctx.globalAlpha = 1;
  }

  /* E1 warmth on S15 and the north bank: additive, local, tau 380 ms after the pop, zero on lanes (clipped out) */
  function drawFlash(ctx, e) {
    var g = S.sprites.glow; if (!e || !g || !e.cfg.flash) return;
    var ev = e.ev, fl = e.cfg.flash;
    var u = ev.u, sig = ev.sig, t2 = sig.swell + EV_TENSION_MS, env;
    if (u < t2) env = 0.22 * smooth(u / t2) * smooth(u / t2); else env = Math.exp(-(u - t2) / FLASH_TAU_MS);
    if (env < 0.01) return;
    var s = view.scale, spots = fl.spots;
    ctx.save();
    laneClip(ctx, fl);
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < spots.length; i++) {
      var sp = spots[i], r = sp[2] * s;
      ctx.globalAlpha = FLASH_ALPHA * env * sp[3] * TW;
      ctx.drawImage(g, X(sp[0]) - r, Y(sp[1]) - r * 0.8, 2 * r, 1.6 * r);
    }
    ctx.restore();
  }

  /* the complement of the lane cells near the event (laneRect = [col0, row0, col1, row1] of the manifest flash), as an even-odd clip: time-varying warmth must be zero on lanes (STYLE-REFERENCE 5) */
  var laneCellsBy = {};
  function laneClip(ctx, fl) {
    var lr = fl.laneRect, key = fl.laneKey, laneCells = laneCellsBy[key];
    if (!laneCells) {
      laneCells = laneCellsBy[key] = [];
      for (var r = lr[1]; r <= lr[3]; r++) for (var c = lr[0]; c <= lr[2]; c++) if (B.laneAt(c, r)) laneCells.push([c, r]);
    }
    ctx.beginPath(); ctx.rect(0, 0, ctx.canvas.width, ctx.canvas.height);
    for (var i = 0; i < laneCells.length; i++) {
      var q = laneCells[i], a = B.moveToCanvas(q[0], q[1]), b = B.moveToCanvas(q[0] + 1, q[1]), d = B.moveToCanvas(q[0] + 1, q[1] + 1), e = B.moveToCanvas(q[0], q[1] + 1);
      ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(d[0], d[1]); ctx.lineTo(e[0], e[1]); ctx.closePath();
    }
    ctx.clip('evenodd');
  }

  /* ── layers ── */
  function stonePose(L, t, evl, w) {            /* t = motion phase; evl = the running eruptions [{cfg, ev}] of the zone (the nudge of a stone an event reacts with is a transient, weight w) */
    if (w === undefined) w = 1;
    var h = hashId(L.id), per = num(L.motion.hz, 0) > 0 ? 1000 / L.motion.hz : 6700 + (((h >>> 3) % 1000) / 1000) * 5800, ph = (((h >>> 9) % 1000) / 1000) * TAU;
    var amp = num(L.motion.amp_px, 2) * STONE_AMP_GAIN, tilt = num(L.motion.tilt_deg, 4) * Math.PI / 180;
    var th = TAU * t / per + ph, thT = TAU * (t - STONE_LAG_MS) / (per * 1.31) + ph * 0.7;
    var dy = MA * amp * (Math.sin(th) + 0.18 * Math.sin(2 * th + 1)), rot = MA * tilt * Math.sin(thT);      /* x MA: grows from the plate's pose after load */
    var ring = (th / TAU) - Math.floor(th / TAU);
    for (var ei = 0; evl && ei < evl.length; ei++) {
      var ev = evl[ei].ev;
      if (evl[ei].cfg.reactsWith.indexOf(L.id) >= 0 && ev && ev.ub >= 0 && ev.ub < NUDGE_MS) {
        var q = w * Math.sin(Math.PI * ev.ub / NUDGE_MS) * (1 - 0.3 * ev.ub / NUDGE_MS);
        rot += NUDGE_TILT_DEG * Math.PI / 180 * q; dy += NUDGE_SINK_PX * q;
      }
    }
    return { dy: dy, rot: rot, ring: ring };
  }

  function drawStoneRing(ctx, L, pose, t) {
    /* the ring hangs off the VISIBLE body (opaque bbox): a flat ellipse at the stone's foot, a little wider than it; the stone covers its upper half,
     * so what shows is a dark contact shadow and a thin hot rim on the lava around the foot, and it rides the bob and the tilt */
    var s = view.scale, ob = L.rb || L.ob, bw = ob[2] - ob[0], bh = ob[3] - ob[1];      /* B2: the ring box (manifest ringBox, else the opaque box) */
    var fx = L.x + (ob[0] + ob[2]) * 0.5 + pose.rot * bh * 0.3, fy = L.y + ob[3] - bh * 0.2 + pose.dy * 0.35;
    var rx = bw * RING_RX * s, ry = Math.max(bh * 0.26, bw * 0.2) * RING_RY * s, cx = X(fx), cy = Y(fy);
    ctx.save();
    /* the core is a soft contact shadow: darkest under the stone's foot, gone by the ring's edge (a flat disc read as a dish under the stone) */
    var rg = ctx.createRadialGradient(cx, cy - ry * 0.2, rx * 0.15, cx, cy, rx);
    rg.addColorStop(0, 'rgba(42,12,36,0.62)'); rg.addColorStop(0.6, 'rgba(42,12,36,0.34)'); rg.addColorStop(1, 'rgba(42,12,36,0.06)');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = RING_RIM; ctx.lineWidth = Math.max(0.9, s * 1.3);
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.stroke();
    {          /* lava response: a thin hot ripple leaves the ring on each bob (phase = the stone's own motion phase, held with it) */
      var p = pose.ring; ctx.globalAlpha = MA * 0.34 * Math.pow(1 - p, 1.6);          /* x MA: fades in with the load amplitude, it does not start at a random phase */ ctx.strokeStyle = 'rgb(254,114,4)'; ctx.lineWidth = Math.max(0.8, s * 1.0);
      ctx.beginPath(); ctx.ellipse(cx, cy, rx * (1.05 + 0.55 * p), ry * (1.05 + 0.55 * p), 0, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }

  /* a BAKED FRAME SEQUENCE stone (SN1, Blender): frame index = floor(mt / period * count) mod count, drawn ALONE at its manifest x/y with no extra transform (the bob and the tilt are in the frames),
   * the ring frame of the SAME index under it. Exactly one stone pose is ever on screen: no frame-0 underlay, no inter-frame blend (a blend stacks two silhouettes), the stone is always opaque.
   * The wrap 23 -> 0 is the index arithmetic (mod count) and nothing else; whether the baked frames themselves close the loop is measured (BUILD-LOG). Reduced motion holds the index. */
  function sheetIndex(sh, t) { var P = sh.periodMs; return Math.floor((((t % P) + P) % P) / P * sh.count) % sh.count; }
  function drawSheetStone(ctx, L, t) {
    var sh = L.sheet, s = view.scale, i = sheetIndex(sh, t);
    if (sh.ring) ctx.drawImage(sh.ring.frames[i], X(sh.ring.x), Y(sh.ring.y), sh.ring.w * s, sh.ring.h * s);
    ctx.drawImage(sh.frames[i], X(L.x), Y(L.y), L.w * s, L.h * s);
    passLog.back.draws += sh.ring ? 2 : 1;
  }

  function drawStone(ctx, L, t, evl) {
    if (L.baked) { drawSheetStone(ctx, L, t); return; }
    var pose = stonePose(L, t, evl, TW), s = view.scale;
    drawStoneRing(ctx, L, pose, t);
    ctx.save();
    ctx.translate(X(L.pivot[0]), Y(L.pivot[1] + pose.dy)); ctx.rotate(pose.rot + AFFINE_EPS);
    ctx.drawImage(L.bm, (L.x - L.pivot[0]) * s, (L.y - L.pivot[1]) * s, L.w * s, L.h * s);
    ctx.restore(); passLog.back.draws += 3;
  }

  /* plants: stem = N slices, each shifted by tip * u^1.7 (a bend, not a stretch); cap = rigid, on the tip, a 2nd-order follower */
  function plantParams(L) {
    var h = hashId(L.id), slowSecond = num(L.gcfg.t2Mul, 1);
    /* the manifest's period_s is the design number (F-B 5 s, F-N1 7 s: "slower"); each stem sits +-20 % around it so the group does not sway as one */
    var T1 = L.motion.period_s ? L.motion.period_s * 1000 * (0.82 + (((h >>> 4) % 1000) / 1000) * 0.4) : (3600 + (((h >>> 4) % 1000) / 1000) * 1200) * num(L.gcfg.periodMul, 1);
    var T2 = 2000 * (0.9 + (((h >>> 14) % 1000) / 1000) * 0.3) * slowSecond;
    return { T1: T1, T2: T2, p1: (((h >>> 2) % 1000) / 1000) * TAU, p2: (((h >>> 12) % 1000) / 1000) * TAU, A: num(L.motion.amp_px, 3.5) * PLANT_AMP_GAIN * L.ampScale };
  }
  function tipOffset(pp, t) { return MA * pp.A * (0.72 * Math.sin(TAU * t / pp.T1 + pp.p1) + 0.28 * Math.sin(TAU * t / pp.T2 + pp.p2)); }       /* x MA: the load amplitude */
  function capResponse(pp, t) {            /* closed-form 2nd-order response to the two harmonics of the tip */
    var out = 0, hs = [[0.72, pp.T1, pp.p1], [0.28, pp.T2, pp.p2]];
    for (var i = 0; i < 2; i++) {
      var w = TAU / hs[i][1], r = w / CAP_WN, re = 1 - r * r, im = 2 * CAP_ZETA * r, mag = 1 / Math.sqrt(re * re + im * im), arg = Math.atan2(im, re);
      out += MA * pp.A * hs[i][0] * mag * Math.sin(w * t + hs[i][2] - arg);
    }
    return out;
  }

  function drawStem(ctx, L, t) {
    var s = mS, pp = plantParams(L);
    /* the root's contact shadow: a flat dark ellipse under the fixed root (STYLE-REFERENCE: plant roots 40 %); it never moves, the stem does */
    var rw = Math.max(8, (L.ob[2] - L.ob[0]) * 0.55);
    ctx.save(); ctx.globalAlpha = 0.4; ctx.fillStyle = 'rgb(42,12,36)';
    ctx.beginPath(); ctx.ellipse(X(L.pivot[0]), Y(L.pivot[1] + 1.5), rw * s, rw * 0.34 * s, 0, 0, TAU); ctx.fill(); ctx.restore();
    var tip = tipOffset(pp, t), rootY = L.pivot[1], topY = L.y, span = Math.max(1, rootY - topY);
    var N = PLANT_SLICES, sh = L.h / N;
    /* the bend is a continuous curve: the displacement is evaluated at the slice EDGES and each slice is drawn sheared between its top and bottom edge, so neighbouring slices share their edge
     * exactly (the piecewise-constant version kinked) */
    var dxAt = function (yy) { return tip * Math.pow(sat((rootY - yy) / span), 1.7); };
    for (var i = 0; i < N; i++) {
      var sy = i * sh, hh = Math.min((i === N - 1) ? L.h - sy : sh + 0.5, L.h - sy);
      var dxt = dxAt(L.y + sy), dxb = dxAt(L.y + sy + sh), kx = (dxb - dxt) / sh;
      ctx.save(); ctx.transform(s, 0, s * (kx + AFFINE_EPS), s, X(L.x + dxt), Y(L.y + sy));
      ctx.drawImage(L.bm, 0, sy, L.w, hh, 0, 0, L.w, hh); ctx.restore();
    }
    passLog.back.draws += N;
  }
  function drawCap(ctx, L, t, byId) {
    var s = mS, par = L.parent && byId[L.parent], tipX = 0, ang = 0;
    if (par) {
      var pp = plantParams(par), span = Math.max(1, par.pivot[1] - par.y), u = sat((par.pivot[1] - L.pivot[1]) / span);
      var tip = tipOffset(pp, t);
      tipX = tip * Math.pow(u, 1.7);                                   /* the cap sits on the stem at its own height, so it rides the bend there */
      /* it leans with the stem's tangent there (kept to 70 %), plus the follower's lag and overshoot against the tip */
      var lean = Math.atan(0.7 * tip * 1.7 * Math.pow(u, 0.7) / span);
      ang = Math.max(-0.26, Math.min(0.26, lean + (capResponse(pp, t) - tip) / Math.max(10, 0.8 * L.h)));
    }
    ctx.save(); ctx.translate(X(L.pivot[0] + tipX), Y(L.pivot[1])); ctx.rotate(ang + AFFINE_EPS);
    ctx.drawImage(L.bm, (L.x - L.pivot[0]) * s, (L.y - L.pivot[1]) * s, L.w * s, L.h * s); ctx.restore(); passLog.back.draws++;
  }
  function drawCapGlow(ctx, L, t) {          /* warm underside: alpha x (1 +- 0.70 x MA) at 0.05 Hz (cap glow breathe, +-4 L* measured), on the motion phase so it holds under reduced motion; the constant base alpha is the constant warmth */
    var g = S.sprites.glow; if (!g) return;
    var s = mS, r = (L.ob[2] - L.ob[0]) * num(L.gcfg.capGlowRadius, 0.95) * s, br = MA * CAP_GLOW_BREATHE * Math.sin(TAU * CAP_GLOW_HZ * t / 1000 + (hashId(L.id) & 255) * 0.0245);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = CAP_GLOW_ALPHA * num(L.gcfg.capGlowScale, 1) * (1 + br);
    ctx.drawImage(g, X(L.x + (L.ob[0] + L.ob[2]) * 0.5) - r, Y(L.y + L.ob[3] - (L.ob[3] - L.ob[1]) * 0.3) - r * 0.8, 2 * r, 1.6 * r); ctx.restore();
  }

  function drawLayers(ctx, Z, pass, t) {
    for (var i = 0; i < Z.layers.length; i++) {
      var L = Z.layers[i]; if (L.passEff !== pass) continue;
      if (L.kind === 'stone' ? !opt.stones : !opt.plants) continue;
      if (L.kind === 'stem' || L.kind === 'cap') continue;                         /* plants are drawn as one group canvas per group (drawPlantGroups) */
      if (L.kind === 'stone') drawStone(ctx, L, t, Z.evs);
      else { var s = view.scale; ctx.drawImage(L.bm, X(L.x), Y(L.y), L.w * s, L.h * s); passLog.back.draws++; }
    }
  }

  /* ── plants as GROUP CANVASES: each plant group (F-B, F-N1) is rastered into its own small canvases at 30 Hz (stems + caps + root shadows with source-over; the cap glows additively in a second one)
   * and blitted every frame: 2 draws per group instead of ~9 slices x stems + caps + glows + shadows. tq quantises the clock, so a pinned still is a pure function of the pinned time. ── */
  var GROUP_PAD = 30;
  var STEAM_LANE_PAD_PX = 1.5;         /* B2 run 2 (ST1 lane gate): the steam lane cut reaches this many GROUP-canvas px (= canvas px, the group canvas is at the drift-free view scale) past each lane
                                        * quad, so the quad's anti-aliased boundary pixels are cut in full too; measured: without it lane-ink edge px kept 5.6 L* (desktop) / 8.1 L* (phone) of steam */
  /* the lane cells whose quad meets a plate box, as plate-px quads [[x,y] x 4] (the same plate mapping as applyLaneCut) */
  function laneQuadsIn(box) {
    var out = [], toPlate = function (i, j) { var p = B.moveToCanvas(i, j); return [(p[0] - view.x) / view.scale, (p[1] - view.y) / view.scale]; };
    for (var r = 0; r < B.MOVE.rows; r++) for (var c = 0; c < B.MOVE.cols; c++) {
      if (!B.laneAt(c, r)) continue;
      var q = [toPlate(c, r), toPlate(c + 1, r), toPlate(c + 1, r + 1), toPlate(c, r + 1)];
      var x0 = Math.min(q[0][0], q[1][0], q[2][0], q[3][0]), x1 = Math.max(q[0][0], q[1][0], q[2][0], q[3][0]), y0 = Math.min(q[0][1], q[1][1], q[2][1], q[3][1]), y1 = Math.max(q[0][1], q[1][1], q[2][1], q[3][1]);
      if (x1 < box[0] || y1 < box[1] || x0 > box[2] || y0 > box[3]) continue;
      out.push(q);
    }
    return out;
  }
  function laneQuadPath(ctx, quads) { for (var i = 0; i < quads.length; i++) { var q = quads[i]; ctx.moveTo(X(q[0][0]), Y(q[0][1])); ctx.lineTo(X(q[1][0]), Y(q[1][1])); ctx.lineTo(X(q[2][0]), Y(q[2][1])); ctx.lineTo(X(q[3][0]), Y(q[3][1])); ctx.closePath(); } }

  function newGroup(Z, id, kind, pass, box, members, cs) {
    var x0 = box[0] - GROUP_PAD, y0 = box[1] - GROUP_PAD, x1 = box[2] + GROUP_PAD, y1 = box[3] + GROUP_PAD;
    var w = Math.max(1, Math.ceil((x1 - x0) * cs)), h = Math.max(1, Math.ceil((y1 - y0) * cs));
    var g = { id: id, kind: kind, pass: pass, phaseMs: (hashId(id) >>> 3) % 31, x0: x0, y0: y0, x1: x1, y1: y1, w: w, h: h, members: members, cv: mkCanvas(w, h), gcv: kind === 'plants' ? mkCanvas(w, h) : null, bm: null, gbm: null, tq: NaN, rm: null };
    g.cx = g.cv.getContext('2d'); if (g.gcv) g.gx = g.gcv.getContext('2d');
    addSurface(Z.id + ':group:' + id, 'group-canvas', w, h); addSurface(Z.id + ':group-out:' + id, 'group-output', w, h);
    if (g.gcv) { addSurface(Z.id + ':group-glow:' + id, 'group-canvas', w, h); addSurface(Z.id + ':group-glow-out:' + id, 'group-output', w, h); }
    return g;
  }
  function dropGroup(Z, g) {
    ['group:', 'group-out:', 'group-glow:', 'group-glow-out:', 'steam-cut:'].forEach(function (pre) { dropSurface(Z.id + ':' + pre + g.id); });
    g.cut = null;
    if (g.bm && g.bm.close) g.bm.close();
    if (g.gbm && g.gbm.close) g.gbm.close();
  }
  function renderPlantGroup(Z, g, tq) {
    var cs = Z.cache.cs;
    mOx = -g.x0 * cs; mOy = -g.y0 * cs; mS = cs;
    g.cx.imageSmoothingEnabled = true; g.cx.imageSmoothingQuality = 'high'; g.cx.clearRect(0, 0, g.w, g.h);
    g.gx.imageSmoothingEnabled = true; g.gx.imageSmoothingQuality = 'high'; g.gx.clearRect(0, 0, g.w, g.h);
    var n = 0;
    for (var i = 0; i < g.members.length; i++) {
      var L = g.members[i];
      if (L.kind === 'stem') { drawStem(g.cx, L, tq); n += PLANT_SLICES; }
      else if (L.kind === 'cap') { if (opt.capGlow) drawCapGlow(g.gx, L, tq); drawCap(g.cx, L, tq, Z.layerById); n += 2; }
    }
    mapView();
    if (g.bm) g.bm.close();
    if (g.gbm) g.gbm.close();
    g.bm = g.cv.transferToImageBitmap(); g.gbm = g.gcv.transferToImageBitmap();
    g.tq = tq; return n;
  }
  function drawPlantGroups(ctx, Z, pass, t, log, phase) {       /* phase 'glow' = the additive underglow, 'body' = stems + caps (source-over); the first call of a frame updates the group */
    if (!Z.cache || !opt.plants) return;
    var k = view.scale / Z.cache.cs, cw = ctx.canvas.width, ch = ctx.canvas.height;
    for (var key in Z.cache.groups) {
      var g = Z.cache.groups[key]; if (g.kind !== 'plants' || g.pass !== pass) continue;
      var tq = qclock(t, GROUP_STEP_MS, g.phaseMs);
      var x = view.x + g.x0 * view.scale, y = view.y + g.y0 * view.scale;
      if (x > cw || y > ch || x + g.w * k < 0 || y + g.h * k < 0) continue;
      if (g.tq !== tq || g.aq !== MA || g.og !== optGen || !g.bm) { log.draws += renderPlantGroup(Z, g, tq); g.aq = MA; g.og = optGen; }
      if (phase === 'glow') { var prevOp = ctx.globalCompositeOperation; if (prevOp !== 'lighter') ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(g.gbm, x, y, g.w * k, g.h * k); ctx.globalCompositeOperation = prevOp; }
      else ctx.drawImage(g.bm, x, y, g.w * k, g.h * k);
      log.draws++;
    }
  }

  /* ── steam ST2: puffs that rise, widen, curl and dissolve; stateless in t; in FRONT, unmasked, never over a lane (x stays in 2290..2410) ── */
  function renderSteam(cx, vent, tt) {
    var s = mS;
    cx.save();
    for (var k = 0; k < STEAM_N; k++) {
      var f = tt / STEAM_LIFE_MS + k / STEAM_N, c = Math.floor(f), u = f - c;
      var h1 = hash01(c * 11 + k, 31), h2 = hash01(c * 11 + k, 37), v = (c + k) % 3;
      var sway = Math.sin(TAU * (u * 1.15 + h1)) * (11 + 14 * h2) * (0.25 + 0.75 * u) + (h2 - 0.5) * 8;
      var px = vent.x + sway + 6 * Math.sin(TAU * tt / 17000 + k), py = vent.y - STEAM_RISE * Math.pow(u, 0.88);
      px = Math.max(vent.clampX[0], Math.min(vent.clampX[1], px));
      var r = lerp(STEAM_R0, STEAM_R1, Math.pow(u, 0.7)) * (0.9 + 0.2 * h1);
      var a = STEAM_ALPHA * smooth(u / 0.14) * Math.pow(1 - u, 1.35);
      if (a <= 0.004) continue;
      var sp = S.sprites['puff' + v]; if (!sp) continue;
      cx.globalAlpha = a;
      cx.save(); cx.translate(X(px), Y(py)); cx.rotate((v === 1 ? -1 : 1) * (0.5 + 1.4 * u) + h1 * 6);
      cx.drawImage(sp, -r * s, -r * s, 2 * r * s, 2 * r * s); cx.restore();
    }
    cx.restore();
  }

  /* the steam is rastered into its own small canvas at 20 Hz (one bitmap) and blitted every frame, unmasked, in the vent's pass (front by default); the vent's underlight is one additive blit */
  function drawSteams(ctx, Z, pass, t) {
    if (!S.spritesReady || !Z.cache) return;
    for (var i = 0; i < Z.cache.steams.length; i++) {
      var g = Z.cache.steams[i]; if (g.pass !== pass) continue;
      var vent = g.vent, cache = Z.cache, log = pass === 'front' ? passLog.front : pass === 'mid' ? passLog.mid : passLog.back;
      var k = view.scale / cache.cs, x = view.x + g.x0 * view.scale, y = view.y + g.y0 * view.scale;
      if (x > ctx.canvas.width || y > ctx.canvas.height || x + g.w * k < 0 || y + g.h * k < 0) continue;
      var tt = qclock(t + vent.phaseMs, STEAM_STEP_MS, 11);          /* t = the motion phase: the plume holds its arrangement under reduced motion */
      if (g.tq !== tt || g.og !== optGen || !g.bm) {
        g.og = optGen;
        mOx = -g.x0 * cache.cs; mOy = -g.y0 * cache.cs; mS = cache.cs;
        g.cx.imageSmoothingEnabled = true; g.cx.imageSmoothingQuality = 'high'; g.cx.clearRect(0, 0, g.w, g.h);
        renderSteam(g.cx, vent, tt);
        if (g.laneQuads && g.laneQuads.length) {
          if (!g.cut) {          /* B2 run 2: the dilated cut, built once per group (its quads are fixed for the cache's life): the quads filled + stroked (round joins) opaque into a mask */
            g.cut = mkCanvas(g.w, g.h); addSurface(Z.id + ':steam-cut:' + g.id, 'steam-cut', g.w, g.h); var cx2 = g.cut.getContext('2d');      /* B2 run 3 (F4): counted in the census */ cx2.fillStyle = '#000'; cx2.strokeStyle = '#000'; cx2.lineJoin = 'round'; cx2.lineWidth = 2 * STEAM_LANE_PAD_PX;
            cx2.beginPath(); laneQuadPath(cx2, g.laneQuads); cx2.fill(); cx2.stroke();
          }
          g.cx.save(); g.cx.globalCompositeOperation = 'destination-out'; g.cx.globalAlpha = 1 - vent.laneAlpha; g.cx.drawImage(g.cut, 0, 0); g.cx.restore();
        }   /* minor 5: alpha over lane cells x laneAlpha */
        mapView();
        if (g.bm) g.bm.close();
        g.bm = g.cv.transferToImageBitmap(); g.tq = tt; log.draws += STEAM_N;
      }
      ctx.drawImage(g.bm, x, y, g.w * k, g.h * k); log.draws++;
      var gl = S.sprites.glow;
      if (gl && !(g.laneQuads && g.laneQuads.length)) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = vent.glowAlpha; var rr = 26 * view.scale; ctx.drawImage(gl, X(vent.x) - rr, Y(vent.y) - rr, 2 * rr, 2 * rr); ctx.restore(); log.draws++; }
      else if (gl) {           /* minor 5: the underlight too: full off the lanes, x laneAlpha on them (two clipped draws) */
        var r2 = 26 * view.scale;
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, ctx.canvas.width, ctx.canvas.height); laneQuadPath(ctx, g.laneQuads); ctx.clip('evenodd');
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = vent.glowAlpha; ctx.drawImage(gl, X(vent.x) - r2, Y(vent.y) - r2, 2 * r2, 2 * r2); ctx.restore();
        if (vent.laneAlpha > 0) { ctx.save(); ctx.beginPath(); laneQuadPath(ctx, g.laneQuads); ctx.clip(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = vent.glowAlpha * vent.laneAlpha; ctx.drawImage(gl, X(vent.x) - r2, Y(vent.y) - r2, 2 * r2, 2 * r2); ctx.restore(); }
        log.draws += 2;
      }
    }
  }

  /* ── the old board's own ambience, kept OUTSIDE zone 1 so the rest of the board is what it was ──
   * The env path switches B's lava breath and lanterns off (they are drawn by B.draw's opts); outside zone 1 they are redrawn here with
   * the same formulas on the same constants. The lanterns run on their own held phase fr.lt (see 'the env clocks'): B.lanternAlpha is NOT called, because its
   * reduced-motion branch jumps every lantern to the mean in one frame (verotty t16: up to 12 levels over 5,747 px); here reduced motion HOLDS them (fix t13r2). */
  /* = boardxl.js lanternAlpha (boardxl.js:1106) without its reduced branch: LANTERN_BREATH_PERIOD_MS 2600, OVERTONE 1300, MIX 0.62, MIN 0.05, MAX 0.15, OVERTONE_PHASE_MUL 1.618034.
   * Equality with B.lanternAlpha (not reduced) is asserted by the t13r2 harness (lanterns.cjs). lw blends from the mean (HEAD's reduced picture) to the breath. */
  function lanternAlphaHeld(t, phase, lw) {
    var a = 0.5 - 0.5 * Math.cos((t / 2600 + phase) * 6.2832);
    var b = 0.5 - 0.5 * Math.cos((t / 1300 + phase * 1.618034) * 6.2832);
    var k = 0.62 * a + (1 - 0.62) * b;
    return LANTERN_MEAN + lw * (0.05 + (0.15 - 0.05) * k - LANTERN_MEAN);
  }
  var oldQuads = null, lanternSprites = null, lanternFor = '';
  function oldLavaBreath(ctx, tNow) {
    var LAVA = B.LAVA, MAP = B.MAP;
    if (!oldQuads) {
      oldQuads = [];
      for (var r = 0; r < LAVA.rows; r++) for (var c = 0; c < LAVA.cols; c++) {
        if (MAP.grid_rows[r].charAt(c) !== '0') continue;
        var ctr = B.unitToCanvas((c + 0.5) / LAVA.cols, (r + 0.5) / LAVA.rows), px = (ctr[0] - view.x) / view.scale, py = (ctr[1] - view.y) / view.scale;
        if (inZoneMask(px, py)) continue;           /* zone 1's pools breathe through the env's own flow and warmth, not a pulse */
        oldQuads.push([c, r]);
      }
    }
    var lu = function (cc, rr) { return B.unitToCanvas(cc / LAVA.cols, rr / LAVA.rows); };
    var k = 0.5 - 0.5 * Math.cos((tNow % 4200) / 4200 * 6.2832), a = 0.03 + (0.11 - 0.03) * k;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,110,40,' + a.toFixed(3) + ')'; ctx.beginPath();
    for (var i = 0; i < oldQuads.length; i++) {
      var q = oldQuads[i], p0 = lu(q[0], q[1]), p1 = lu(q[0] + 1, q[1]), p2 = lu(q[0] + 1, q[1] + 1), p3 = lu(q[0], q[1] + 1);
      ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.lineTo(p3[0], p3[1]); ctx.closePath();
    }
    ctx.fill(); ctx.restore();
  }
  function inZoneMask(px, py) {
    for (var zi = 0; zi < S.zones.length; zi++) {
      var Z = S.zones[zi]; if (!Z.ready) continue;
      for (var id in Z.pools) {
        var m = Z.pools[id].mk, x = Math.round(px - m.ox), y = Math.round(py - m.oy);
        if (x >= 0 && y >= 0 && x < m.w && y < m.h && m.a[y * m.w + x] >= 128) return true;
      }
    }
    return false;
  }
  function oldLanterns(ctx, t, lw) {
    var key = Math.round(view.baseW) + 'x' + Math.round(view.baseH);
    if (lanternFor !== key) {          /* sprites per half-pixel radius class at the drift-free scale; rebuilt only on a layout change */
      lanternFor = key;
      if (lanternSprites) lanternSprites.forEach(function (c) { if (c && c.bm && c.bm.close && !c.closed) { c.closed = true; c.bm.close(); } });
      lanternSprites = null;
      var sc = view.baseW / PLATE_W, list = [], made = {};
      B.LANTERNS.forEach(function (L, i) {
        var R = L.g * sc; if (R < 1) { list[i] = null; return; }
        var q = Math.round(R * 2) / 2, hit = made[q];
        if (!hit) {
          var rr = Math.ceil(q) + 1, cv = mkCanvas(2 * rr, 2 * rr), g2 = cv.getContext('2d'), g = g2.createRadialGradient(rr, rr, 0, rr, rr, q);
          g.addColorStop(0, 'rgba(255,110,40,1)'); g.addColorStop(0.22, 'rgba(255,110,40,0.58)'); g.addColorStop(0.55, 'rgba(255,110,40,0.14)'); g.addColorStop(1, 'rgba(255,110,40,0)');
          g2.fillStyle = g; g2.beginPath(); g2.arc(rr, rr, q, 0, 6.2832); g2.fill();
          hit = { bm: null, cv: cv, R: rr }; made[q] = hit; bmpOf(cv, function (bm) { hit.bm = bm; hit.cv = null; });      /* F1: `cv` is drawn until the bitmap lands */
        }
        list[i] = hit;
      });
      lanternSprites = list;
    }
    if (!lanternSprites) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var c, X = root.SwoobahXLPlay, k = X && X.__imp && X.__play().hunter ? 1 - X.__imp()[1] * 0.6 : 1;      /* r4c: warden dim = boardxl fx.dimLantern (xlplay WD_LANTERN 0.6) */
    for (var i = 0; i < B.LANTERNS.length; i++) {
      c = lanternSprites[i]; if (!c || !(c.bm || c.cv)) continue;
      var L = B.LANTERNS[i];
      ctx.globalAlpha = (S.lanternDrift ? B.lanternAlpha(t, L.p) : lanternAlphaHeld(t, L.p, lw)) * k;      /* S.lanternDrift: the copy of the formula no longer matches boardxl.js (lanternGuard said so); use the board's own */
      ctx.drawImage(c.bm || c.cv, view.x + L.x * view.scale - c.R, view.y + L.y * view.scale - c.R);
    }
    ctx.restore();
  }

  /* ─────────────────────────────────── the three passes ─────────────────────────────────── */
  /* M1d minor 2: every step is a plain loop over `active` (no closure per step per frame). Each step still runs over all the zones before the next step starts, in the same order as v7c. */
  function drawBack(ctx, cw, ch, tNow) {
    if (!S.ready || !B.ready()) return;
    var t0 = nowMs(); passLog.back.draws = 0;
    frameFacts(tNow);
    manageZones(cw, ch);
    var zi, Z, id, ei, n = active.length;
    for (zi = 0; zi < n; zi++) zoneEvs(active[zi], fr.t, fr.tw, active[zi].evs);
    mapView();
    ctx.save();
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    /* The order keeps the blend modes in as few runs as it can (every switch between 'lighter' and 'source-over' is a state change on the GPU, and the frame-interval A/B said they add up):
     *   source-over: clean patches, the lava flow
     *   lighter:     the board's own lava breath (outside the zones), the base warmth, the event warmth, the plants' underglow
     *   source-over: bubbles + the event domes, plants, S15 / SN1 with their rings
     *   lighter:     the board's own lanterns (over the plants, as HEAD's lanterns were over the baked mushrooms)
     * then B.drawBoardMarks. Each step runs over all the zones that hold a cache before the next step starts. */
    /* 1. clean patches: the plate with the cut-out holes, the baked plume and the lane smudge repaired */
    if (opt.patches) for (zi = 0; zi < n; zi++) {
      Z = active[zi]; var su = Z.staticUnder;
      if (su && su.bm) { ctx.drawImage(su.bm, X(su.x), Y(su.y), su.w * view.scale, su.h * view.scale); passLog.back.draws++; }
      else for (var i = 0; i < Z.patches.length; i++) { var p = Z.patches[i]; ctx.drawImage(p.bm, X(p.x), Y(p.y), p.w * view.scale, p.h * view.scale); passLog.back.draws++; }
    }
    /* 2. lava flow, per pool (a bitmap rastered at 30 Hz, one blit each) */
    if (opt.flow) for (zi = 0; zi < n; zi++) { Z = active[zi]; for (id in Z.pools) drawPoolFlow(ctx, Z, id, fr.mt); }
    /* 3. all the additive light in one run */
    ctx.globalCompositeOperation = 'lighter';
    if (opt.oldAmbience) oldLavaBreath(ctx, tNow || 0);
    ctx.globalAlpha = HALO_ALPHA;
    if (opt.halo) for (zi = 0; zi < n; zi++) { Z = active[zi]; for (id in Z.pools) drawHalo(ctx, Z, id); }
    ctx.globalAlpha = 1;
    if (opt.flash) for (zi = 0; zi < n; zi++) { Z = active[zi]; for (ei = 0; ei < Z.evs.length; ei++) drawFlash(ctx, Z.evs[ei]); }
    for (zi = 0; zi < n; zi++) drawPlantGroups(ctx, active[zi], 'back', fr.mt, passLog.back, 'glow');
    ctx.globalCompositeOperation = 'source-over';
    /* 4. bubbles, the event domes */
    if (opt.bubbles) for (zi = 0; zi < n; zi++) { Z = active[zi]; for (id in Z.pools) drawBubbles(ctx, Z, id, fr.t); }
    for (zi = 0; zi < n; zi++) { Z = active[zi]; for (ei = 0; ei < Z.evs.length; ei++) drawE1Back(ctx, Z.evs[ei]); }
    /* 5. plants (group canvases), then the moving stones (S15, SN1) with their rings and anything else flagged "back" */
    for (zi = 0; zi < n; zi++) drawPlantGroups(ctx, active[zi], 'back', fr.mt, passLog.back, 'body');
    for (zi = 0; zi < n; zi++) drawLayers(ctx, active[zi], 'back', fr.mt);
    if (opt.steam) for (zi = 0; zi < n; zi++) drawSteams(ctx, active[zi], 'back', fr.mt);
    /* 6. the board's own lanterns */
    if (opt.oldAmbience) oldLanterns(ctx, fr.lt, fr.lw);
    paintedBmSeq = bmSeq;
    ctx.restore();
    logPass(passLog.back, nowMs() - t0);
  }

  function drawMid(ctx) {
    if (!S.ready || !B.ready()) return;
    var t0 = nowMs(); passLog.mid.draws = 0;
    mapView();
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    for (var zi = 0; zi < active.length; zi++) {
      var Z = active[zi];
      drawPlantGroups(ctx, Z, 'mid', fr.mt, passLog.mid, 'glow'); drawPlantGroups(ctx, Z, 'mid', fr.mt, passLog.mid, 'body');
      drawLayers(ctx, Z, 'mid', fr.mt);
      if (opt.steam) drawSteams(ctx, Z, 'mid', fr.mt);
    }
    ctx.restore();
    logPass(passLog.mid, nowMs() - t0);
  }

  function drawFront(ctx) {
    if (!S.ready || !B.ready()) return;
    var t0 = nowMs(); passLog.front.draws = 0;
    mapView();
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    var zi, Z, ei;
    for (zi = 0; zi < active.length; zi++) {
      Z = active[zi];
      drawPlantGroups(ctx, Z, 'front', fr.mt, passLog.front, 'glow'); drawPlantGroups(ctx, Z, 'front', fr.mt, passLog.front, 'body');
      drawLayers(ctx, Z, 'front', fr.mt);
      if (opt.steam) drawSteams(ctx, Z, 'front', fr.mt);
    }
    for (zi = 0; zi < active.length; zi++) { Z = active[zi]; for (ei = 0; ei < Z.evs.length; ei++) drawSparks(ctx, Z.evs[ei]); }          /* last, over everything: sparks are never clipped by a mask */
    ctx.restore();
    logPass(passLog.front, nowMs() - t0);
  }

  /* ─────────────────────────────────── census + diagnostics ─────────────────────────────────── */
  function readyZones() { return S.zones.filter(function (Z) { return Z.ready; }); }
  function zoneOf(zid) { return zid ? S.zoneById[zid] : readyZones()[0]; }
  function findLayer(id) { for (var i = 0; i < S.zones.length; i++) { var L = S.zones[i].layerById[id]; if (L) return L; } return null; }
  function census() {
    var total = 0, byKind = {}, ids = Object.keys(surfaces), list = [];
    ids.forEach(function (id) { var s = surfaces[id]; total += s.bytes; byKind[s.kind] = (byKind[s.kind] || 0) + s.bytes; list.push({ id: id, kind: s.kind, w: s.w, h: s.h, bytes: s.bytes }); });
    var layers = [], pools = [];
    S.zones.forEach(function (Z) {
      Z.layers.forEach(function (l) { layers.push({ id: l.id, kind: l.kind, group: l.group, pass: l.pass, depthRow: l.depthRow, zone: Z.id }); });
      Object.keys(Z.pools).forEach(function (id) { pools.push(id); });
    });
    return {
      what: 'ENV census: decoded bytes of the env module only (w*h*4; masks w*h). Kept apart from the s41 character cache; nothing here feeds s41DispLateBytes / observedBytes.',
      ready: S.ready, failed: S.failed, settled: S.settled, settleMs: S.settleMs ? Math.round(S.settleMs) : null, inflight: S.reqs.length + S.zones.reduce(function (n, Z) { return n + (Z.inflight ? Z.inflight.length : 0); }, 0), temporary: false, notes: S.notes.slice(),
      loadMs: Math.round(S.loadMs * 10) / 10, buildMs: S.buildMs.map(function (b) { return { what: b.what, ms: Math.round(b.ms * 10) / 10 }; }),
      cacheKey: S.cacheKey, cacheBuilds: S.cacheBuilds, evictions: S.evictions,
      totalBytes: total, totalMiB: Math.round(total / 1048576 * 1000) / 1000,
      byKindMiB: Object.keys(byKind).reduce(function (o, k) { o[k] = Math.round(byKind[k] / 1048576 * 1000) / 1000; return o; }, {}),
      surfaces: list,
      drawMs: { back: statsOf(passLog.back), mid: statsOf(passLog.mid), front: statsOf(passLog.front) },
      clock: { now: now(), mt: mt, tw: twAt(now()), amp: ampNow(), lt: (((lanOff + lc) % 2600) + 2600) % 2600, lw: smooth(lwT / RAMP_MS), blocks: blocks.length, pinned: pinnedAt, reduced: reduced, transientMaxMs: isFinite(transientMaxMs) ? transientMaxMs : null },
      lantern: { mean: LANTERN_MEAN, guard: S.lanternGuard, drift: S.lanternDrift },
      planner: S.planner,
      zones: S.zones.map(function (Z) {
        return { id: Z.id, idx: Z.idx, ready: Z.ready, failed: Z.failed, box: Z.box, cacheBuilt: !!Z.cache, cacheKey: Z.cache ? Z.cache.key : null, layers: Z.layers.length, pools: Object.keys(Z.pools),
          events: Z.events.map(function (e) { return { id: e.id, firstMs: e.firstMs, periodMs: e.periodMs, maxTotal: e.maxTotal }; }), vents: Z.vents.map(function (v) { return v.id; }),
          transientMax: Z.ready ? zoneTransientMax(Z) : null, loadMs: Z.loadMs ? Math.round(Z.loadMs * 10) / 10 : null, joinMs: Z.joinMs === null || Z.joinMs === undefined ? null : Math.round(Z.joinMs),
          finished: !!Z.finished, inflight: Z.inflight ? Z.inflight.length : 0, wd: Z.wd ? { progress: Z.wd.n, idleTicks: Z.wd.idle, maxGapMs: Math.round(Z.wd.gap), done: Z.wd.done } : null,
          reachPx: Z.reach === undefined ? null : Math.round(Z.reach * 10) / 10, buildMarginPx: Z.buildMargin || null, keepMarginPx: Z.keepMargin || null,
          planner: Z.events.map(function (e) { return { id: e.id, salt: e.salt, shiftMax: e.shiftMax, prior: (e.prior || []).length }; }), laneAlpha: Z.vents.map(function (v) { return v.laneAlpha; }) };
      }),
      layers: layers,
      pools: pools
    };
  }
  function resetLogs() { ['back', 'mid', 'front'].forEach(function (k) { passLog[k] = mkLog(); }); }

  /* the sparks' projected paths in plate px for the current event signature table, for a trajectory check (see engine/tools); zone / event 0 unless asked */
  function sparkPaths(i, zid) {
    var Z = zoneOf(zid), c = Z && Z.events[0]; if (!c) return [];
    var sig = c.sigs[i % c.sigs.length], ev = { i: i, sig: sig, cfg: c }, out = [];
    for (var j = 0; j < sig.n; j++) {
      var k = sparkOf(ev, j), pts = [];
      for (var tau = 0; tau <= k.life; tau += 25) { var p = sparkPos(k, tau); pts.push([c.x + p.x, c.y - EV_DOME_R1 * 0.7 + p.y, p.env]); }
      out.push({ launch: k.launch, life: k.life, pts: pts });
    }
    return out;
  }
  /* which lane cells does each layer's visible body overlap, and is the actor on that cell farther (row < depthRow: the object belongs over it) or nearer? */
  function overlapReport() {
    var all = []; S.zones.forEach(function (Z) { Z.layers.forEach(function (L) { all.push(L); }); });
    return all.map(function (L) {
      var seen = {}, cells = [];
      for (var y = L.y + L.ob[1]; y <= L.y + L.ob[3]; y += 3) for (var x = L.x + L.ob[0]; x <= L.x + L.ob[2]; x += 3) {
        var c = B.screenToCell(view.x + x * view.scale, view.y + y * view.scale), k = c[0] + ',' + c[1];
        if (!seen[k] && B.laneAt(c[0], c[1])) { seen[k] = 1; cells.push(c); }
      }
      var over = cells.filter(function (c) { return c[1] < L.depthRow; }).length, under = cells.length - over;
      return { id: L.id, pass: L.pass, depthRow: L.depthRow, laneCellsTouched: cells.length, cellsWhereObjectIsInFrontOfActor: over, cellsWhereActorIsInFront: under, cells: cells.slice(0, 12) };
    });
  }
  /* diagnostic: every stem's tip offset and every cap's angle (deg) at a clock value, and every stone's pose, so a harness can pick the extreme poses */
  /* poses(t, clk, zid): what drawBack would draw for the motion phase t (default: the current mt) and the env clock clk (default: t if t is given, else the current clock), at the CURRENT load amplitude, for the zone zid (default: the first
   * ready zone); the S15 eruption nudge follows the same rules as a frame (events on, not blocked, times the transient weight). Fix t13r2 (second-opinion minor 6): it mixed the two clocks and ignored them. */
  function poses(t, clk, zid) {
    var mtv = t === undefined ? mt : +t, ct = clk !== undefined ? +clk : (t === undefined ? now() : +t), Z = zoneOf(zid);
    var w = twAt(ct), evl = Z ? zoneEvs(Z, ct, w, []) : [];
    var keep = MA; MA = ampNow();
    var o = { stems: {}, caps: {}, stones: {}, amp: MA, mt: mtv, clock: ct };
    (Z ? Z.layers : []).forEach(function (L) {
      if (L.kind === 'stem') o.stems[L.id] = tipOffset(plantParams(L), mtv);
      else if (L.kind === 'cap') { var par = L.parent && Z.layerById[L.parent]; if (par) { var pp = plantParams(par); o.caps[L.id] = capResponse(pp, mtv) - tipOffset(pp, mtv); }
        o.glow = o.glow || {}; o.glow[L.id] = 1 + MA * CAP_GLOW_BREATHE * Math.sin(TAU * CAP_GLOW_HZ * mtv / 1000 + (hashId(L.id) & 255) * 0.0245); }
      else if (L.kind === 'stone' && L.baked) o.stones[L.id] = { dy: 0, rotDeg: 0, baked: true, frame: L.sheet ? sheetIndex(L.sheet, mtv) : -1 };      /* the bob and tilt are in the frames */
      else if (L.kind === 'stone') { var ps = stonePose(L, mtv, evl, w); o.stones[L.id] = { dy: ps.dy, rotDeg: ps.rot * 180 / Math.PI }; }
    });
    MA = keep;
    return o;
  }
  function eventInfo(t, zid) {
    var Z = zoneOf(zid), c = Z && Z.events[0], tt = t === undefined ? now() : t; if (!c) return null;
    var e = (!opt.events || twAt(tt) <= 0) ? null : eventAt(c, tt); if (e && blocked(e.start)) e = null;
    return e ? { i: e.i, n: e.sig.n, u: Math.round(e.u), ub: Math.round(e.ub) } : null;
  }
  function eventStarts(n, zid) {
    var Z = zoneOf(zid), c = Z && Z.events[0], o = []; if (!c) return o;
    for (var i = 0; i < n; i++) { var sig = c.sigs[i % c.sigs.length], st = plannedStart(c, i); o.push({ i: i, start: st === null ? null : Math.round(st), startExact: st, nominal: nominalStart(c, i), swell: sig.swell, n: sig.n, lean: sig.lean }); }
    return o;
  }

  var api = {
    load: load, update: update, pin: pin, now: now, animating: animating, ready: function () { return S.ready; },
    drawBack: drawBack, drawMid: drawMid, drawFront: drawFront,
    /* diagnostics for the harnesses. restartMotion(clock, mt, rampMs, ampMs) sets the env clock, the motion phase, the speed ramp and the load amplitude (default: the amplitude an unreduced page would have after `clock` ms,
     * min(clock, RAMP_MS); pass ampMs to choose it), puts the lantern phase at the clock and marks it aligned (a fresh page aligns it on its first env paint instead), runs the lanterns at full speed and weight
     * (weight 0 under reduced motion), and clears the reduce history. restartMotion() with no arguments is the state of a fresh page for the clocks and poses (clock 0, mt = MT_START_MS, ramp 0, amplitude 0),
     * not for the lanterns' alignment. sheetFrames = the decoded frame objects of a baked sheet (to count draws) */
    restartMotion: function (clockMs, mtMs, rampMs, ampMs) {     /* fix t13r2 (minor 4): the reduce history is reset with the clock (under reduced motion = reduced since load: no transient at any weight) */
      clock = +clockMs || 0; mt = mtMs === undefined ? (+clockMs || MT_START_MS) : +mtMs; rampT = +rampMs || 0;
      ampT = ampMs === undefined ? Math.max(0, Math.min(RAMP_MS, clock)) : +ampMs;           /* default: the load amplitude a page that has run unreduced for `clock` ms would have */
      lc = ((clock % 2600) + 2600) % 2600; lanOff = 0; lanAligned = true; lanRampT = RAMP_MS; lwT = reduced ? 0 : RAMP_MS;
      blocks = []; resume = null; rmAt = -1e9; rmW = 1; return true;
    },
    sheetFrames: function (id) { var L = findLayer(id); return L && L.sheet ? { stone: L.sheet.frames, ring: L.sheet.ring ? L.sheet.ring.frames : null, count: L.sheet.count, periodMs: L.sheet.periodMs } : null; },
    census: census, resetLogs: resetLogs, reduced: function () { return reduced; }, motionPhase: function () { return mt; }, sheetIndex: function (id, t) { var L = findLayer(id); return L && L.sheet ? sheetIndex(L.sheet, t) : -1; },
    staleFrame: function () { return bmSeq !== paintedBmSeq; },
    lanternAlphaEnv: function (t, p, lw) { return lanternAlphaHeld(t, p, lw === undefined ? 1 : lw); },      /* diagnostic: the env's held-lantern formula, to be compared with B.lanternAlpha */
    onReducedChange: function (fn) { rmHook = fn; }, onNeedsPaint: function (fn) { paintHook = fn; },
    sparkPaths: sparkPaths, eventInfo: eventInfo, overlapReport: overlapReport, poses: poses, eventStarts: eventStarts,
    zones: function () { return census().zones; },
    evict: function () { S.zones.forEach(function (Z) { evictZone(Z); }); },
    /* diagnostic: the flow mask (0..255) of a pool at a plate coordinate, after the ramp and the lane cut */
    innerAlpha: function (id, px, py, zid) {
      var Z = zid ? S.zoneById[zid] : S.zones.filter(function (q) { return q.pools[id]; })[0], P = Z && Z.pools[id]; if (!P) return -1;
      var g = P.innerCanvas.getContext('2d', { willReadFrequently: true }), x = Math.round(px - P.mk.ox), y = Math.round(py - P.mk.oy); if (x < 0 || y < 0 || x >= P.mk.w || y >= P.mk.h) return -2; return g.getImageData(x, y, 1, 1).data[3];
    },
    setOpt: function (k, v) { if (k in opt) { opt[k] = !!v; optGen++; } return opt[k]; }, getOpt: function () { return JSON.parse(JSON.stringify(opt)); }
  };
  /* the first event of the first ready zone, as the v6 module-level E1 / SIGS (diagnostics) */
  Object.defineProperty(api, 'E1', { enumerable: true, get: function () { var Z = zoneOf(), c = Z && Z.events[0]; return c ? { x: c.x, y: c.y } : null; } });
  Object.defineProperty(api, 'SIGS', { enumerable: true, get: function () { var Z = zoneOf(), c = Z && Z.events[0]; return c ? c.sigs : null; } });
  root.SwoobahEnvWorld = api;
  root.__envCensus = census;
})(typeof window !== 'undefined' ? window : this);
