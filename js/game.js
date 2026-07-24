/* Maze Runner — GLASS BRIDGE controller + canvas render + input.
 *
 * Turn-based Squid-Game glass bridge. You + NPCs (NPCs fill empty seats). Each section,
 * runners act in a RANDOM order (re-shoved every section so no one keeps a first-mover
 * edge). On your turn you PIONEER an untouched tile (risk → multiplier) or FOLLOW a proven
 * tile (safe-ish → almost no reward). Every pick SHOVES the board: bombs rescramble and
 * ramp up, so later actors have a harder time. Land on a bomb → out. Cash out on your turn,
 * or reach the GOAL for the max. Payout math lives in MazeMath (fair by construction).
 *
 *   idle → [section: for each runner in random order → turn → reveal → shove] → gap → next
 *   your bomb → crash → ended ;  cash out / reach GOAL → ended (win)
 */
(function () {
  'use strict';

  var M = window.MazeMath, A = window.MazeAudio, R = window.MazeRng;
  var BUILD = 'build 2026-07-24-r20';   // bump on ship — printed to console so a stale cache is obvious
  // R6: re-versioned again — R5's click-grace still let a background click eat the intro AND set the
  // seen flag, so profiles bitten by it replay the finished intro exactly once more.
  // R16: re-versioned to intro4 — the finished VIDEO trailer replaces the DOM-beat intro as the
  // first-time cinematic, so every existing profile sees the new opening exactly once.
  var MR_SEEN_INTRO = 'mr_seen_intro4';

  // ---- tuning constants (module-const; RG-C5: never derived from game value) ----
  var TURN_MS = 6000;       // your decision window
  var THINK_MIN = 550, THINK_MAX = 1200; // NPC "thinking" before it commits
  var REVEAL_MS = 440;      // stepping onto the chosen tile
  var SHOVE_MS = 560;       // the hustle — board reshuffles between picks
  var CRASH_MS = 950;       // bomb detonation hold
  var GAP_MS = 480;         // pause between sections
  var PEEK_MS = 1050;       // section start: tiles face-up, bombs + multiplier shown
  var SPIN_MS = 850;        // then tiles cover and shuffle (spin) to hide the bombs
  var START_BALANCE = 100000; // $1,000.00 in cents (demo credits)
  var MIN_BET = 100, MAX_BET = 50000, BET_STEP = 100;
  var PLAYER_COLOR = '#38bdf8';
  // NPCs fill in for absent humans. Roster is big enough to fill an 8-seat pot lobby.
  // `voice` (G4.2) is a pure chat-archetype tag — cosmetic banter flavor only, decoupled from
  // `personality` (which still drives risk/cash decisions in npcChoose/npcDecide, untouched here).
  var NPCS = [
    { name: 'Vex', color: '#a78bfa', personality: 'greedy', voice: 'taunter' },
    { name: 'Kilo', color: '#6d8df8', personality: 'balanced', voice: 'grinder' },  // shifted indigo->periwinkle so it separates from Vex's violet at token size
    { name: 'Orla', color: '#f472b6', personality: 'cautious', voice: 'bottler' },
    { name: 'Dax', color: '#fbbf24', personality: 'greedy', voice: 'pioneer' },
    { name: 'Nyx', color: '#2dd4bf', personality: 'cautious', voice: 'bottler' },
    { name: 'Rho', color: '#fb7185', personality: 'balanced', voice: 'grinder' },
    { name: 'Zed', color: '#c084fc', personality: 'greedy', voice: 'taunter' },
  ];

  // ---- WINNER-TAKES-ALL (pot lobby) ----
  var OP_CENTS = 100;                 // 1 OP = $1 = 100 cents (stakes shown in OP)
  var WTA_STAKES_OP = [5, 10, 50, 100, 150, 200]; // preset lobby min-stakes
  var WTA_FIELD = 6;                  // seats per round (you + fillers); NPCs top it up at T-0
  var WTA_LOBBY_MS = 30000;           // preset lobbies fire a round every 30s
  var WTA_CREATE_MS = 120000;         // a created lobby stays open up to 2 min
  var WTA_SPIN_MS = 2600;             // the who-goes-first pointer spin
  var WTA_REVEAL_MS = 460;            // pioneer steps onto the panel; the tile flips at the end
  var WTA_HOLD_MS = 520;              // BEAT: green/red shows with only the pioneer on it
  var WTA_FOLLOW_MS = 420;            // THEN the rest of the pack crosses onto the safe panel
  var WTA_SHOVE_MS = 300;             // re-cover between pioneering attempts
  var WTA_GAP_MS = 360;              // pack steps down to the next section
  var WTA_TURN_MS = 5000;             // your window to pick a panel
  var WTA_JOIN_STEP_MS = 2600;        // a new player drifts into the lobby this often

  // ---- living-descent scene tuning (G1; presentation-only, RG-C5: never derived from game value) ----
  var CAM_BEAT_MS = 520;              // eased overshoot when a fresh section scrolls into view
  var TORCH_PULSE_MS = 400;           // one-shot lattice-glow bloom pulse fired on a section advance
  var DEPTH_COOL_MAX = 0.30;          // deepest-section depth-grade overlay alpha (0 at S1)
  var TORCH_DEPTH_DIM = 0.55;         // lantern glow dims by up to this fraction as you descend
  var EMBER_CAP = 10;                 // hard cap on rising ember motes near the lanterns

  // ---- TRAP-CASTLE castle-shift beat (R2; presentation-only, module-const, RG-C5) ----
  var CASTLE_SHIFT_MS = 420;          // section-advance: parallax-plane lateral shear duration
  var CASTLE_SHIFT_PX = 10;           // far-plane lateral shear amplitude (near plane shears the other way, smaller)

  // ---- TRAP-CASTLE depth-regime table (R2; RG-C5: keyed ONLY on the section-index band, NEVER money/value;
  //      mirrors the WIN_TIER_* / TIER_* pattern — fixed per-band 'r,g,b' lookups, arithmetic only to INDEX).
  //      Bands: sections 0-1 warm AMBER (cozy upper castle) · 2-3 cold INDIGO · 4+ deep CRIMSON (the abyss). ----
  var REGIME_INDIGO = 2, REGIME_CRIMSON = 4;                       // band thresholds (== WIN_TIER_DEEP/FULL cadence)
  var REGIME_BG_TOP   = ['24,17,10',  '14,18,34',  '28,13,15'];    // structural interior top (raised so it never reads black)
  var REGIME_BG_MID   = ['74,54,30',  '42,54,90',  '80,34,38'];    // mid-wall wash — LIT so the castle interior reads at a glance (R4; R15: raised mid-wall contrast so the plated scene reads richer)
  var REGIME_CORE     = ['255,168,80','120,150,255','255,90,80'];  // abyss glow-core far below (warm gold / indigo / crimson)
  var REGIME_LANTERN  = ['255,176,88','150,180,255','255,120,96']; // lattice-window / lantern light
  var REGIME_EMBER    = ['255,150,70','150,190,255','255,110,80']; // rising motes
  var REGIME_DUST     = ['255,214,150','190,205,255','255,170,150']; // ambient dust
  var REGIME_GRADE    = ['26,14,4',   '12,18,44',  '32,8,12'];     // depth-grade overlay tint (warm-dark / cool / crimson)
  var REGIME_VIGNETTE = ['6,3,0',     '3,4,12',    '10,2,4'];      // vignette edge colour
  // R13: per-regime tint alpha applied OVER the R10 hatch-room board plate (drawBoardPlate) so amber /
  //   indigo / crimson each recolour the warm plate distinctly — gentle in amber (keep it warm), stronger
  //   in indigo/crimson to push the plate cold/red. Fixed per-band lookup (RG-C5: keyed on regime, never value).
  var PLATE_GRADE_A   = [0.22, 0.50, 0.48];                        // R15: less amber wash (0.34→0.22) so the hatch-room plate reads through richer; indigo/crimson eased (0.56/0.54→0.50/0.48) but still recolour distinctly
  var PLATE_BASE_WASH = 0.30;                                      // R15: base-gradient alpha over the plate lowered 0.42→0.30 (raise plate read-through toward the entry screen's richness)

  // ---- sculpted-token + board-read tuning (G2; presentation-only, RG-C5: never derived from game value) ----
  var LABEL_COMPACT_W = 92;           // below this tile width the under-tile labels collapse to compact chips (mobile)
  var LABEL_MIN_GUTTER = 6;           // guaranteed gap between neighbouring under-tile labels so they never touch

  // ---- TRAP-CASTLE trap-door hatch re-dress (R1; presentation-only, deterministic grain — no per-frame
  //      RNG so hatches never shimmer; all timings module-const, active-row glow ≤1.5Hz for epilepsy) ----
  var HATCH_PLANKS = 3;               // horizontal boards drawn across each closed hatch face
  var HATCH_DROP_PX = 9;              // how far the runner token drops+settles as it lands through an opened hatch
  var HATCH_SEAM_HZ_DIV = 700;        // Math.sin(nowTs/DIV) → ~0.23Hz amber seam-glow on the active row (< 1.5Hz law)

  // ---- beats & celebrations tuning (G3; presentation-only, RG-C5: never derived from win value/streak) ----
  var SUSPENSE_MS = 700;              // held-breath pause before a PIONEER tile flips (yours + NPC, both modes)
  var SUSPENSE_PUSH = 0.05;           // camera dolly-in (scale) held during the breath (reduceMotion → skipped)
  var SOLO_HOLD_MS = 220;             // solo: seal-ring beat after a SAFE reveal before the shove (mirrors WTA_HOLD_MS)
  var HITSTOP_DEATH_MS = 70;          // freeze-frame punch on YOUR bomb
  var HITSTOP_WIN_MS = 80;            // freeze-frame punch on your cash-out / GOAL
  var DEATH_CRACK_MS = 900;           // your stepped tile splitting into two falling halves
  var DEATH_CRACK_NPC_MS = 520;       // smaller shatter for an NPC / rival elimination
  var DEATH_DESAT_MAX = 0.42;         // cool-dark desaturation overlay alpha through your CRASH hold
  var WIN_BEAT_MS = 680;              // celebration hold before the banner slides in
  var WIN_COIN_CAP = 30;              // R15: hard cap on coin sparks (raised 24→30 so the FULL-tier TIER_COINS[2] isn't clamped)
  var WIN_TIER_DEEP = 2, WIN_TIER_FULL = 4;  // depth-milestone table: sections 0-1 standard, 2-3 deep, 4+ full takeover
  // RG-C5: celebration intensity per depth-tier (0/1/2) is a FIXED per-tier lookup, never arithmetic on
  // the tier. R15: the FULL tier (index 2) values are pushed so the top-tier takeover visibly out-celebrates
  //   tier 0/1 (jesse/artotty MED). Tier 0/1 entries are byte-unchanged; only the fixed tier-2 slot rises.
  var TIER_BURST = [12, 16, 30];          // gold+emerald spark count at your token
  var TIER_COINS = [16, 20, 30];          // coin sparks streaming to BALANCE (still clamped by WIN_COIN_CAP)
  var TIER_BLOOM = [0.10, 0.15, 0.30];    // warm bloom peak alpha
  var TIER_BLOOM_R = [0.50, 0.62, 0.88];  // warm bloom radius as a factor of max(VW, VH)
  var TIER_RINGS = [1, 2, 3];             // emerald shockwave ring count
  var TIER_RING_SCALE = [1.0, 1.4, 2.1];  // shockwave radius growth factor
  // R15: FULL-tier ONLY — a brief crimson EDGE-FLARE vignette on the top-tier takeover. One-shot, single
  //   luminance peak over FLARE_EDGE_MS (>=667ms ⇒ ≤1.5Hz epilepsy rail), keyed ONLY on the fixed winTier
  //   index (0/0 for tiers 0/1, fires at tier 2) — never on win value/streak/session (RG-C5). reduceMotion
  //   skips it entirely (beginWinBeat early-returns, so S.winFx is never created).
  var TIER_FLARE_A = [0, 0, 0.30];        // crimson edge-flare peak alpha per tier (only the FULL tier fires)
  var FLARE_EDGE_MS = 680;                // one-shot flare duration — single sin peak, no repeat (≤1.5Hz)
  var FOLLOW_BLOOM_MS = 260;              // RG muting: a zero-reward FOLLOW reveal gets a short bloom only
  var FOLLOW_BLOOM_A = 0.4;               //   ...and a fainter peak alpha than a rewarded PIONEER reveal
  var FINALTWO_MS = 1150;             // WTA final-two field-dim + twin-spotlight cinematic
  var SEAT_FLARE_MS = 620;            // glow flare on the chosen seat after the who-first spin lands
  var STRIP_SWEEP_MS = 620;           // light sweep across the WTA alive strip on spin landing
  var SPIN_TRAIL_MS = 260;            // comet after-image lifetime on the lit spinner token

  // ---- state ----
  var S = {
    mode: 'solo',         // 'solo' (climb & cash) | 'wta' (winner-takes-all pot)
    difficulty: 'normal', // R11: 'easy' | 'normal' | 'hard' — the SELECTED solo mode (entry/idle only);
                          //      the round's active mode is snapshotted onto S.round.difficulty at start
    phase: 'idle',        // idle | lobby | spin | turn | reveal | shove | crash | gap | ended
    result: null,         // win | loss | push
    balance: START_BALANCE,
    bet: 100,
    lobby: null,          // WTA lobby: { stakeCents, countdownMs, seats:[], joined, created, totalMs }
    wta: null,            // WTA round: { stakeCents, field, potCents, frontier, aliveCount, turnPtr, ff, winner }
    tSpin: 0,             // who-goes-first pointer timer
    spinFrom: 0, spinTo: 0, spinPick: 0, // spinner easing (seat angles)
    round: null,          // { seed, seedHash, rng }
    runners: [],          // [0] = you
    order: [],            // runner indices, this section's turn order
    turnIdx: 0,
    active: -1,           // runner index acting now
    leadBase: 0,          // who leads — rotates each section so nobody's always first
    section: null,        // { index, T, shoveStep, tiles:[state], bombSet:Set }
    pending: null,        // { runnerIdx, tile, isBomb, isPioneer, factor, freshTotal, bombCount }
    nextSection: 0,
    // timers
    tTurn: 0, tThink: 0, tReveal: 0, tShove: 0, tCrash: 0, tGap: 0, tCashout: 0, tShuffle: 0,
    tHold: 0, tFollow: 0, tSuspense: 0, tWin: 0,
    tickAcc: 0,
    // G3 beats & celebrations (all presentation-only)
    hitStop: 0,                 // frozen-update window (render still runs) — the freeze-frame punch
    camPush: 0, camPushTarget: 0, // eased camera dolly-in (scale about centre) for the held-breath beat
    deathFlash: 0,              // punched rose flash on YOUR bomb (sharp first frame, fast decay)
    deathBeat: null,            // { tile, section, t, dur, mine } cracked-tile split-and-fall
    winFx: null,                // { x, y, t, dur, tier, tx, ty } cash-out celebration burst
    coins: null,                // bounded coin sparks streaming to the BALANCE readout
    finalTwo: null,             // WTA { t, dur, other, seats:[i,i] } down-to-two cinematic
    seatFlare: null,            // WTA { idx, t, dur } glow flare on the chosen seat
    stripSweep: 0,              // WTA light-sweep timer across the alive strip
    spinTrail: null,            // WTA comet after-images on the lit spinner token
    cameraDepth: 0,
    camTarget: 0,         // last camera target seen (drives the section-advance beat)
    camBeat: null,        // { from, to, t, dur } eased overshoot on a section advance
    torchPulse: 0,        // ms remaining on the one-shot lattice-glow bloom pulse
    shiftSlide: 0,        // R2: ms remaining on the castle-shift parallax lateral shear
    flash: 0,
    tileFx: null,         // { tile, section, t, dur } reveal pop
    shakeAmp: 0,          // decaying camera shake on a bomb
    cashFx: null,         // { name, mult, x, y, color, t, dur } a runner banks + leaves
    peekBombs: null,      // Set — bomb positions shown face-up during the section peek
    peekMult: 1,          // pioneer multiplier shown during the peek
    reshuffled: false,    // have we scrambled the bombs after the peek?
    banner: null,
    lastFair: null,
    roundCount: 0,
    displayMult: 1,       // eased number roll toward the true cashable multiplier
    // RG-C8 (R19): ADDITIVE guard flag ONLY. When on, the THREE action entry points (startRun,
    // confirmEntry/START DESCENT, wtaStartRound) no-op and surface the shell overlay. It NEVER
    // interrupts an in-flight round or touches any money/odds/timing — the deferred-credit winbeat
    // path and its four guards are untouched. `terminal` = self-exclusion (never re-enabled).
    locked: { on: false, message: '', terminal: false },
  };

  // ---- DOM ----
  var $ = function (id) { return document.getElementById(id); };
  var canvas = $('maze');
  var ctx = canvas.getContext('2d');
  var VW = 0, VH = 0, DPR = 1;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var _railYouMult = null;   // G3.5: live ref to your rail multiplier span so it eases in lock-step with the top-left

  // =====================================================================
  //  RG-C8 (R19) BRIDGE — presentation/flow-only. All calls into the RG runtime (js/rg.js,
  //  window.MazeRG) are guarded so a missing module (e.g. smoke.mjs, which never loads rg.js) is a
  //  silent no-op. rgLocked() reads only S.locked (never money/odds). Zero math-path effect.
  // =====================================================================
  function rgLocked() { return !!(S.locked && S.locked.on); }
  function rgReport(type, payload) { try { var g = window.MazeRG; if (g && typeof g.report === 'function') g.report(type, payload); } catch (e) {} }
  function rgSurface() { try { var g = window.MazeRG; if (g && typeof g.surfaceIdle === 'function') g.surfaceIdle(); } catch (e) {} }
  function rgTs() { try { return Date.now(); } catch (e) { return 0; } }

  // atmospheric backdrop — the pyramid shaft (Higgsfield · Soul Location), drawn behind the
  // whole descent, dimmed under a glass scrim so the panels stay legible. Guarded so the
  // headless smoke test (no Image constructor) falls back to the gradient below.
  function loadImg(src) { if (typeof Image === 'undefined') return null; var im = new Image(); im.src = src; return im; }
  function imgReady(im) { return !!(im && (im.naturalWidth || im.width)); }
  // R13: the R10 key-art hatch-room plate is the in-game board backdrop BASE, drawn UNDER the full
  //   procedural castle interior (regime-tinted, see drawBoardPlate). The stale tomb PNG load (retired
  //   since R2 — loaded but never drawn) is removed here: ~2MB of dead load gone. Guarded like every
  //   other sprite: headless smoke (no Image ctor) → imgReady false → the full procedural path runs
  //   unchanged as the fallback scene.
  var boardImg = loadImg('assets/entry-hatchroom.webp?v=8');   // hatch-room interior (Higgsfield R10 plate)

  // carved-stone tile sprites (Higgsfield) — one per state, so the board reads as a grid of ancient
  // sealed panels (Rug-or-Riches style): base sealed slab, an emerald-lit "opened" face, and a
  // cracked molten "trap" face. Fall back to the procedural stone texture when not yet loaded.
  var tileImg = loadImg('assets/tile-stone.png');    // unknown / sealed
  var tileSafeImg = loadImg('assets/tile-safe.png'); // proven — seal glows emerald
  var tileBombImg = loadImg('assets/tile-bomb.png'); // bomb — cracked with molten fissure
  function tileSpriteFor(state) {
    if (state === 'proven') return tileSafeImg;
    if (state === 'bomb' || state === 'bombHint') return tileBombImg;
    return tileImg;
  }
  // cover-fit an image into a dest rect (crop overflow, centred) — used for the tile face
  function drawImgCover(img, dx, dy, dw, dh, alpha) {
    var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    if (!iw || !ih) return;
    var sc = Math.max(dw / iw, dh / ih), sw = dw / sc, sh = dh / sc;
    var a0 = ctx.globalAlpha; if (alpha != null) ctx.globalAlpha = alpha;
    ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, dx, dy, dw, dh);
    ctx.globalAlpha = a0;
  }
  // the tile face: the generated stone sprite for this state when loaded, else procedural fallback
  function drawTileFace(img, dx, dy, dw, dh, dim) {
    if (dim == null) dim = 1;
    if (imgReady(img)) { drawImgCover(img, dx, dy, dw, dh, dim); return; }
    var tex = stoneTexture();
    if (tex) { var a = ctx.globalAlpha; ctx.globalAlpha = dim; ctx.drawImage(tex, dx, dy, dw, dh); ctx.globalAlpha = a; }
    else { ctx.fillStyle = 'rgba(38,46,54,' + dim + ')'; ctx.fillRect(dx, dy, dw, dh); }
  }

  // =====================================================================
  //  ROUND / RUNNERS
  // =====================================================================
  function you() { return S.runners[0]; }

  // clear every G3 beat/celebration FX so a fresh round never inherits a frozen frame or stray particle
  function resetBeats() {
    S.hitStop = 0; S.camPush = 0; S.camPushTarget = 0; S.deathFlash = 0;
    S.deathBeat = null; S.winFx = null; S.coins = null;
    S.finalTwo = null; S.seatFlare = null; S.stripSweep = 0; S.spinTrail = null;
    S.tSuspense = 0; S.tWin = 0; S._pendingCredit = 0; _railYouMult = null;
  }

  function seededShuffle(arr, rng) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function makeRunner(id, name, color, isYou, personality, voice) {
    return {
      id: id, name: name, color: color, isYou: !!isYou, personality: personality || 'balanced',
      voice: voice || null,   // G4.2: chat archetype only — never read by npcChoose/npcDecide
      alive: true, cashed: false, depth: 0, path: [], diedSection: -1, turnPos: -1,
      rawMult: 1, cashMult: M.ONE_X_BPS,
      // per-runner risk temperament — the multiplier they're happy to bank at
      comfort: personality === 'cautious' ? 2.0 : personality === 'greedy' ? 22.0 : 6.5,
      rx: null, ry: null, bob: id * 1.7,
    };
  }

  function startRun() {
    if (S.phase !== 'idle' && S.phase !== 'ended') return;
    if (rgLocked()) { rgSurface(); return; }   // RG-C8: forced-idle / self-exclusion blocks the NEXT start only
    if (S.balance < MIN_BET) S.balance += START_BALANCE; // demo top-up
    if (S.bet > S.balance) S.bet = Math.max(MIN_BET, Math.floor(S.balance / BET_STEP) * BET_STEP);
    S.balance -= S.bet;
    rgReport('stake.placed', { amount: S.bet / 100, mode: 'solo', ts: rgTs() });   // RG-C8: report the stake
    var seed = R.makeSeed();
    S.round = { seed: seed, seedHash: R.fnv1a(seed), rng: R.mulberry32(R.seedToInt(seed)) };
    // R11: LOCK the difficulty for this round now — the entry/idle selector can't change it mid-descent.
    S.round.difficulty = M.coerceDiff(S.difficulty);
    // Solo is a 4-runner board (you + 3 NPCs — matches the sketch); the full roster is only
    // for filling a Winner-Takes-All pot lobby.
    S.runners = [makeRunner(0, 'You', PLAYER_COLOR, true, 'human')]
      .concat(NPCS.slice(0, 3).map(function (n, i) { return makeRunner(i + 1, n.name, n.color, false, n.personality, n.voice); }));
    S.displayMult = 1;
    S.cashFx = null;
    S.result = null;
    S.banner = null;
    S.pending = null;
    resetBeats();                                  // clear any lingering death/win/beat FX from the last round
    A.startAmbient();                              // torchlit room-tone bed (idempotent; no-op headless) — first round gesture
    S.roundCount++;
    S.cameraDepth = 0; S.camTarget = 0; S.camBeat = null; S.torchPulse = 0; S.shiftSlide = 0;
    // who leads rotates each round (round 1 → runner 1 first, round 2 → runner 2, …) so
    // it's never always you; within a round it rotates again per section.
    S.leadBase = S.roundCount % S.runners.length;
    $('banner').hidden = true;
    clearChat();
    say(randNpc(-1), CHAT.intro, null, 1);
    beginSection(0);
  }

  function tilesFor() { return M.TILES; }
  function freshTiles() { var a = []; for (var i = 0; i < S.section.tiles.length; i++) if (S.section.tiles[i] === 'unknown') a.push(i); return a; }
  function provenTiles() { var a = []; for (var i = 0; i < S.section.tiles.length; i++) if (S.section.tiles[i] === 'proven') a.push(i); return a; }

  function armBombs() {
    var fresh = freshTiles();
    if (fresh.length === 0) { S.section.bombSet = new Set(); return; }
    // R11: the round's difficulty was snapshotted at start (S.round.difficulty). Solo only — WTA has
    // no S.round.difficulty, so this coerces to NORMAL, keeping the WTA draw stream byte-identical.
    var count = M.bombCountFor(S.section.index, S.section.shoveStep, fresh.length, S.round && S.round.difficulty);
    var shuffled = seededShuffle(fresh, S.round.rng);
    S.section.bombSet = new Set(shuffled.slice(0, count));
  }

  function beginSection(s) {
    var T = M.TILES;
    S.section = { index: s, T: T, shoveStep: 0, tiles: [], bombSet: new Set() };
    for (var i = 0; i < T; i++) S.section.tiles.push('unknown');

    // turn order: rotate the lead each section so nobody keeps a first-mover edge
    var n = S.runners.length;
    var base = (S.leadBase + s) % n;
    S.order = [];
    S.runners.forEach(function (r) { r.turnPos = -1; });
    for (var k = 0; k < n; k++) {
      var idx = (base + k) % n;
      if (S.runners[idx].alive && !S.runners[idx].cashed) { S.runners[idx].turnPos = S.order.length; S.order.push(idx); }
    }
    S.turnIdx = 0;

    // arm the bombs shown during the PEEK, then we scramble them when the spin starts
    armBombs();
    S.peekBombs = new Set(S.section.bombSet);
    S.peekMult = M.pioneerFactor(T, S.peekBombs.size);
    S.reshuffled = false;
    say(randNpc(-1), S.peekBombs.size >= 3 ? CHAT.peekHi : CHAT.peekLo, { n: S.peekBombs.size }, 0.6);
    S.phase = 'shuffle';
    S.tShuffle = PEEK_MS + SPIN_MS;
    S.shuffleWhooshed = false;   // fire the carousel whoosh once, when the tiles start rolling
    A.playRiser();               // audio (G3.9): tension riser as the section is revealed (peek → spin)
    updateHud();
  }

  function setActive(runnerIdx) {
    S.active = runnerIdx;
    S.phase = 'turn';
    var r = S.runners[runnerIdx];
    if (r.isYou) { S.tTurn = TURN_MS; S.tickAcc = 0; A.playTurnStart(); }   // audio (G3.9): your-turn torch swell
    else { S.tThink = THINK_MIN + Math.random() * (THINK_MAX - THINK_MIN); r._thinkTotal = S.tThink; setDeliberation(r); }
    updateHud();
  }

  // NPC deliberation (G3.8): pick 1-2 COSMETIC candidate tiles the acting NPC will visibly lean toward
  // and retreat from during its existing THINK window. Uses Math.random only (never the money rng), and
  // the ACTUAL pick stays npcChoose / wtaNpcPick — this changes pacing/position, never the decision.
  function setDeliberation(r) {
    if (reduceMotion) { r._delib = null; return; }
    var pool = (S.mode === 'wta') ? freshTiles() : freshTiles().concat(provenTiles());
    if (!pool.length) { r._delib = null; return; }
    var a = pool[Math.floor(Math.random() * pool.length)];
    var b = pool.length > 1 ? pool[Math.floor(Math.random() * pool.length)] : a;
    r._delib = (b === a) ? [a] : [a, b];
  }

  // ---- a runner commits to a tile ----
  function commitPick(runnerIdx, tile) {
    var r = S.runners[runnerIdx];
    var isProven = S.section.tiles[tile] === 'proven';
    var isPioneer = !isProven;
    var fresh = freshTiles();
    var bombCount = S.section.bombSet.size;
    var isBomb, factor;
    if (isPioneer) {
      isBomb = S.section.bombSet.has(tile);
      factor = M.pioneerFactor(fresh.length, bombCount);
    } else {
      isBomb = false;   // a proven tile is safe for EVERYONE who follows
      factor = 1;       // …but they earn nothing — the pioneer already claimed the multiplier
    }
    S.pending = { runnerIdx: runnerIdx, tile: tile, isBomb: isBomb, isPioneer: isPioneer,
      factor: factor, freshTotal: fresh.length, bombCount: bombCount };
    S.phase = 'reveal';
    S.tReveal = REVEAL_MS;
    A.playPluck();                       // audio (R1): plucked-string cue as a hatch is chosen
    updateHud();
  }

  function applyReveal() {
    var p = S.pending, r = S.runners[p.runnerIdx];
    S.camPushTarget = 0;                 // the held-breath push relaxes as the seal flips
    r.path[S.section.index] = p.tile;
    S.tileFx = { tile: p.tile, section: S.section.index, t: 0, dur: reduceMotion ? 0 : 300 };
    var _rl = layout(); spawnBurst(tileCX(p.tile, _rl), rowY(S.section.index, _rl), p.isBomb ? 'bomb' : (p.isPioneer ? 'safe' : 'follow'));
    if (p.isBomb) {
      r.alive = false; r.diedSection = S.section.index;
      S.section.tiles[p.tile] = 'bomb';
      if (!reduceMotion) S.shakeAmp = r.isYou ? 9 : 5; // your bomb hits harder
      beginDeathBeat(p.tile, S.section.index, r.isYou);   // G3.3: crack + fall (+ hit-stop/desat/plunge if it's you)
      if (r.isYou) {
        A.playFall(); sayVoice('grinder', CHAT.voiceBustDry, null, 0.9);   // audio (R1): falling whoosh + abrupt all-stop (no explosion)
        S.phase = 'crash'; S.tCrash = CRASH_MS; updateHud(); return;
      }
      A.playFallDistant();               // NPC death: a rival falls, further off (no hit-stop / desat)
      S.flash = 0.55;
      var bspk = randNpc(p.runnerIdx); say(bspk, poolFor(CHAT.bomb, 'bomb', bspk), { who: r.name }, 0.85);
      A.playThud();                      // shove start (G3.9): the bridge slams to reset after a fall
      S.phase = 'shove'; S.tShove = SHOVE_MS; updateHud(); return;
    }
    r.depth = S.section.index + 1;
    if (p.isPioneer) S.section.tiles[p.tile] = 'proven';
    r.rawMult *= p.factor;               // every runner banks their own multiplier
    (p.isPioneer ? A.playStepPioneer() : A.playStep());   // audio (G3.9): risk reveal flare vs plain step
    A.playHatchOpen();                   // audio (R1): wooden hatch-open thunk as the floor holds and opens
    if (p.isPioneer) {   // R22: a pioneer's SAFE hatch-open IS the boss's biwa pluck — he opened the way.
      // Pitch = STRUCTURAL depth ONLY (section index, clamped to the 6 samples). NEVER bet/win/streak/session
      // (RG-C5). Every pioneer reveal is preceded by the 700ms suspense beat, so successive plucks are ≥~700ms
      // apart → the one-shot boss bloom below stays well under 1.5Hz.
      if (A.biwaTwang) A.biwaTwang[Math.min(S.section.index, 5)]();
      try { if (window.MazeBoss && typeof window.MazeBoss.pluck === 'function') window.MazeBoss.pluck(); } catch (e) {}   // one-shot biwa-side bloom on #boss-hud (reduced-motion: no bloom)
    }
    if (p.isPioneer) {   // G4.2: cast reactions — a taunter needles YOUR pioneer pick, others get generic banter
      if (r.isYou) sayVoice('taunter', CHAT.voicePioneerTaunt, null, 0.35);
      else { var pspk = randNpc(p.runnerIdx); say(pspk, poolFor(CHAT.pioneer, 'pioneer', pspk), null, 0.25); }
    } else if (r.isYou) {
      sayVoice('bottler', CHAT.voiceFollowApprove, null, 0.3);   // G4.2: a nervous bottler approves YOUR safe follow
    }
    S.phase = 'hold'; S.tHold = SOLO_HOLD_MS;             // G3.2: seal-ring beat + mult catch-up before the shove
    updateHud();
  }

  function afterShove() {
    S.section.shoveStep++;   // a real pick shoves the bridge
    armBombs();
    advanceTurn();
  }

  function advanceTurn() {
    S.turnIdx++;
    if (S.turnIdx < S.order.length) { setActive(S.order[S.turnIdx]); return; }
    sectionComplete();
  }

  function sectionComplete() {
    if (!you().alive || you().cashed) return; // your round already ended
    var next = S.section.index + 1;
    if (next >= M.SECTIONS) { cashOut(true); return; }
    S.nextSection = next;
    S.phase = 'gap'; S.tGap = GAP_MS;
    updateHud();
  }

  // an NPC decides to bank and leave the bridge (no pick → no shove)
  function npcCashOut(r) {
    r.cashed = true;
    r.cashMult = M.displayMultBps(r.rawMult);
    S.cashFx = { name: r.name, mult: r.cashMult, x: r.rx, y: r.ry, color: r.color, t: 0, dur: 950 };
    A.playCash();
    var cspk = randNpc(r.id); say(cspk, poolFor(CHAT.cash, 'cash', cspk), { who: r.name, mult: M.formatX(r.cashMult) }, 0.7);
    S.phase = 'cashout'; S.tCashout = 620;
    updateHud();
  }

  // NPC turn: weigh cashing out vs pushing on, like a real player
  function npcDecide(r) {
    var fresh = freshTiles();
    var bombCount = S.section.bombSet.size;
    var danger = bombCount / Math.max(1, fresh.length);
    if (r.depth >= 1) {
      var mult = M.displayMultBps(r.rawMult) / M.ONE_X_BPS;
      var satisfied = Math.min(1.5, mult / r.comfort);        // near/over their comfort mult?
      var cashChance = Math.min(0.9, (0.12 + 0.72 * danger) * satisfied);
      if (Math.random() < cashChance) return { cash: true };
    }
    return { cash: false, tile: npcChoose(r) };
  }

  function cashOut(reachedGoal) {
    if (!you().alive) return;
    var displayBps = M.displayMultBps(you().rawMult);
    var payout = M.settleCents(S.bet, displayBps);   // amount is fixed here (no rng) — the beat is presentation only
    A.playWin();                                     // identical fanfare every time (RG-C5)
    if (reachedGoal) say(randNpc(0), CHAT.goal, { who: 'You' }, 1);
    else say(randNpc(0), CHAT.youCash, { mult: M.formatX(displayBps) }, 0.8);
    // G4.2: grudging respect from a taunter — keyed on the fixed depth-milestone table (winTier), never the amount
    if (winTier(you().depth) >= 1) sayVoice('taunter', CHAT.voiceBigCashRespect, null, 0.5);
    S.banner = { kind: 'win', payout: payout, multBps: displayBps, profit: payout - S.bet,
      reachedGoal: !!reachedGoal, section: you().depth };
    // G3.4: hold a celebration beat (coin sparks stream to BALANCE) BEFORE crediting + banner. The credit
    // is deferred so the readout ticks up as the coins land, not the instant before. reduceMotion → skip.
    if (beginWinBeat(you().depth)) { S._pendingCredit = payout; S.phase = 'winbeat'; S.tWin = WIN_BEAT_MS; updateHud(); return; }
    S.balance += payout;
    endRound('win');
  }

  function autoStop() {
    if (you().depth >= 1) { cashOut(false); return; }
    S.balance += S.bet;
    S.banner = { kind: 'push', payout: S.bet };
    endRound('push');
  }

  function crashEnd() {
    // R15 (jesse nit 6a): cite the multiplier the HUD ACTUALLY DISPLAYED at the moment of death, not the
    // RTP-folded rawMult reading. The top-left MULTIPLIER shows ONE_X (1.00x) until you've banked a safe
    // tile (depth>=1) — so a first-pick death that only ever showed 1.00x must recap "1.00x", never the
    // 0.96x rawMult fold. Display-string alignment ONLY — money/settlement still uses the exact rawMult
    // (untouched below and everywhere else). Mirrors updateHud's cashBps display expression exactly.
    var shownBps = (you() && you().depth >= 1) ? M.displayMultBps(you().rawMult) : M.ONE_X_BPS;
    S.banner = { kind: 'loss', betLost: S.bet, section: S.section.index + 1,
      reachedMult: shownBps };
    endRound('loss');
  }

  // =====================================================================
  //  DESCENT LOG (G4.1) — presentation-only session memory. Solo-only concept: WTA's rail already
  //  shows its own live pot/alive read (H1). Guarded in try/catch everywhere; smoke.mjs and file://
  //  have no localStorage, so every access degrades to '--' silently, never throws.
  // =====================================================================
  var _descentLogCache = null;
  function readDescentLog() {
    if (_descentLogCache) return _descentLogCache;
    var d = null, b = null, s = null;
    try { if (window.localStorage) { d = window.localStorage.getItem('mr_deepest'); b = window.localStorage.getItem('mr_bestx'); s = window.localStorage.getItem('mr_streak'); } } catch (e) {}
    _descentLogCache = { deepest: d, bestx: b, streak: s };
    return _descentLogCache;
  }
  function writeDescentLog(patch) {
    _descentLogCache = null;   // next read re-hits storage (cheap; writes are once-per-round, not per-frame)
    try {
      if (!window.localStorage) return;
      if (patch.deepest != null) window.localStorage.setItem('mr_deepest', String(patch.deepest));
      if (patch.bestx != null) window.localStorage.setItem('mr_bestx', patch.bestx);
      if (patch.streak != null) window.localStorage.setItem('mr_streak', String(patch.streak));
    } catch (e) {}
  }
  // updates the log after a SOLO round settles (mr_deepest = max section reached, mr_bestx = best
  // banked multiplier string, mr_streak = consecutive cash-outs, breaks on bust). Returns true when
  // this run beat the deepest-ever record — the ONLY thing that drives the banner's fixed
  // 'NEW DEEPEST DESCENT' kicker (module-const flourish, never scaled by depth or money).
  function updateDescentLog(result) {
    var log = readDescentLog();
    var prevDeepest = log.deepest != null ? (parseInt(log.deepest, 10) || 0) : 0;
    var depth = you() ? you().depth : 0;
    var newRecord = depth > prevDeepest;
    var hadPrior = prevDeepest > 0;   // a "record" implies history: the first-ever run writes the log silently
    var patch = {};
    if (newRecord) patch.deepest = depth;
    if (result === 'win') {
      var displayBps = M.displayMultBps(you().rawMult);
      var prevX = log.bestx ? (parseFloat(log.bestx) || 0) : 0;
      if (displayBps / M.ONE_X_BPS > prevX) patch.bestx = M.formatX(displayBps);
      var prevStreak = log.streak != null ? (parseInt(log.streak, 10) || 0) : 0;
      patch.streak = prevStreak + 1;
    } else if (result === 'loss') {
      patch.streak = 0;
    }
    writeDescentLog(patch);
    return newRecord && hadPrior;
  }

  function endRound(result) {
    S.result = result;
    S.phase = 'ended';
    S.lastFair = { seed: S.round.seed, hash: S.round.seedHash, diff: S.round.difficulty };  // R11: record the mode this round actually ran
    if (S.banner) S.banner.newDeepest = updateDescentLog(result);   // G4.1: presentation-only, no money effect
    // RG-C8 (R19): report the settlement (credit already applied by this point — deferred-credit path intact).
    var _stake = S.bet / 100;
    var _returned = (result === 'loss') ? 0 : ((S.banner && S.banner.payout != null ? S.banner.payout : 0) / 100);
    rgReport('round.settled', { stake: _stake, returned: _returned, net: _returned - _stake, ts: rgTs() });
    showBanner();
    updateHud();
  }

  // ---- NPC decision ----
  function npcChoose(r) {
    var fresh = freshTiles(), proven = provenTiles();
    var danger = S.section.bombSet.size / Math.max(1, fresh.length);
    var wantFollow = false;
    if (r.personality === 'cautious') wantFollow = proven.length > 0;
    else if (r.personality === 'balanced') wantFollow = proven.length > 0 && danger > 0.45;
    else wantFollow = proven.length > 0 && danger > 0.7; // greedy: only follow if truly nasty
    var pool = (wantFollow && proven.length) ? proven : (fresh.length ? fresh : proven);
    return pool[Math.floor(Math.random() * pool.length)];
  }

  // =====================================================================
  //  WINNER-TAKES-ALL — lobby, spinner, pot round (last runner standing)
  //  Every seat antes the same stake into one pot. Bombs stay CONSTANT each section
  //  (no ramp). A spinner picks who pioneers first; the pack crosses together on a safe
  //  panel; a bomb takes the pioneer out. Play runs until one runner is left — they take
  //  the pot minus the house edge. Fair by symmetry (uniform spinner ⇒ each seat wins 1/N).
  // =====================================================================
  function setMode(m) {
    if (m !== 'solo' && m !== 'wta') return;
    if (S.phase !== 'idle' && S.phase !== 'ended' && S.phase !== 'lobby') return; // no switching mid-round
    if (m === 'wta') hideEntry();   // R7: toggling to WTA while the entry screen is up dismisses it (lobby takes over)
    S.mode = m;
    S.section = null; S.wta = null; S.pending = null; S.cashFx = null;
    S.result = null; S.banner = null; S.runners = [];
    $('banner').hidden = true;
    // G4 fix: updateLobbyDom() only runs (and re-hides #lobby) while S.mode === 'wta' (see updateHud), so
    // switching AWAY from a WTA lobby (a real, always-clickable path — updateModeToggle allows it) left the
    // full-stage .lobby overlay visible-but-invisible-looking, silently eating every board click underneath
    // it. Force it closed here; wtaEnterLobby() (below) re-opens it the instant we switch back into 'wta'.
    var lobBox = $('lobby'); if (lobBox) lobBox.hidden = true;
    if (m === 'wta') wtaEnterLobby();
    else { S.phase = 'idle'; clearChat(); }
    updateModeToggle();
    updateHud(); updateTimerHud();
  }

  function wtaEnterLobby() {
    S.mode = 'wta';
    S.phase = 'lobby';
    S.section = null; S.wta = null; S.pending = null; S.result = null; S.banner = null;
    S.runners = []; S.cameraDepth = 0; S.camTarget = 0; S.camBeat = null; S.torchPulse = 0; S.shiftSlide = 0;
    $('banner').hidden = true;
    var op = (S.lobby && S.lobby.stakeOp) || 10;
    S.lobby = {
      stakeOp: op, stakeCents: op * OP_CENTS,
      countdownMs: WTA_LOBBY_MS, totalMs: WTA_LOBBY_MS,
      joined: false, created: false, seats: [], joinTick: 0,
    };
    clearChat();
    pushChatRaw('table', 'rgba(138,151,169,0.9)', 'winner takes the whole pot · good luck');
    // G4.3 (jesse BLOCKER): OP is an undefined currency the first time a player sees it — a one-time
    // coachmark in the lobby card explains it, gated so it can never show twice (localStorage +
    // an in-memory guard so a no-localStorage session — file://, smoke — still only shows it once).
    var cm = $('lobby-coachmark');
    if (cm) cm.hidden = !shouldShowOpCoach();
    updateHud(); updateTimerHud();
  }
  var _opCoachShown = false;
  function shouldShowOpCoach() {
    if (_opCoachShown) return false;
    var seen = false;
    try { if (window.localStorage) seen = !!window.localStorage.getItem('mr_seen_op'); } catch (e) {}
    _opCoachShown = true;
    if (seen) return false;
    try { if (window.localStorage) window.localStorage.setItem('mr_seen_op', '1'); } catch (e) {}
    return true;
  }

  function wtaSetStake(op) {
    if (!S.lobby || S.phase !== 'lobby') return;
    S.lobby.stakeOp = op; S.lobby.stakeCents = op * OP_CENTS;
    updateHud();
  }
  function wtaJoinToggle() {
    var lob = S.lobby; if (!lob || S.phase !== 'lobby') return;
    if (!lob.joined) {
      if (S.balance < lob.stakeCents) S.balance += START_BALANCE; // demo top-up
      lob.joined = true;
      pushChatRaw('You', PLAYER_COLOR, 'joined the table');
    } else { lob.joined = false; }
    updateHud();
  }
  function wtaCreateLobby() {
    var lob = S.lobby; if (!lob || S.phase !== 'lobby') return;
    lob.created = true; lob.totalMs = WTA_CREATE_MS; lob.countdownMs = WTA_CREATE_MS;
    if (!lob.joined) wtaJoinToggle();
    pushChatRaw('You', PLAYER_COLOR, 'opened a lobby · 2:00 to fill');
    updateHud();
  }
  function wtaMaybeAddJoiner() {
    var lob = S.lobby; if (!lob) return;
    if (lob.seats.length >= WTA_FIELD - 1) return;
    if (Math.random() < 0.6) {
      var used = {}; lob.seats.forEach(function (s) { used[s.name] = 1; });
      var pool = NPCS.filter(function (n) { return !used[n.name]; });
      var pick = pool.length ? pool[Math.floor(Math.random() * pool.length)]
        : { name: 'P' + (lob.seats.length + 2), color: '#94a3b8', personality: 'balanced', voice: 'grinder' };
      lob.seats.push({ name: pick.name, color: pick.color, personality: pick.personality, voice: pick.voice });
      pushChatRaw(pick.name, pick.color, 'joined the table');
    }
  }

  function updateLobby(dt) {
    var lob = S.lobby; if (!lob) return;
    lob.countdownMs -= dt;
    lob.joinTick += dt;
    if (lob.joinTick >= WTA_JOIN_STEP_MS) { lob.joinTick -= WTA_JOIN_STEP_MS; wtaMaybeAddJoiner(); }
    // a created lobby fires early once it's full
    if (lob.created && lob.joined && lob.seats.length >= WTA_FIELD - 1 && lob.countdownMs > 3000) lob.countdownMs = 3000;
    updateTimerHud();
    updateLobbyDom();
    if (lob.countdownMs <= 0) {
      if (lob.joined) wtaStartRound();
      else { lob.countdownMs = lob.totalMs; } // no human in the seat — wait for a join
    }
  }

  function wtaStartRound() {
    if (S.phase !== 'lobby' || !S.lobby) return;   // only fire from a lobby (button is hidden otherwise)
    if (rgLocked()) { rgSurface(); return; }       // RG-C8: forced-idle / self-exclusion blocks a new WTA ante
    var lob = S.lobby;
    var seats = [{ you: true, name: 'You', color: PLAYER_COLOR, personality: 'human' }]
      .concat(lob.seats.slice(0, WTA_FIELD - 1));
    var used = {}; seats.forEach(function (s) { used[s.name] = 1; });
    var pool = NPCS.filter(function (n) { return !used[n.name]; }), pi = 0;
    while (seats.length < WTA_FIELD) {
      var n = pool[pi++] || { name: 'Bot' + seats.length, color: '#94a3b8', personality: 'balanced', voice: 'grinder' };
      if (used[n.name]) continue; used[n.name] = 1;
      seats.push({ name: n.name, color: n.color, personality: n.personality, voice: n.voice });
    }
    var stakeCents = lob.stakeCents;
    if (S.balance < stakeCents) S.balance += START_BALANCE;
    S.balance -= stakeCents;                     // only YOUR ante is real money
    rgReport('stake.placed', { amount: stakeCents / 100, mode: 'wta', ts: rgTs() });   // RG-C8: report the WTA ante
    var seed = R.makeSeed();
    S.round = { seed: seed, seedHash: R.fnv1a(seed), rng: R.mulberry32(R.seedToInt(seed)) };
    S.runners = seats.map(function (st, i) {
      return makeRunner(i, st.you ? 'You' : st.name, st.you ? PLAYER_COLOR : st.color, st.you, st.personality, st.voice);
    });
    var field = S.runners.length;
    S.wta = {
      stakeCents: stakeCents, field: field, potCents: M.wtaPotCents(field, stakeCents),
      payoutBps: M.wtaPayoutBps(field), frontier: 0, aliveCount: field,
      turnPtr: 0, ff: false, winner: -1, cleared: {},
    };
    S.roundCount++;
    S.cameraDepth = 0; S.camTarget = 0; S.camBeat = null; S.torchPulse = 0; S.shiftSlide = 0;
    S.displayMult = 1; S.cashFx = null; S.pending = null;
    S.banner = null; S.result = null;
    resetBeats();                                  // clear any lingering death/win/spinner FX
    A.startAmbient();                              // torchlit bed (idempotent; no-op headless) — round-start gesture
    $('banner').hidden = true;
    clearChat();
    say(randNpc(-1), CHAT.wtaIntro, null, 1);
    wtaBeginSection(0, false);
    wtaSpinStart();
    updateHud();
  }

  function wtaBeginSection(idx, reArm) {
    var T = M.WTA_TILES;
    S.section = { index: idx, T: T, shoveStep: 0, tiles: [], bombSet: new Set() };
    for (var i = 0; i < T; i++) S.section.tiles.push('unknown');
    wtaArmBombs();
  }
  function wtaArmBombs() {
    var fresh = freshTiles();
    var count = Math.min(M.WTA_BOMBS, Math.max(0, fresh.length - 1)); // always leave ≥1 safe panel
    var shuffled = seededShuffle(fresh, S.round.rng);
    S.section.bombSet = new Set(shuffled.slice(0, count));
  }

  function wtaSpinStart() {
    S.phase = 'spin';
    S.tSpin = WTA_SPIN_MS;
    S.spinIdx = -1;
    S.spinTrail = [];                                          // fresh comet trail on the lit token
    S.spinPick = Math.floor(S.round.rng() * S.runners.length); // uniform → fair first pioneer
    A.playRiser();                                            // audio (G3.9): riser building into the who-first spin
    updateHud();
  }
  function wtaSpinEnd() {
    S.wta.turnPtr = S.spinPick;
    var r = S.runners[S.spinPick];
    A.playThud();                                             // landing clunk (G3.6/3.9)
    if (!reduceMotion) { S.seatFlare = { idx: S.spinPick, t: 0, dur: SEAT_FLARE_MS }; S.stripSweep = STRIP_SWEEP_MS; }
    say(randNpc(S.spinPick), CHAT.wtaFirst, { who: r.isYou ? 'You' : r.name }, 0.9);
    wtaSetPioneer(S.spinPick);
  }
  function wtaSetPioneer(idx) {
    S.active = idx; S.phase = 'turn';
    var r = S.runners[idx];
    if (r.isYou) { S.tTurn = S.wta.ff ? 700 : WTA_TURN_MS; S.tickAcc = 0; if (!S.wta.ff) A.playTurnStart(); }   // audio (G3.9)
    else { S.tThink = S.wta.ff ? 50 : (THINK_MIN * 0.5 + Math.random() * 350); r._thinkTotal = S.tThink; if (!S.wta.ff) setDeliberation(r); }
    updateHud();
  }
  function wtaNpcPick() { var f = freshTiles(); return f[Math.floor(Math.random() * f.length)]; }
  function wtaNextPioneer() {
    var n = S.runners.length;
    for (var k = 0; k < n; k++) {
      S.wta.turnPtr = (S.wta.turnPtr + 1) % n;
      if (S.runners[S.wta.turnPtr].alive) { wtaSetPioneer(S.wta.turnPtr); return; }
    }
  }

  function wtaCommit(idx, tile) {
    if (S.phase !== 'turn' || idx !== S.active) return;
    if (S.section.tiles[tile] !== 'unknown') return;
    var isBomb = S.section.bombSet.has(tile);
    S.pending = { runnerIdx: idx, tile: tile, isBomb: isBomb, isPioneer: true,
      factor: 1, freshTotal: freshTiles().length, bombCount: S.section.bombSet.size };
    S.phase = 'reveal'; S.tReveal = S.wta.ff ? 120 : WTA_REVEAL_MS;
    A.playPluck();                       // audio (R1): plucked-string cue as a hatch is chosen
    updateHud();
  }

  function wtaApplyReveal() {
    var p = S.pending, r = S.runners[p.runnerIdx];
    S.camPushTarget = 0;                            // the held-breath push relaxes as the panel flips
    r.path[S.section.index] = p.tile;
    S.tileFx = { tile: p.tile, section: S.section.index, t: 0, dur: reduceMotion ? 0 : 280 };
    var _wl = layout(); spawnBurst(tileCX(p.tile, _wl), rowY(S.section.index, _wl), p.isBomb ? 'bomb' : (p.isPioneer ? 'safe' : 'follow'));
    if (p.isBomb) {
      r.alive = false; r.diedSection = S.section.index; S.wta.aliveCount--;
      S.section.tiles[p.tile] = 'bomb';
      if (!reduceMotion) S.shakeAmp = r.isYou ? 9 : 5;
      beginDeathBeat(p.tile, S.section.index, r.isYou);   // full for you, mini shatter for a rival (G3.3/3.7)
      if (r.isYou) sayVoice('grinder', CHAT.voiceBustDry, null, 0.6);   // G4.2: dry, never cruel — only your ante was real
      else { var wbspk = randNpc(p.runnerIdx); say(wbspk, poolFor(CHAT.wtaBomb, 'bomb', wbspk), { who: r.name }, 0.9); }
      wtaMaybeFinalTwo();                                 // G3.7: down-to-you-and-{name} cinematic + stinger
      if (r.isYou) {
        S.wta.ff = true; A.playFall();                    // audio (R1): falling whoosh + abrupt all-stop → fast-forward
        S.phase = 'crash'; S.tCrash = CRASH_MS * 0.55;
      } else {
        S.flash = 0.55; A.playFallDistant(); A.playThud();
        S.phase = 'shove'; S.tShove = S.wta.ff ? 90 : WTA_SHOVE_MS;
      }
    } else {
      S.section.tiles[p.tile] = 'proven';
      for (var i = 0; i < S.section.T; i++) if (i !== p.tile && S.section.tiles[i] === 'unknown') S.section.tiles[i] = 'gone';
      S.wta.cleared[S.section.index] = p.tile;
      // ONLY the pioneer steps onto the panel now — the pack waits for the reveal beat
      r.depth = S.section.index + 1; r.path[S.section.index] = p.tile;
      A.playStepPioneer(); A.playHatchOpen();             // audio (G3.9/R1): fresh-tile pioneer step + hatch-open thunk
      if (r.isYou) sayVoice('taunter', CHAT.voicePioneerTaunt, null, 0.3);   // G4.2: taunter needles YOUR pick
      else { var wcspk = randNpc(p.runnerIdx); say(wcspk, poolFor(CHAT.wtaClear, 'pioneer', wcspk), null, 0.22); }
      S.phase = 'hold'; S.tHold = S.wta.ff ? 130 : WTA_HOLD_MS;
    }
    updateHud();
  }

  // G3.7: the instant the field drops to exactly two AND you are one of them — dim + twin spotlights +
  // 'DOWN TO YOU AND {NAME}' + a single tension stinger. Fires once per round.
  function wtaMaybeFinalTwo() {
    if (!S.wta || S.wta._finalTwoFired) return;
    if (S.wta.aliveCount !== 2 || !you() || !you().alive) return;
    S.wta._finalTwoFired = true;
    var seats = [], otherName = '·';
    for (var i = 0; i < S.runners.length; i++) if (S.runners[i].alive) { seats.push(i); if (!S.runners[i].isYou) otherName = S.runners[i].name; }
    A.playStinger();
    S.finalTwo = { t: 0, dur: FINALTWO_MS, other: otherName, seats: seats };   // visual dim gated in render
  }

  // after the reveal beat, the rest of the living pack crosses onto the proven panel together
  function wtaPackFollow() {
    var idx = S.section.index, tile = S.wta.cleared[idx];
    S.runners.forEach(function (rr) { if (rr.alive && rr.depth <= idx) { rr.depth = idx + 1; rr.path[idx] = tile; } });
    S.wta.frontier = idx + 1;
    A.playStep();
    S.phase = 'follow'; S.tFollow = S.wta.ff ? 110 : WTA_FOLLOW_MS;
    updateHud();
  }

  function wtaAfterResolve() {
    if (S.wta.aliveCount <= 1) { wtaWinner(); return; }
    if (S.section.index > 400) { wtaWinner(); return; } // theoretical safety cap
    if (S.wta.frontier > S.section.index) wtaBeginSection(S.wta.frontier, false); // pack crossed → next section
    else wtaBeginSection(S.section.index, true);                                   // bomb held → re-arm same
    wtaNextPioneer();
  }

  function wtaWinner() {
    var w = -1; for (var i = 0; i < S.runners.length; i++) if (S.runners[i].alive) { w = i; break; }
    S.wta.winner = w;
    var r = w >= 0 ? S.runners[w] : null;
    if (r && r.isYou) {
      var payout = M.settleCents(S.wta.stakeCents, S.wta.payoutBps);   // fixed amount; the beat is presentation only
      A.playWin();                                                     // identical fanfare every time (RG-C5)
      say(randNpc(w), CHAT.wtaWinOther, { who: 'You' }, 1);
      // G4.2: grudging respect — keyed on the fixed depth-milestone table (winTier), never the pot amount
      if (S.section && winTier(S.section.index) >= 1) sayVoice('taunter', CHAT.voiceBigCashRespect, null, 0.5);
      S.banner = { kind: 'wtawin', payout: payout, profit: payout - S.wta.stakeCents,
        potCents: S.wta.potCents, stake: S.wta.stakeCents, multBps: S.wta.payoutBps, field: S.wta.field };
      S.result = 'win';
      // G3.4 celebration beat before the banner; credit deferred so coins land as BALANCE ticks. reduceMotion → skip.
      if (beginWinBeat(S.section ? S.section.index : 0)) { S._pendingCredit = payout; S.phase = 'winbeat'; S.tWin = WIN_BEAT_MS; updateHud(); return; }
      S.balance += payout;
    } else {
      say(randNpc(w), CHAT.wtaWinOther, { who: r ? r.name : '·' }, 1);
      S.banner = { kind: 'wtaloss', winner: r ? r.name : '·', stake: S.wta.stakeCents,
        potCents: S.wta.potCents, field: S.wta.field,
        diedSection: (you() && you().diedSection >= 0) ? you().diedSection + 1 : 0 };
      S.result = 'loss';
    }
    finishWtaEnd();
  }
  function finishWtaEnd() {
    S.phase = 'ended';
    S.lastFair = { seed: S.round.seed, hash: S.round.seedHash, diff: null };  // R11: pot mode has no difficulty ramp
    // RG-C8 (R19): report the WTA settlement (only YOUR ante is real money; the pot credit, if any, is applied).
    var _stake = (S.wta ? S.wta.stakeCents : 0) / 100;
    var _returned = (S.result === 'win' && S.banner && S.banner.payout != null) ? S.banner.payout / 100 : 0;
    rgReport('round.settled', { stake: _stake, returned: _returned, net: _returned - _stake, ts: rgTs() });
    showBanner();
    updateHud();
  }

  function updateWta(dt) {
    tweenCamera(dt, S.wta ? S.wta.frontier : 0);   // follow the pack — keep watching after you're out
    S.flash = Math.max(0, S.flash - dt / 280);
    S.shakeAmp = Math.max(0, S.shakeAmp - dt / 55);
    if (S.tileFx) { S.tileFx.t += dt; if (S.tileFx.t >= S.tileFx.dur) S.tileFx = null; }
    if (S.cashFx) { S.cashFx.t += dt; if (S.cashFx.t >= S.cashFx.dur) S.cashFx = null; }
    S.runners.forEach(function (r) { r.bob += dt * 0.004; });

    if (S.phase === 'lobby') { updateLobby(dt); return; }
    if (S.phase === 'spin') {
      S.tSpin -= dt;
      var sp = 1 - Math.max(0, S.tSpin) / WTA_SPIN_MS, eased = easeOutCubic(sp);
      var N = S.runners.length, TOTAL = 3 * N + S.spinPick;
      var idx = Math.floor(eased * TOTAL) % N;
      if (idx !== S.spinIdx) {
        S.spinIdx = idx; A.playTick();   // tick cadence already ramps with the easeOutCubic deceleration (G3.6)
        if (!reduceMotion) {             // comet after-image on the lit token (dense in the fast phase)
          var lr = S.runners[idx];
          if (lr && lr.rx != null) { (S.spinTrail = S.spinTrail || []).push({ x: lr.rx, y: lr.ry, color: lr.color, t: 0 }); if (S.spinTrail.length > 8) S.spinTrail.shift(); }
        }
      }
      updateTimerHud();
      if (S.tSpin <= 0) { S.tSpin = 0; S.spinIdx = S.spinPick; wtaSpinEnd(); }
    } else if (S.phase === 'turn') {
      var r = S.runners[S.active];
      if (r.isYou) {
        S.tTurn -= dt; S.tickAcc += dt;
        if (S.tickAcc >= 1000 && S.tTurn > 400) { S.tickAcc -= 1000; A.playTick(); }
        updateTimerHud();
        if (S.tTurn <= 0) { S.tTurn = 0; wtaCommit(S.active, wtaNpcPick()); } // time up → auto-pick a panel
      } else {
        S.tThink -= dt; if (S.tThink <= 0) wtaCommit(S.active, wtaNpcPick());
      }
    } else if (S.phase === 'reveal') { S.tReveal -= dt; if (S.tReveal <= 0) { if (pioneerBeatOn()) beginSuspense(); else wtaApplyReveal(); } }
    else if (S.phase === 'suspense') { S.tSuspense -= dt; if (S.tSuspense <= 0) wtaApplyReveal(); }   // G3.1
    else if (S.phase === 'hold') { S.tHold -= dt; if (S.tHold <= 0) wtaPackFollow(); }
    else if (S.phase === 'follow') { S.tFollow -= dt; if (S.tFollow <= 0) wtaAfterResolve(); }
    else if (S.phase === 'shove') { S.tShove -= dt; if (S.tShove <= 0) wtaAfterResolve(); }
    else if (S.phase === 'gap') { S.tGap -= dt; if (S.tGap <= 0) wtaAfterResolve(); }
    else if (S.phase === 'winbeat') { S.tWin -= dt; if (S.tWin <= 0) { S.balance += (S._pendingCredit || 0); S._pendingCredit = 0; finishWtaEnd(); } }   // G3.4
    else if (S.phase === 'crash') { S.tCrash -= dt; if (S.tCrash <= 0) wtaAfterResolve(); }
  }

  // =====================================================================
  //  LOOP
  // =====================================================================
  function update(dt) {
    // G3.3/3.4 hit-stop: hold ALL logic for a few ms while render keeps drawing — the freeze-frame punch.
    if (S.hitStop > 0) { S.hitStop = Math.max(0, S.hitStop - dt); return; }
    updateFx(dt);   // reveal particles + bloom decay + beat FX (both modes)
    if (S.mode === 'wta') { updateWta(dt); return; }
    tweenCamera(dt, you() ? you().depth : 0);
    S.flash = Math.max(0, S.flash - dt / 280);
    S.shakeAmp = Math.max(0, S.shakeAmp - dt / 55);   // decay camera shake
    if (S.tileFx) { S.tileFx.t += dt; if (S.tileFx.t >= S.tileFx.dur) S.tileFx = null; }
    if (S.cashFx) { S.cashFx.t += dt; if (S.cashFx.t >= S.cashFx.dur) S.cashFx = null; }
    S.runners.forEach(function (r) { r.bob += dt * 0.004; });
    // ease the displayed multiplier toward the true value (number roll).
    // Before you've cleared a section there's nothing to cash, so show a flat 1.00x
    // rather than the RTP-folded 0.97x (which would read as "already losing").
    var trueMult = (you() && you().depth >= 1) ? M.displayMultBps(you().rawMult) / M.ONE_X_BPS : 1;
    S.displayMult += (trueMult - S.displayMult) * Math.min(1, dt / 120);
    if (Math.abs(trueMult - S.displayMult) < 0.001) S.displayMult = trueMult;   // G3.5: settle EXACT at rest

    if (S.phase === 'shuffle') {
      S.tShuffle -= dt;
      if (S.tShuffle <= SPIN_MS && !S.reshuffled) { armBombs(); S.reshuffled = true; } // scramble under the covers
      if (S.tShuffle <= SPIN_MS && !S.shuffleWhooshed) { S.shuffleWhooshed = true; A.playWhoosh(); } // audio (G3.9): carousel start
      if (S.tShuffle <= 0) { setActive(S.order[0]); }
      updateTimerHud();
    } else if (S.phase === 'turn') {
      var r = S.runners[S.active];
      if (r.isYou) {
        S.tTurn -= dt;
        S.tickAcc += dt;
        if (S.tickAcc >= 1000 && S.tTurn > 400) { S.tickAcc -= 1000; A.playTick(); }
        updateTimerHud();
        if (S.tTurn <= 0) { S.tTurn = 0; autoStop(); }
      } else {
        S.tThink -= dt;
        if (S.tThink <= 0) {
          var d = npcDecide(r);
          if (d.cash) npcCashOut(r); else commitPick(S.active, d.tile);
        }
      }
    } else if (S.phase === 'reveal') {
      S.tReveal -= dt; if (S.tReveal <= 0) { if (pioneerBeatOn()) beginSuspense(); else applyReveal(); }
    } else if (S.phase === 'suspense') {
      S.tSuspense -= dt; if (S.tSuspense <= 0) applyReveal();       // G3.1: held breath, THEN the flip
    } else if (S.phase === 'hold') {
      S.tHold -= dt; if (S.tHold <= 0) { A.playThud(); S.phase = 'shove'; S.tShove = SHOVE_MS; updateHud(); } // G3.2 → shove
    } else if (S.phase === 'shove') {
      S.tShove -= dt; if (S.tShove <= 0) afterShove();
    } else if (S.phase === 'cashout') {
      S.tCashout -= dt; if (S.tCashout <= 0) advanceTurn();
    } else if (S.phase === 'winbeat') {
      S.tWin -= dt; if (S.tWin <= 0) { S.balance += (S._pendingCredit || 0); S._pendingCredit = 0; endRound('win'); }
    } else if (S.phase === 'crash') {
      S.tCrash -= dt; if (S.tCrash <= 0) crashEnd();
    } else if (S.phase === 'gap') {
      S.tGap -= dt; if (S.tGap <= 0) beginSection(S.nextSection);
    }
  }

  var lastTs = 0, nowTs = 0;
  function frame(ts) {
    if (!lastTs) lastTs = ts;
    var dt = Math.min(64, ts - lastTs); lastTs = ts; // cap so a tab-stall can't teleport motion
    nowTs = ts;
    syncSize();
    update(dt);
    render();
    tickMultHud(ts);
    requestAnimationFrame(frame);
  }

  // the ONE displayed multiplier string (eased during a round, EXACT at rest) — top-left, cash button, rail
  function liveMultText() { var mv = S.displayMult; return (mv >= 100 ? mv.toFixed(0) : mv.toFixed(2)) + 'x'; }
  function cashLabel() {
    var easedBps = Math.round(S.displayMult * M.ONE_X_BPS);   // DISPLAY only; the real payout uses exact rawMult
    return 'CASH OUT  ' + M.formatMoney(M.settleCents(S.bet, easedBps)) + '  ·  ' + liveMultText();
  }

  // eased multiplier count-up owns the HUD number during a round (updateHud sets it otherwise)
  function tickMultHud(ts) {
    if (S.phase === 'idle' || S.phase === 'ended' || S.phase === 'lobby') return;
    // H1.2: ember meter — eased charge, driven purely from the display value (solo: the climbing
    // multiplier saturating toward the deep end; WTA: the pack's descent progress). Presentation-only.
    var frac = (S.mode === 'wta') ? depthFactor() : (S.displayMult > 1 ? (1 - 1 / S.displayMult) : 0);
    var fe = $('mult-fill'); if (fe && fe.style) fe.style.width = (Math.max(0, Math.min(1, frac)) * 100).toFixed(1) + '%';
    if (S.mode === 'wta') { var f = S.wta ? S.wta.field : WTA_FIELD; $('mult-val').textContent = M.formatX(M.wtaPayoutBps(f)); return; }
    // G3.5: single source of truth — the eased top-left value ALSO drives the cash-out button + your rail row,
    // every frame, so all three read the same number while easing (they settle exact at rest).
    $('mult-val').textContent = liveMultText();
    var btn = $('btn-action');
    // R15 (jesse 6b): only re-light the CASH OUT label while the round is genuinely cashable — never during a
    // shuffle/spin/reveal hand-off. Belt-and-braces with updateActionButton so no stale frame reads CASH OUT.
    var cashablePhase = (S.phase === 'turn' || S.phase === 'shove' || S.phase === 'gap');
    if (btn && btn.classList && btn.classList.contains('is-cashout') && cashablePhase) btn.textContent = cashLabel();
    if (_railYouMult) { try { _railYouMult.textContent = liveMultText(); } catch (e) { _railYouMult = null; } }
  }

  // =====================================================================
  //  LAYOUT
  // =====================================================================
  function layout() {
    var tiles = S.section ? S.section.T : tilesFor();
    var labelW = VW < 460 ? 40 : 52;
    var railW = VW < 460 ? 42 : 50;
    var railX = VW - railW;
    var gap = tiles >= 5 ? 8 : 10;
    var avail = (railX - labelW) - gap * (tiles - 1);
    var tileW = Math.min(avail / tiles, 100);
    var totalW = tileW * tiles + gap * (tiles - 1);
    var startX = labelW + ((railX - labelW) - totalW) / 2;
    var rowPitch = Math.max(80, Math.min(120, VH * 0.2));
    var tileH = Math.min(rowPitch * 0.5, 52);
    var originY = VH * 0.5;
    return { tiles: tiles, tileW: tileW, tileH: tileH, gap: gap, startX: startX,
      rowPitch: rowPitch, originY: originY, railX: railX, railW: railW, labelW: labelW };
  }
  function rowY(rowIndex, L) { return L.originY + (rowIndex - S.cameraDepth) * L.rowPitch; }
  function tileX(tileIndex, L) { return L.startX + tileIndex * (L.tileW + L.gap); }
  function tileCX(tileIndex, L) { return tileX(tileIndex, L) + L.tileW / 2; }
  function sectionDir(sectionIndex) { return (sectionIndex % 2 === 0) ? 1 : -1; }
  function easeOutBack(t) { var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function easeInCubic(t) { return t * t * t; }
  // visible overshoot pop: 1 → ~1.15 → 1 (reference bar rejects <1.06 as imperceptible)
  function popBump(u) { if (u <= 0 || u >= 1) return 1; return 1 + 0.15 * Math.sin(Math.PI * u); }

  // ---- descent depth factor (G1): 0 at the first section, 1 at the deepest ----
  // Read off the EASED cameraDepth (not the raw section index) so darkening/cooling ramps smoothly
  // on a section advance with no pop. WTA descends past M.SECTIONS → clamps at 1 (fully deep).
  function depthFactor() { return Math.max(0, Math.min(1, S.cameraDepth / Math.max(1, M.SECTIONS - 1))); }

  // R2 depth-regime: which environmental band the ACTIVE section sits in (0 amber / 1 indigo / 2 crimson).
  // RG-C5: a pure section-index band lookup (never money/value), so the regime shifts only on a real descent.
  function regimeFor(sectionIdx) { return sectionIdx >= REGIME_CRIMSON ? 2 : sectionIdx >= REGIME_INDIGO ? 1 : 0; }
  function activeRegime() { return regimeFor(S.section ? S.section.index : 0); }

  // Camera scroll toward a new depth. A change of target (a section advance) fires an easeOutBack
  // overshoot beat + a one-shot torch-bloom pulse; otherwise it settles exponentially. reduceMotion
  // keeps the plain settle (no overshoot, no bloom).
  function tweenCamera(dt, camTarget) {
    if (camTarget !== S.camTarget) {
      var descending = camTarget > S.camTarget;
      if (!reduceMotion) {
        S.camBeat = { from: S.cameraDepth, to: camTarget, t: 0, dur: CAM_BEAT_MS };
        if (descending) { S.torchPulse = TORCH_PULSE_MS; S.shiftSlide = CASTLE_SHIFT_MS; }   // R2: lattice bloom + castle-shift shear
      }
      if (descending) A.playGroan();   // audio (R2): low wooden castle-shift groan on a section advance
      S.camTarget = camTarget;
    }
    if (S.camBeat) {
      S.camBeat.t += dt;
      var u = Math.min(1, S.camBeat.t / S.camBeat.dur);
      S.cameraDepth = S.camBeat.from + (S.camBeat.to - S.camBeat.from) * easeOutBack(u);
      if (u >= 1) { S.cameraDepth = S.camBeat.to; S.camBeat = null; }
    } else {
      S.cameraDepth += (camTarget - S.cameraDepth) * Math.min(1, dt / 130);
    }
    if (S.torchPulse > 0) S.torchPulse = Math.max(0, S.torchPulse - dt);
    if (S.shiftSlide > 0) S.shiftSlide = Math.max(0, S.shiftSlide - dt);   // R2: castle-shift shear timer
  }
  // R2: eased lateral shear offset for the castle-shift beat (a sine hump out-and-back → returns to rest).
  function castleShiftX() {
    if (reduceMotion || S.shiftSlide <= 0) return 0;
    return Math.sin((1 - S.shiftSlide / CASTLE_SHIFT_MS) * Math.PI) * CASTLE_SHIFT_PX;
  }

  // =====================================================================
  //  RENDER
  // =====================================================================
  function roundRect(x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));   // w/h can be transiently negative mid-tween; negative r throws IndexSizeError in arcTo
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // camera transform for a frame: the decaying bomb-shake AND the held-breath dolly-in (scale about
  // centre). Returns true when a save() was pushed (caller must restore). reduceMotion → no push.
  function applyCamera() {
    var shook = S.shakeAmp > 0.1;
    var pushed = !reduceMotion && S.camPush > 0.0015;
    if (!shook && !pushed) return false;
    ctx.save();
    if (pushed) { var pz = 1 + S.camPush; ctx.translate(VW * 0.5, VH * 0.5); ctx.scale(pz, pz); ctx.translate(-VW * 0.5, -VH * 0.5); }
    if (shook) ctx.translate((Math.random() - 0.5) * 2 * S.shakeAmp, (Math.random() - 0.5) * 2 * S.shakeAmp);
    return true;
  }
  // cheap desaturation: a cool-dark overlay through YOUR crash hold (dread, not a filter). Screen space.
  function drawDeathDesat() {
    if (reduceMotion) return;
    if (!(S.mode === 'solo' ? S.phase === 'crash' : (S.phase === 'crash' && you() && !you().alive))) return;
    if (!S.deathBeat || !S.deathBeat.mine) return;
    var dur = S.mode === 'solo' ? CRASH_MS : CRASH_MS * 0.55;
    var prog = Math.min(1, (dur - Math.max(0, S.tCrash)) / (dur * 0.35));
    ctx.fillStyle = 'rgba(10,14,22,' + (DEATH_DESAT_MAX * prog).toFixed(3) + ')';
    ctx.fillRect(0, 0, VW, VH);
  }
  // the punched rose flash on YOUR bomb (sharp first frame ~0.5 alpha, fast decay). Screen space.
  function drawDeathFlash() {
    if (S.deathFlash > 0) { ctx.fillStyle = 'rgba(244,63,94,' + (S.deathFlash * 0.5).toFixed(3) + ')'; ctx.fillRect(0, 0, VW, VH); }
  }

  function render() {
    ctx.clearRect(0, 0, VW, VH);
    if (S.mode === 'wta') {
      if (S.phase === 'lobby' || !S.section) { drawWtaPreview(); return; }
      renderWtaBoard();
      return;
    }
    if (!S.section && S.phase === 'idle') { drawIdlePreview(); return; }
    if (!S.section) return;
    var L = layout();
    var curSection = S.section.index;

    var cam = applyCamera();   // bomb-shake + held-breath dolly-in

    drawBackdrop(L);
    drawBoardWell(L);   // sink the active row into a darkened stone recess (figure-ground)

    // start gate + all sections + GOAL
    drawPlatform(L, -1, 'START', null);
    for (var s = 0; s < M.SECTIONS; s++) {
      var y = rowY(s, L);
      if (y < -L.rowPitch * 1.5 || y > VH + L.rowPitch * 1.5) continue;
      drawSectionRow(L, s, curSection);
    }
    drawPlatform(L, M.SECTIONS, 'GOAL', null);

    drawSectionLabels(L);
    drawRailHint(L);
    drawTrail(L);
    if (S.phase === 'shove') drawHustle(L);
    if (S.phase === 'turn' && S.runners[S.active] && S.runners[S.active].isYou) drawTurnHelpers(L);
    drawRunners(L);
    drawParticles();   // ember spray / green bloom / falling dust on the just-resolved tile

    if (cam) ctx.restore();

    drawDeathDesat();  // cool-dark dread overlay through your crash hold (G3.3)
    if (S.cashFx) drawCashFx();
    if (S.winFx || (S.coins && S.coins.length)) drawWinFx();   // cash-out celebration (G3.4)

    if (S.flash > 0) {
      ctx.fillStyle = 'rgba(244,63,94,' + (S.flash * 0.32).toFixed(3) + ')';
      ctx.fillRect(0, 0, VW, VH);
    }
    drawDeathFlash();  // punched rose flash on YOUR bomb (G3.3)
  }

  function drawCashFx() {
    var f = S.cashFx, t = f.t / f.dur;
    var dy = -42 * easeOutCubic(Math.min(1, t));
    var alpha = t < 0.12 ? t / 0.12 : (t > 0.62 ? Math.max(0, 1 - (t - 0.62) / 0.38) : 1);
    var x = f.x, y = f.y + dy;
    ctx.save();
    ctx.globalAlpha = alpha;
    var label = f.name + ' CASHED ' + M.formatX(f.mult);
    ctx.font = '700 12px ' + fontSans();
    var bw = ctx.measureText(label).width + 18, bh = 22;
    roundRect(x - bw / 2, y - bh / 2, bw, bh, 11);
    ctx.fillStyle = 'rgba(7,11,17,0.86)'; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(52,211,153,0.75)'; ctx.stroke();
    ctx.fillStyle = '#34d399'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y);
    ctx.restore();
  }

  // Backdrop gradients are static per (viewport / column) — cache them so we don't rebuild three
  // gradient objects every single frame. Keyed on their inputs; rebuilt only when those change.
  var _bgGrad = null, _bgKey = '';
  var _scrimGrad = null, _scrimKey = '';
  var _vigGrad = null, _vigKey = '';
  function drawBackdrop(L) {
    var depthT = depthFactor();
    var regime = activeRegime();
    // 0) R13: the R10 hatch-room key-art plate as the scene BASE, cover-fit + per-regime tint. Drawn
    //    FIRST so the whole procedural castle interior below layers on top of it. Skipped until the image
    //    is ready (first frames / headless smoke) — then step 1's procedural path is the complete fallback.
    var plated = imgReady(boardImg);
    if (plated) drawBoardPlate(regime);
    // 1) TRAP-CASTLE (R2): a fully-procedural castle interior over the abyss — dark beams, lattice
    //    moon-windows, stacked facades receding into a warm glow-core far below. When a plate is present
    //    its opaque base gradient is washed back (PLATE_BASE_WASH) so the key-art reads through beneath it.
    drawCastleBackdrop(depthT, regime, plated);
    // 1b) FAR parallax plane: a soft top/bottom darkening that drifts SLOWER than the beams, so the
    //     hall reads as receding depth behind the board (cached gradient, translated each frame).
    drawParallaxFar();
    drawLanternGlow(depthT, regime);   // lattice-window + lantern firelight (dims with depth; additive, before the scrim)
    // 1c) NEAR parallax plane: soft column shadows hugging the outer edges that shift slightly FASTER
    //     than the backdrop as you descend — the corridor walls closing in. Subtle (depth, not a ride).
    drawParallaxNear(depthT);
    // 2) dark-glass scrim down the play column so the panels read over the art
    if (L) {
      var tN = S.section ? S.section.T : tilesFor();
      var padL = L.startX - 22, padR = tileX(tN - 1, L) + L.tileW + 22;
      var sk = padL.toFixed(1) + '|' + padR.toFixed(1);
      if (sk !== _scrimKey) {
        // deeper, cooler well down the play column so the warm sandstone tiles sit IN a recess
        // instead of camouflaging against the warm wall (figure-ground) — feathered so it still
        // belongs to the world rather than reading as a pasted-on panel.
        _scrimGrad = ctx.createLinearGradient(padL, 0, padR, 0);
        _scrimGrad.addColorStop(0, 'rgba(5,8,12,0)'); _scrimGrad.addColorStop(0.10, 'rgba(5,8,12,0.34)');
        _scrimGrad.addColorStop(0.5, 'rgba(5,8,12,0.46)'); _scrimGrad.addColorStop(0.90, 'rgba(5,8,12,0.34)');
        _scrimGrad.addColorStop(1, 'rgba(5,8,12,0)');
        _scrimKey = sk;
      }
      ctx.fillStyle = _scrimGrad; ctx.fillRect(padL, 0, padR - padL, VH);
      // carved recess lip — a soft shadow just inside each edge + a hair of warm rim light, so the
      // column reads as a sunken well the board sits in (helped tile/wall separation without a frame).
      ctx.save();
      ctx.strokeStyle = 'rgba(0,0,0,0.30)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(padL + 11, 0); ctx.lineTo(padL + 11, VH); ctx.moveTo(padR - 11, 0); ctx.lineTo(padR - 11, VH); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,196,130,0.055)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(padL + 13, 0); ctx.lineTo(padL + 13, VH); ctx.moveTo(padR - 13, 0); ctx.lineTo(padR - 13, VH); ctx.stroke();
      ctx.restore();
    }
    // 3) vignette for depth (REGIME edge colour: warm-black amber / cold indigo / crimson); deepens with
    //    descent. Keyed on the depth QUANTIZED to 0.05 + regime so the cache still hits between advances.
    var dq = Math.round(depthT / 0.05) * 0.05;
    var vk = VW + 'x' + VH + '|' + dq.toFixed(2) + '|' + regime;
    if (vk !== _vigKey || !_vigGrad) {
      _vigGrad = ctx.createRadialGradient(VW / 2, VH * 0.5, VH * 0.30, VW / 2, VH * 0.5, VH * 0.95);
      _vigGrad.addColorStop(0, 'transparent'); _vigGrad.addColorStop(1, 'rgba(' + REGIME_VIGNETTE[regime] + ',' + (0.36 + 0.20 * dq).toFixed(3) + ')');
      _vigKey = vk;
    }
    ctx.fillStyle = _vigGrad; ctx.fillRect(0, 0, VW, VH);
    // 3b) depth grade: a flat REGIME-tinted overlay whose alpha ramps 0 → ~0.30 with depth, so the scene
    //     shifts warm-amber → cold-indigo → crimson the deeper you go (the board is drawn AFTER this, so it stays lit).
    if (depthT > 0.001) {
      ctx.fillStyle = 'rgba(' + REGIME_GRADE[regime] + ',' + (DEPTH_COOL_MAX * depthT).toFixed(3) + ')';
      ctx.fillRect(0, 0, VW, VH);
    }
    // 4) dust motes + rising ember motes drifting in the lantern light (REGIME-tinted; density scales with depth)
    drawDust(depthT, regime);
    drawEmbers(depthT, regime);
  }

  // ---- TRAP-CASTLE procedural backdrop (R2): a vast castle interior suspended over the abyss. The base
  //      gradient (structural top → warm glow-core bottom) is cached per viewport+regime; the beams,
  //      lattice moon-windows and receding facades are cheap direct draws (arcs/rects/lines) that drift
  //      with the descent + castle-shift shear. Only stubbed ctx ops — smoke-safe. ----
  var _castleGrad = null, _castleKey = '';
  function castleBaseGrad(regime) {
    var k = VW + 'x' + VH + '|' + regime;
    if (k === _castleKey && _castleGrad) return _castleGrad;
    var g = ctx.createLinearGradient(0, 0, 0, VH);
    g.addColorStop(0, 'rgba(' + REGIME_BG_TOP[regime] + ',1)');
    g.addColorStop(0.42, 'rgba(' + REGIME_BG_MID[regime] + ',1)');
    g.addColorStop(0.80, 'rgba(' + REGIME_CORE[regime] + ',0.24)');   // the abyss glow-core warms up toward the base
    g.addColorStop(1, 'rgba(' + REGIME_CORE[regime] + ',0.54)');
    _castleGrad = g; _castleKey = k; return g;
  }
  // R13: the in-game board backdrop BASE — the R10 hatch-room key-art, cover-fit, then a per-regime tint
  //   (PLATE_GRADE_A) so amber/indigo/crimson each read distinctly over the warm plate. Reuses the shared
  //   loadImg/imgReady/drawImgCover guards; one drawImage + one fillRect per frame. When the image isn't
  //   ready this is never called and the procedural scene is the full (unchanged) fallback.
  function drawBoardPlate(regime) {
    drawImgCover(boardImg, 0, 0, VW, VH, 1);
    ctx.fillStyle = 'rgba(' + REGIME_GRADE[regime] + ',' + PLATE_GRADE_A[regime] + ')';
    ctx.fillRect(0, 0, VW, VH);
  }
  function drawCastleBackdrop(depthT, regime, plated) {
    var core = REGIME_CORE[regime], lant = REGIME_LANTERN[regime];
    var sx = castleShiftX();                                          // castle-shift lateral shear
    // base wall + abyss gradient. When a key-art plate is drawn beneath (R13), wash the base gradient back
    // so the abyss glow-core ramp + wall tone still read WITHOUT hiding the plate — beams/facades/windows
    // below still draw solid on top, so the castle-shift shear + parallax read exactly as before.
    if (plated) {
      ctx.save(); ctx.globalAlpha = PLATE_BASE_WASH; ctx.fillStyle = castleBaseGrad(regime); ctx.fillRect(0, 0, VW, VH); ctx.restore();
    } else {
      ctx.fillStyle = castleBaseGrad(regime); ctx.fillRect(0, 0, VW, VH);
    }
    // the GLOW CORE far below — a broad additive radial at bottom-centre, bloomed on a section advance
    var bloom = reduceMotion ? 1 : (1 + 0.6 * (S.torchPulse / TORCH_PULSE_MS));
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var cg = ctx.createRadialGradient(VW * 0.5, VH * 1.06, 0, VW * 0.5, VH * 1.06, VH * 0.72);
    cg.addColorStop(0, 'rgba(' + core + ',' + (0.66 * bloom).toFixed(3) + ')');
    cg.addColorStop(0.5, 'rgba(' + core + ',' + (0.24 * bloom).toFixed(3) + ')');
    cg.addColorStop(1, 'rgba(' + core + ',0)');
    ctx.fillStyle = cg; ctx.fillRect(0, 0, VW, VH);
    ctx.restore();
    // stacked facade silhouettes receding DOWN into the core (darker bands narrowing toward centre)
    var par = reduceMotion ? 0 : Math.min(30, S.cameraDepth * 2.4);
    ctx.save();
    for (var f = 0; f < 4; f++) {
      var fy = VH * (0.60 + f * 0.11) - par * (0.4 + f * 0.2);
      var inset = VW * (0.06 + f * 0.07);
      ctx.fillStyle = 'rgba(' + REGIME_BG_TOP[regime] + ',' + (0.62 - f * 0.09).toFixed(3) + ')';
      ctx.fillRect(inset + sx * (0.3 + f * 0.2), fy, VW - inset * 2, VH * 0.10);
      ctx.strokeStyle = 'rgba(' + lant + ',' + (0.11 + 0.03 * f).toFixed(3) + ')';   // a lantern rim on each receding ledge
      ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(inset + sx, fy); ctx.lineTo(VW - inset, fy); ctx.stroke();
    }
    ctx.restore();
    // vertical wooden BEAMS / pillars (dark, with a lit inner edge), drifting with the descent + shear
    ctx.save();
    var beamXs = [VW * 0.14, VW * 0.40, VW * 0.60, VW * 0.86];
    for (var b = 0; b < beamXs.length; b++) {
      var bx = beamXs[b] + sx * (b % 2 === 0 ? 1 : 0.6);
      ctx.fillStyle = 'rgba(' + REGIME_BG_TOP[regime] + ',0.9)';   // solid dark pillar reads against the lit wall
      ctx.fillRect(bx - 9, 0, 18, VH);
      ctx.strokeStyle = 'rgba(' + lant + ',0.18)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(bx - 8, 0); ctx.lineTo(bx - 8, VH); ctx.stroke();   // lantern-lit inner edge
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(bx + 9, 0); ctx.lineTo(bx + 9, VH); ctx.stroke();   // shadowed outer edge
    }
    ctx.restore();
    // round LATTICE MOON-WINDOWS glowing in the mid distance (paper-screen glow + a cross lattice).
    // Breathe on the lantern flicker (<3Hz, G1 law) and bloom on the castle-shift (one-shot, ≤1.5Hz ramp).
    var flick = reduceMotion ? 0.9 : flicker(nowTs / 1000, 1.3);
    drawLatticeWindow(VW * 0.22 + sx * 0.5, VH * 0.30, VH * 0.13, lant, flick * bloom);
    drawLatticeWindow(VW * 0.78 - sx * 0.5, VH * 0.23, VH * 0.11, lant, flick * bloom * 0.92);
    drawLatticeWindow(VW * 0.50, VH * 0.16, VH * 0.09, lant, flick * bloom * 0.8);   // a third moon-window high centre
  }
  function drawLatticeWindow(cx, cy, r, rgb, intensity) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, 'rgba(' + rgb + ',' + (0.52 * intensity).toFixed(3) + ')');
    g.addColorStop(0.6, 'rgba(' + rgb + ',' + (0.20 * intensity).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    // paper-screen lattice: a ring + a cross of muntins
    ctx.globalAlpha = 0.26 * intensity;
    ctx.strokeStyle = 'rgba(' + rgb + ',1)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - r * 0.72, cy); ctx.lineTo(cx + r * 0.72, cy);
    ctx.moveTo(cx, cy - r * 0.72); ctx.lineTo(cx, cy + r * 0.72); ctx.stroke();
    ctx.restore();
  }

  // ---- FAR parallax plane (G1): a cached top/bottom darkening gradient drifting slower than the
  // image, painted via a vertical translate so the cache holds (rebuilt only on a viewport change). ----
  var _farGrad = null, _farKey = '';
  function drawParallaxFar() {
    var fk = VH.toFixed(0);
    if (fk !== _farKey || !_farGrad) {
      _farGrad = ctx.createLinearGradient(0, 0, 0, VH);
      _farGrad.addColorStop(0, 'rgba(4,7,12,0.55)'); _farGrad.addColorStop(0.28, 'rgba(4,7,12,0)');
      _farGrad.addColorStop(0.72, 'rgba(4,7,12,0)'); _farGrad.addColorStop(1, 'rgba(4,7,12,0.55)');
      _farKey = fk;
    }
    var slow = reduceMotion ? 0 : Math.min(14, S.cameraDepth * 1.1);   // slower than the beams' par
    ctx.save();
    ctx.translate(castleShiftX() * 0.6, -slow);                        // R2: far plane shears with the castle-shift
    ctx.fillStyle = _farGrad;
    ctx.fillRect(-20, slow - 20, VW + 40, VH + 40);
    ctx.restore();
  }

  // ---- NEAR parallax plane (G1): soft baked column-shadow blobs at the outer edges, shifted UP a
  // bounded amount that runs FASTER than the image as you descend. reduceMotion → static framing. ----
  var _colShadow = null, _colTried = false;
  function columnShadowSprite() {
    if (_colTried) return _colShadow;
    _colTried = true;
    if (typeof document === 'undefined' || !document.createElement) return null;
    var oc = document.createElement('canvas'); oc.width = 96; oc.height = 260;
    var g = oc.getContext && oc.getContext('2d');
    if (!g || !g.createRadialGradient) return null;
    var rg = g.createRadialGradient(48, 130, 4, 48, 130, 128);
    rg.addColorStop(0, 'rgba(0,0,0,0.5)'); rg.addColorStop(0.55, 'rgba(0,0,0,0.22)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 96, 260);
    _colShadow = oc; return oc;
  }
  function drawParallaxNear(depthT) {
    var sp = columnShadowSprite(); if (!sp) return;
    var fast = reduceMotion ? 0 : Math.min(50, S.cameraDepth * 4);   // faster than the image's par (cap 24)
    var colW = Math.max(64, VW * 0.17), colH = VH * 0.72;
    var baseA = 0.11 + 0.10 * depthT;                                // walls read closer / darker with depth
    ctx.save();
    var nsx = -castleShiftX();                                        // R2: near plane shears OPPOSITE the far plane
    var ys = [VH * 0.30, VH * 0.72];
    for (var side = 0; side < 2; side++) {
      var x = (side === 0 ? -colW * 0.34 : VW - colW * 0.66) + nsx;   // hug the edge, part off-screen
      for (var k = 0; k < ys.length; k++) {
        ctx.globalAlpha = baseA;
        ctx.drawImage(sp, x, ys[k] - fast - colH / 2, colW, colH);
      }
    }
    ctx.restore();
  }

  // ---- recessed board well (G1.5): a soft darkened rounded-rect behind the ACTIVE row band + deeper
  // inter-tile gutter shadows, so the tiles sit IN the stone. Cached vertical gradient keyed on band
  // height (constant per layout), painted via a translate so the cache holds while the row scrolls. ----
  var _wellGrad = null, _wellKey = '';
  function drawBoardWell(L) {
    if (!S.section) return;
    var s = S.section.index, y = rowY(s, L);
    if (y < -L.rowPitch * 1.3 || y > VH + L.rowPitch * 1.3) return;
    var tN = S.section.T;
    var x0 = tileX(0, L) - 16, x1 = tileX(tN - 1, L) + L.tileW + 16;
    var bandH = L.tileH + 30, top = y - bandH / 2;
    var wk = bandH.toFixed(1);
    if (wk !== _wellKey || !_wellGrad) {
      _wellGrad = ctx.createLinearGradient(0, 0, 0, bandH);
      _wellGrad.addColorStop(0, 'rgba(2,5,9,0.10)'); _wellGrad.addColorStop(0.5, 'rgba(2,5,9,0.46)');
      _wellGrad.addColorStop(1, 'rgba(2,5,9,0.14)');
      _wellKey = wk;
    }
    ctx.save();
    roundRect(x0, top, x1 - x0, bandH, 16); ctx.clip();
    ctx.translate(0, top);
    ctx.fillStyle = _wellGrad; ctx.fillRect(x0, 0, x1 - x0, bandH);
    ctx.restore();
    // recess rim: a dark top lip so the well reads as sunk into the wall
    ctx.save();
    roundRect(x0, top, x1 - x0, bandH, 16);
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(0,0,0,0.34)'; ctx.stroke();
    ctx.restore();
    // R2: the floor platform is suspended over the abyss — hint the regime glow-core seeping up beneath
    // the active row band (additive, faint, ≤ the beams around it), so the void reads below the hatches.
    if (!reduceMotion) {
      var coreC = REGIME_CORE[activeRegime()];
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      var bgg = ctx.createLinearGradient(0, top + bandH, 0, top + bandH + 34);
      bgg.addColorStop(0, 'rgba(' + coreC + ',0.30)'); bgg.addColorStop(1, 'rgba(' + coreC + ',0)');
      ctx.fillStyle = bgg; ctx.fillRect(x0, top + bandH, x1 - x0, 34);
      ctx.restore();
    }
    // deepen the inter-tile gutter shadow (drawn behind the opaque tile faces → shows only in the gaps).
    // Skip during the shuffle carousel, when the tiles roll off their home columns.
    if (S.phase !== 'shuffle') {
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.30)';
      for (var i = 0; i < tN - 1; i++) {
        var gx = tileX(i, L) + L.tileW;
        ctx.fillRect(gx, y - L.tileH / 2, L.gap, L.tileH);
      }
      ctx.restore();
    }
  }

  // ambient dust: a fixed field of warm motes drifting slowly upward, twinkling in the torch glow.
  // The field is built once (64 motes); how many are DRAWN and how bright rises with descent depth.
  var DUST = null;
  function dustField() {
    if (DUST) return DUST;
    DUST = []; var seed = 99;
    var r = function () { seed = (seed * 1664525 + 1013904223) & 0x7fffffff; return seed / 0x7fffffff; };
    for (var i = 0; i < 64; i++) DUST.push({ x: r(), y: r(), sz: 0.5 + r() * 1.7, sp: 0.15 + r() * 0.5, ph: r() * 6.28 });
    return DUST;
  }
  function drawDust(depthT, regime) {
    if (reduceMotion) return;
    if (depthT == null) depthT = 0;
    var arr = dustField(), t = nowTs / 1000;
    var n = Math.min(arr.length, 40 + Math.round(depthT * 24));   // denser air the deeper you go
    var aBoost = 1 + 0.4 * depthT;
    ctx.save();
    ctx.fillStyle = 'rgba(' + REGIME_DUST[regime || 0] + ',1)';   // R2: regime-tinted lantern dust
    for (var i = 0; i < n; i++) {
      var d = arr[i];
      var yy = ((d.y - t * d.sp * 0.02) % 1 + 1) % 1;
      var px = (d.x + Math.sin(t * 0.3 + d.ph) * 0.015) * VW, py = yy * VH;
      var tw = 0.35 + 0.35 * Math.sin(t * 1.4 + d.ph);
      ctx.globalAlpha = (0.10 + 0.16 * tw) * aBoost;
      ctx.beginPath(); ctx.arc(px, py, d.sz, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // rising ember motes near the two torch sconces — warm, additive, floating up. Hard-capped at
  // EMBER_CAP; how many are lit rises with depth. reduceMotion-gated exactly like the dust.
  var EMBERS = null;
  function emberField() {
    if (EMBERS) return EMBERS;
    EMBERS = []; var seed = 7;
    var r = function () { seed = (seed * 1664525 + 1013904223) & 0x7fffffff; return seed / 0x7fffffff; };
    for (var i = 0; i < EMBER_CAP; i++) EMBERS.push({ side: r() < 0.5 ? 0 : 1, x: r(), y: r(), sp: 0.4 + r() * 0.5, ph: r() * 6.28, sz: 0.8 + r() * 1.3 });
    return EMBERS;
  }
  function drawEmbers(depthT, regime) {
    if (reduceMotion) return;
    if (depthT == null) depthT = 0;
    var arr = emberField(), t = nowTs / 1000;
    var n = Math.min(EMBER_CAP, 3 + Math.round(depthT * 7));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(' + REGIME_EMBER[regime || 0] + ',1)';   // R2: regime-tinted motes
    for (var i = 0; i < n; i++) {
      var e = arr[i];
      var baseX = e.side === 0 ? VW * 0.29 : VW * 0.71;   // anchored on the wall lanterns
      var yy = ((e.y - t * e.sp * 0.03) % 1 + 1) % 1;
      var px = baseX + Math.sin(t * 0.5 + e.ph) * VW * 0.05 + (e.x - 0.5) * VW * 0.14;
      var py = yy * VH;
      var tw = Math.max(0, 0.4 + 0.5 * Math.sin(t * 2 + e.ph));
      ctx.globalAlpha = (0.12 + 0.18 * tw) * (0.6 + 0.4 * depthT);
      ctx.beginPath(); ctx.arc(px, py, e.sz, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // lantern flicker (R2, was torch) — soft additive glows at the two wall lanterns, breathing like a
  // paper-screen lamp. Gradients cached (viewport+regime keyed); only per-frame alpha is modulated.
  var _lantL = null, _lantR = null, _lantKey = '';
  function lanternGrads(regime) {
    var k = VW + 'x' + VH + '|' + regime; if (k === _lantKey && _lantL) return;
    var r = VH * 0.55, c = REGIME_LANTERN[regime];
    _lantL = ctx.createRadialGradient(VW * 0.29, VH * 0.30, 0, VW * 0.29, VH * 0.30, r);
    _lantL.addColorStop(0, 'rgba(' + c + ',0.85)'); _lantL.addColorStop(0.45, 'rgba(' + c + ',0.22)'); _lantL.addColorStop(1, 'rgba(' + c + ',0)');
    _lantR = ctx.createRadialGradient(VW * 0.71, VH * 0.31, 0, VW * 0.71, VH * 0.31, r);
    _lantR.addColorStop(0, 'rgba(' + c + ',0.85)'); _lantR.addColorStop(0.45, 'rgba(' + c + ',0.22)'); _lantR.addColorStop(1, 'rgba(' + c + ',0)');
    _lantKey = k;
  }
  // a11y epilepsy fix (G1.7, carried over): the old 31 rad/s term was ~4.9Hz (over the 3Hz threshold).
  // Compliant form keeps the flame character with 11 rad/s (1.75Hz) + 17 rad/s (2.7Hz) — no >3Hz component.
  function flicker(t, seed) { return 0.6 + 0.30 * Math.sin(t * 11 + seed) + 0.10 * Math.sin(t * 17 + seed * 1.7); }
  function drawLanternGlow(depthT, regime) {
    if (depthT == null) depthT = 0;
    lanternGrads(regime);
    var t = nowTs / 1000;
    var fL = reduceMotion ? 0.6 : Math.max(0, flicker(t, 0));
    var fR = reduceMotion ? 0.6 : Math.max(0, flicker(t, 2.4));
    var dim = 1 - TORCH_DEPTH_DIM * depthT;                                     // fewer/dimmer lanterns deeper
    var bloom = reduceMotion ? 1 : (1 + 0.9 * (S.torchPulse / TORCH_PULSE_MS)); // one-shot castle-shift flare
    var base = 0.07 * dim * bloom;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = base * fL; ctx.fillStyle = _lantL; ctx.fillRect(0, 0, VW, VH);
    ctx.globalAlpha = base * fR; ctx.fillStyle = _lantR; ctx.fillRect(0, 0, VW, VH);
    ctx.restore();
  }

  // reveal particles: an ember spray when a bomb cracks, rising green sparks + a bloom when a seal holds
  function spawnBurst(cx, cy, kind) {
    if (reduceMotion) return;
    if (!S.particles) S.particles = [];
    if (kind === 'follow') {
      // RG muting: a zero-reward FOLLOW reveal earns NO particle burst — only a short, faint emerald
      // bloom, so it reads visibly quieter than a rewarded PIONEER reveal (module-const timing).
      S.bloom = { x: cx, y: cy, t: 0, dur: FOLLOW_BLOOM_MS, red: false, maxA: FOLLOW_BLOOM_A };
      return;
    }
    var n = kind === 'bomb' ? 18 : 12;
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, sp = kind === 'bomb' ? 40 + Math.random() * 100 : 18 + Math.random() * 46;
      S.particles.push({
        x: cx, y: cy, kind: kind,
        vx: Math.cos(a) * sp * (kind === 'bomb' ? 1 : 0.55),
        vy: kind === 'bomb' ? Math.sin(a) * sp - 34 : -(28 + Math.random() * 52),
        life: 0, max: kind === 'bomb' ? 540 + Math.random() * 280 : 640 + Math.random() * 320,
        sz: kind === 'bomb' ? 1.4 + Math.random() * 2.1 : 1 + Math.random() * 1.7,
      });
    }
    S.bloom = { x: cx, y: cy, t: 0, dur: kind === 'bomb' ? 300 : 440, red: kind === 'bomb' };
  }
  function updateFx(dt) {
    if (S.particles && S.particles.length) {
      for (var i = S.particles.length - 1; i >= 0; i--) {
        var p = S.particles[i]; p.life += dt;
        if (p.life >= p.max) { S.particles.splice(i, 1); continue; }
        var d = dt / 1000;
        p.x += p.vx * d; p.y += p.vy * d;
        p.vy += (p.kind === 'bomb' ? 150 : p.kind === 'dust' ? 120 : 42) * d;   // embers/dust fall, sparks drift up
        p.vx *= (1 - 0.6 * d);
      }
    }
    if (S.bloom) { S.bloom.t += dt; if (S.bloom.t >= S.bloom.dur) S.bloom = null; }
    // ---- G3 beat / celebration timers (both modes) ----
    S.deathFlash = Math.max(0, S.deathFlash - dt / 200);                 // punched rose flash, fast decay
    S.camPush += (S.camPushTarget - S.camPush) * Math.min(1, dt / 90);   // eased dolly-in / relax
    if (S.camPushTarget === 0 && S.camPush < 0.0005) S.camPush = 0;
    if (S.deathBeat) S.deathBeat.t += dt;                                // crack/fall + plunge (held until next round)
    if (S.finalTwo) { S.finalTwo.t += dt; if (S.finalTwo.t >= S.finalTwo.dur) S.finalTwo = null; }
    if (S.seatFlare) { S.seatFlare.t += dt; if (S.seatFlare.t >= S.seatFlare.dur) S.seatFlare = null; }
    if (S.stripSweep > 0) S.stripSweep = Math.max(0, S.stripSweep - dt);
    if (S.spinTrail && S.spinTrail.length) {
      for (var st = S.spinTrail.length - 1; st >= 0; st--) { S.spinTrail[st].t += dt; if (S.spinTrail[st].t >= SPIN_TRAIL_MS) S.spinTrail.splice(st, 1); }
    }
    updateWinFx(dt);
  }

  // advance the cash-out celebration: the burst/shockwave hold + the bounded coin sparks homing to BALANCE
  function updateWinFx(dt) {
    if (S.winFx) { S.winFx.t += dt; if (S.winFx.t >= S.winFx.dur && (!S.coins || !S.coins.length)) S.winFx = null; }
    if (S.coins && S.coins.length) {
      for (var i = S.coins.length - 1; i >= 0; i--) {
        var c = S.coins[i]; c.t += dt;
        var e = c.t - c.delay; if (e < 0) continue;
        var u = e / c.dur;
        if (u >= 1) { S.coins.splice(i, 1); continue; }
        var ez = easeInCubic(u);
        c.x = c.x0 + (c.tx - c.x0) * ez;
        c.y = c.y0 + (c.ty - c.y0) * ez - Math.sin(u * Math.PI) * c.arc;   // a small arc lift before it lands
        c.spin += dt * 0.02;
      }
    }
  }

  // ---- G3 beat orchestration (presentation-only; the pick/outcome is already committed) ----
  function pioneerBeatOn() {
    // a held-breath beat only where a genuine FRESH-tile risk resolves (pioneer picks), and never during
    // the WTA fast-forward-to-finish after you're already out.
    if (!S.pending || !S.pending.isPioneer) return false;
    if (S.mode === 'wta' && S.wta && S.wta.ff) return false;
    return true;
  }
  function beginSuspense() {
    S.tSuspense = SUSPENSE_MS;
    S.phase = 'suspense';
    if (!reduceMotion) S.camPushTarget = SUSPENSE_PUSH;   // dolly in a hair and hold the breath
    updateHud();
  }

  // your bomb = the FULL death beat (hit-stop + punched rose flash here, plunge + desat in render);
  // an NPC / rival = a SMALLER shatter only. Falling dust for both. Module-const durations (RG-C5).
  function beginDeathBeat(tile, section, mine) {
    if (reduceMotion) { if (mine) S.flash = 0.7; return; }   // degrade: static bomb tile + dead-X + a plain rose flash
    S.deathBeat = { tile: tile, section: section, t: 0, dur: mine ? DEATH_CRACK_MS : DEATH_CRACK_NPC_MS, mine: !!mine };
    if (mine) { S.hitStop = HITSTOP_DEATH_MS; S.deathFlash = 1; }
    var _dl = layout(); spawnDust(tileCX(tile, _dl), rowY(section, _dl), mine);
  }
  // a short fall of grey stone dust off the shattered panel (bounded, reduceMotion-gated like spawnBurst)
  function spawnDust(cx, cy, mine) {
    if (reduceMotion) return;
    if (!S.particles) S.particles = [];
    var n = mine ? 10 : 5;
    for (var i = 0; i < n; i++) {
      S.particles.push({ x: cx + (Math.random() - 0.5) * 22, y: cy, kind: 'dust',
        vx: (Math.random() - 0.5) * 26, vy: 8 + Math.random() * 30,
        life: 0, max: 420 + Math.random() * 320, sz: 0.8 + Math.random() * 1.6 });
    }
  }

  // celebration VISUAL tier keys ONLY on the structural depth milestone reached (never money): sections
  // 0-1 standard, 2-3 deep, 4+ full takeover with a wider shine sweep.
  function winTier(sectionIdx) { return sectionIdx >= WIN_TIER_FULL ? 2 : sectionIdx >= WIN_TIER_DEEP ? 1 : 0; }

  // start the cash-out / GOAL celebration. Returns false under reduceMotion so the caller finishes at once
  // with no beat. playWin() (identical every time) is fired by the caller BEFORE this — audio is untiered.
  function beginWinBeat(sectionIdx) {
    if (reduceMotion) return false;
    var L = layout(), p = you();
    var x = (p && p.rx != null) ? p.rx : tileCX(Math.floor(L.tiles / 2), L);
    var y = (p && p.ry != null) ? p.ry : rowY(Math.max(0, sectionIdx - 1), L);
    var tier = winTier(sectionIdx), tgt = balanceScreenPos();
    S.winFx = { x: x, y: y, t: 0, dur: WIN_BEAT_MS, tier: tier, tx: tgt.x, ty: tgt.y };
    S.hitStop = HITSTOP_WIN_MS;
    if (!S.particles) S.particles = [];
    var burst = TIER_BURST[tier];                             // gold + emerald burst at your token
    for (var i = 0; i < burst; i++) {
      var a = Math.random() * Math.PI * 2, sp = 30 + Math.random() * 80;
      S.particles.push({ x: x, y: y, kind: 'win', gold: Math.random() < 0.55,
        vx: Math.cos(a) * sp * 0.7, vy: Math.sin(a) * sp * 0.7 - 28,
        life: 0, max: 520 + Math.random() * 300, sz: 1.1 + Math.random() * 1.8 });
    }
    var nCoins = Math.min(WIN_COIN_CAP, TIER_COINS[tier]);    // bounded coin sparks streaming to BALANCE
    S.coins = [];
    for (var k = 0; k < nCoins; k++) {
      var ox = (Math.random() - 0.5) * 26, oy = (Math.random() - 0.5) * 18;
      S.coins.push({ x0: x + ox, y0: y + oy, x: x + ox, y: y + oy,
        tx: tgt.x + (Math.random() - 0.5) * 26, ty: tgt.y + (Math.random() - 0.5) * 12,
        arc: 28 + Math.random() * 46, delay: k * 12, dur: 460 + Math.random() * 160,
        t: 0, spin: Math.random() * 6.28, r: 2.4 + Math.random() * 1.4 });
    }
    return true;
  }
  // screen-space centre of the BALANCE readout relative to the canvas, so coin sparks fly toward it
  // (headless getBoundingClientRect is stubbed → a harmless default; never throws).
  function balanceScreenPos() {
    try {
      var b = $('balance'), mrect = canvas.getBoundingClientRect();
      if (b && b.getBoundingClientRect) {
        var br = b.getBoundingClientRect();
        return { x: (br.left + br.width / 2) - mrect.left, y: (br.top + br.height / 2) - mrect.top };
      }
    } catch (e) {}
    return { x: VW * 0.22, y: -30 };   // fallback: up toward the HUD
  }

  // the cash-out celebration overlay: warm bloom pulse + emerald shockwave at the token, a tier-2 shine
  // sweep, and the coin sparks. Drawn in screen space over the board.
  function drawWinFx() {
    var f = S.winFx;
    if (f) {
      var u = Math.min(1, f.t / f.dur), tier = f.tier;
      var bloomA = Math.sin(Math.min(1, u * 1.2) * Math.PI) * TIER_BLOOM[tier];   // warm bloom pulse
      if (bloomA > 0.002) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = bloomA;
        var bg = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, Math.max(VW, VH) * TIER_BLOOM_R[tier]);
        bg.addColorStop(0, 'rgba(255,224,150,0.9)'); bg.addColorStop(0.5, 'rgba(255,180,90,0.25)'); bg.addColorStop(1, 'rgba(255,150,60,0)');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, VW, VH); ctx.restore();
      }
      var rings = TIER_RINGS[tier];                                                    // emerald shockwave
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (var ri = 0; ri < rings; ri++) {
        var ru = Math.min(1, (f.t - ri * 130) / (f.dur * 0.9));
        if (ru <= 0) continue;
        var rr = (18 + 46 * TIER_RING_SCALE[tier]) * ru + 6;
        ctx.globalAlpha = (1 - ru) * 0.85; ctx.lineWidth = 3 * (1 - ru) + 0.8;
        ctx.strokeStyle = 'rgba(52,211,153,1)'; ctx.shadowColor = 'rgba(52,211,153,0.8)'; ctx.shadowBlur = 12 * (1 - ru);
        ctx.beginPath(); ctx.arc(f.x, f.y, rr, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
      if (tier >= 2) {                                                                 // full takeover: wide shine sweep
        var sw = u * 1.15;
        if (sw <= 1) {
          var sx = -VW * 0.5 + sw * VW * 2, sgw = VW * 0.5;
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.45 * Math.sin(Math.min(1, sw) * Math.PI);
          var sg = ctx.createLinearGradient(sx - sgw, 0, sx + sgw, VH);
          sg.addColorStop(0, 'rgba(255,240,200,0)'); sg.addColorStop(0.5, 'rgba(255,244,214,0.6)'); sg.addColorStop(1, 'rgba(255,240,200,0)');
          ctx.fillStyle = sg; ctx.fillRect(0, 0, VW, VH); ctx.restore();
        }
      }
      // R15: FULL-tier crimson EDGE-FLARE — a one-shot vignette pulse ringing the frame edges so the top
      // tier reads as a takeover. Single sin peak over FLARE_EDGE_MS (≤1.5Hz), alpha is a fixed per-tier
      // lookup (RG-C5: keyed on the tier index only). Drawn over the board, inside the void, not the tokens.
      var flareA = TIER_FLARE_A[tier];
      if (flareA > 0) {
        var fe = Math.sin(Math.min(1, f.t / FLARE_EDGE_MS) * Math.PI) * flareA;
        if (fe > 0.002) {
          ctx.save(); ctx.globalAlpha = fe;
          var eg = ctx.createRadialGradient(VW * 0.5, VH * 0.5, Math.min(VW, VH) * 0.32, VW * 0.5, VH * 0.5, Math.max(VW, VH) * 0.74);
          eg.addColorStop(0, 'rgba(210,36,46,0)'); eg.addColorStop(0.68, 'rgba(196,28,40,0.16)'); eg.addColorStop(1, 'rgba(168,20,32,0.92)');
          ctx.fillStyle = eg; ctx.fillRect(0, 0, VW, VH); ctx.restore();
        }
      }
    }
    if (S.coins && S.coins.length) {                                                   // coin sparks → BALANCE
      ctx.save();
      for (var i = 0; i < S.coins.length; i++) {
        var c = S.coins[i]; if (c.t < c.delay) continue;
        var sq = Math.abs(Math.cos(c.spin));
        ctx.save(); ctx.translate(c.x, c.y);
        ctx.fillStyle = '#ffd469';
        ctx.beginPath(); ctx.arc(0, 0, c.r * (0.4 + 0.6 * sq), 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,247,214,0.92)';
        ctx.beginPath(); ctx.arc(-c.r * 0.25, -c.r * 0.25, c.r * 0.35 * (0.4 + 0.6 * sq), 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
  }

  // two halves of the shattered panel splitting apart and falling into the dark (G3.3 / G3.7 elimination)
  // TRAP-CASTLE (R1): the floor GIVES WAY — the hatch flap breaks open DOWNWARD into the void beneath,
  // accelerating (easeInCubic). No crack-halves, no molten fissure, no explosion. `sprite` param ignored
  // (kept so both call-sites stay unchanged); `mine` = your death (a longer, harder plunge).
  function drawCrackHalves(x, y, w, h, sprite, prog, mine) {
    var ez = easeInCubic(Math.min(1, prog)), cx = x + w / 2;
    // 1) the dark void revealed under the floor
    ctx.save();
    roundRect(x, y, w, h, 9); ctx.clip();
    var vg = ctx.createRadialGradient(cx, y + h / 2, 1, cx, y + h / 2, Math.max(w, h) * 0.66);
    vg.addColorStop(0, 'rgba(2,3,5,1)'); vg.addColorStop(0.75, 'rgba(8,9,13,0.85)'); vg.addColorStop(1, 'rgba(14,9,6,0.6)');
    ctx.fillStyle = vg; ctx.fillRect(x, y, w, h);
    ctx.restore();
    // 2) the flap, hinged at the TOP edge, swinging down and falling away
    var drop = ez * (mine ? h * 2.2 + w : h * 1.0), ang = ez * (mine ? 1.15 : 0.7);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - prog * (mine ? 0.8 : 1.05));
    var hx = cx, hy = y;
    ctx.translate(hx, hy + drop); ctx.rotate(ang); ctx.translate(-hx, -hy);
    ctx.save(); roundRect(x, y, w, h, 9); ctx.clip();
    drawHatchWood(x, y, w, h, 1, (x * 7 + y) | 0, false);
    ctx.restore();
    ctx.strokeStyle = 'rgba(120,70,30,0.7)'; ctx.lineWidth = 2;   // the splintered leading edge
    ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x + w, y + h); ctx.stroke();
    ctx.restore();
  }
  function deathBeatFor(s, i) {   // the active crack for THIS tile, or null (t past dur → falls back to static)
    var d = S.deathBeat;
    return (d && d.section === s && d.tile === i && d.t < d.dur) ? d : null;
  }
  function drawParticles() {
    if (S.bloom) {
      var b = S.bloom, bp = b.t / b.dur, col = b.red ? '244,120,60' : '52,211,153', rad = 8 + bp * 42;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (1 - bp) * (b.maxA || 0.7);
      var g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, rad);
      g.addColorStop(0, 'rgba(' + col + ',0.9)'); g.addColorStop(1, 'rgba(' + col + ',0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, rad, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    if (!S.particles || !S.particles.length) return;
    // additive glowing sparks: bomb embers / safe sparks / win gold+emerald
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < S.particles.length; i++) {
      var p = S.particles[i]; if (p.kind === 'dust') continue;
      var lp = p.life / p.max;
      ctx.globalAlpha = 1 - lp;
      if (p.kind === 'bomb') ctx.fillStyle = lp < 0.5 ? 'rgba(255,200,90,1)' : 'rgba(244,90,60,1)';
      else if (p.kind === 'win') ctx.fillStyle = p.gold ? 'rgba(255,212,105,1)' : 'rgba(110,240,180,1)';
      else ctx.fillStyle = 'rgba(110,240,180,1)';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.sz * (1 - 0.4 * lp), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // falling stone dust: normal blend, muted grey — reads as debris, not glow
    ctx.save();
    for (var j = 0; j < S.particles.length; j++) {
      var q = S.particles[j]; if (q.kind !== 'dust') continue;
      var lq = q.life / q.max;
      ctx.globalAlpha = (1 - lq) * 0.5; ctx.fillStyle = 'rgba(150,140,128,1)';
      ctx.beginPath(); ctx.arc(q.x, q.y, q.sz * (1 - 0.3 * lq), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // one section = a row of tiles
  function drawSectionRow(L, s, curSection) {
    if (S.phase === 'shuffle' && s === S.section.index) { drawShuffleTiles(L, s); return; }
    var T = (s === S.section.index) ? S.section.T : M.TILES;
    for (var i = 0; i < T; i++) drawTile(L, s, i, curSection);
  }

  // section start: PEEK (face-up bombs + multiplier) → COVER & SPIN (shuffle to hide)
  function drawShuffleTiles(L, s) {
    var isPeek = S.tShuffle > SPIN_MS;
    var T = S.section.T, cy = rowY(s, L);
    for (var i = 0; i < T; i++) {
      var x = tileX(i, L), y = cy - L.tileH / 2, w = L.tileW, h = L.tileH, cx = x + w / 2;
      if (isPeek) {
        var peekIn = Math.min(1, (PEEK_MS + SPIN_MS - S.tShuffle) / 220); // quick reveal-in
        var isBomb = S.peekBombs.has(i);
        ctx.save();
        ctx.globalAlpha = peekIn;
        // peek: trap hatches glow a rose warning seam; reward hatches show a sealed plank + emerald wash
        ctx.save(); roundRect(x, y, w, h, 9); ctx.clip();
        drawHatchWood(x, y, w, h, 1, s * 31 + i, false);
        ctx.fillStyle = isBomb ? 'rgba(244,63,94,0.22)' : 'rgba(52,211,153,0.16)'; ctx.fillRect(x, y, w, h);
        ctx.restore();
        if (isBomb) { ctx.shadowColor = '#f43f5e'; ctx.shadowBlur = 12; }
        roundRect(x, y, w, h, 9);
        ctx.lineWidth = 1.8; ctx.strokeStyle = isBomb ? '#f43f5e' : 'rgba(52,211,153,0.55)'; ctx.stroke();
        ctx.shadowBlur = 0;
        if (isBomb) drawBomb(cx, cy);
        else {
          ctx.fillStyle = 'rgba(56,189,248,0.95)'; ctx.font = '700 13px ' + fontMono();  // canonical cyan
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('×' + S.peekMult.toFixed(2), cx, cy);
        }
        ctx.restore();
      } else {
        // smooth carousel spin: the covered panels roll continuously in this section's arrow
        // direction (S1 →, S2 ←, …) and decelerate to a stop — a reel spin, not a flip.
        var dir = sectionDir(s);
        var sp = 1 - Math.max(0, S.tShuffle) / SPIN_MS;        // 0..1
        var settle = 1 - sp;                                   // 1 → 0
        var pitch = w + L.gap, rowSpan = T * pitch, STEPS = 6;
        var travel = dir * pitch * STEPS * easeOutCubic(sp);   // ease-out deceleration to rest
        var homeLeft = tileX(i, L);
        var rel = (((homeLeft + travel) - L.startX) % rowSpan + rowSpan) % rowSpan; // wrap = carousel
        var wcx = L.startX + rel + w / 2;
        var carousel = Math.sin(Math.PI * (rel + w / 2) / rowSpan); // 0 at wrap seam, 1 at centre
        var depth = 1 - 0.28 * (1 - carousel) * settle;        // cylinder depth (flattens as it stops)
        var alpha = 1 - 0.7 * (1 - carousel) * settle;         // fade near the seam (hides the wrap)
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(wcx, cy);
        ctx.scale(depth, depth);
        // the covered panels ARE closed wooden trap-door hatches, rolling in the shuffle
        ctx.save(); roundRect(-w / 2, -h / 2, w, h, 9); ctx.clip();
        drawHatchWood(-w / 2, -h / 2, w, h, 1, s * 31 + i, false);
        ctx.restore();
        roundRect(-w / 2, -h / 2, w, h, 9);
        ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(120,88,52,0.5)'; ctx.stroke();
        ctx.restore();
      }
    }
  }

  // ---- carved-stone tile material (ties the board to the pyramid masonry, Abyss-Line-style) ----
  // A single stone slab texture is baked ONCE to an offscreen canvas (cool blue-grey grain + a
  // chiselled top-lit / bottom-shadow bevel), then stretched into each tile. Interactive colour
  // (cyan/emerald/rose) rides on TOP as lighting, so the palette economy is preserved.
  var _stoneTex = null, _stoneTried = false;
  function stoneTexture() {
    if (_stoneTried) return _stoneTex;
    _stoneTried = true;
    if (typeof document === 'undefined' || !document.createElement) return null;
    var oc = document.createElement('canvas'); oc.width = 220; oc.height = 130;
    var g = oc.getContext && oc.getContext('2d');
    if (!g || !g.createLinearGradient) return null;
    var cw = 220, ch = 130;
    var base = g.createLinearGradient(0, 0, 0, ch);           // top-lit cool stone
    base.addColorStop(0, '#39434e'); base.addColorStop(0.5, '#2a333c'); base.addColorStop(1, '#1a2027');
    g.fillStyle = base; g.fillRect(0, 0, cw, ch);
    var seed = 20260715;                                       // deterministic grain (no per-frame RNG)
    function rnd() { seed = (seed * 1664525 + 1013904223) & 0x7fffffff; return seed / 0x7fffffff; }
    for (var n = 0; n < 300; n++) {
      var gx = rnd() * cw, gy = rnd() * ch, r = 0.4 + rnd() * 1.6, lite = rnd() > 0.5;
      g.fillStyle = lite ? 'rgba(140,160,175,' + (0.03 + rnd() * 0.05).toFixed(3) + ')'
                         : 'rgba(0,0,0,' + (0.05 + rnd() * 0.09).toFixed(3) + ')';
      g.beginPath(); g.arc(gx, gy, r, 0, Math.PI * 2); g.fill();
    }
    g.strokeStyle = 'rgba(0,0,0,0.16)'; g.lineWidth = 1;      // a few hairline cracks
    for (var c = 0; c < 4; c++) {
      var sx = rnd() * cw, sy = rnd() * ch; g.beginPath(); g.moveTo(sx, sy);
      for (var k = 0; k < 4; k++) { sx += (rnd() - 0.5) * 46; sy += (rnd() - 0.5) * 34; g.lineTo(sx, sy); }
      g.stroke();
    }
    var bev = g.createLinearGradient(0, 0, 0, ch);            // chiselled bevel baked in
    bev.addColorStop(0, 'rgba(160,180,195,0.16)'); bev.addColorStop(0.13, 'rgba(160,180,195,0)');
    bev.addColorStop(0.85, 'rgba(0,0,0,0)'); bev.addColorStop(1, 'rgba(0,0,0,0.32)');
    g.fillStyle = bev; g.fillRect(0, 0, cw, ch);
    _stoneTex = oc; return oc;
  }

  // ---- sculpted medallion runner tokens (G2) ----
  // A multi-layer stone seal rendered ONCE into an offscreen canvas per (colour, radius, dpr), so the
  // per-frame cost is a single drawImage. Built at device resolution for crispness. Falls back to the
  // gradient-circle path when there's no real canvas — the smoke stub's getContext returns a noop ctx
  // (no getImageData), which we detect and treat as "no sprite" so the controller still runs clean.
  var _medCache = {};
  function ordinalInk(hex) {                                 // dark or light number ink to suit a fill colour
    var c = hex.replace('#', ''), n = parseInt(c, 16);
    var lum = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
    return lum > 148 ? '#0b111a' : 'rgba(240,245,250,0.95)';
  }
  function colorGlyphIdx(color) {                            // stable per-colour glyph pick (0..3)
    var h = 0; for (var i = 0; i < color.length; i++) h = (h * 31 + color.charCodeAt(i)) & 0x7fffffff;
    return h % 4;
  }
  function medallionSprite(color, rad, dpr) {
    var key = color + '|' + rad.toFixed(2) + '|' + dpr;
    if (_medCache.hasOwnProperty(key)) return _medCache[key];   // caches null too (stub env never rebuilds)
    var sp = buildMedallion(color, rad, dpr);
    _medCache[key] = sp;
    return sp;
  }
  function buildMedallion(color, rad, dpr) {
    if (typeof document === 'undefined' || !document.createElement) return null;
    var oc; try { oc = document.createElement('canvas'); } catch (e) { return null; }
    var pad = rad + 8, cssW = Math.ceil((rad + pad) * 2), cssH = cssW;
    oc.width = Math.max(1, Math.round(cssW * dpr));
    oc.height = Math.max(1, Math.round(cssH * dpr));
    var g = oc.getContext && oc.getContext('2d');
    // stub guard: a real 2D context exposes getImageData; the headless smoke noop stub does not.
    if (!g || typeof g.getImageData !== 'function' || !g.createRadialGradient) return null;
    try {
      g.scale(dpr, dpr);
      var cx = cssW / 2, cy = cssH / 2, gi = colorGlyphIdx(color);
      // 1. soft contact shadow ellipse under the token (scaled arc — avoids the ellipse() API the stub lacks)
      g.save();
      g.translate(cx, cy + rad * 0.64); g.scale(1, 0.42);
      var sh = g.createRadialGradient(0, 0, rad * 0.15, 0, 0, rad * 1.15);
      sh.addColorStop(0, 'rgba(0,0,0,0.42)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = sh; g.beginPath(); g.arc(0, 0, rad * 1.15, 0, Math.PI * 2); g.fill();
      g.restore();
      // 2. stone disc base — warm top-left key light
      var disc = g.createRadialGradient(cx - rad * 0.32, cy - rad * 0.38, rad * 0.12, cx, cy, rad);
      disc.addColorStop(0, '#535d69'); disc.addColorStop(0.6, '#333b45'); disc.addColorStop(1, '#151a20');
      g.fillStyle = disc; g.beginPath(); g.arc(cx, cy, rad, 0, Math.PI * 2); g.fill();
      // 3. inner bevel ring — light top edge, dark bottom edge
      var bevW = Math.max(1.2, rad * 0.14);
      var bev = g.createLinearGradient(cx, cy - rad, cx, cy + rad);
      bev.addColorStop(0, 'rgba(232,240,248,0.42)'); bev.addColorStop(0.5, 'rgba(140,150,162,0.05)'); bev.addColorStop(1, 'rgba(0,0,0,0.5)');
      g.lineWidth = bevW; g.strokeStyle = bev;
      g.beginPath(); g.arc(cx, cy, rad - bevW * 0.5, 0, Math.PI * 2); g.stroke();
      // 4. coloured enamel inlay ring per runner (+ gloss highlight + inner shadow line)
      var ringR = rad * 0.6, ringW = Math.max(2, rad * 0.3);
      g.lineWidth = ringW; g.strokeStyle = color;
      g.beginPath(); g.arc(cx, cy, ringR, 0, Math.PI * 2); g.stroke();
      g.lineWidth = ringW * 0.5; g.strokeStyle = lighten(color); g.lineCap = 'round';
      g.beginPath(); g.arc(cx, cy, ringR, Math.PI * 1.18, Math.PI * 1.86); g.stroke();
      g.lineCap = 'butt';
      g.lineWidth = 1; g.strokeStyle = 'rgba(0,0,0,0.35)';
      g.beginPath(); g.arc(cx, cy, ringR - ringW * 0.5, 0, Math.PI * 2); g.stroke();
      // 5. inlaid glyph per runner id — incised (dark groove + pale metallic lip)
      var gsz = rad * 0.32;
      g.lineWidth = Math.max(1, rad * 0.1); g.lineCap = 'round'; g.lineJoin = 'round';
      g.strokeStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); glyphPath(cx, cy + 0.6, gsz, gi, g); g.stroke();
      g.strokeStyle = 'rgba(236,242,248,0.5)'; g.beginPath(); glyphPath(cx, cy - 0.3, gsz, gi, g); g.stroke();
      // 6. subtle warm top rim-light arc + crisp outer contour
      g.lineWidth = Math.max(1, rad * 0.09); g.lineCap = 'round'; g.strokeStyle = 'rgba(255,241,214,0.5)';
      g.beginPath(); g.arc(cx, cy, rad - g.lineWidth * 0.5, Math.PI * 1.2, Math.PI * 1.82); g.stroke();
      g.lineCap = 'butt'; g.lineWidth = 1; g.strokeStyle = 'rgba(0,0,0,0.45)';
      g.beginPath(); g.arc(cx, cy, rad, 0, Math.PI * 2); g.stroke();
    } catch (e) { return null; }
    return { canvas: oc, cssW: cssW, cssH: cssH, cx: cssW / 2, cy: cssH / 2 };
  }

  // faint keycap badge (a11y G2.6) in a pickable tile's top-left corner: the number key that picks it.
  function drawKeycap(x, y, w, h, num) {
    var kw = Math.min(15, Math.max(10.5, w * 0.2)), kh = kw * 0.82;
    var kx = x + 2.5, ky = y + 2.5;
    ctx.save();
    roundRect(kx, ky, kw, kh, 3);
    ctx.fillStyle = 'rgba(12,16,22,0.6)'; ctx.fill();
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(210,220,232,0.3)'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(kx + 2, ky + 1.3); ctx.lineTo(kx + kw - 2, ky + 1.3);
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.stroke();
    ctx.fillStyle = 'rgba(226,232,240,0.7)';
    ctx.font = '800 ' + (kh * 0.62).toFixed(1) + 'px ' + fontMono();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(num), kx + kw / 2, ky + kh / 2 + 0.5);
    ctx.restore();
  }

  // warm-gold recessed engrave of the step stake INTO a sealed stone face (belongs to the stone).
  function drawTileStake(x, y, w, h, text) {
    var fs = Math.max(9, Math.min(13, w * 0.19));
    var cx = x + w / 2, cy = y + h / 2;
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '800 ' + fs.toFixed(1) + 'px ' + fontMono();
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillText(text, cx + 0.6, cy + 1.0);   // dark groove
    ctx.fillStyle = 'rgba(255,214,150,0.94)'; ctx.fillText(text, cx, cy - 0.2);   // lit warm-gold face
    ctx.restore();
  }

  // an abstract engraved glyph (4 pyramid/maze motifs), carved into the slab or lit when active.
  // Optional target ctx `g` so the offscreen medallion sprite can reuse the exact same shapes.
  function glyphPath(cx, cy, sz, idx, g) {
    g = g || ctx;
    var m = ((idx % 4) + 4) % 4;
    if (m === 0) {                                            // stacked descending chevrons
      for (var i = -1; i <= 1; i++) { var yy = cy + i * sz * 0.55; g.moveTo(cx - sz, yy - sz * 0.25); g.lineTo(cx, yy + sz * 0.2); g.lineTo(cx + sz, yy - sz * 0.25); }
    } else if (m === 1) {                                     // stepped pyramid
      g.moveTo(cx - sz, cy + sz * 0.7); g.lineTo(cx - sz * 0.42, cy + sz * 0.7); g.lineTo(cx - sz * 0.42, cy + sz * 0.08);
      g.lineTo(cx + sz * 0.42, cy + sz * 0.08); g.lineTo(cx + sz * 0.42, cy + sz * 0.7); g.lineTo(cx + sz, cy + sz * 0.7);
      g.moveTo(cx - sz * 0.18, cy - sz * 0.55); g.lineTo(cx + sz * 0.18, cy - sz * 0.55);
    } else if (m === 2) {                                     // lens / eye
      g.moveTo(cx - sz, cy); g.quadraticCurveTo(cx, cy - sz * 0.72, cx + sz, cy); g.quadraticCurveTo(cx, cy + sz * 0.72, cx - sz, cy);
    } else {                                                  // concentric diamonds
      g.moveTo(cx, cy - sz); g.lineTo(cx + sz, cy); g.lineTo(cx, cy + sz); g.lineTo(cx - sz, cy); g.closePath();
      g.moveTo(cx, cy - sz * 0.5); g.lineTo(cx + sz * 0.5, cy); g.lineTo(cx, cy + sz * 0.5); g.lineTo(cx - sz * 0.5, cy); g.closePath();
    }
  }
  function drawGlyph(cx, cy, sz, idx, lit) {
    ctx.save();
    ctx.lineWidth = 1.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    var isEye = (((idx % 4) + 4) % 4) === 2;
    if (lit) {
      ctx.strokeStyle = lit; ctx.shadowColor = lit; ctx.shadowBlur = 6;
      ctx.beginPath(); glyphPath(cx, cy, sz, idx); ctx.stroke();
      if (isEye) { ctx.fillStyle = lit; ctx.beginPath(); ctx.arc(cx, cy, sz * 0.17, 0, Math.PI * 2); ctx.fill(); }
    } else {                                                  // incised: dark groove + lower lit lip
      ctx.strokeStyle = 'rgba(0,0,0,0.42)'; ctx.beginPath(); glyphPath(cx, cy - 0.6, sz, idx); ctx.stroke();
      ctx.strokeStyle = 'rgba(150,172,190,0.16)'; ctx.beginPath(); glyphPath(cx, cy + 0.7, sz, idx); ctx.stroke();
      if (isEye) { ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.arc(cx, cy, sz * 0.17, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.restore();
  }

  // ---- TRAP-CASTLE hatch material (R1) — a floor of wooden trap-door hatches, drawn procedurally so the
  //      smoke stub (no offscreen getImageData needed) stays clean. Deterministic grain per (seed) → no
  //      per-frame shimmer, no money-path RNG. Only stubbed ctx ops (grad/rect/line/arc/quad/transform). --
  function hatchGrainRnd(seed) {                          // tiny LCG seeded per tile (cosmetic grain only)
    var s = (seed * 2654435761) >>> 0 || 1;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }
  function drawHatchHinge(cx, y, h, dim) {                // an iron strap + two rivets down the hatch
    ctx.save();
    ctx.fillStyle = 'rgba(38,34,30,' + (0.8 * dim).toFixed(3) + ')';
    ctx.fillRect(cx - 2.2, y + 2, 4.4, h - 4);
    ctx.fillStyle = 'rgba(120,110,96,' + (0.5 * dim).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(cx, y + 5, 1.1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, y + h - 5, 1.1, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // a CLOSED wooden hatch face (planks + grain + hinges); `active` adds the slow amber seam-glow.
  function drawHatchWood(x, y, w, h, dim, seed, active) {
    // R4: the ACTIVE row is lit brighter timber (the room the player acts in); past/locked rows stay dim
    // for hierarchy. Same warm-timber material, higher value + plank/lip contrast when active.
    var wood = active ? [126,90,54, 100,70,40, 72,48,26] : [96,66,38, 74,49,27, 52,33,18];
    var lipA = active ? 0.34 : 0.2;                       // lit lower-lip of each plank seam
    var g = ctx.createLinearGradient(x, y, x, y + h);    // warm timber, darker toward the base
    g.addColorStop(0, 'rgba(' + wood[0] + ',' + wood[1] + ',' + wood[2] + ',' + dim.toFixed(3) + ')');
    g.addColorStop(0.5, 'rgba(' + wood[3] + ',' + wood[4] + ',' + wood[5] + ',' + dim.toFixed(3) + ')');
    g.addColorStop(1, 'rgba(' + wood[6] + ',' + wood[7] + ',' + wood[8] + ',' + dim.toFixed(3) + ')');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    var simple = dim < 0.7;                               // LOD: receding past/locked rows draw cheaper
    var pn = simple ? 2 : HATCH_PLANKS, ph = h / pn;
    for (var p = 1; p < pn; p++) {                        // plank seams: dark groove + a lit lower lip
      var sy = y + p * ph;
      ctx.strokeStyle = 'rgba(20,12,5,' + (0.55 * dim).toFixed(3) + ')'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(x, sy); ctx.lineTo(x + w, sy); ctx.stroke();
      ctx.strokeStyle = 'rgba(176,130,80,' + (lipA * dim).toFixed(3) + ')'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, sy + 1.4); ctx.lineTo(x + w, sy + 1.4); ctx.stroke();
    }
    if (!simple) {
      var rnd = hatchGrainRnd(seed);                      // faint wood grain (deterministic)
      ctx.lineWidth = 1;
      for (var q = 0; q < 6; q++) {
        var gy = y + 3 + rnd() * (h - 6), a = (0.05 + rnd() * 0.07) * dim;
        ctx.strokeStyle = (rnd() > 0.5 ? 'rgba(150,110,66,' : 'rgba(28,17,7,') + a.toFixed(3) + ')';
        ctx.beginPath(); ctx.moveTo(x + 2, gy);
        ctx.quadraticCurveTo(x + w * 0.5, gy + (rnd() - 0.5) * 4, x + w - 2, gy + (rnd() - 0.5) * 3);
        ctx.stroke();
      }
      drawHatchHinge(x + w * 0.16, y, h, dim);
      drawHatchHinge(x + w * 0.84, y, h, dim);
    }
    if (active) {                                          // amber seam-glow on the active row (≤1.5Hz ramp)
      var pulse = reduceMotion ? 0.5 : (0.5 + 0.5 * Math.sin(nowTs / HATCH_SEAM_HZ_DIV));
      var cyy = y + h / 2;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      var sg = ctx.createLinearGradient(x, cyy - 6, x, cyy + 6);
      sg.addColorStop(0, 'rgba(255,176,74,0)');
      sg.addColorStop(0.5, 'rgba(255,176,74,' + (0.10 + 0.10 * pulse).toFixed(3) + ')');
      sg.addColorStop(1, 'rgba(255,176,74,0)');
      ctx.fillStyle = sg; ctx.fillRect(x, cyy - 6, w, 12);
      ctx.restore();
    }
  }
  // an OPEN hatch: a dark void below with a state-coloured rim (emerald safe / rose trap) + the open flap
  // resting against the far edge. `rim` is an 'r,g,b' string.
  function drawOpenHatch(x, y, w, h, rim, dim) {
    var cx = x + w / 2, cy = y + h / 2;
    var g = ctx.createRadialGradient(cx, cy, 1, cx, cy, Math.max(w, h) * 0.62);
    g.addColorStop(0, 'rgba(2,3,5,' + Math.min(1, 0.92 * dim).toFixed(3) + ')');
    g.addColorStop(0.7, 'rgba(6,8,12,' + (0.8 * dim).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(16,11,7,' + (0.55 * dim).toFixed(3) + ')');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(52,33,18,' + (0.55 * dim).toFixed(3) + ')';   // the hatch flap flat against the far rim
    ctx.fillRect(x, y, w, Math.max(2, h * 0.16));
    ctx.save();
    roundRect(x + 1.5, y + 1.5, w - 3, h - 3, 8);
    ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(' + rim + ',' + (0.4 * dim).toFixed(3) + ')';
    ctx.stroke();
    ctx.restore();
  }
  // the closed-hatch flap SWINGING OPEN on a safe reveal (hinged at top, foreshortens away). prog 0..1.
  function drawHatchFlap(x, y, w, h, prog, seed) {
    var open = easeOutCubic(Math.min(1, prog)), fh = h * (1 - 0.9 * open);
    if (fh < 1) return;
    ctx.save();
    ctx.globalAlpha = 1 - 0.2 * open;
    drawHatchWood(x, y, w, fh, 1 - 0.2 * open, seed, false);
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1.4;   // the lifting leading edge
    ctx.beginPath(); ctx.moveTo(x, y + fh); ctx.lineTo(x + w, y + fh); ctx.stroke();
    ctx.restore();
  }
  // route the tile face by state: closed wood, open void, or the swinging flap on a fresh safe reveal.
  function drawHatchFace(x, y, w, h, state, dim, seed, active, revealProg, pioneerReveal) {
    if (state === 'proven') {
      drawOpenHatch(x, y, w, h, '52,211,153', dim);
      if (revealProg >= 0 && pioneerReveal) drawHatchFlap(x, y, w, h, revealProg, seed);
    } else if (state === 'bomb' || state === 'bombHint') {
      drawOpenHatch(x, y, w, h, '244,63,94', dim);
    } else {
      drawHatchWood(x, y, w, h, dim, seed, active);
    }
  }

  function drawTile(L, s, i, curSection) {
    var x = tileX(i, L), y = rowY(s, L) - L.tileH / 2, w = L.tileW, h = L.tileH;
    var state = 'locked';
    if (s === S.section.index) state = S.section.tiles[i]; // unknown | proven | bomb
    else if (s < S.section.index) state = 'past';          // already-cleared section
    // reveal armed bombs of the death section at round end
    if (S.phase === 'ended' && S.result === 'loss' && s === S.section.index && S.section.bombSet.has(i) && state === 'unknown') state = 'bombHint';

    var stroke, lw = 1.5, glow = 0, wash = null, dim = 1;
    if (state === 'unknown') { stroke = 'rgba(150,172,190,0.34)'; }
    else if (state === 'proven') { stroke = 'rgba(52,211,153,0.6)'; wash = 'rgba(52,211,153,0.16)'; }
    else if (state === 'bomb') { stroke = '#f43f5e'; lw = 2; glow = 14; wash = 'rgba(244,63,94,0.24)'; }
    else if (state === 'bombHint') { stroke = 'rgba(244,63,94,0.4)'; wash = 'rgba(244,63,94,0.10)'; }
    else if (state === 'past') { stroke = 'rgba(120,140,155,0.16)'; dim = 0.62; }
    else { stroke = 'rgba(120,140,155,0.12)'; dim = 0.55; } // locked

    // G3.3: the freshly-stepped death tile shatters into two falling halves instead of a static bomb face
    var db = deathBeatFor(s, i);
    if (db) { drawCrackHalves(x, y, w, h, tileBombImg, Math.min(1, db.t / db.dur), db.mine); return; }

    ctx.save();
    // reveal pop — scale the just-resolved tile about its centre; during the held breath the PENDING
    // pioneer tile swells and holds (G3.1) instead
    if (S.tileFx && S.tileFx.section === s && S.tileFx.tile === i && S.tileFx.dur > 0) {
      var sc = popBump(S.tileFx.t / S.tileFx.dur);
      var pcx = x + w / 2, pcy = y + h / 2;
      ctx.translate(pcx, pcy); ctx.scale(sc, sc); ctx.translate(-pcx, -pcy);
    } else if (!reduceMotion && S.phase === 'suspense' && S.pending && S.pending.tile === i && s === S.section.index) {
      var ssc = 1 + 0.09 * easeOutCubic(Math.min(1, (1 - Math.max(0, S.tSuspense) / SUSPENSE_MS) * 2));
      var scx = x + w / 2, scy = y + h / 2;
      ctx.translate(scx, scy); ctx.scale(ssc, ssc); ctx.translate(-scx, -scy);
    }
    // TRAP-CASTLE (R1) wooden trap-door hatch face: closed planks (unknown/past/locked), an open void
    // (proven=safe emerald rim / bomb+bombHint=rose void), or the flap swinging open on a fresh safe reveal.
    var hatchSeed = s * 31 + i, activeRow = (s === S.section.index);
    var revealProg = (S.tileFx && S.tileFx.section === s && S.tileFx.tile === i && S.tileFx.dur > 0)
      ? Math.min(1, S.tileFx.t / S.tileFx.dur) : -1;
    var pioneerReveal = !!(S.pending && S.pending.isPioneer && S.pending.tile === i);
    ctx.save();
    roundRect(x, y, w, h, 9); ctx.clip();
    drawHatchFace(x, y, w, h, state, dim, hatchSeed, activeRow, revealProg, pioneerReveal);
    // wash: a faint state-colour reinforce over the open void (emerald safe / rose trap)
    if (wash) { ctx.fillStyle = wash; ctx.fillRect(x, y, w, h); }
    // depth relight (G1.4): past/locked rows recede into WARM darkness (not grey opacity) — a warm
    // dark overlay that thickens with distance from the active row, so they read as receding, not disabled.
    if (state === 'past' || state === 'locked') {
      var rdist = Math.abs(s - curSection);
      var warm = Math.min(0.5, 0.14 + 0.05 * rdist);
      ctx.fillStyle = 'rgba(20,12,6,' + warm.toFixed(3) + ')'; ctx.fillRect(x, y, w, h);
    }
    ctx.restore();
    // chiselled border
    if (glow > 0) { ctx.shadowColor = stroke; ctx.shadowBlur = glow; }
    roundRect(x, y, w, h, 9);
    ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke();
    ctx.shadowBlur = 0;
    // held-breath tension ring on the pending pioneer tile (G3.1)
    if (!reduceMotion && S.phase === 'suspense' && S.pending && S.pending.tile === i && s === S.section.index) {
      var tb = 0.5 + 0.5 * Math.sin(nowTs / 90);
      roundRect(x - 1.5, y - 1.5, w + 3, h + 3, 10);
      ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(226,232,240,' + (0.25 + 0.3 * tb).toFixed(3) + ')';
      ctx.shadowColor = 'rgba(226,232,240,0.5)'; ctx.shadowBlur = 4 + 4 * tb; ctx.stroke(); ctx.shadowBlur = 0;
    }
    ctx.restore();

    // procedural glyph only when the sprite (which has its own carved seal) isn't loaded
    if (!imgReady(tileImg) && state === 'unknown') drawGlyph(x + w / 2, y + h / 2, Math.min(w, h) * 0.26, s * 31 + i, null);

    // ---- YOUR-TURN affordances on the pickable tiles of the active section ----
    var yourTurn = S.phase === 'turn' && S.runners[S.active] && S.runners[S.active].isYou;
    if (yourTurn && s === S.section.index && (state === 'unknown' || state === 'proven')) {
      var pulse = reduceMotion ? 0.7 : (0.5 + 0.5 * Math.sin(S.tTurn / 180));  // module-const rate (RG-C5 safe)
      if (state === 'proven') {
        // emerald SAFE cue reads as light cast ON the stone (art-director G2.7): an inlay glow pooled
        // at the top bevel + a rim-light hugging the inset edge, NOT a floating outer ring.
        ctx.save();
        roundRect(x, y, w, h, 9); ctx.clip();
        var eg = ctx.createLinearGradient(x, y, x, y + h);
        eg.addColorStop(0, 'rgba(52,211,153,' + (0.2 + 0.16 * pulse).toFixed(3) + ')');
        eg.addColorStop(0.55, 'rgba(52,211,153,0.05)');
        eg.addColorStop(1, 'rgba(52,211,153,0)');
        ctx.fillStyle = eg; ctx.fillRect(x, y, w, h);
        ctx.restore();
        ctx.save();
        roundRect(x + 1.3, y + 1.3, w - 2.6, h - 2.6, 8);
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = 'rgba(52,211,153,' + (0.32 + 0.3 * pulse).toFixed(3) + ')';
        ctx.shadowColor = 'rgba(52,211,153,0.5)'; ctx.shadowBlur = 3 + 3 * pulse;
        ctx.stroke();
        ctx.restore();
      } else {
        // fresh PIONEER tile: cyan "tap this now" selection outline (cyan economy: active selection)
        ctx.save();
        roundRect(x - 2.5, y - 2.5, w + 5, h + 5, 11);
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(56,189,248,' + (0.4 + 0.4 * pulse).toFixed(3) + ')';
        ctx.shadowColor = 'rgba(56,189,248,0.6)'; ctx.shadowBlur = 5 + 7 * pulse;
        ctx.stroke();
        ctx.restore();
        // engraved warm-gold stake: the step multiplier you'd BANK, carved into the sealed stone
        var freshS = freshTiles().length, bombsS = S.section.bombSet.size;
        var stakeX = M.displayMultBps((you() ? you().rawMult : 1) * M.pioneerFactor(freshS, bombsS)) / M.ONE_X_BPS;
        drawTileStake(x, y, w, h, 'x' + stakeX.toFixed(2));
      }
      drawKeycap(x, y, w, h, i + 1);   // faint keycap: the number key that picks this tile (a11y)
    }

    var cx = x + w / 2, cy = y + h / 2;
    if (state === 'bomb') drawBomb(cx, cy);
    else if (state === 'bombHint') { ctx.globalAlpha = 0.5; drawBomb(cx, cy); ctx.globalAlpha = 1; }
    else if (state === 'proven') drawCheck(cx, cy, 0.85);

    // seal-break burst — an expanding ring the instant a tile resolves (emerald safe / rose bomb)
    if (S.tileFx && S.tileFx.section === s && S.tileFx.tile === i && S.tileFx.dur > 0 && (state === 'proven' || state === 'bomb')) {
      var bp = Math.min(1, S.tileFx.t / S.tileFx.dur);
      var bc = state === 'bomb' ? '244,63,94' : '52,211,153';
      var br = w * 0.16 + bp * w * 0.5;
      ctx.save();
      ctx.globalAlpha = (1 - bp) * 0.85;
      ctx.lineWidth = 2.5 * (1 - bp) + 0.6;
      ctx.strokeStyle = 'rgba(' + bc + ',1)';
      ctx.shadowColor = 'rgba(' + bc + ',0.8)'; ctx.shadowBlur = 10 * (1 - bp);
      ctx.beginPath(); ctx.arc(cx, cy, br, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }

  // TRAP-CASTLE (R1): a sprung trap reads as a dark PIT in the floor with a rose danger rim — never a bomb.
  function drawBomb(cx, cy) {
    ctx.save();
    var g = ctx.createRadialGradient(cx, cy, 0.5, cx, cy, 9);
    g.addColorStop(0, 'rgba(0,0,0,0.92)'); g.addColorStop(0.7, 'rgba(6,8,12,0.7)'); g.addColorStop(1, 'rgba(20,10,6,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(244,63,94,0.6)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  function drawCheck(cx, cy, alpha) {
    ctx.save();
    ctx.strokeStyle = 'rgba(52,211,153,' + alpha + ')'; ctx.lineWidth = 2.4;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy); ctx.lineTo(cx - 1, cy + 5); ctx.lineTo(cx + 7, cy - 6);
    ctx.stroke();
    ctx.restore();
  }

  function drawPlatform(L, rowIndex, label, sub) {
    var y = rowY(rowIndex, L);
    if (y < -60 || y > VH + 60) return;
    var x = L.startX - 6;
    var w = tileX((S.section ? S.section.T : tilesFor()) - 1, L) + L.tileW + 6 - x;
    var h = 26;
    roundRect(x, y - h / 2, w, h, 8);
    var isGoal = rowIndex >= M.SECTIONS;
    ctx.fillStyle = isGoal ? 'rgba(52,211,153,0.12)' : 'rgba(56,189,248,0.08)';
    ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = isGoal ? 'rgba(52,211,153,0.55)' : 'rgba(56,189,248,0.4)';
    ctx.stroke();
    ctx.fillStyle = isGoal ? 'rgba(52,211,153,0.95)' : 'rgba(56,189,248,0.85)';
    ctx.font = '800 12px ' + fontSans();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y);
  }

  function drawSectionLabels(L) {
    ctx.save();
    ctx.textBaseline = 'middle';
    for (var s = 0; s < M.SECTIONS; s++) {
      var y = rowY(s, L);
      if (y < -20 || y > VH + 20) continue;
      var active = (s === S.section.index);
      var done = s < S.section.index;
      var col = active ? '#38bdf8' : (done ? 'rgba(52,211,153,0.7)' : 'rgba(138,151,169,0.7)');
      ctx.textAlign = 'left'; ctx.fillStyle = col;
      ctx.font = '800 13px ' + fontSans();
      ctx.fillText('S' + (s + 1), 6, y - 6);
      var dir = sectionDir(s), ax = 8, ay = y + 8, len = L.labelW - 20;
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      if (dir > 0) { ctx.moveTo(ax, ay); ctx.lineTo(ax + len, ay); ctx.moveTo(ax + len - 4, ay - 4); ctx.lineTo(ax + len, ay); ctx.lineTo(ax + len - 4, ay + 4); }
      else { ctx.moveTo(ax + len, ay); ctx.lineTo(ax, ay); ctx.moveTo(ax + 4, ay - 4); ctx.lineTo(ax, ay); ctx.lineTo(ax + 4, ay + 4); }
      ctx.stroke();
    }
    ctx.restore();
  }

  // right-rail danger read-out for the current section
  function drawRailHint(L) {
    var y = rowY(S.section.index, L);
    if (y < -20 || y > VH + 20) return;
    var fresh = freshTiles().length, bombs = S.section.bombSet.size;
    var numTxt = bombs + '/' + Math.max(fresh, 1), capTxt = 'TRAPS LEFT';
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // measure both centred lines so the WIDEST keeps its full width inside the canvas safe area
    ctx.font = '700 11px ' + fontMono(); var wNum = ctx.measureText(numTxt).width;
    ctx.font = '600 7px ' + fontSans(); var wCap = ctx.measureText(capTxt).width;
    var halfW = Math.max(wNum, wCap) / 2;
    // the canvas is clipped to the stage's rounded corners (--radius); near the top/bottom edge that
    // corner eats into the usable width, so pull the safe-right in by the corner inset at this row.
    var R = 14, edgePad = 6;                          // R matches --radius (.stage border-radius)
    var dyEdge = Math.min(y, VH - y);
    var cornerInset = 0;
    if (dyEdge < R) { var kk = R - dyEdge; cornerInset = R - Math.sqrt(Math.max(0, R * R - kk * kk)); }
    var safeRight = VW - edgePad - cornerInset;
    var bx = L.railX + L.railW / 2;
    if (bx + halfW > safeRight) bx = safeRight - halfW;   // shift left so the full caption never clips
    ctx.fillStyle = 'rgba(244,63,94,0.9)';
    ctx.font = '700 11px ' + fontMono();
    ctx.fillText(numTxt, bx, y - 6);
    ctx.fillStyle = 'rgba(138,151,169,0.7)';
    ctx.font = '600 7px ' + fontSans();   // G4.4: one size down from the old single-word caption; 'LEFT' adds a char budget
    ctx.fillText(capTxt, bx, y + 7);      // G4.4 (jesse): 'N/N' read alone as a score, not a countdown; 'left' fixes it
    ctx.restore();
  }

  function drawTrail(L) {
    var p = you();
    if (!p) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(56,189,248,0.32)';
    ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(tileCX(Math.floor(L.tiles / 2), L), rowY(-1, L));
    for (var s = 0; s < p.depth; s++) { if (p.path[s] == null) continue; ctx.lineTo(tileCX(p.path[s], L), rowY(s, L)); }
    ctx.stroke();
    ctx.restore();
  }

  function drawHustle(L) {
    if (!S.pending && S.phase !== 'shove') return;
    var s = S.section.index, dir = sectionDir(s);
    var prog = 1 - Math.max(0, S.tShove / SHOVE_MS);
    var y0 = rowY(s - 1, L), y1 = rowY(s, L), band = y1 - y0;
    ctx.save();
    for (var i = 0; i < 7; i++) {
      var f = (i / 7 + prog * 1.4) % 1;
      var sy = y0 + f * band;
      var alpha = 0.10 * (1 - Math.abs(prog - 0.5) * 1.6);
      if (alpha <= 0) continue;
      var w = 26 + 40 * (1 - f);
      var sx = dir > 0 ? L.startX + prog * VW * 0.5 + i * 40 : (L.railX - prog * VW * 0.5 - i * 40);
      ctx.strokeStyle = 'rgba(56,189,248,' + alpha.toFixed(3) + ')';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + dir * w, sy); ctx.stroke();
    }
    ctx.restore();
  }

  // on your turn, tag each tile with what it would do. Labels sit on a soft dark pill scrim (autisk
  // contrast fix). Below LABEL_COMPACT_W tile width (mobile) they collapse to compact chips with a
  // guaranteed gutter so neighbouring labels can never touch, and the font clamps by tile width.
  function drawTurnHelpers(L) {
    var s = S.section.index;
    var y = rowY(s, L);
    var fresh = freshTiles().length, bombs = S.section.bombSet.size;
    var pio = M.pioneerFactor(fresh, bombs);
    // preview the value you'd actually BANK (RTP folded, matching the meter + cash-out button),
    // not the raw step factor — so the number you tap equals the number you get.
    var cashX = M.displayMultBps((you() ? you().rawMult : 1) * pio) / M.ONE_X_BPS;
    var compact = L.tileW < LABEL_COMPACT_W;
    var maxW = L.tileW + L.gap - LABEL_MIN_GUTTER;   // widest a label may grow without touching a neighbour
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (var i = 0; i < S.section.T; i++) {
      var st = S.section.tiles[i];
      if (st === 'bomb') continue;
      var cx = tileCX(i, L), ty = y + L.tileH / 2 + (compact ? 9 : 11);
      if (st === 'proven') drawLabelChip(cx, ty, 'safe', '+0', '52,211,153', compact, maxW, L.tileW);
      else drawLabelChip(cx, ty, 'pioneer', 'x' + cashX.toFixed(2), '56,189,248', compact, maxW, L.tileW);
    }
    ctx.restore();
  }

  // one under-tile label: full text on a dark pill when there's room, a compact icon-chip when narrow.
  // Always fits inside maxW (font shrinks first, then a hard clamp) so labels never collide.
  function drawLabelChip(cx, ty, kind, value, rgb, compact, maxW, tileW) {
    var fs = Math.max(7, Math.min(compact ? 9 : 10, tileW * 0.13));
    var text = compact ? value : (kind === 'safe' ? 'follow · safe · ' + value : 'pioneer · ' + value);
    var padX = compact ? 5 : 6, iconW = compact ? fs * 0.95 : 0;
    ctx.font = '700 ' + fs.toFixed(1) + 'px ' + fontSans();
    var tw = ctx.measureText(text).width, chipW = tw + iconW + padX * 2;
    while (chipW > maxW && fs > 6.5) {
      fs -= 0.5; ctx.font = '700 ' + fs.toFixed(1) + 'px ' + fontSans();
      iconW = compact ? fs * 0.95 : 0; tw = ctx.measureText(text).width; chipW = tw + iconW + padX * 2;
    }
    if (chipW > maxW) chipW = maxW;
    var chipH = fs + 7, bx = cx - chipW / 2, by = ty - chipH / 2;
    roundRect(bx, by, chipW, chipH, chipH / 2);
    ctx.fillStyle = 'rgba(8,12,18,0.82)'; ctx.fill();
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(' + rgb + ',0.55)'; ctx.stroke();
    var textCx = cx;
    if (compact) {
      var ix = bx + padX + iconW * 0.42, iy = ty;
      ctx.save();
      ctx.strokeStyle = 'rgba(' + rgb + ',0.95)'; ctx.fillStyle = 'rgba(' + rgb + ',0.95)';
      ctx.lineWidth = 1.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (kind === 'safe') {                                 // little emerald shield
        var sw = fs * 0.34;
        ctx.beginPath();
        ctx.moveTo(ix - sw, iy - sw * 0.9); ctx.lineTo(ix + sw, iy - sw * 0.9);
        ctx.lineTo(ix + sw, iy + sw * 0.2); ctx.lineTo(ix, iy + sw * 1.15); ctx.lineTo(ix - sw, iy + sw * 0.2);
        ctx.closePath(); ctx.fill();
      } else {                                               // cyan up-chevron
        var cwd = fs * 0.36;
        ctx.beginPath();
        ctx.moveTo(ix - cwd, iy + cwd * 0.55); ctx.lineTo(ix, iy - cwd * 0.65); ctx.lineTo(ix + cwd, iy + cwd * 0.55);
        ctx.stroke();
      }
      ctx.restore();
      textCx = cx + iconW * 0.5;
    }
    ctx.fillStyle = 'rgba(' + rgb + ',0.98)';
    ctx.font = '700 ' + fs.toFixed(1) + 'px ' + fontSans();
    ctx.fillText(text, textCx, ty + 0.3);
  }

  // ---- runner tokens ----
  // which tile cell a runner's token sits over (col + row) plus its hover above the tile face.
  function runnerCell(r, idx, L) {
    var col, forRow, hover;
    var isActor = (idx === S.active);
    if (!r.alive) { col = r.path[r.diedSection]; forRow = r.diedSection; hover = 3; }
    else if (isActor && (S.phase === 'reveal' || S.phase === 'suspense')) { col = S.pending.tile; forRow = S.section.index; hover = -L.tileH * 0.12; }  // G3.1: stand on the chosen tile through the held breath
    else { forRow = r.depth - 1; col = forRow >= 0 ? r.path[forRow] : null; hover = -L.tileH * 0.55 - 3; }
    if (col == null) col = Math.floor(L.tiles / 2);
    return { col: col, forRow: forRow, hover: hover };
  }
  function runnerTarget(r, L, idx, total, cell, co) {
    // WTA fans the WHOLE pack around the shared gate so the spin picker is legible — widest during
    // the spin, tighter while crossing. SOLO fans only the runners SHARING one tile (followers pile
    // onto a proven panel) around that tile's centre, so they separate cleanly instead of stacking.
    var spread;
    if (S.mode === 'wta') {
      var frac = (S.phase === 'spin') ? 0.92 : 0.36;
      var spacing = Math.min(54, (L.tileW * L.tiles * frac) / Math.max(1, total));
      spread = (idx - (total - 1) / 2) * spacing;
    } else {
      var n = co ? co.count : 1, k = co ? co.rank : 0;
      var sp = n > 1 ? Math.min(22, (L.tileW * 0.7) / n) : 0;
      spread = (k - (n - 1) / 2) * sp;
    }
    return { x: tileCX(cell.col, L) + spread, y: rowY(cell.forRow, L) + cell.hover };
  }

  // G3.8: a fractional lean toward the acting NPC's cosmetic candidate tiles over its THINK window —
  // reach candidate 1, retreat, reach candidate 2, settle. Position/pacing only; the pick is unchanged.
  function npcLeanOffset(r, prog, L, base) {
    var c = r._delib; if (!c || !c.length) return { dx: 0, dy: 0 };
    var target, k;
    if (prog < 0.4) { target = c[0]; k = prog / 0.4; }
    else if (prog < 0.55) { target = c[0]; k = 1 - (prog - 0.4) / 0.15; }
    else if (c.length > 1 && prog < 0.9) { target = c[1]; k = (prog - 0.55) / 0.35; }
    else { target = c[c.length > 1 ? 1 : 0]; k = Math.max(0, 1 - (prog - 0.9) / 0.1); }
    var candCX = tileCX(target, L), candCY = rowY(S.section.index, L), leanFrac = 0.42;
    return { dx: (candCX - base.x) * leanFrac * k, dy: (candCY - base.y) * leanFrac * 0.5 * k };
  }

  function drawRunners(L) {
    var total = S.runners.length;
    // group tokens by the tile cell they occupy, so followers piled on ONE proven tile fan apart
    // and only the lead tags stay — no overlapping name boxes (the SOLO version of the WTA guard).
    var occ = {};
    S.runners.forEach(function (r, i) {
      if (r.cashed) return;
      var c = runnerCell(r, i, L); r._cell = c;
      var key = c.forRow + ':' + c.col;
      (occ[key] = occ[key] || []).push(i);
    });
    var order = S.runners.map(function (r, i) { return i; })
      .sort(function (a, b) { return (S.runners[a].isYou ? 1 : 0) - (S.runners[b].isYou ? 1 : 0); });
    order.forEach(function (i) {
      var r = S.runners[i];
      if (r.cashed) return;   // banked and left the bridge — see the cash float + rail
      var c = r._cell || runnerCell(r, i, L);
      var group = occ[c.forRow + ':' + c.col] || [i];
      var co = { rank: group.indexOf(i), count: group.length };
      r._co = co;   // drawToken ladders co-located tags vertically so their boxes never overlap
      var tgt = runnerTarget(r, L, i, total, c, co);
      var isActor = (i === S.active);
      // G3.8: the acting NPC visibly leans toward 1-2 cosmetic candidate tiles and retreats before it commits
      if (isActor && !r.isYou && S.phase === 'turn' && r._delib && r._delib.length && !reduceMotion) {
        var lp = r._thinkTotal ? Math.max(0, Math.min(1, 1 - S.tThink / r._thinkTotal)) : 0;
        var lean = npcLeanOffset(r, lp, L, tgt);
        tgt = { x: tgt.x + lean.dx, y: tgt.y + lean.dy };
      }
      if (r.rx == null) { r.rx = tgt.x; r.ry = tgt.y; }
      var k = (S.phase === 'reveal' && isActor) ? 0.34 : 0.18;
      r.rx += (tgt.x - r.rx) * k;
      r.ry += (tgt.y - r.ry) * k;
      var bobY = r.alive ? Math.sin(r.bob) * 1.8 : 0;
      // reveal hop for the active actor
      var hop = 0;
      if (isActor && r.alive && S.tileFx && S.pending && !S.pending.isBomb && S.pending.runnerIdx === i && !reduceMotion) {
        // TRAP-CASTLE (R1): the runner DROPS through the opened hatch and settles (down, then rest)
        var du = Math.min(1, S.tileFx.t / S.tileFx.dur);
        hop = HATCH_DROP_PX * Math.sin(du * Math.PI) * (1 - du * 0.4);
      } else if (isActor && S.phase === 'reveal' && r.alive) {
        var prog = 1 - Math.max(0, S.tReveal / REVEAL_MS);
        hop = -Math.sin(prog * Math.PI) * 15;
      }
      drawToken(r, r.rx, r.ry + bobY + hop, isActor);
    });
  }

  function drawToken(r, x, y, isActor) {
    var rad = r.isYou ? 12 : 8.5;
    if (S.mode === 'wta') rad = r.isYou ? 14 : 11;   // bigger orbs — easier to tell 6 apart
    // one cached sculpted medallion per (colour, radius, dpr); memoised on the runner so the hot path
    // does no per-frame string alloc. `med` is null when there's no real canvas (smoke → gradient fallback).
    var med;
    if (r._med !== undefined && r._medR === rad && r._medD === DPR) med = r._med;
    else { med = medallionSprite(r.color, rad, DPR); r._med = med; r._medR = rad; r._medD = DPR; }
    ctx.save();
    // during the spin, fade the runners who aren't currently under the picker
    if (S.mode === 'wta' && S.phase === 'spin' && r.id !== S.spinIdx) ctx.globalAlpha = 0.32;
    if (!r.alive) {
      // G3.3: YOUR medallion plunges out of frame the instant your tile shatters (held through the hit-stop)
      if (r.isYou && S.deathBeat && S.deathBeat.mine && S.deathBeat.section === r.diedSection && !reduceMotion) {
        var pp = S.deathBeat.t / 700;
        var pdy = easeInCubic(Math.min(1.7, pp)) * (VH * 0.9);
        ctx.globalAlpha = Math.max(0, 1 - pp * 0.55);
        ctx.translate(x, y + pdy); ctx.rotate(pp * 2.4);
        if (med) ctx.drawImage(med.canvas, -med.cx, -med.cy, med.cssW, med.cssH);
        else { ctx.fillStyle = r.color; ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore(); return;
      }
      // a spent seal: the medallion, desaturated and cracked, under the rose out-mark
      ctx.globalAlpha = 0.5;
      if (med) {
        ctx.drawImage(med.canvas, x - med.cx, y - med.cy, med.cssW, med.cssH);
        ctx.globalAlpha = 0.44;
        ctx.fillStyle = 'rgba(92,98,106,1)';   // cold desaturating wash over the disc
        ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(120,130,145,0.5)';
        ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(8,10,14,0.6)'; ctx.lineWidth = 1.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(x - rad * 0.55, y - rad * 0.25); ctx.lineTo(x - rad * 0.05, y + rad * 0.1); ctx.lineTo(x + rad * 0.45, y - rad * 0.2);
      ctx.moveTo(x - rad * 0.05, y + rad * 0.1); ctx.lineTo(x - rad * 0.12, y + rad * 0.6);
      ctx.stroke();
      ctx.strokeStyle = '#f43f5e'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - 4, y - 4); ctx.lineTo(x + 4, y + 4); ctx.moveTo(x + 4, y - 4); ctx.lineTo(x - 4, y + 4); ctx.stroke();
      ctx.restore(); return;
    }
    // active-actor ring (kept through the held-breath suspense)
    if (isActor && (S.phase === 'turn' || S.phase === 'reveal' || S.phase === 'suspense')) {
      ctx.strokeStyle = r.isYou ? 'rgba(56,189,248,0.7)' : 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, rad + 5 + Math.sin(r.bob * 2) * 1.5, 0, Math.PI * 2); ctx.stroke();
    }
    // sculpted medallion — one drawImage; keep YOU's cyan outer shadow (cast off the sprite's alpha).
    // Falls back to the original gradient circle when there's no cached sprite.
    if (r.isYou) { ctx.shadowColor = r.color; ctx.shadowBlur = 16; }
    if (med) {
      ctx.drawImage(med.canvas, x - med.cx, y - med.cy, med.cssW, med.cssH);
      ctx.shadowBlur = 0;
    } else {
      var grd = ctx.createRadialGradient(x - rad * 0.3, y - rad * 0.4, 1, x, y, rad);
      grd.addColorStop(0, lighten(r.color)); grd.addColorStop(1, r.color);
      ctx.fillStyle = grd;
      ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.stroke();
    }
    if (r.isYou) {
      // glowing cyan gem core in place of the two-dot face (static → RG-C5 safe)
      var gem = ctx.createRadialGradient(x, y - 1, 0.5, x, y - 1, rad * 0.62);
      gem.addColorStop(0, 'rgba(226,247,255,0.98)');
      gem.addColorStop(0.42, 'rgba(56,189,248,0.92)');
      gem.addColorStop(1, 'rgba(56,189,248,0)');
      ctx.fillStyle = gem;
      ctx.beginPath(); ctx.arc(x, y - 1, rad * 0.62, 0, Math.PI * 2); ctx.fill();
    }
    // turn-order tag. Only YOU + the runner currently acting get the full name box; everyone else
    // gets just the compact ordinal dot — so followers piled on one proven tile never stack their
    // name boxes into a blur (the rivals rail already lists every name + multiplier).
    if (r.alive && S.phase !== 'idle' && S.phase !== 'ended' && r.turnPos >= 0) {
      // the turn number spins during the shuffle, then locks to this runner's slot
      var num = r.turnPos + 1;
      if (S.phase === 'shuffle' && S.tShuffle > SPIN_MS * 0.5) {
        num = ((Math.floor((PEEK_MS + SPIN_MS - S.tShuffle) / 70) + r.id) % Math.max(1, S.order.length)) + 1;
      }
      var acted = (S.phase === 'turn' || S.phase === 'reveal' || S.phase === 'shove' || S.phase === 'cashout') && S.turnIdx > r.turnPos;
      var current = (r.turnPos === S.turnIdx) && S.phase !== 'gap' && S.phase !== 'shuffle';
      // co-located tags ladder upward (rank × step) so You + the active runner never touch boxes
      var coStep = (r._co && r._co.count > 1) ? r._co.rank * 18 : 0;
      if (r.isYou || isActor) {
        var label = r.name;
        var badgeR = 8;
        ctx.font = '700 9px ' + fontSans();
        var tw = ctx.measureText(label).width;
        var bw = tw + 16 + badgeR, bh = 15, bx = x - bw / 2, by = y - rad - bh - 5 - coStep;
        roundRect(bx, by, bw, bh, 5);
        ctx.fillStyle = r.isYou ? 'rgba(56,189,248,0.18)' : 'rgba(255,255,255,0.06)'; ctx.fill();
        ctx.lineWidth = current ? 1.6 : 1;
        ctx.strokeStyle = current ? '#38bdf8' : (r.isYou ? 'rgba(56,189,248,0.6)' : 'rgba(255,255,255,0.14)');
        ctx.stroke();
        // ordinal badge
        var bcx = bx + badgeR + 1, bcy = by + bh / 2;
        ctx.beginPath(); ctx.arc(bcx, bcy, badgeR - 1.5, 0, Math.PI * 2);
        ctx.fillStyle = acted ? 'rgba(255,255,255,0.12)' : (r.isYou ? '#38bdf8' : 'rgba(255,255,255,0.5)'); ctx.fill();
        ctx.fillStyle = acted ? 'rgba(231,238,247,0.4)' : (r.isYou ? '#04121a' : '#0b111a');
        ctx.font = '800 9px ' + fontMono(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(num), bcx, bcy + 0.5);
        // name
        ctx.fillStyle = acted ? 'rgba(231,238,247,0.4)' : (r.isYou ? '#7dd3fc' : 'rgba(231,238,247,0.75)');
        ctx.font = '700 9px ' + fontSans(); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(label, bcx + badgeR, by + bh / 2 + 0.5);
        // connector stem
        ctx.strokeStyle = r.isYou ? 'rgba(56,189,248,0.4)' : 'rgba(255,255,255,0.12)';
        ctx.beginPath(); ctx.moveTo(x, by + bh); ctx.lineTo(x, y - rad - 1); ctx.stroke();
      } else {
        // compact ordinal dot carrying the runner's OWN hue on a dark halo scrim — reads as "who +
        // their turn slot" without a full name box, and never washes out over a bright wall/torch.
        var dr = 8, dcx = x, dcy = y - rad - dr - 5 - coStep;   // nudged up a touch to clear tile borders
        ctx.beginPath(); ctx.arc(dcx, dcy, dr + 2, 0, Math.PI * 2);   // dark halo scrim for legibility
        ctx.fillStyle = 'rgba(6,9,14,0.62)'; ctx.fill();
        ctx.beginPath(); ctx.arc(dcx, dcy, dr, 0, Math.PI * 2);
        ctx.fillStyle = acted ? 'rgba(120,130,145,0.5)' : r.color; ctx.fill();
        ctx.lineWidth = current ? 1.6 : 1;
        ctx.strokeStyle = current ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.28)'; ctx.stroke();
        ctx.fillStyle = acted ? 'rgba(231,238,247,0.5)' : ordinalInk(r.color);
        ctx.font = '800 9px ' + fontMono(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(num), dcx, dcy + 0.5);
      }
    }
    // WTA name tag — only YOU and the active pioneer, so 6 clustered tokens don't overlap
    // (the rivals rail lists everyone with alive/out status). No turn-order ordinal — order is a live spin.
    if (S.mode === 'wta' && r.alive && (r.isYou || r.id === S.active) && S.phase !== 'idle' && S.phase !== 'lobby' && S.phase !== 'ended') {
      var wl = r.name;
      ctx.font = '700 9px ' + fontSans();
      var wtw = ctx.measureText(wl).width, wbw = wtw + 12, wbh = 15, wbx = x - wbw / 2, wby = y - rad - wbh - 5;
      var pion = (r.id === S.active) && (S.phase === 'turn' || S.phase === 'reveal' || S.phase === 'suspense');
      roundRect(wbx, wby, wbw, wbh, 5);
      ctx.fillStyle = r.isYou ? 'rgba(56,189,248,0.18)' : 'rgba(255,255,255,0.06)'; ctx.fill();
      ctx.lineWidth = pion ? 1.6 : 1;
      ctx.strokeStyle = pion ? '#38bdf8' : (r.isYou ? 'rgba(56,189,248,0.6)' : 'rgba(255,255,255,0.14)');
      ctx.stroke();
      ctx.fillStyle = r.isYou ? '#7dd3fc' : 'rgba(231,238,247,0.8)';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(wl, x, wby + wbh / 2 + 0.5);
      ctx.strokeStyle = r.isYou ? 'rgba(56,189,248,0.4)' : 'rgba(255,255,255,0.12)';
      ctx.beginPath(); ctx.moveTo(x, wby + wbh); ctx.lineTo(x, y - rad - 1); ctx.stroke();
    }
    ctx.restore();
  }

  // idle preview (G1.8): the 4 solo runners wait on the START gate, each bobbing on its own phase, so
  // the pre-run scene breathes instead of sitting dead. reduceMotion → parked still. Pure cosmetic.
  function drawIdleRunners(L) {
    var startY = rowY(-1, L);
    if (startY < -40 || startY > VH + 40) return;
    var cols = [PLAYER_COLOR, NPCS[0].color, NPCS[1].color, NPCS[2].color];
    var n = cols.length, t = nowTs / 1000;
    for (var pi = 0; pi < n; pi++) {
      var isYou = pi === 0, rad = isYou ? 12 : 8.5;
      var ox = VW / 2 + (pi - (n - 1) / 2) * 26;
      var bob = reduceMotion ? 0 : Math.sin(t * 2 + pi * 1.7) * 2.2;
      var oy = startY - rad - 6 + bob;
      var med = medallionSprite(cols[pi], rad, DPR);   // G2 leftover: the idle preview uses the sculpted medallion
      ctx.save();
      if (isYou) { ctx.shadowColor = cols[pi]; ctx.shadowBlur = 14; }
      if (med) {
        ctx.drawImage(med.canvas, ox - med.cx, oy - med.cy, med.cssW, med.cssH);
        ctx.shadowBlur = 0;
        if (isYou) {   // glowing cyan gem core (matches drawToken)
          var gem = ctx.createRadialGradient(ox, oy - 1, 0.5, ox, oy - 1, rad * 0.62);
          gem.addColorStop(0, 'rgba(226,247,255,0.98)'); gem.addColorStop(0.42, 'rgba(56,189,248,0.92)'); gem.addColorStop(1, 'rgba(56,189,248,0)');
          ctx.fillStyle = gem; ctx.beginPath(); ctx.arc(ox, oy - 1, rad * 0.62, 0, Math.PI * 2); ctx.fill();
        }
      } else {   // smoke-safe fallback: the original gradient orb
        var g = ctx.createRadialGradient(ox - rad * 0.3, oy - rad * 0.4, 1, ox, oy, rad);
        g.addColorStop(0, lighten(cols[pi])); g.addColorStop(1, cols[pi]);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(ox, oy, rad, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(ox, oy, rad, 0, Math.PI * 2); ctx.stroke();
        if (isYou) {
          ctx.fillStyle = 'rgba(4,18,26,0.9)';
          ctx.beginPath(); ctx.arc(ox - 3.4, oy - 1, 1.8, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(ox + 3.4, oy - 1, 1.8, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  function drawIdlePreview() {
    var L = layout();
    drawBackdrop(L);
    drawPlatform(L, -1, 'START', null);
    drawIdleRunners(L);   // park the 4 runners on the gate, breathing, so the pre-run scene feels live
    // faint locked sections
    for (var s = 0; s < M.SECTIONS; s++) {
      var y = rowY(s, L);
      if (y < -L.rowPitch || y > VH + L.rowPitch) continue;
      var T = tilesFor();
      for (var i = 0; i < T; i++) {
        var x = tileX(i, L);
        roundRect(x, y - L.tileH / 2, L.tileW, L.tileH, 9);
        ctx.fillStyle = 'rgba(255,255,255,0.025)'; ctx.fill();
        ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.stroke();
      }
    }
    drawSectionLabels2(L);
    drawPlatform(L, M.SECTIONS, 'GOAL', null);
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(231,238,247,0.9)'; ctx.font = '700 15px ' + fontSans();
    ctx.fillText('Press START RUN to enter the glass bridge', VW / 2, rowY(M.SECTIONS, L) + 46);
    ctx.fillStyle = 'rgba(138,151,169,0.9)'; ctx.font = '400 12px ' + fontSans();
    ctx.fillText('Runners take turns · pioneer a fresh tile for reward, or follow a safe one', VW / 2, rowY(M.SECTIONS, L) + 66);
    // G4.1: descent log surfaced on the start screen (presentation-only session memory) — '--' when absent
    var log = readDescentLog();
    if (log.deepest || log.bestx || log.streak) {
      var parts = [];
      if (log.deepest) parts.push('deepest S' + log.deepest);
      if (log.bestx) parts.push('best ' + log.bestx);
      if (log.streak) parts.push('streak ' + log.streak);
      ctx.fillStyle = 'rgba(240,164,74,0.85)'; ctx.font = '700 11px ' + fontMono();
      ctx.fillText(parts.join('   ·   '), VW / 2, rowY(M.SECTIONS, L) + 88);
    }
    ctx.restore();
  }
  // labels for idle (no S.section yet)
  function drawSectionLabels2(L) {
    ctx.save(); ctx.textBaseline = 'middle';
    for (var s = 0; s < M.SECTIONS; s++) {
      var y = rowY(s, L);
      if (y < -20 || y > VH + 20) continue;
      ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(138,151,169,0.7)';
      ctx.font = '800 13px ' + fontSans();
      ctx.fillText('S' + (s + 1), 6, y - 6);
      var dir = sectionDir(s), ax = 8, ay = y + 8, len = L.labelW - 20;
      ctx.strokeStyle = 'rgba(138,151,169,0.7)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath();
      if (dir > 0) { ctx.moveTo(ax, ay); ctx.lineTo(ax + len, ay); ctx.moveTo(ax + len - 4, ay - 4); ctx.lineTo(ax + len, ay); ctx.lineTo(ax + len - 4, ay + 4); }
      else { ctx.moveTo(ax + len, ay); ctx.lineTo(ax, ay); ctx.moveTo(ax + 4, ay - 4); ctx.lineTo(ax, ay); ctx.lineTo(ax + 4, ay + 4); }
      ctx.stroke();
    }
    ctx.restore();
  }

  // =====================================================================
  //  WINNER-TAKES-ALL RENDER (infinite descent — no fixed goal, just attrition)
  // =====================================================================
  function renderWtaBoard() {
    var L = layout();
    var cam = applyCamera();   // bomb-shake + held-breath dolly-in
    drawBackdrop(L);
    drawBoardWell(L);   // sink the active row into a darkened stone recess (figure-ground)
    drawPlatform(L, -1, 'START', null);
    var lo = Math.max(0, Math.floor(S.cameraDepth) - 2), hi = Math.floor(S.cameraDepth) + 5;
    for (var s = lo; s <= hi; s++) {
      var y = rowY(s, L);
      if (y < -L.rowPitch * 1.5 || y > VH + L.rowPitch * 1.5) continue;
      drawWtaSectionRow(L, s);
    }
    drawWtaSectionLabels(L, lo, hi);
    drawTrail(L);
    if (S.phase === 'shove') drawHustle(L);
    if (S.phase === 'spin') drawSpinTrail(L);   // comet after-images under the picker (G3.6)
    drawRunners(L);
    drawSeatFlare(L);  // glow flare on the seat the spin just chose (G3.6)
    drawParticles();   // ember spray / green bloom / falling dust on the just-resolved panel
    if (S.phase === 'spin') drawSpinner(L);
    if (cam) ctx.restore();
    drawFinalTwo(L);   // down-to-two field dim + twin spotlights (G3.7)
    drawDeathDesat();  // cool-dark dread overlay while YOU are crashing out (G3.3)
    if (S.cashFx) drawCashFx();
    if (S.winFx || (S.coins && S.coins.length)) drawWinFx();   // pot-win celebration (G3.4)
    if (S.phase !== 'lobby' && S.phase !== 'ended') drawWtaAliveStrip(L);
    if (S.flash > 0) { ctx.fillStyle = 'rgba(244,63,94,' + (S.flash * 0.32).toFixed(3) + ')'; ctx.fillRect(0, 0, VW, VH); }
    drawDeathFlash();  // punched rose flash on YOUR bomb (G3.3)
  }

  // comet after-images of the picker as it hops between seats (fresh = bright, aged = faint)
  function drawSpinTrail(L) {
    if (reduceMotion || !S.spinTrail || !S.spinTrail.length) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < S.spinTrail.length; i++) {
      var g = S.spinTrail[i], a = Math.max(0, 1 - g.t / SPIN_TRAIL_MS);
      ctx.globalAlpha = a * 0.5;
      ctx.strokeStyle = g.color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(g.x, g.y, 12 + (1 - a) * 8, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }
  // an expanding glow flare on the seat the who-first spin landed on
  function drawSeatFlare(L) {
    var f = S.seatFlare; if (!f) return;
    var r = S.runners[f.idx]; if (!r || r.rx == null) return;
    var u = Math.min(1, f.t / f.dur);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (1 - u) * 0.9;
    var rad = 14 + u * 34;
    var g = ctx.createRadialGradient(r.rx, r.ry, 0, r.rx, r.ry, rad);
    g.addColorStop(0, 'rgba(255,244,214,0.9)'); g.addColorStop(0.5, 'rgba(255,214,150,0.4)'); g.addColorStop(1, 'rgba(255,214,150,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(r.rx, r.ry, rad, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // final-two cinematic: dim the field, then punch two soft spotlight pools on the survivors (G3.7)
  function drawFinalTwo(L) {
    var ft = S.finalTwo; if (!ft || reduceMotion) return;
    var u = ft.t / ft.dur;
    var dim = Math.sin(Math.min(1, u * 1.3) * Math.PI) * 0.5;   // fade in then out
    if (dim <= 0.002) return;
    ctx.save();
    ctx.fillStyle = 'rgba(4,6,12,' + dim.toFixed(3) + ')'; ctx.fillRect(0, 0, VW, VH);
    ctx.globalCompositeOperation = 'lighter';
    for (var k = 0; k < ft.seats.length; k++) {
      var r = S.runners[ft.seats[k]]; if (!r || r.rx == null) continue;
      var rad = 74;
      var g = ctx.createRadialGradient(r.rx, r.ry, 0, r.rx, r.ry, rad);
      g.addColorStop(0, 'rgba(255,240,210,' + (0.34 * (dim / 0.5)).toFixed(3) + ')');
      g.addColorStop(0.6, 'rgba(255,220,170,' + (0.12 * (dim / 0.5)).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(255,220,170,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(r.rx, r.ry, rad, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // Always-visible roster strip pinned to the canvas bottom edge — the rivals rail (which
  // lists who's alive) is hidden < 720px, so on mobile this is the ONLY place a WTA player can
  // see who's still in. One dot per seat: alive = bright ring + initial, out = dim + strike.
  function drawWtaAliveStrip(L) {
    var rs = S.runners; if (!rs || !rs.length) return;
    var aliveN = 0; for (var a = 0; a < rs.length; a++) if (rs[a].alive) aliveN++;
    var dotR = 9, gap = 24, capW = 74;                    // caption + N dots, centred
    var totalW = capW + rs.length * gap;
    var x0 = VW / 2 - totalW / 2, cy = VH - 22;
    ctx.save();
    // scrim so it stays readable over any tiles behind it
    roundRect(x0 - 12, cy - 17, totalW + 24, 34, 17);
    ctx.fillStyle = 'rgba(7,11,17,0.78)'; ctx.fill();
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.stroke();
    // light sweep across the strip on a spin landing (G3.6)
    if (!reduceMotion && S.stripSweep > 0) {
      var su = 1 - S.stripSweep / STRIP_SWEEP_MS;
      ctx.save();
      roundRect(x0 - 12, cy - 17, totalW + 24, 34, 17); ctx.clip();
      ctx.globalCompositeOperation = 'lighter';
      var swx = (x0 - 30) + su * (totalW + 60), sww = 46;
      var sg = ctx.createLinearGradient(swx - sww, 0, swx + sww, 0);
      sg.addColorStop(0, 'rgba(255,240,210,0)'); sg.addColorStop(0.5, 'rgba(255,240,210,0.5)'); sg.addColorStop(1, 'rgba(255,240,210,0)');
      ctx.fillStyle = sg; ctx.fillRect(x0 - 12, cy - 17, totalW + 24, 34);
      ctx.restore();
    }
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left'; ctx.font = '800 12px ' + fontSans();
    ctx.fillStyle = 'rgba(226,232,240,0.92)';
    ctx.fillText(aliveN + ' still in', x0, cy + 0.5);
    var dx = x0 + capW + gap / 2;
    for (var i = 0; i < rs.length; i++) {
      var r = rs[i];
      ctx.beginPath(); ctx.arc(dx, cy, dotR, 0, Math.PI * 2);
      if (r.alive) {
        ctx.fillStyle = 'rgba(9,13,18,0.9)'; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = r.color; ctx.stroke();
        ctx.fillStyle = r.color; ctx.textAlign = 'center'; ctx.font = '800 10px ' + fontSans();
        ctx.fillText(r.isYou ? 'Y' : r.name.charAt(0), dx, cy + 0.5);
        // chosen-seat flare on the strip dot after a spin landing (G3.6)
        if (!reduceMotion && S.seatFlare && S.seatFlare.idx === i) {
          var fu = Math.min(1, S.seatFlare.t / S.seatFlare.dur);
          ctx.save(); ctx.globalAlpha = 1 - fu; ctx.lineWidth = 2; ctx.strokeStyle = r.color;
          ctx.shadowColor = r.color; ctx.shadowBlur = 8;
          ctx.beginPath(); ctx.arc(dx, cy, dotR + 3 + fu * 4, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
        }
      } else {
        ctx.fillStyle = 'rgba(138,151,169,0.14)'; ctx.fill();
        ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(138,151,169,0.35)'; ctx.stroke();
        ctx.strokeStyle = 'rgba(138,151,169,0.5)'; ctx.lineWidth = 1.5;   // strike-through = out
        ctx.beginPath(); ctx.moveTo(dx - 5, cy - 5); ctx.lineTo(dx + 5, cy + 5); ctx.stroke();
      }
      dx += gap;
    }
    ctx.restore();
  }

  function drawWtaSectionRow(L, s) {
    var T = M.WTA_TILES;
    if (S.section && s === S.section.index) {
      for (var i = 0; i < T; i++) drawWtaTile(L, s, i, S.section.tiles[i]);
    } else if (s < S.wta.frontier) {
      var pt = S.wta.cleared[s];
      for (var j = 0; j < T; j++) drawWtaTile(L, s, j, j === pt ? 'proven' : 'gone');
    } else {
      for (var k = 0; k < T; k++) drawWtaTile(L, s, k, 'locked');
    }
  }

  function drawWtaTile(L, s, i, state) {
    if (state === 'gone') {
      // vanished panel — a faint ghost so the collapsed section still reads as a path
      var gx = tileX(i, L), gy = rowY(s, L) - L.tileH / 2;
      ctx.save(); ctx.globalAlpha = 0.5;
      roundRect(gx, gy, L.tileW, L.tileH, 9);
      ctx.setLineDash([3, 5]); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.stroke();
      ctx.restore(); return;
    }
    var x = tileX(i, L), y = rowY(s, L) - L.tileH / 2, w = L.tileW, h = L.tileH;
    // reveal armed bomb of the death section at round end
    if (S.phase === 'ended' && s === S.section.index && S.section.bombSet.has(i) && state === 'unknown') state = 'bombHint';
    // G3.3/3.7: the freshly-stepped death panel shatters into two falling halves
    var dbW = deathBeatFor(s, i);
    if (dbW) { drawCrackHalves(x, y, w, h, tileBombImg, Math.min(1, dbW.t / dbW.dur), dbW.mine); return; }
    var stroke, lw = 1.5, glow = 0, wash = null, dim = 1;
    if (state === 'unknown') { stroke = 'rgba(150,172,190,0.34)'; }
    else if (state === 'proven') { stroke = 'rgba(52,211,153,0.6)'; wash = 'rgba(52,211,153,0.16)'; }
    else if (state === 'bomb') { stroke = '#f43f5e'; lw = 2; glow = 14; wash = 'rgba(244,63,94,0.24)'; }
    else if (state === 'bombHint') { stroke = 'rgba(244,63,94,0.4)'; wash = 'rgba(244,63,94,0.10)'; }
    else { stroke = 'rgba(120,140,155,0.12)'; dim = 0.55; } // locked
    ctx.save();
    if (S.tileFx && S.tileFx.section === s && S.tileFx.tile === i && S.tileFx.dur > 0) {
      var sc = popBump(S.tileFx.t / S.tileFx.dur), pcx = x + w / 2, pcy = y + h / 2;
      ctx.translate(pcx, pcy); ctx.scale(sc, sc); ctx.translate(-pcx, -pcy);
    } else if (!reduceMotion && S.phase === 'suspense' && S.pending && S.pending.tile === i && s === S.section.index) {
      var sscW = 1 + 0.09 * easeOutCubic(Math.min(1, (1 - Math.max(0, S.tSuspense) / SUSPENSE_MS) * 2));   // G3.1 held-breath swell
      var scxW = x + w / 2, scyW = y + h / 2;
      ctx.translate(scxW, scyW); ctx.scale(sscW, sscW); ctx.translate(-scxW, -scyW);
    }
    // TRAP-CASTLE (R1) wooden trap-door hatch face (WTA mirror of the solo board)
    var hatchSeedW = s * 31 + i, activeRowW = !!(S.section && s === S.section.index);
    var revealProgW = (S.tileFx && S.tileFx.section === s && S.tileFx.tile === i && S.tileFx.dur > 0)
      ? Math.min(1, S.tileFx.t / S.tileFx.dur) : -1;
    var pioneerRevealW = !!(S.pending && S.pending.tile === i);   // every WTA pick is a fresh-tile pioneer
    ctx.save();
    roundRect(x, y, w, h, 9); ctx.clip();
    drawHatchFace(x, y, w, h, state, dim, hatchSeedW, activeRowW, revealProgW, pioneerRevealW);
    if (wash) { ctx.fillStyle = wash; ctx.fillRect(x, y, w, h); }
    // depth relight (G1.4): locked rows recede into WARM darkness by distance from the active row
    if (state === 'locked') {
      var wrd = S.section ? Math.abs(s - S.section.index) : 0;
      var wwarm = Math.min(0.5, 0.14 + 0.05 * wrd);
      ctx.fillStyle = 'rgba(20,12,6,' + wwarm.toFixed(3) + ')'; ctx.fillRect(x, y, w, h);
    }
    ctx.restore();
    if (glow > 0) { ctx.shadowColor = stroke; ctx.shadowBlur = glow; }
    roundRect(x, y, w, h, 9);
    ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); ctx.shadowBlur = 0;
    // held-breath tension ring on the pending pioneer panel (G3.1)
    if (!reduceMotion && S.phase === 'suspense' && S.pending && S.pending.tile === i && s === S.section.index) {
      var tbW = 0.5 + 0.5 * Math.sin(nowTs / 90);
      roundRect(x - 1.5, y - 1.5, w + 3, h + 3, 10);
      ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(226,232,240,' + (0.25 + 0.3 * tbW).toFixed(3) + ')';
      ctx.shadowColor = 'rgba(226,232,240,0.5)'; ctx.shadowBlur = 4 + 4 * tbW; ctx.stroke(); ctx.shadowBlur = 0;
    }
    ctx.restore();
    if (!imgReady(tileImg) && state === 'unknown') drawGlyph(x + w / 2, y + h / 2, Math.min(w, h) * 0.26, s * 31 + i, null);
    // "you can tap this NOW" halo — only when it's YOUR turn to pioneer this section's panel
    var yourTurnW = S.phase === 'turn' && S.runners[S.active] && S.runners[S.active].isYou;
    if (yourTurnW && S.section && s === S.section.index && state === 'unknown') {
      var pulseW = reduceMotion ? 0.7 : (0.5 + 0.5 * Math.sin(S.tTurn / 180));
      ctx.save();
      roundRect(x - 2.5, y - 2.5, w + 5, h + 5, 11);
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(56,189,248,' + (0.4 + 0.4 * pulseW).toFixed(3) + ')';
      ctx.shadowColor = 'rgba(56,189,248,0.6)'; ctx.shadowBlur = 5 + 7 * pulseW;
      ctx.stroke();
      ctx.restore();
      drawKeycap(x, y, w, h, i + 1);   // faint keycap: the number key that picks this panel (a11y)
    }
    var cx = x + w / 2, cy = y + h / 2;
    if (state === 'bomb') drawBomb(cx, cy);
    else if (state === 'bombHint') { ctx.globalAlpha = 0.5; drawBomb(cx, cy); ctx.globalAlpha = 1; }
    else if (state === 'proven') drawCheck(cx, cy, 0.85);
  }

  function drawWtaSectionLabels(L, lo, hi) {
    ctx.save(); ctx.textBaseline = 'middle';
    for (var s = lo; s <= hi; s++) {
      var y = rowY(s, L);
      if (y < -20 || y > VH + 20) continue;
      var active = S.section && s === S.section.index;
      var done = s < S.wta.frontier;
      var col = active ? '#38bdf8' : (done ? 'rgba(52,211,153,0.7)' : 'rgba(138,151,169,0.6)');
      ctx.textAlign = 'left'; ctx.fillStyle = col; ctx.font = '800 13px ' + fontSans();
      ctx.fillText('S' + (s + 1), 6, y - 6);
      var dir = sectionDir(s), ax = 8, ay = y + 8, len = L.labelW - 20;
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      if (dir > 0) { ctx.moveTo(ax, ay); ctx.lineTo(ax + len, ay); ctx.moveTo(ax + len - 4, ay - 4); ctx.lineTo(ax + len, ay); ctx.lineTo(ax + len - 4, ay + 4); }
      else { ctx.moveTo(ax + len, ay); ctx.lineTo(ax, ay); ctx.moveTo(ax + 4, ay - 4); ctx.lineTo(ax, ay); ctx.lineTo(ax + 4, ay + 4); }
      ctx.stroke();
    }
    ctx.restore();
  }

  // the who-goes-first picker: a big glow ring + a NAME label + chevron sits over whichever token
  // is currently lit; it hops between them and eases to a stop on the chosen runner.
  function drawSpinner(L) {
    var idx = S.spinIdx; if (idx < 0 || idx >= S.runners.length) return;
    var r = S.runners[idx]; if (r.rx == null) return;
    var sp = 1 - Math.max(0, S.tSpin) / WTA_SPIN_MS;
    var rad = r.isYou ? 14 : 11;
    var jitter = Math.sin(sp * 40) * (1 - sp) * 2.5;
    ctx.save();
    // big glow ring on the lit token
    ctx.strokeStyle = r.color; ctx.lineWidth = 3; ctx.shadowColor = r.color; ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.arc(r.rx, r.ry, rad + 9 + (1 - sp) * 4, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowBlur = 0;
    // name label above the token
    var label = r.isYou ? 'YOU' : r.name.toUpperCase();
    ctx.font = '800 13px ' + fontSans();
    var tw = ctx.measureText(label).width, bw = tw + 20, bh = 22;
    var lx = r.rx, ly = r.ry - rad - 30 + jitter;
    roundRect(lx - bw / 2, ly - bh / 2, bw, bh, 7);
    ctx.fillStyle = 'rgba(7,11,17,0.92)'; ctx.fill();
    ctx.lineWidth = 1.6; ctx.strokeStyle = r.color; ctx.stroke();
    ctx.fillStyle = r.color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, lx, ly + 0.5);
    // chevron pointing down from the label to the token
    var py = ly + bh / 2 + 3;
    ctx.beginPath(); ctx.moveTo(lx - 6, py); ctx.lineTo(lx + 6, py); ctx.lineTo(lx, py + 7); ctx.closePath();
    ctx.fillStyle = r.color; ctx.fill();
    ctx.restore();
  }

  // faint bridge behind the lobby overlay
  function drawWtaPreview() {
    var L = layout();
    drawBackdrop(L);
    drawPlatform(L, -1, 'START', null);
    for (var s = 0; s < 7; s++) {
      var y = rowY(s, L);
      if (y < -L.rowPitch || y > VH + L.rowPitch) continue;
      for (var i = 0; i < M.WTA_TILES; i++) {
        var x = tileX(i, L);
        roundRect(x, y - L.tileH / 2, L.tileW, L.tileH, 9);
        ctx.fillStyle = 'rgba(255,255,255,0.02)'; ctx.fill();
        ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.stroke();
      }
    }
  }

  // =====================================================================
  //  HUD (DOM)
  // =====================================================================
  function updateHud() {
    $('balance').textContent = M.formatMoney(S.balance);
    $('round-count').textContent = String(S.roundCount);
    $('seed-hash').textContent = (S.round && S.phase !== 'idle' && S.phase !== 'lobby') ? S.round.seedHash : '·';
    updateModeToggle();
    // the canvas only accepts tile taps on YOUR turn — reflect that in the cursor so it's obvious when
    var yourTurnNow = S.phase === 'turn' && S.runners[S.active] && S.runners[S.active].isYou;
    if (canvas && canvas.style) canvas.style.cursor = yourTurnNow ? 'pointer' : 'default';

    if (S.mode === 'wta') {
      updateHudWta();
      updateStatus(); updateActionButton(); updateControlsEnabled();
      updateRail(); updateLobbyDom();
      return;
    }
    $('bet-val').textContent = M.formatMoney(S.bet);
    var esv = $('entry-stake'); if (esv) esv.textContent = M.formatMoney(S.bet);   // R7: entry stake mirrors the same S.bet
    // R8: mark the entry preset chip matching the live stake (season active-chip accent; cosmetic, single-source S.bet)
    var eMaxBet = Math.min(MAX_BET, Math.max(MIN_BET, Math.floor(S.balance / BET_STEP) * BET_STEP));
    Array.prototype.forEach.call(document.querySelectorAll('.entry-chip'), function (c) {
      if (!c.classList) return;
      var v = c.getAttribute('data-bet');
      c.classList.toggle('is-active', v === 'max' ? (S.bet === eMaxBet) : (parseInt(v, 10) === S.bet));
    });
    var ml0 = $('hud-mult-label'); if (ml0) ml0.textContent = 'MULTIPLIER';

    var cashBps = (you() && you().depth >= 1) ? M.displayMultBps(you().rawMult) : M.ONE_X_BPS;
    var mvEl = $('mult-val');
    mvEl.textContent = M.formatX(cashBps);
    // G4.6 (a11y): visually-hidden mirror of the SETTLED multiplier — updated here (discrete state
    // changes) not in tickMultHud (every rAF), so the aria-live region never spams a screen reader.
    var srEl = $('mult-sr'); if (srEl) srEl.textContent = M.formatX(cashBps);
    // H1.2: pop the numeral when the cashable multiplier steps up (prev stashed on the element itself — no module state)
    var prevBps = (mvEl && typeof mvEl._popBps === 'number') ? mvEl._popBps : null;
    if (mvEl) mvEl._popBps = cashBps;
    if (prevBps != null && cashBps > prevBps && mvEl.classList) { mvEl.classList.remove('value-pop'); void mvEl.offsetWidth; mvEl.classList.add('value-pop'); }
    if (S.phase === 'turn' && S.runners[S.active] && S.runners[S.active].isYou) {
      var fresh = freshTiles().length, bombs = S.section.bombSet.size;
      var pio = M.pioneerFactor(fresh, bombs);
      var cashX = M.displayMultBps((you() ? you().rawMult : 1) * pio) / M.ONE_X_BPS;
      $('mult-next').textContent = 'pioneer → ' + cashX.toFixed(2) + 'x  ·  ' + bombs + '/' + fresh + ' traps left';
    } else if (S.phase === 'idle') {
      $('mult-next').textContent = 'rises each hatch you pioneer';
      var fe0 = $('mult-fill'); if (fe0 && fe0.style) fe0.style.width = '0%';   // H1.2: reset the ember charge at rest
    } else { $('mult-next').textContent = ''; }

    updateStatus();
    updateActionButton();
    updateControlsEnabled();
    updateRail();
  }

  function updateHudWta() {
    var field = S.wta ? S.wta.field : WTA_FIELD;
    var payBps = M.wtaPayoutBps(field);
    var ml = $('hud-mult-label'); if (ml) ml.textContent = 'IF YOU WIN';   // not a climbing multiplier here — a fixed pot payout
    $('mult-val').textContent = M.formatX(payBps);
    var srEl = $('mult-sr'); if (srEl) srEl.textContent = M.formatX(payBps);   // G4.6 (a11y) mirror
    if (S.phase === 'lobby') { $('mult-next').textContent = 'winner takes the whole pot'; }
    // the live "N still in" already sits on the board's alive-strip — here show the pot + concept
    else if (S.wta) { $('mult-next').textContent = 'pot ' + formatOp(S.wta.potCents / OP_CENTS) + ' · winner takes all'; }
    else { $('mult-next').textContent = ''; }
    if (S.lobby) $('bet-val').textContent = formatOp(S.lobby.stakeOp);
  }

  function updateLobbyDom() {
    var show = (S.mode === 'wta' && S.phase === 'lobby');
    var lob = S.lobby;
    var box = $('lobby'); if (box) box.hidden = !show;
    if (!show || !lob) return;
    Array.prototype.forEach.call(document.querySelectorAll('.stake-chip'), function (c) {
      c.classList.toggle('is-active', parseInt(c.getAttribute('data-op'), 10) === lob.stakeOp);
    });
    var field = WTA_FIELD, win = (M.wtaPayoutBps(field) / M.ONE_X_BPS);
    $('lobby-pot').innerHTML = 'pot <b>' + formatOp(field * lob.stakeOp) + '</b> · winner takes <b>×' + win.toFixed(2) + '</b> (' + Math.round(100 / field) + '% to win)';
    // seat dots — you (if joined) + joiners + empty
    var seated = (lob.joined ? 1 : 0) + lob.seats.length;
    var html = '';
    var R = window.MazeRoster;   // R5: seat PFPs (cosmetic; onerror falls back to the letter chip)
    var seatImg = function (pfp, cls, style, letter) {
      if (pfp) return '<span class="seat ' + cls + '" style="' + style + '"><img class="seat-pfp" src="' + pfp + '" alt="" ' +
        'onerror="this.style.display=\'none\';this.parentNode.textContent=\'' + letter + '\'"></span>';
      return '<span class="seat ' + cls + '" style="' + style + '">' + letter + '</span>';
    };
    for (var i = 0; i < field; i++) {
      if (lob.joined && i === 0) html += seatImg(R && R.youPfp, 'is-you', '', 'Y');
      else {
        var j = i - (lob.joined ? 1 : 0);
        if (j >= 0 && j < lob.seats.length) {
          var sc = lob.seats[j].color, pf = (R && R.pfpForName) ? R.pfpForName(lob.seats[j].name) : null;
          html += seatImg(pf, 'is-filled', 'border-color:' + sc + ';color:' + sc, lob.seats[j].name.charAt(0));
        } else html += '<span class="seat is-empty">+</span>';
      }
    }
    $('lobby-seats').innerHTML = html;
    $('lobby-count-note').textContent = seated + '/' + field + ' seated · NPCs fill the rest at start';
    var secs = Math.max(0, Math.ceil(lob.countdownMs / 1000));
    var mm = Math.floor(secs / 60), ss = secs % 60;
    $('lobby-countdown').textContent = mm + ':' + (ss < 10 ? '0' : '') + ss;
    var jb = $('lobby-join');
    jb.textContent = lob.joined ? 'START NOW ▸' : '+ JOIN  (' + formatOp(lob.stakeOp) + ')';
    jb.classList.toggle('is-joined', lob.joined);
    $('lobby-create').textContent = lob.created ? 'lobby open · 2:00' : 'create a lobby (2 min)';
  }

  function updateModeToggle() {
    var busy = (S.mode === 'wta' && S.phase !== 'lobby' && S.phase !== 'ended') ||
      (S.mode === 'solo' && S.phase !== 'idle' && S.phase !== 'ended');
    var ms = $('mode-solo'), mw = $('mode-wta');
    if (!ms || !mw) return;
    ms.classList.toggle('is-active', S.mode === 'solo');
    mw.classList.toggle('is-active', S.mode === 'wta');
    if (ms.setAttribute) ms.setAttribute('aria-selected', S.mode === 'solo' ? 'true' : 'false');   // G4.6 (a11y)
    if (mw.setAttribute) mw.setAttribute('aria-selected', S.mode === 'wta' ? 'true' : 'false');
    ms.disabled = busy; mw.disabled = busy;
  }

  function updateStatus() {
    var el = $('turn-status');
    if (S.mode === 'wta') return updateStatusWta(el);
    if (S.phase === 'idle' || S.phase === 'ended') { el.hidden = true; return; }
    el.hidden = false;
    el.classList.remove('is-you', 'pulse');
    var r = S.runners[S.active];
    if (S.phase === 'shuffle') {
      if (S.tShuffle > SPIN_MS) { var nb = S.peekBombs ? S.peekBombs.size : 0; el.textContent = nb + (nb === 1 ? ' trap' : ' traps') + ' this section · then they shuffle'; }
      else { el.textContent = 'shuffling the panels…'; }
    }
    else if (S.phase === 'turn' && r && r.isYou) { el.textContent = 'YOUR TURN · pioneer or follow'; el.classList.add('is-you', 'pulse'); }
    else if (S.phase === 'turn' && r) { el.textContent = r.name + ' is choosing…'; }
    else if (S.phase === 'reveal') { el.textContent = (S.runners[S.pending.runnerIdx].name) + (S.pending.isBomb ? ' steps out…' : ' steps forward…'); }
    else if (S.phase === 'suspense') { var sr = S.runners[S.pending.runnerIdx]; el.textContent = sr.isYou ? 'does it hold…' : sr.name + ' steps out onto it…'; if (sr.isYou) el.classList.add('is-you', 'pulse'); }
    else if (S.phase === 'hold') { el.textContent = 'safe · it holds'; }
    else if (S.phase === 'shove') { el.textContent = 'the bridge shoves…'; }
    else if (S.phase === 'cashout' && S.cashFx) { el.textContent = S.cashFx.name + ' banks ' + M.formatX(S.cashFx.mult) + ' and walks'; }
    else if (S.phase === 'winbeat') { el.textContent = 'you banked it'; el.classList.add('is-you'); }
    else if (S.phase === 'crash') { el.textContent = 'the floor gives way'; }
    else if (S.phase === 'gap') { el.textContent = 'section cleared · next'; }
  }

  function updateStatusWta(el) {
    if (S.phase === 'lobby' || S.phase === 'ended') { el.hidden = true; return; }
    el.hidden = false; el.classList.remove('is-you', 'pulse');
    // G3.7: the down-to-two cinematic takes the status while it plays
    if (S.finalTwo && S.finalTwo.t < S.finalTwo.dur && you() && you().alive) {
      el.textContent = 'DOWN TO YOU AND ' + S.finalTwo.other; el.classList.add('is-you', 'pulse'); return;
    }
    if (S.phase === 'spin') {
      var pk = S.runners[S.spinIdx];
      el.textContent = 'spinning for who takes the first risk' + (pk ? ' … ' + (pk.isYou ? 'You' : pk.name) : '…');
    } else if (S.phase === 'turn') {
      var r = S.runners[S.active];
      if (r && r.isYou) { el.textContent = 'YOUR TURN · pick a panel (no cashing out)'; el.classList.add('is-you', 'pulse'); }
      else { el.textContent = (r ? r.name : '') + ' is crossing…'; }
    } else if (S.phase === 'reveal') { el.textContent = S.runners[S.pending.runnerIdx].name + ' steps onto a panel…'; }
    else if (S.phase === 'suspense') { var wr = S.runners[S.pending.runnerIdx]; el.textContent = wr.isYou ? 'does it hold…' : wr.name + ' steps onto it…'; if (wr.isYou) el.classList.add('is-you', 'pulse'); }
    else if (S.phase === 'hold') { el.textContent = 'safe · it holds'; }
    else if (S.phase === 'follow') { el.textContent = 'the pack crosses…'; }
    else if (S.phase === 'shove') { el.textContent = 'the bridge resets…'; }
    else if (S.phase === 'gap') { el.textContent = 'safe · moving on'; }
    else if (S.phase === 'winbeat') { el.textContent = 'you took the pot'; el.classList.add('is-you'); }
    else if (S.phase === 'crash') { el.textContent = 'the floor gives way'; }
  }

  function updateActionButton() {
    var btn = $('btn-action');
    btn.classList.remove('is-cashout'); btn.classList.remove('is-hint'); btn.classList.remove('is-ticker');
    if (btn.style) btn.style.pointerEvents = '';   // R15 (jesse 6b): reset the hit-area each pass; ticker branches re-suppress it
    // H1.4: live "who is crossing which section" ticker — the action bar is never a dead '···' when it's
    // not your turn. Shows the actor's name + section + colour chip (CSS thinking-pulse + tension sweep).
    var setTicker = function (fallback) {
      var actor = S.runners[S.active];
      if ((S.phase === 'reveal' || S.phase === 'suspense') && S.pending && S.runners[S.pending.runnerIdx]) actor = S.runners[S.pending.runnerIdx];
      var sN = S.section ? (S.section.index + 1) : 1;
      var nm = actor ? (actor.isYou ? 'You' : actor.name) : '';
      var col = actor ? actor.color : PLAYER_COLOR;
      var txt;
      if (S.phase === 'winbeat') { txt = 'you banked it'; col = PLAYER_COLOR; }
      else if (S.phase === 'suspense') { txt = (nm || 'the runner') + ' steps out…'; }
      else if (S.phase === 'crash') { txt = 'the floor gives way'; }
      else if (S.phase === 'shuffle') { txt = 'section ' + sN + ' · shuffling…'; }
      else if (S.phase === 'spin') { txt = 'spinning for who goes first…'; }
      else if (S.phase === 'cashout' && S.cashFx) { txt = S.cashFx.name + ' banks and walks'; }
      else if (actor) { txt = nm + ' is crossing S' + sN; }
      else { txt = fallback; }
      if (btn.style && btn.style.setProperty) btn.style.setProperty('--chip', col);
      btn.textContent = txt; btn.classList.add('is-ticker'); btn.disabled = true;
      // R15 (jesse 6b): during a hand-off (shuffle/spin/reveal/crash/…) the control is NOT a cash button —
      // kill its hit-area too, so a stray tap in the sub-second 'section N · shuffling…' window can't land on
      // a stale CASH OUT (which no-ops and leaves the fresh player thinking their bank vanished). The is-cashout
      // class + CASH OUT label are already cleared above; disabled + pointer-events:none makes the suppression total.
      if (btn.style) btn.style.pointerEvents = 'none';
    };
    if (S.mode === 'wta') {
      if (S.phase === 'lobby') { btn.textContent = (S.lobby && S.lobby.joined) ? 'START NOW ▸' : 'JOIN · PICK A STAKE'; btn.disabled = false; }
      else if (S.phase === 'ended') { btn.textContent = 'BACK TO LOBBY ▸'; btn.disabled = false; }
      else { setTicker('WINNER TAKES ALL'); }
      return;
    }
    var canCash = you() && you().alive && you().depth >= 1 &&
      (S.phase === 'turn' || S.phase === 'shove' || S.phase === 'gap');
    if (S.phase === 'idle' || S.phase === 'ended') { btn.textContent = 'START RUN'; btn.disabled = false; }
    else if (canCash) {
      // show the coins you'd bank, not just the multiplier; the eased value settles exact at rest (G3.5)
      btn.textContent = cashLabel();
      btn.classList.add('is-cashout'); btn.disabled = false;
    }
    // your turn at depth 0 (nothing banked yet to cash): the live target is the BOARD, so make this
    // a clear directional hint, not a dead grey button that reads as broken.
    else if (S.phase === 'turn' && S.runners[S.active] && S.runners[S.active].isYou) { btn.textContent = 'TAP A GLOWING TILE ▲'; btn.classList.add('is-hint'); btn.disabled = true; }
    else { setTicker('watching the bridge…'); }
  }

  function updateControlsEnabled() {
    if (S.mode === 'wta') {   // staking is done in the lobby — the bottom bet controls stay idle
      ['bet-minus', 'bet-plus'].forEach(function (id) { $(id).disabled = true; });
      Array.prototype.forEach.call(document.querySelectorAll('.chip'), function (c) { c.disabled = true; c.style.opacity = 0.35; });
      return;
    }
    var locked = (S.phase !== 'idle' && S.phase !== 'ended');
    ['bet-minus', 'bet-plus'].forEach(function (id) { $(id).disabled = locked; });
    Array.prototype.forEach.call(document.querySelectorAll('.chip'), function (c) { c.disabled = locked; c.style.opacity = locked ? 0.4 : 1; });
    Array.prototype.forEach.call(document.querySelectorAll('.seg'), function (s) { s.style.pointerEvents = locked ? 'none' : 'auto'; s.style.opacity = locked ? 0.5 : 1; });
  }

  function updateTimerHud() {
    var el = $('hud-timer');
    if (S.mode === 'wta') return updateTimerHudWta(el);
    var t = 1;   // H1.3: torch-ring fill (1 full .. 0 empty); only your countdown drains it
    el.classList.remove('is-watch');   // G4.6: dimmer/inert look only while genuinely at rest (WATCH), re-added below
    if (S.phase === 'turn' && S.runners[S.active] && S.runners[S.active].isYou) {
      var secs = Math.max(0, S.tTurn / 1000);
      $('timer-label').textContent = 'YOUR TIMER'; $('timer-val').textContent = secs.toFixed(1);
      el.classList.toggle('is-urgent', S.tTurn < 2000);
      t = Math.max(0, Math.min(1, S.tTurn / TURN_MS));
    } else if (S.phase === 'idle') {
      $('timer-label').textContent = 'GET READY'; $('timer-val').textContent = '·'; el.classList.remove('is-urgent');
    } else if (S.phase === 'ended') {
      $('timer-label').textContent = 'ROUND OVER'; $('timer-val').textContent = '·'; el.classList.remove('is-urgent');
    } else {
      $('timer-label').textContent = 'WATCH'; $('timer-val').textContent = '··'; el.classList.remove('is-urgent'); el.classList.add('is-watch');
    }
    if (el && el.style && el.style.setProperty) el.style.setProperty('--t', t);
  }

  function updateTimerHudWta(el) {
    // H1.3: same draining torch ring in WTA (only YOUR pick-now countdown drains --t)
    var setT = function (frac) { if (el && el.style && el.style.setProperty) el.style.setProperty('--t', Math.max(0, Math.min(1, frac))); };
    el.classList.remove('is-watch');   // G4.6: dimmer/inert look only while genuinely at rest (WATCH), re-added below
    if (S.phase === 'lobby') {
      var secs = Math.max(0, Math.ceil((S.lobby ? S.lobby.countdownMs : 0) / 1000));
      var mm = Math.floor(secs / 60), ss = secs % 60;
      $('timer-label').textContent = 'NEXT ROUND'; $('timer-val').textContent = mm + ':' + (ss < 10 ? '0' : '') + ss;
      el.classList.remove('is-urgent'); setT(1); return;
    }
    if (S.phase === 'spin') { $('timer-label').textContent = 'WHO FIRST'; $('timer-val').textContent = '···'; el.classList.remove('is-urgent'); setT(1); return; }
    if (S.phase === 'turn' && S.runners[S.active] && S.runners[S.active].isYou) {
      var s2 = Math.max(0, S.tTurn / 1000);
      $('timer-label').textContent = 'PICK NOW'; $('timer-val').textContent = s2.toFixed(1);
      el.classList.toggle('is-urgent', S.tTurn < 2000); setT(S.tTurn / WTA_TURN_MS); return;
    }
    if (S.phase === 'ended') { $('timer-label').textContent = 'ROUND OVER'; $('timer-val').textContent = '·'; el.classList.remove('is-urgent'); setT(1); return; }
    $('timer-label').textContent = 'WATCH'; $('timer-val').textContent = '··'; el.classList.remove('is-urgent'); el.classList.add('is-watch'); setT(1);
  }

  function updateRail() {
    updateRailDiff();   // R11: keep the 'MODE DESCENT' label in sync with the locked round / selection
    var list = $('rail-list');
    list.innerHTML = '';
    _railYouMult = null;   // rebuilt below; the live ref is kept only for your still-climbing row (G3.5)

    // H1.5: descent depth gauge — vertical S1..Sn ladder, your marker sinks with the section index.
    var dg = $('depth-gauge');
    if (dg) {
      var here = S.section ? S.section.index : -1;
      var gh = '';
      for (var s = 0; s < M.SECTIONS; s++) {
        var rc = 'depth-rung' + ((here >= 0 && s < here) ? ' is-passed' : '') + ((s === here) ? ' is-here' : '');
        gh += '<li class="' + rc + '"><i class="depth-tick"></i><span class="depth-s">S' + (s + 1) + '</span></li>';
      }
      dg.innerHTML = gh;
    }
    // descent-log stats line: solo shows deepest run + best banked (localStorage, written by G4);
    // WTA shows the live pot + alive count instead. '--' when a key is absent. localStorage guarded.
    var dl = $('depth-log');
    if (dl) {
      var logRow = function (k, v) { return '<div class="depth-log-row"><span class="depth-log-k">' + k + '</span><span class="depth-log-v mono">' + v + '</span></div>'; };
      var html;
      if (S.mode === 'wta') {
        html = logRow('pot', S.wta ? formatOp(S.wta.potCents / OP_CENTS) : '--') +
               logRow('alive', S.wta ? (S.wta.aliveCount + '/' + S.wta.field) : '--');
      } else {
        var log = readDescentLog();   // G4.1: shared cache — written once per round, not read every frame
        html = logRow('deepest', log.deepest ? ('S' + log.deepest) : '--') +
               logRow('best banked', log.bestx || '--') +
               logRow('streak', log.streak ? (log.streak + ' in a row') : '--');
      }
      dl.innerHTML = html;
    }

    if (!S.runners.length) return;
    S.runners.forEach(function (r, i) {
      var li = document.createElement('li');
      var isActor = (i === S.active) && (S.phase === 'turn' || S.phase === 'reveal' || S.phase === 'suspense');
      var isWinner = S.mode === 'wta' && S.phase === 'ended' && S.wta && S.wta.winner === i;
      li.className = 'rival' + (r.isYou ? ' is-you' : '') +
        (isWinner ? ' is-cashed' : (r.cashed ? ' is-cashed' : (r.alive ? '' : ' is-out'))) +
        (isActor ? ' is-actor' : '');
      var stat, youLive = false;
      if (S.mode === 'wta') {
        stat = isWinner ? '🏆 WON' : (r.alive ? 'alive' : 'OUT');
      } else {
        if (r.cashed) stat = '✓ ' + M.formatX(r.cashMult);
        else if (!r.alive) stat = 'OUT';
        else if (r.isYou && r.depth >= 1) { stat = liveMultText(); youLive = true; }   // eased, lock-step with top-left
        else stat = M.formatX(r.depth >= 1 ? M.displayMultBps(r.rawMult) : M.ONE_X_BPS);
      }
      // R5: a round fighter PFP before the name (cosmetic only — never any stat). The colored dot stays
      // as the onerror fallback so a missing/renamed art file can never break the rail (art is swappable).
      var dotStyle = 'background:' + r.color + (r.isYou ? ';box-shadow:0 0 8px ' + r.color : '');
      var pfp = (window.MazeRoster && window.MazeRoster.pfpForRunner) ? window.MazeRoster.pfpForRunner(r) : null;
      var chip = pfp
        ? '<img class="rival-pfp" src="' + pfp + '" alt="" style="border-color:' + r.color + '" ' +
            'onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'inline-block\'">' +
            '<span class="rival-dot" style="display:none;' + dotStyle + '"></span>'
        : '<span class="rival-dot" style="' + dotStyle + '"></span>';
      li.innerHTML = chip +
        '<span class="rival-name">' + r.name + '</span>' +
        '<span class="rival-mult">' + stat + '</span>';
      list.appendChild(li);
      if (youLive && li.querySelector) { try { _railYouMult = li.querySelector('.rival-mult'); } catch (e) {} }
    });
    // R13 (autisk fleet-r13): if the rivals list overflows its box (e.g. WTA 6-seat field, or a very
    // short viewport), flag it so CSS shows the bottom-fade affordance — a clipped runner must be legible.
    // Presentation-only class toggle; no game state, no money path. clientHeight can be 0 pre-layout — guard.
    try { list.classList.toggle('is-scrollable', list.scrollHeight > list.clientHeight + 1 && list.clientHeight > 0); } catch (e) {}
  }

  function showBanner() {
    var b = S.banner, el = $('banner');
    el.classList.remove('win', 'loss');
    // G4.1: fixed "NEW DEEPEST DESCENT" flourish — module-const CSS animation, never scaled by depth/money
    // Record flourish only when a net-positive result beat a PRIOR record (jesse: firing on a
    // first-ever S1 finish, or over a -0.04 net loss, cheapens it and muddies the win/loss read).
    var rec = $('banner-record'); if (rec) rec.hidden = !(b && b.newDeepest && b.profit >= 0);
    if (!b) { el.hidden = true; return; }
    if (b.kind === 'wtawin') {
      el.classList.add('win');
      $('banner-kicker').textContent = 'YOU TOOK THE POT';
      $('banner-amt').textContent = (b.profit >= 0 ? '+' : '') + M.formatMoney(b.profit);
      $('banner-sub').textContent = 'last one standing · ' + formatOp(b.potCents / OP_CENTS) + ' pot · ' + M.formatX(b.multBps) + ' on your ' + formatOp(b.stake / OP_CENTS);
      el.hidden = false; return;
    }
    if (b.kind === 'wtaloss') {
      el.classList.add('loss');
      $('banner-kicker').textContent = 'ELIMINATED';
      $('banner-amt').textContent = '−' + M.formatMoney(b.stake);
      $('banner-sub').textContent = (b.diedSection ? 'a trap caught you in S' + b.diedSection + ' · ' : 'you were knocked out · ') + b.winner + ' took the ' + formatOp(b.potCents / OP_CENTS) + ' pot';
      el.hidden = false; return;
    }
    if (b.kind === 'win') {
      // jesse re-gate: a net-negative cash (follow then early cash, 0.96x) must never dress as a win.
      var short = b.profit < 0;
      el.classList.add(short ? 'loss' : 'win');
      $('banner-kicker').textContent = b.reachedGoal ? 'YOU REACHED THE GOAL' : (short ? 'CASHED SHORT' : 'YOU BANKED');
      $('banner-amt').textContent = (b.profit >= 0 ? '+' : '') + M.formatMoney(b.profit);
      $('banner-sub').textContent = 'bet ' + M.formatMoney(S.bet) + '  ·  ' + M.formatX(b.multBps) + '  ·  paid ' + M.formatMoney(b.payout);
    } else if (b.kind === 'loss') {
      el.classList.add('loss');
      $('banner-kicker').textContent = 'TRAP';
      $('banner-amt').textContent = '−' + M.formatMoney(b.betLost);
      $('banner-sub').textContent = 'the floor gave way in section S' + b.section + '  ·  you were at ' + M.formatX(b.reachedMult);
    } else {
      $('banner-kicker').textContent = 'STOPPED';
      $('banner-amt').textContent = '±' + M.formatMoney(0);
      $('banner-sub').textContent = 'no tile chosen · your bet was returned';
    }
    el.hidden = false;
  }

  // =====================================================================
  //  FAIRNESS MODAL
  // =====================================================================
  function openFair() {
    // Opens for a FRESH player too (jesse re-gate): before any round settles there is no revealed
    // seed yet, so show the live committed hash and say when the seed unlocks instead of no-opping.
    var f = S.lastFair;
    $('fair-hash').textContent = f ? f.hash : (S.round && S.round.seedHash ? S.round.seedHash : 'shown when a round starts');
    $('fair-seed').textContent = f ? f.seed : 'revealed when the round ends';
    // R11: show the mode the round actually ran (recorded at start → mid-round selector changes can't lie).
    // Pot mode (WTA, diff null) has no ramp, so it shows only the board shape, as before.
    var diffName = (f && 'diff' in f) ? f.diff : (S.mode === 'solo' ? ((S.round && S.round.difficulty) || S.difficulty) : null);
    $('fair-diff').textContent = (diffName ? diffName.toUpperCase() + ' · ' : '') + M.TILES + ' tiles/section · ' + M.SECTIONS + ' sections';
    var wrap = $('fair-traps'); wrap.innerHTML = '';
    var note = document.createElement('div');
    note.className = 'fair-trap-row';
    note.style.color = 'rgba(138,151,169,0.9)';
    note.textContent = 'The seed drives every shuffle: turn order, trap placement, and each shove. Replay it to re-derive this exact run.';
    wrap.appendChild(note);
    openModal($('fair-modal'));
  }

  // =====================================================================
  //  MODAL FOCUS TRAP (G4.6, a11y) — shared by the how-to and fairness modals: focus the close button
  //  on open, trap Tab/Shift+Tab inside the dialog, restore focus to whatever triggered it on close.
  //  Every DOM lookup is guarded (no querySelector/removeEventListener on the smoke.mjs element stubs).
  // =====================================================================
  var _modalReturnFocus = null, _activeModalEl = null;
  function focusablesIn(modal) {
    if (!modal || !modal.querySelectorAll) return [];
    return Array.prototype.filter.call(modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'), function (n) { return !n.disabled; });
  }
  function modalTrapKeydown(ev) {
    if (ev.key !== 'Tab') return;
    var f = focusablesIn(ev.currentTarget);
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
    else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
  }
  function openModal(modalEl) {
    if (!modalEl) return;
    _modalReturnFocus = (typeof document !== 'undefined' && document.activeElement) ? document.activeElement : null;
    modalEl.hidden = false;
    _activeModalEl = modalEl;
    var closeBtn = modalEl.querySelector ? modalEl.querySelector('.modal-close') : null;
    if (closeBtn && closeBtn.focus) { try { closeBtn.focus(); } catch (e) {} }
    if (modalEl.addEventListener) modalEl.addEventListener('keydown', modalTrapKeydown);
  }
  function closeModal(modalEl) {
    if (!modalEl) return;
    modalEl.hidden = true;
    if (modalEl.removeEventListener) modalEl.removeEventListener('keydown', modalTrapKeydown);
    if (_activeModalEl === modalEl) _activeModalEl = null;
    if (_modalReturnFocus && _modalReturnFocus.focus) { try { _modalReturnFocus.focus(); } catch (e) {} }
    _modalReturnFocus = null;
  }

  // =====================================================================
  //  INPUT
  // =====================================================================
  function onCanvasPointer(ev) {
    if (S.phase !== 'turn') return;
    var r = S.runners[S.active];
    if (!r || !r.isYou) return;
    var rect = canvas.getBoundingClientRect();
    var px = ev.clientX - rect.left, py = ev.clientY - rect.top;
    var L = layout();
    var y = rowY(S.section.index, L), T = S.section.T;
    // FORGIVING hit-test: a click anywhere in the active row's band snaps to the nearest tile column.
    // Crucial for FOLLOW — a proven tile has a runner's orb (and name tag) sitting on it, which can
    // fall just above a tight per-tile box; snapping by column means aiming at an occupied tile still
    // counts. Band reaches high enough for the orb/tag above and the "follow · safe" label below.
    if (py < y - L.rowPitch * 0.62 || py > y + L.tileH / 2 + 18) return;
    var firstCx = tileCX(0, L), step = L.tileW + L.gap;
    var t = Math.round((Math.max(firstCx, Math.min(tileCX(T - 1, L), px)) - firstCx) / step);
    t = Math.max(0, Math.min(T - 1, t));
    var st = S.section.tiles[t];
    if (S.mode === 'wta') {
      if (st === 'unknown') wtaCommit(S.active, t);        // WTA: pioneer only (a revealed panel is ignored)
    } else if (st === 'unknown' || st === 'proven') {
      commitPick(S.active, t);                             // Solo: pioneer a fresh tile OR follow a proven one
    }
    // a revealed bomb column is intentionally ignored (following it would be suicide)
  }

  function onAction() {
    if (S.mode === 'wta') {
      if (S.phase === 'lobby') { if (S.lobby && S.lobby.joined) wtaStartRound(); else wtaJoinToggle(); return; }
      if (S.phase === 'ended') { wtaEnterLobby(); return; }
      return;
    }
    if (S.phase === 'idle' || S.phase === 'ended') { startRun(); return; }
    if (you() && you().alive && you().depth >= 1 &&
      (S.phase === 'turn' || S.phase === 'shove' || S.phase === 'gap')) cashOut(false);
  }

  function adjustBet(delta) {
    if (S.phase !== 'idle' && S.phase !== 'ended') return;
    S.bet = clamp(Math.round((S.bet + delta) / BET_STEP) * BET_STEP, MIN_BET, Math.min(MAX_BET, Math.max(MIN_BET, S.balance)));
    updateHud();
  }
  function setBet(v) {
    if (S.phase !== 'idle' && S.phase !== 'ended') return;
    if (v === 'max') v = Math.min(MAX_BET, Math.max(MIN_BET, Math.floor(S.balance / BET_STEP) * BET_STEP));
    S.bet = clamp(v, MIN_BET, Math.min(MAX_BET, Math.max(MIN_BET, S.balance)));
    updateHud();
  }

  // =====================================================================
  //  TABLE CHAT — NPCs banter and react, like a live room
  // =====================================================================
  var CHAT_MAX = 40;
  var CHAT = {
    intro: ["who's feeling brave", 'here we go again', 'gl all', "let's run it", 'no bottling it this time', 'my turn to win'],
    peekHi: ['{n} traps?? nope', 'oof {n} of em', "that's a lot", 'spicy section', 'yeah im cashing early'],
    peekLo: ['only {n}? easy', 'looks calm', 'free money', "i'll push this one", 'lil baby section'],
    pioneer: ['clean', 'nice one', 'ballsy', 'bold', 'gg', 'respect', 'sheesh'],
    bomb: ['ohhh {who} dropped', 'rip {who}', 'F', 'knew it', 'brutal', '{who} gone', 'told ya'],
    cash: ['smart {who}', 'paper hands lol', 'take the money', 'wise move', '{who} out at {mult}'],
    youCash: ['gg wp', 'nice {mult}', 'well played', 'clean exit', 'well timed'],
    goal: ['{who} MADE IT 🏁', 'insane run', 'no wayyy', 'goated'],
    wtaIntro: ['pot looks juicy', 'last one standing', 'no cashing out here', 'winner takes it all', "let's run it"],
    wtaFirst: ['{who} crosses first, oof', 'gl {who}', '{who} on point 👀', 'rough draw {who}'],
    wtaClear: ['clean', 'safe', 'phew', 'nice', 'held'],
    wtaBomb: ['{who} fell, gone', 'rip {who}', 'F {who}', '{who} out', 'brutal'],
    wtaWinOther: ['{who} takes the whole pot', 'gg {who} 🏆', '{who} wins it all', 'pot goes to {who}'],
    // G4.2: reactive lines to YOUR moves (never the money-path rng — chance-gated Math.random only)
    voicePioneerTaunt: ['oh look whos brave', 'here comes the hero', 'lets see it then', 'bold move for someone with a bet on it', 'this ought to be good'],
    voiceFollowApprove: ['smart, dont be a hero', 'yeah, play it safe', "that's the way", 'sensible pick', 'good, stay alive'],
    voiceBustDry: ['tough beat', 'that happens', 'rough one', 'it happens to everyone', 'next run'],
    voiceBigCashRespect: ['okay, respect', 'alright, that was clean', 'fine, nice one', "can't even hate that one"],
  };
  // G4.2: per-archetype flavor for the three most-common reaction points (someone pioneers / dies / cashes
  // out) — this is the "NPCs all share one voice" fix. Speaker's `voice` picks the pool; CHAT.* above stays
  // as the generic fallback for any runner without a voice tag.
  var CHAT_VOICE = {
    taunter: {
      pioneer: ['oh here we go', 'look at the hero', 'lets see it then', 'bold much', 'here comes the show'],
      bomb: ['called it', 'told ya', 'HA', 'never doubted it', 'saw that coming'],
      cash: ['bailing already', 'paper hands', 'cashing out, weak', 'running scared'],
    },
    bottler: {
      pioneer: ['careful with that', "that's a risky one", 'nervous about this', 'yikes, ok'],
      bomb: ['oh no', "that's scary", 'glad that wasnt me', 'yeah… nope'],
      cash: ['smart, get out now', 'yes take it', "good, don't push it", "that's the safe play"],
    },
    pioneer: {
      pioneer: ['sending it', 'no risk no reward', 'watch this', 'yolo', 'in we go'],
      bomb: ['worth the shot', 'oh well', 'had to try it', 'no regrets'],
      cash: ["could've pushed more tbh", 'fine i guess', 'safe way out'],
    },
    grinder: {
      pioneer: ['steady', 'noted', 'ok then', 'here we go'],
      bomb: ['unlucky', 'that happens', 'next one'],
      cash: ['solid', 'good call', 'banked'],
    },
  };
  function chatLine(pool) { return pool[Math.floor(Math.random() * pool.length)]; }
  function randNpc(exceptIdx) {
    var pool = [];
    S.runners.forEach(function (r, i) { if (!r.isYou && r.alive && !r.cashed && i !== exceptIdx) pool.push(i); });
    if (!pool.length) S.runners.forEach(function (r, i) { if (!r.isYou && i !== exceptIdx) pool.push(i); });
    return pool.length ? pool[Math.floor(Math.random() * pool.length)] : -1;
  }
  // G4.2: an alive/uncashed runner matching a specific chat archetype (falls back to any NPC via randNpc
  // when no such archetype is present in this round's roster — solo only carries 3 of the 4 archetypes).
  function pickByVoice(voice, exceptIdx) {
    var pool = [];
    S.runners.forEach(function (r, i) { if (!r.isYou && r.voice === voice && r.alive && !r.cashed && i !== exceptIdx) pool.push(i); });
    if (pool.length) return pool[Math.floor(Math.random() * pool.length)];
    return randNpc(exceptIdx);
  }
  function voiceOf(idx) { var r = S.runners[idx]; return r && r.voice; }
  // the flavor pool for a reaction `key` as spoken by `speakerIdx` — that runner's archetype pool if it
  // has one for this key, else the neutral generic pool passed in.
  function poolFor(genericPool, key, speakerIdx) {
    var v = voiceOf(speakerIdx);
    return (v && CHAT_VOICE[v] && CHAT_VOICE[v][key]) ? CHAT_VOICE[v][key] : genericPool;
  }
  // say a reactive line from whichever alive runner matches `voice` (or any NPC if none do)
  function sayVoice(voice, pool, subs, chance, exceptIdx) { say(pickByVoice(voice, exceptIdx), pool, subs, chance); }
  function pushChatRaw(name, color, text) {
    var list = $('chat-list'); if (!list) return;
    var li = document.createElement('li');
    li.className = 'chat-msg';
    li.innerHTML = '<span class="cn" style="color:' + color + '">' + name + '</span>' + text;
    list.appendChild(li);
    while (list.children.length > CHAT_MAX) list.removeChild(list.firstChild);
    list.scrollTop = list.scrollHeight;
  }
  function pushChat(runnerIdx, text) {
    var r = S.runners[runnerIdx]; if (!r) return;
    pushChatRaw(r.name, r.color, text);
  }
  function say(speakerIdx, pool, subs, chance) {
    if (speakerIdx < 0) return;
    if (chance != null && Math.random() > chance) return;
    var t = chatLine(pool);
    if (subs) for (var k in subs) t = t.split('{' + k + '}').join(subs[k]);
    pushChat(speakerIdx, t);
  }
  function clearChat() { var l = $('chat-list'); if (l) l.innerHTML = ''; }

  // =====================================================================
  //  UTIL
  // =====================================================================
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  // G4.3 (jesse BLOCKER): OP amounts render in the SAME numeric format as BALANCE (two decimals,
  // thousands-separated) so OP reads as real money, not a second unexplained economy.
  function formatOp(op) { return (op || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' OP'; }
  function fontSans() { return 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif'; }
  function fontMono() { return 'ui-monospace,"SF Mono","Cascadia Mono",Menlo,Consolas,monospace'; }
  function lighten(hex) {
    var c = hex.replace('#', ''), n = parseInt(c, 16);
    return 'rgb(' + Math.min(255, ((n >> 16) & 255) + 60) + ',' + Math.min(255, ((n >> 8) & 255) + 60) + ',' + Math.min(255, (n & 255) + 60) + ')';
  }
  function syncSize() {
    var rect = canvas.getBoundingClientRect();
    var w = Math.round(rect.width), h = Math.round(rect.height);
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    if (w !== VW || h !== VH || dpr !== DPR) {
      VW = w; VH = h; DPR = dpr;
      canvas.width = Math.round(VW * DPR); canvas.height = Math.round(VH * DPR);
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }
  }

  // =====================================================================
  //  WIRE UP
  // =====================================================================
  // =====================================================================
  //  R7: stake-first ENTRY screen (solo). Reuses the SAME bet state/handlers as the bottom bar and the
  //  SAME round-start path as #btn-action (onAction) — no forked bet math, no new round-start logic.
  //  localStorage-gated exactly like the intro decision, so smoke (no localStorage) never engages it.
  // =====================================================================
  function entryOpen() { var e = $('entry-overlay'); return !!(e && !e.hidden); }
  function seenIntroFlag() { try { return !!(window.localStorage && window.localStorage.getItem(MR_SEEN_INTRO)); } catch (e) { return false; } }
  // R16: the opening cinematic is the finished VIDEO (MazeIntroV) when present; it internally falls
  // through to the DOM intro (MazeIntro) on error / stall / reduced-motion. Both expose .play(onDone).
  function introApi() { return (window.MazeIntroV && window.MazeIntroV.play) ? window.MazeIntroV : window.MazeIntro; }
  function markIntroSeen() { try { if (window.localStorage) { window.localStorage.setItem(MR_SEEN_INTRO, '1'); window.localStorage.setItem('mr_seen_help', '1'); } } catch (e) {} }
  function hideEntry() { var e = $('entry-overlay'); if (e) e.hidden = true; }
  function showEntry() {
    var e = $('entry-overlay'); if (!e) return;
    updateHud();                                   // sync #entry-stake to the live S.bet (single source)
    e.hidden = false;
    ecStartTrailer();                              // R17: Tim's trailer plays IN the pane (autoplay muted; poster instant)
  }
  // START DESCENT (R17): the trailer already played in the entry pane — go STRAIGHT to the round (no second
  // showing). Pause+unload the pane video (never leave a hidden 8.5MB stream), mark seen for flag consistency.
  function confirmEntry() {
    if (!entryOpen()) return;
    if (rgLocked()) { rgSurface(); return; }   // RG-C8: START DESCENT blocked while locked (entry stays up behind the overlay)
    ecTeardown();
    hideEntry();
    markIntroSeen();                               // keep MR_SEEN_INTRO consistent wherever it's still read
    onAction();                                    // auto-start via the exact #btn-action code path
  }
  // ESCAPE on entry: dismiss with the current/default stake, mark the intro seen, land in the normal
  // idle playable game with NO auto-start — this preserves the single-Escape driver contract exactly.
  // Also INSTANTLY clears the shoji doors (if still up / mid-slide) so a single Escape at ~600ms lands
  // straight in the idle playable game (same escapeEntry path the drivers rely on). Unloads the pane video.
  function escapeEntry() { clearDoors(); if (!entryOpen()) return; ecTeardown(); hideEntry(); markIntroSeen(); }

  // =====================================================================
  //  R17: entry-pane TRAILER + coal-glass VOLUME control. Tim's finished cut (assets/intro.mp4) plays
  //  inside the cinematic pane (object-fit cover). Autoplay ALWAYS starts MUTED (browser policy + the
  //  topbar sound toggle: game sound off ⇒ forced muted). The speaker chip + range slider are user
  //  gestures that may unmute + set video.volume (persisted mr_vid_vol, default 0.8; restored on unmute).
  //  reduced-motion / autoplay-refused ⇒ poster + a play chip (never auto-start). Everything is inert on
  //  smoke's no-localStorage path because ecStartTrailer only runs from the localStorage-gated showEntry.
  // =====================================================================
  var VID_VOL_KEY = 'mr_vid_vol', VID_VOL_DEFAULT = 0.8;
  var vidLastVol = VID_VOL_DEFAULT;                 // last non-zero level to restore on unmute
  function clamp01(x) { x = parseFloat(x); if (!isFinite(x)) return VID_VOL_DEFAULT; return x < 0 ? 0 : x > 1 ? 1 : x; }
  function loadVidVol() { var v = VID_VOL_DEFAULT; try { if (window.localStorage) { var s = window.localStorage.getItem(VID_VOL_KEY); if (s != null) v = clamp01(s); } } catch (e) {} return v; }
  function persistVidVol(v) { try { if (window.localStorage) window.localStorage.setItem(VID_VOL_KEY, String(v)); } catch (e) {} }
  function ecVideo() { return $('entry-cine-video'); }
  function gameSoundOn() { try { return A && typeof A.isEnabled === 'function' ? !!A.isEnabled() : true; } catch (e) { return true; } }
  function ecMuteIcon(muted) {
    var b = $('entry-cine-mute'); if (!b) return;
    b.textContent = muted ? '♪̸ muted' : '♪ sound';                     // mono chip label (middot register, no em-dash)
    b.setAttribute('aria-pressed', muted ? 'false' : 'true');
    b.setAttribute('aria-label', muted ? 'Unmute video sound' : 'Mute video sound');
  }
  // set the video volume + the slider position; remember any non-zero level; optionally persist.
  function ecApplyVol(v, persist, fromSlider) {
    v = clamp01(v);
    if (v > 0) vidLastVol = v;
    var vid = ecVideo(); if (vid) { try { vid.volume = v; } catch (e) {} }
    var sl = $('entry-cine-vol'); if (sl && !fromSlider) sl.value = String(v);
    if (persist) persistVidVol(v);
  }
  function ecSetMuted(muted) { var vid = ecVideo(); if (vid) { try { vid.muted = muted; } catch (e) {} } ecMuteIcon(muted); }
  // START the pane trailer: apply stored volume, autoplay MUTED (policy). reduced-motion ⇒ poster + play chip.
  function ecStartTrailer() {
    var cine = $('entry-cine'), vid = ecVideo();
    if (!cine) return;
    ecApplyVol(loadVidVol(), false, false);        // volume from storage (level applies once the user unmutes)
    ecMuteIcon(true);                              // chip reflects the muted autoplay state
    if (!vid || typeof window.HTMLVideoElement === 'undefined') return;   // no video support ⇒ keep procedural pane
    cine.classList.add('is-cine-video');           // the trailer owns the pane (plate + boss loom step aside)
    var rm = false; try { rm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}
    try { vid.muted = true; } catch (e) {}         // ALWAYS muted at start (autoplay policy + master-off force)
    if (rm) { cine.classList.add('needs-play'); return; }   // reduced-motion: never autoplay → poster + play chip
    try { vid.currentTime = 0; } catch (e) {}
    try { var p = vid.play(); if (p && typeof p.catch === 'function') p.catch(function () { cine.classList.add('needs-play'); }); }
    catch (e) { cine.classList.add('needs-play'); }
  }
  // pause + UNLOAD the pane video (release the ~8.5MB fetch/decoder; never leave a hidden stream running).
  function ecTeardown() {
    var vid = ecVideo(); if (!vid) return;
    try { vid.pause(); } catch (e) {}
    try { vid.removeAttribute('src'); vid.load(); } catch (e) {}
  }
  // topbar sound toggled OFF ⇒ force the pane trailer muted (never auto-unmute when it's toggled back on).
  function ecOnGameSound(on) { if (!on && entryOpen()) ecSetMuted(true); }

  // =====================================================================
  //  SHOJI-DOOR LOADING SCREEN wiring. The doors are a static-HTML overlay (#shoji-doors),
  //  CLOSED at first paint (they ARE the loading screen). They slide open outward when the page
  //  is READY — window 'load' OR a 2500ms hard cap, whichever first (the cap guarantees they never
  //  hang on a slow font/plate). Shown ONLY on initial load. Gated on window.localStorage exactly
  //  like showEntry, so smoke's no-localStorage stub never engages a single new behaviour.
  //  prefers-reduced-motion: doors are display:none in CSS (page loads straight to entry) + JS clears
  //  the interaction plane. transform-only slide; nothing >3Hz; backlight breathes ≤1.5Hz (CSS).
  // =====================================================================
  var doorsOpened = false;                         // guard: the doors open/clear exactly once
  function slideDoors() {                           // cinematic open (window 'load' / cap)
    if (doorsOpened) return; doorsOpened = true;
    var d = $('shoji-doors'); if (!d) return;
    d.classList.add('is-open');                     // CSS slides the two panels outward (~1.1s out-expo)
    setTimeout(function () { if (d) { d.style.pointerEvents = 'none'; d.hidden = true; } }, 1300);  // fully remove after the slide
  }
  function clearDoors() {                            // instant clear — Escape / reduced-motion (no slide)
    doorsOpened = true;
    var d = $('shoji-doors'); if (!d) return;
    d.style.pointerEvents = 'none'; d.hidden = true;
  }
  function initDoors() {
    try { if (!window.localStorage) return; } catch (e) { return; }   // smoke/file:// → no-op (zero new behaviour)
    var d = $('shoji-doors'); if (!d) return;
    var rm = false; try { rm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}
    if (rm) { clearDoors(); return; }               // reduced-motion: no slide, straight to the entry
    var cap = setTimeout(slideDoors, 2500);         // hard cap so the doors NEVER hang
    window.addEventListener('load', function () { clearTimeout(cap); slideDoors(); });  // whichever comes first
  }

  // =====================================================================
  //  R11: DIFFICULTY (easy / normal / hard) — the entry selector + persistence + the in-game rail label.
  //  The ONLY money-path effect is the bombCountFor ramp (locked onto S.round.difficulty at start).
  //  RG-C5: this is a math/odds lever only — it never touches audio, win-tier, celebration or heartbeat
  //  tables. All localStorage is try/catch-guarded so the no-localStorage path (file://, smoke) defaults
  //  to NORMAL and is byte-identical to pre-R11.
  // =====================================================================
  var DIFF_COPY = {                              // honest one-line micro-copy per mode (the mono line)
    easy: 'fewer traps · smaller steps',
    normal: 'the classic descent',
    hard: 'more traps · bigger steps',
  };
  function loadDifficulty() {
    var d = 'normal';
    try { if (window.localStorage) { var v = window.localStorage.getItem('mr_difficulty'); if (v) d = v; } } catch (e) {}
    return M.coerceDiff(d);                       // invalid/absent → normal
  }
  function persistDifficulty(d) { try { if (window.localStorage) window.localStorage.setItem('mr_difficulty', d); } catch (e) {} }
  // the mode shown in the rail: the LOCKED round mode while a round is live, else the current selection
  function activeDiff() {
    return (S.phase !== 'idle' && S.phase !== 'ended' && S.round && S.round.difficulty) ? S.round.difficulty : S.difficulty;
  }
  function setDifficulty(d) {
    // locked once a round is running — the selector only applies at entry / idle / ended
    if (S.phase !== 'idle' && S.phase !== 'ended' && !entryOpen()) return;
    S.difficulty = M.coerceDiff(d);
    persistDifficulty(S.difficulty);
    syncDifficultyUi();
  }
  function syncDifficultyUi() {
    Array.prototype.forEach.call(document.querySelectorAll('.entry-diff-opt'), function (b) {
      var on = b.getAttribute('data-diff') === S.difficulty;   // triple-channel: text + border (.is-active) + position
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var copy = $('entry-diff-copy'); if (copy) copy.textContent = DIFF_COPY[S.difficulty] || DIFF_COPY.normal;
    updateRailDiff();
  }
  function updateRailDiff() {
    var el = $('rail-diff'); if (el) el.textContent = activeDiff().toUpperCase() + ' DESCENT';
  }

  function init() {
    syncSize();
    canvas.addEventListener('pointerdown', onCanvasPointer);
    $('btn-action').addEventListener('click', onAction);
    $('bet-minus').addEventListener('click', function () { adjustBet(-BET_STEP); });
    $('bet-plus').addEventListener('click', function () { adjustBet(BET_STEP); });
    Array.prototype.forEach.call(document.querySelectorAll('.chip'), function (c) {
      c.addEventListener('click', function () { var v = c.getAttribute('data-bet'); setBet(v === 'max' ? 'max' : parseInt(v, 10)); });
    });
    // R7 entry-screen stake controls — the SAME adjustBet/setBet handlers as the bottom bar (single source)
    var em = $('entry-minus'); if (em) em.addEventListener('click', function () { adjustBet(-BET_STEP); });
    var ep = $('entry-plus'); if (ep) ep.addEventListener('click', function () { adjustBet(BET_STEP); });
    Array.prototype.forEach.call(document.querySelectorAll('.entry-chip'), function (c) {
      c.addEventListener('click', function () { var v = c.getAttribute('data-bet'); setBet(v === 'max' ? 'max' : parseInt(v, 10)); });
    });
    var es = $('entry-start'); if (es) es.addEventListener('click', confirmEntry);
    // R17: entry-pane trailer VOLUME control — speaker chip toggles video.muted; the range drives
    // video.volume (0 == muted; unmute restores the last non-zero level). Both are user gestures.
    var ecMute = $('entry-cine-mute');
    if (ecMute) ecMute.addEventListener('click', function () {
      var vid = ecVideo(); if (!vid) return;
      var willMute = !vid.muted;
      if (!willMute && (vid.volume === 0)) ecApplyVol(vidLastVol || VID_VOL_DEFAULT, true, false);   // unmute a 0-level → restore
      ecSetMuted(willMute);
      var au = $('entry-cine-audio'); if (au) au.classList.toggle('is-open');   // touch has no hover → tap reveals the slider
    });
    var ecVol = $('entry-cine-vol');
    if (ecVol) ecVol.addEventListener('input', function () {
      var v = clamp01(this.value);
      ecApplyVol(v, true, true);                    // persist the chosen level; keep the thumb where the user put it
      ecSetMuted(v === 0);                          // dragging to 0 == muted; above 0 == unmuted (this drag is the gesture)
    });
    var ecPlay = $('entry-cine-play');
    if (ecPlay) ecPlay.addEventListener('click', function () {
      var cine = $('entry-cine'), vid = ecVideo(); if (!vid) return;
      if (cine) cine.classList.remove('needs-play');
      try { var p = vid.play(); if (p && typeof p.catch === 'function') p.catch(function () {}); } catch (e) {}
    });
    // R11 difficulty selector (entry screen) — sets S.difficulty, persists it, locked once a round runs
    Array.prototype.forEach.call(document.querySelectorAll('.entry-diff-opt'), function (b) {
      b.addEventListener('click', function () { setDifficulty(b.getAttribute('data-diff')); });
    });
    $('btn-sound').addEventListener('click', function () {
      var on = !A.isEnabled(); A.setEnabled(on);
      if (on) A.startAmbient(); else A.stopAmbient();   // toggle the torchlit room-tone bed with sound (G3.9)
      this.setAttribute('aria-pressed', on ? 'true' : 'false');
      this.textContent = on ? '♪' : '♪̸';
      ecOnGameSound(on);                                // R17: game sound OFF ⇒ force the pane trailer muted
    });
    $('btn-again').addEventListener('click', function () { $('banner').hidden = true; if (S.mode === 'wta') wtaEnterLobby(); else startRun(); });
    $('btn-help').addEventListener('click', function () { openModal($('help-modal')); });
    $('help-close').addEventListener('click', function () { closeModal($('help-modal')); });
    // R3: replay the intro cinematic from the how-to modal (close the modal, then play; guarded so a
    // missing intro layer is a silent no-op). Sets the seen-flags on end so state stays consistent.
    var helpReplay = $('help-replay');
    if (helpReplay) helpReplay.addEventListener('click', function () {
      closeModal($('help-modal'));
      var api = introApi();
      if (api && api.play) api.play(function () {
        try { if (window.localStorage) { window.localStorage.setItem(MR_SEEN_INTRO, '1'); window.localStorage.setItem('mr_seen_help', '1'); } } catch (e) {}
      });
    });
    $('btn-fair').addEventListener('click', openFair);
    $('fair-close').addEventListener('click', function () { closeModal($('fair-modal')); });
    // G4.4 (jesse): 'Seed commit' -> 'Fairness code' now carries a small (i) that reuses the same fair modal
    var rfi = $('rail-fair-info'); if (rfi) rfi.addEventListener('click', openFair);
    // mode toggle (Solo Climb ↔ Winner Takes All)
    var msBtn = $('mode-solo'), mwBtn = $('mode-wta');
    if (msBtn) msBtn.addEventListener('click', function () { setMode('solo'); });
    if (mwBtn) mwBtn.addEventListener('click', function () { setMode('wta'); });
    // WTA lobby controls
    Array.prototype.forEach.call(document.querySelectorAll('.stake-chip'), function (c) {
      c.addEventListener('click', function () { wtaSetStake(parseInt(c.getAttribute('data-op'), 10)); });
    });
    var lj = $('lobby-join'); if (lj) lj.addEventListener('click', function () { if (S.phase !== 'lobby') return; if (S.lobby && S.lobby.joined) wtaStartRound(); else wtaJoinToggle(); });
    var lc = $('lobby-create'); if (lc) lc.addEventListener('click', wtaCreateLobby);
    updateModeToggle();
    [$('help-modal'), $('fair-modal')].forEach(function (m) { m.addEventListener('click', function (ev) { if (ev.target === m) closeModal(m); }); });
    window.addEventListener('keydown', function (ev) {
      // R7: Escape on the entry screen dismisses it (current stake, intro marked seen) → idle game, NO
      // auto-start (the single-Escape driver contract). Handled before the modal-close so it wins.
      if (ev.key === 'Escape' && entryOpen()) { ev.preventDefault(); escapeEntry(); return; }
      if (ev.key === 'Escape') { closeModal($('help-modal')); closeModal($('fair-modal')); }
      if (entryOpen()) return;   // while the entry screen is up, swallow game hotkeys (no start behind it)
      if (ev.key === ' ' && S.mode === 'solo' && (S.phase === 'idle' || S.phase === 'ended')) { ev.preventDefault(); startRun(); }
      if ((ev.key === 'c' || ev.key === 'C') && S.mode === 'solo') onAction();
      var n = parseInt(ev.key, 10);
      if (S.phase === 'turn' && S.runners[S.active] && S.runners[S.active].isYou && n >= 1 && n <= S.section.T) {
        var kst = S.section.tiles[n - 1];
        if (S.mode === 'wta') { if (kst === 'unknown') wtaCommit(S.active, n - 1); }   // WTA: pioneer only
        else if (kst === 'unknown' || kst === 'proven') commitPick(S.active, n - 1);   // Solo: pioneer OR follow (never a bomb)
      }
    });
    // R11: restore the remembered difficulty (defaults to NORMAL with no localStorage) + paint the selector/rail
    S.difficulty = loadDifficulty();
    syncDifficultyUi();
    updateHud();
    updateTimerHud();
    // TRAP-CASTLE (R7): the stake-first ENTRY screen is now the first surface in solo mode. It shows on
    // every load, lets the player pick a stake (same bet state as the bottom bar), then START DESCENT
    // plays the intro (if unseen) and auto-starts the round; Escape dismisses to the idle game. Gated on
    // window.localStorage exactly as before — with no localStorage (file://, smoke.mjs stub window)
    // NOTHING engages, so the smoke path gains zero new behaviour.
    try { if (window.localStorage && S.mode === 'solo') showEntry(); } catch (e) {}
    initDoors();   // shoji-door loading screen over the entry (gated on localStorage; no-ops on smoke)
    try { console.log('Trap Castle ' + BUILD + ' — follow enabled (tap a green ✓ tile to follow)'); } catch (e) {}
    requestAnimationFrame(frame);
  }

  // RG-C8 (R19): host bridge for js/rg.js. Exposes ONLY the additive lock flag + the shared modal
  // focus-trap + a safe-point read. A "safe point" for a reality-check is strictly BETWEEN rounds
  // (idle/ended/lobby) — never mid-round — so the check truly pauses with no timer ticking underneath.
  // Defined at module-eval time (before init) so it exists synchronously when rg.js reads it. No DOM,
  // no postMessage, no localStorage here — smoke's stub window takes this assignment harmlessly.
  try {
    window.MazeRGHost = {
      isSafePoint: function () { return S.phase === 'idle' || S.phase === 'ended' || S.phase === 'lobby'; },
      phase: function () { return S.phase; },
      lock: function (msg) { S.locked = { on: true, message: msg || '', terminal: false }; },
      unlock: function () { if (S.locked && S.locked.terminal) return; S.locked = { on: false, message: '', terminal: false }; },
      terminalLock: function () { S.locked = { on: true, message: '', terminal: true }; },
      openModal: function (el) { openModal(el); },
      closeModal: function (el) { closeModal(el); },
    };
  } catch (e) {}

  // Boss-as-HUD (R21): READ-ONLY presentation feed for js/bosshud.js (window.MazeBoss). It rAF-polls
  // this snapshot and diffs edges — no events are pushed, so the game flow is untouched. NO money-path
  // data drives boss intensity (RG-C5): the boss keys on phase + regime ONLY, never on bet/win/streak/
  // session value. Defined at module-eval time (mirrors MazeRGHost) so it exists synchronously; wrapped
  // in try/catch so smoke's stub window takes the assignment harmlessly (smoke never loads bosshud.js).
  try {
    window.MazeState = function () {
      return {
        phase: S.phase,                                                 // idle|shuffle|turn|reveal|suspense|hold|shove|gap|cashout|crash|winbeat|ended|lobby|spin
        mode: S.mode,                                                   // 'solo' | 'wta'
        regime: (S.section ? regimeFor(S.section.index) : 0),          // 0 amber / 1 indigo / 2 crimson
        winTier: (S.section ? winTier(S.section.index) : 0),           // 0/1/2 depth-milestone tier
        youActive: (S.phase === 'turn' && S.runners[S.active] && S.runners[S.active].isYou) || false,
        youAlive: (typeof you === 'function' && you()) ? !!you().alive : true
      };
    };
  } catch (e) {}

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
