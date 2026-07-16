# HANDOFF — Maze Runner (for the next Claude session)

**Status: build `2026-07-16b`, cache-bust `?v=8` — the six-batch "10x" uplift is IN, verified by a
7-lens fleet + adjudicated fix rounds (F1, F2). artotty PASS (cohesion 6→8), animotty PASS, verotty
PASS, jesse re-gate: both old blockers dead. Remaining items are LOW polish + platform-shell
decisions listed under "next steps".**
Last session: 2026-07-16 (orchestrated fleet build). Read this file top-to-bottom before touching code.
Git history in this folder IS the session log — read `git log` for per-batch detail (baseline b2b0d18
= the old 2026-07-16a build; D1/G1/G2/G3/H1/G4 = the uplift batches; F1/F2 = verify-fleet fixes).

## What this is

Standalone **zero-build** HTML5 Canvas2D casino game (Squid-Game glass-bridge descent through a
torchlit Egyptian tomb). Classic `<script>` tags — **NO React, NO Vite, NO bundler**. Two modes:

- **SOLO CLIMB** — turn-based descent with 3 NPCs. Pioneer (risk → multiplier step ×1/q) or follow
  (safe, +0). Cash out on your turn.
- **WINNER TAKES ALL** — 6 seats ante the same stake (shown in OP, 1 OP = 1.00), spin picks first
  pioneer, last runner standing takes pot × RTP.

## The math contract (NEVER break these)

All money logic lives in `js/math.js` (`window.MazeMath`, pure, no DOM). UNCHANGED through the entire
uplift — sha256 `c0892ee0d5bc81a589f9c783eff3fbe38a2bc76e7a47ed4a1f244e3c4b772f11` (byte-identical
since baseline). Invariants:

1. **RTP 96.5%** (`RTP_BPS = 9650`), folded in exactly once at cash-out via `displayMultBps()`.
2. **Three `Math.floor` truncations** on the money path — all house-favored. Never add round/ceil.
3. **WTA fairness by symmetry**: uniform first pioneer + fixed rotation + i.i.d. boards ⇒ 1/N each.
4. `bombCountFor` never produces a 0-safe board.
5. `math.js` load-time `selfCheck()` throws on drift — check console first if boot fails.
6. **RG-C5**: audio `play*()` zero-param, module-const timings; money-path randomness ONLY from the
   seeded `S.round.rng`. Win-celebration VISUAL tiers key ONLY on the fixed depth-milestone table
   (`winTier`, `TIER_*` lookup tables — keep them tables, never arithmetic-on-value); `playWin()`
   amplitude byte-identical always.
7. **G3 deferred credit**: cash-out/pot credit is applied EXACTLY ONCE at `winbeat` phase expiry
   (`S._pendingCredit`). The guards that make this safe: `setMode` excludes `winbeat`, `onAction`
   no-ops during it, PLAY AGAIN only exists post-credit, reduceMotion credits immediately. If you
   touch endRound/cashOut/wtaWinner, re-verify all four guards.

## Verification playbook (run ALL after any change)

```
cd <this folder>
node --check js/game.js && node --check js/math.js
node smoke.mjs    # must print "NONE — controller ran clean end-to-end" for BOTH modes AND exit
node sim.mjs      # Solo low-variance 96.72/96.68/96.66/96.50; WTA field-6 = 96.50% + symmetric seats
```

**Visual verification** (server + puppeteer-core in `qa/`):
```
node serve.mjs                      # 127.0.0.1:8178, no-store (run in a USER terminal)
cd qa
node capture-start.mjs / capture-myturn.mjs / wta-shot.mjs out.png / capture-fixes.mjs prefix
```
- **ALL drivers must press Escape ~600ms after page load** — build 16b auto-opens the how-to modal
  on fresh profiles and every puppeteer run is a fresh profile. The four canonical drivers already
  do this; any NEW driver you write must too, or its clicks land on the modal scrim.
- Frame baselines: `qa/frames-verify/` (16b canonical), `qa/frames-g3/` (beat choreography dense
  frames), `qa/frames-h1/` `qa/frames-g4/` `qa/frames-f1/` `qa/frames-f2/` (batch proofs),
  `qa/frames-jesse2/` (fresh-player walkthrough, 80 frames), `qa/frames-assess/` (OLD 16a build —
  before/after comparisons).

**Ship discipline**: bump `var BUILD` in `js/game.js` AND `?v=N` on all index.html asset tags together.

## What this session did (the 10x uplift — summary; git log has full detail)

Fleet-orchestrated: 9-lens assess (all REVISE) → 6 build batches → 7-lens verify → 2 fix rounds.
- **D1** audio.js: torchlit-stone palette (noise/filter primitives), ambient bed (brown-noise
  room-tone + torch-crackle scheduler, `startAmbient/stopAmbient`), 8 new cues. RG-C5 preserved.
- **G1** game.js scene: depth factor off eased cameraDepth → cool-dark grade/vignette/torch dimming;
  parallax planes; camera overshoot + torch pulse on section advance; warm relight of past rows;
  recessed board well; depth-scaled dust + embers; flicker epilepsy fix (no >3Hz component).
- **G2** game.js tokens/board: 6-layer cached medallion token sprites (smoke-safe fallback);
  Kilo recolored periwinkle; colored ordinal pins; engraved warm-gold tile stakes; responsive
  tile-label chips below 92px tile width (mobile collision fix); keycap hints; emerald rim-light.
- **G3** game.js beats: 700ms held-breath pioneer reveal (suspense phase); solo 220ms hold; death
  beat (70ms hit-stop, tile crack halves, medallion plunge, desat); win climax (80ms hit-stop,
  burst + coin sparks to BALANCE, deferred credit, depth-tier table); multiplier single eased
  source (top-left == CASH OUT == rail); WTA spinner comet + final-two spotlight; NPC deliberation
  leans; full audio wiring.
- **H1** styles/index/HUD fns: carved cartouche panels; ember multiplier meter; conic timer ring;
  live actor ticker (the '...' is gone); sidebar DESCENT DEPTH gauge + stats; mobile pill stacking.
- **G4** meta/copy/a11y: descent log (mr_deepest/mr_bestx/mr_streak); NPC archetype voices with
  reactive lines; OP formatted like BALANCE + one-time coachmark; 'Fairness code' + (i); help
  auto-open once (mr_seen_help); aria-live/aria-selected/focus-trap/focus-visible/hit-targets.
  Plus a re-derived fix: setMode force-hides #lobby (was left blocking clicks when switching away).
- **F1** verify fixes: banner sign bug (+-0.04 → -0.04), TIER_* lookup tables, follow-reveal muting
  (0 particles, faint bloom), bombs-counter clamp, coachmark wording (no 'credits' — RG-C7),
  baseline em-dash removed from fairness copy, safe-area-inset-bottom, WTA rail overflow fix
  (footer proven inside panel at 6 runners), mobile hit targets 40/34px, touch-action manipulation.
- **F2** jesse re-gate fixes: net-negative cash-out shows loss treatment + 'CASHED SHORT' (never
  win-green); record flourish needs prior record AND net-positive; fairness (i) opens pre-round
  with placeholders (was silently no-opping on S.lastFair null); inline SVG favicon.

Verify verdicts: artotty PASS (10 dims, all ≥7, cohesion 6→8) · animotty PASS ("death no longer
out-dramatizes winning") · verotty PASS (all gates re-run, deferred credit proven) · autisk/mobile
REVISE→fixed in F1 · jesse re-gate REVISE→fixed in F2 · rgc5 FAIL→BLOCKER fixed in F1, remainder
are platform-shell decisions (below).

## Gotchas / learnings (non-obvious — trust these)

- **`#mult-val`, CASH OUT and the rail your-row now share ONE eased value** (`liveMultText`). The
  banner shows the exact settled value. Do not reintroduce a second writer.
- **smoke.mjs stubs the canvas ctx** — new ctx APIs need a noop in `makeCtx()`. The uplift
  deliberately avoided needing any (scaled arcs instead of `ellipse()`, etc). Offscreen-canvas
  sprite caches (medallions, column shadows) detect stub contexts via `getImageData` absence and
  fall back to flat rendering — keep that guard pattern.
- **No debug hook ships** (`window.__maze` stays removed). Drivers work geometrically; the active
  row band snap in `onCanvasPointer` is forgiving.
- **Auto-help modal**: every fresh profile gets it; drivers press Escape (see playbook). It's
  localStorage-gated (`mr_seen_help`); smoke's stubs have no localStorage — every access is
  try/catch guarded; keep it that way.
- **Ambient audio** starts on first round-start gesture and is gated by the sound toggle; all new
  WebAudio nodes are feature-detected so headless environments stay silent and the process exits.
- **openFair() must never silently no-op** — it now renders placeholders pre-round (F2). The (i)
  in the rail and `verify this maze` in the banner both call it.
- **game-balance-analyst has no Bash** — run sims yourself or use verotty.
- **Background processes die between agent turns** — run serve.mjs in a user terminal. DEV-SERVER
  HYGIENE LAW: check `netstat -ano | findstr :8178` and only kill a PID whose command line points
  at THIS game.
- Chrome for puppeteer-core: `C:\Program Files\Google\Chrome\Application\chrome.exe`, 1180×780 @1.5.
- Copy register: no em-dashes; emerald=safe, rose=trap, cyan=you/action (4-job cyan economy);
  warm tomb + cool accents is deliberate.
- Art pipeline: backdrop/tiles were Higgsfield-generated (16a era). Everything the uplift added is
  PROCEDURAL (medallions, HUD, FX) — no credits were spent this session (human-gated).

## What to do next (ranked)

1. **Platform-shell decisions for Tim/compliance** (rgc5 audit, not code-fixable here):
   (a) real-currency denomination on BALANCE/BET/banners (bare decimals today); (b) session-limit /
   self-exclusion / reality-check surface (none in this standalone build — is it embedded in a
   Swoobz shell that supplies them?); (c) whether the persistent localStorage streak counter should
   exist / be capped.
2. **Tier-2 win verification gap**: nobody has SEEN the full-takeover win tier live (needs S5+
   depth). Per force-state-hooks doctrine, consider a dev-gated force hook (NOT shipped) or a
   scripted deep run to capture it; artotty + animotty both want the proof frame.
3. **Deferred polish backlog (all LOW/MEDIUM, recorded by the verify fleet)**: NPC gem cores get
   the You-orb bevel treatment; in-game reduced-motion toggle (+ live matchMedia listener);
   solo rail 'OUT' vs '✓ banked' wording pass; mid-run NPC bomb reveal rose shockwave; audible
   audio-motion sync pass (headed, verify cues land on beats); per-frame token gradient bake if a
   perf pass ever shows pressure; 'MAX' bet cap (500) unexplained.
4. **Optional Higgsfield asset batch** (credit-gated, needs Tim's OK): NPC medallion sprite sheet,
   celebration banner art, cooler bomb-tile variant. The procedural versions are shippable; this is
   an upgrade, not a gap.
5. **jesse LOW trivia**: 'NPCs fill the rest at start' jargon, '×5.79 (17% to win)' density.

## File map

```
index.html         shell + help/fair modals + coachmark + depth gauge; ?v=8; inline SVG favicon
styles.css         carved-stone chassis over dark glass; ember meter, timer ring, ticker, gauge,
                   focus-visible, safe-area, mobile hit targets
js/rng.js          mulberry32 + seed/hash commit (UNCHANGED)
js/math.js         MazeMath — THE money engine + selfCheck (UNCHANGED, hash above)
js/audio.js        MazeAudio — tomb palette, ambient bed, 14 zero-param cues (RG-C5)
js/game.js         everything else (~2900 lines): state machine incl suspense/hold/winbeat phases,
                   medallion/scene/beat rendering, HUD fns, descent log, chat voices, a11y
sim.mjs / smoke.mjs / serve.mjs   harnesses (smoke untouched by the uplift)
qa/                puppeteer drivers (Escape-patched) + frames-* proof sets + f2-proof.mjs
assets/            backdrop-tomb, tile-stone, tile-safe, tile-bomb (16a Higgsfield set)
```

**Key `js/game.js` anchors** (grep, don't trust line numbers): `depthFactor`/`drawBackdrop`/
`drawBoardWell` (scene) · `buildMedallion`/`medallionSprite`/`drawToken` (tokens) · `drawTileStake`/
`drawLabelChip`/`drawKeycap` (board read) · `SUSPENSE_MS`/`beginDeathBeat`/`beginWinBeat`/`winTier`/
`TIER_*` (beats) · `S._pendingCredit`/`winbeat` (deferred credit) · `liveMultText` (single mult
source) · `setTicker` (idle bar) · `updateRail` (gauge + descent log) · `updateDescentLog`/
`readDescentLog` (localStorage) · `CHAT_VOICE`/`sayVoice` (cast) · `openModal`/`closeModal` (focus
trap) · `openFair` (placeholders pre-round) · `BUILD` const (top).
