# VEROTTY R17 — 4-axis adversarial verification (Maze Runner / TRAP CASTLE)

artifact: composed R17 tree (HEAD ef400c6, R17 = c64ce21)
spec: HANDOFF.md START-HERE + R12..R17 batch blocks; RESKIN-PLAN.md; math contract
stage: build (composed); baseline: R11 verotty PASS + math sha frozen
Mandate: prove it does NOT meet spec. Default to FAIL on uncertainty.

## Gate outputs (RUN and quoted)

GATE 1 node --check: ALL PASS (audio, game, intro, introv, math, rng, roster, sim, smoke, serve, npc-probe).

GATE 2 sha256 js/math.js:
  c2ded1417ef1a2bf05b10e618b3647cecdb4cc660fafe689cac7eeb22bcca235  == expected. FROZEN OK.

GATE 3 node smoke.mjs: BOTH NONE lines present (solo 6000 frames, WTA 12000 frames). PASS.

GATE 4 node sim.mjs (3m36s): legacy 1M rows 96.72/96.68/96.66/96.50 EXACT; difficulty cells all in
  [96.3,96.7] (EASY 96.48/49/49/50, NORMAL 96.54/55/53/49, HARD 96.45/43/36/48, win monotone);
  WTA field4 96.42 field6 96.50 field8 96.50, seats symmetric. PASS.

GATE 5 qa/capture-start.mjs UNMODIFIED (clean diff). PASS.

GATE 6 security/structural greps:
  RG-C5 audio: every play* zero-param (playTick..playHeartbeat), timings are module consts,
    playWin() zero-param (win-size-independent). PASS.
  Pulses: fastest large-area infinite anim is introBeat/introVeilBeat 0.833s = 1.2Hz single-peak
    (styles.css 736/740). No >3Hz. introCaret 0.7s is a small text cursor (exempt). PASS.
  Naming: no Infinity Castle, no Ronin Zero (only compliance COMMENTS naming the exclusion),
    no U+65AC kanji; the game kanji U+7F60 present. PASS.
  localStorage: MR_SEEN_INTRO = mr_seen_intro4; mr_vid_vol used in game.js + introv.js. PASS.
  Auto-unmute: video muted loop; ecStartTrailer always sets muted true; unmute only via chip/slider
    user gesture; game sound-off forces muted, never auto-unmutes. PASS.
  Money-path RNG: all Math.random hits are NPC-AI / particles / timing / chatter / seed-commit; the
    money engine is math.js (frozen, hash matches). PASS.
  Em-dash: user-facing prose uses middot. Residual: single-char empty-value placeholders U+2014
    (timer/seed/fair/deepest/best/streak) — register nit, see FINDINGS (MINOR).

GATE 7 live acceptance (my server :8391, ROOT fixed to game root, Range/206 verified):
  r17-proof-v subtests all PASS: (a) pane trailer plays muted, caption, owns pane; (c) unmute chip
    toggles; (d) START DESCENT to round DIRECT + pane unloaded; (e) single Escape to idle + pane
    unloaded; (f) portrait + landscape CTA tappable, topbar rule OK; (g) reduced-motion poster + play
    chip, no autoplay; (h) help replay fullscreen WITH sound; (j) slider persists mr_vid_vol + applies
    to replay. 0 console errors, 8 benign whitelisted intro.mp4 ERR_ABORTED, 0 real reqfails, mp4 206.
  The proof driver OVERALL prints FAIL, driven SOLELY by stale R16-era subtest (b) restingOnEnd, which
    contradicts the intended R17 LOOP. Data + dedicated loop-proof show the video LOOPS (Tim ask).
    Harness false-negative, NOT a game defect (FINDINGS MINOR 1).
  loop-proof-v: pre.loop true; seek dur-0.6; post t=1.68 ended false paused false -> looped TRUE. PASS.
  Frame eyeball (whole frame incl corners): 00a desktop entry clean; 05f landscape topbar correctly
    HIDDEN (R15 collision ABSENT); 03d landed straight in S1 hatch round, static roster; 04e Escape
    idle + pane unloaded; 06g reduced-motion poster + PLAY chip; 07h fullscreen replay + skip.

GATE 8 performance:
  First-paint resources ~0.2s local: index 23KB, styles.css 82KB, game.js 234KB, poster 41KB.
  Video preload=metadata + poster (index.html 219) -> first paint never waits on the 8.5MB mp4.
  intro.mp4 = 8,499,900 B (1080p transcode, NOT a 4K master).
  drawBoardPlate (R13) has no per-frame allocation. winTier is a pure table lookup; TIER_* fixed
    arrays; FLARE_EDGE_MS 680ms single peak (<=1.5Hz).
  Could NOT close headless: true 60fps on-device frame pacing (headless is unreliable). R12-R17
    deltas are presentation-only and the engine passed the mobile/animotty fleet.

## Per-axis verdict

1. Acceptance : PASS — every R12..R17 claim verified live (doors, looping muted pane trailer, speaker
   chip + persisted volume, START DESCENT direct to hatch round, help fullscreen replay with sound,
   reduced-motion poster path, mr_seen_intro4 gating, video unload on hide). Money invariants intact.
2. Regression : PASS — smoke both NONE; sim legacy rows EXACT 96.72/96.68/96.66/96.50; difficulty in
   band; WTA symmetric; math sha unchanged; capture-start UNMODIFIED. No silent flip.
3. Security   : PASS — money path = frozen math.js; no Math.random in wager/win/multiplier path;
   muted autoplay + gesture-only unmute; no forbidden naming; no eval/dynamic require; no new deps.
4. Performance: PASS (one residual risk) — poster + preload=metadata keep first paint instant, no
   per-frame allocation in new render, RG-C5 tiers are tables. 60fps-on-device unmeasurable headless.

## FINDINGS (ranked)

MINOR 1 — qa/r17-proof.mjs subtest (b) restingOnEnd + the pass-gate that ANDs it: stale R16 semantics
  contradict the shipped R17 LOOP, so the driver prints an overall FAIL on a correct tree. A future
  verifier could mistake this for a regression. Fix: retarget (b) to assert LOOP wrap (like loop-proof)
  or drop it from the verdict AND. Harness-only; no game change.

MINOR 2 — U+2014 em-dash as single-char empty-value placeholders in user-facing fields (index.html
  timer-val 61, seed-hash 120, fair-hash/seed/diff 180-182; game.js 3112/3345/3347/3370;
  deepest/best banked/streak). Strict register says middot only. Pre-existing (through R11 PASS +
  rg-c5 structural PASS); the rg-c5 specialist owns the final call.

## VERDICT

PASS (all four axes; 0 BLOCKER, 0 MAJOR; 2 MINOR non-blocking — one stale test harness, one
pre-existing register nit). The composed R12..R17 tree conforms to spec and does not regress the
frozen money engine.

NEXT: retarget qa/r17-proof.mjs subtest (b) to the loop assertion so the canonical proof driver stops
printing a false-negative FAIL; then proceed to qa frame-baseline re-record on the R17 tree.
