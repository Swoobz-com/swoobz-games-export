# HANDOFF — Maze Runner (for the next Claude session)

**Status: build `2026-07-16a`, cache-bust `?v=7` — full 5-agent QA sweep PASSED, all blockers fixed and visually verified. Ship-clean.**
Last session: 2026-07-15 → 2026-07-16. Read this file top-to-bottom before touching code.

## What this is

Standalone **zero-build** HTML5 Canvas2D casino game (Squid-Game glass-bridge descent through a torchlit Egyptian tomb). Classic `<script>` tags — **NO React, NO Vite, NO bundler**. Runs from `file://index.html` or any static server. Two modes:

- **SOLO CLIMB** — turn-based descent with 3 NPCs. On your turn: **pioneer** a fresh tile (risk → multiplier step ×1/q) or **follow** a proven tile (guaranteed safe, factor 1, **zero reward**). Cash out on your turn.
- **WINNER TAKES ALL** — 6 seats ante the same stake, a spin picks who crosses first, fixed cyclic turn rotation, last runner standing takes pot × RTP. No cashing out.

## The math contract (NEVER break these)

All money logic lives in `js/math.js` (`window.MazeMath`, pure, no DOM). Invariants:

1. **RTP 96.5%** (`RTP_BPS = 9650`), folded in **exactly once** at cash-out via `displayMultBps()`. Pioneer steps are EV-neutral before the fold (`q · 1/q = 1`) — so no strategy out-earns another.
2. **Three `Math.floor` truncations** on the money path (`displayMultBps`, `wtaPayoutBps`, `settleCents`) — all house-favored. Never add a `Math.round`/`ceil` to money.
3. **WTA fairness is by symmetry**: uniform-random first pioneer (`wtaSpinStart`) + fixed cyclic rotation (`wtaNextPioneer`) + i.i.d. fresh board per attempt (`wtaArmBombs`, constant `WTA_BOMBS=1`) ⇒ every seat wins exactly 1/N. The paying line is pot × RTP to the winner. NPC antes are cosmetic (only YOUR ante is real money).
4. `bombCountFor` never produces a 0-safe board (lone fresh tile is forced safe; otherwise clamped `[1, fresh-1]`).
5. `math.js` has a load-time `selfCheck()` IIFE that **throws on drift** — if the game won't boot, check the console for its message first.
6. **RG-C5**: audio `play*()` fns zero-param, animation/FX timings module-const or `nowTs`-driven — never derived from win value/streak. Cosmetic `Math.random` (particle spread, NPC pacing, chat) is fine; money-path randomness comes only from the seeded `S.round.rng` (mulberry32, committed hash shown pre-round).

## Verification playbook (run ALL after any change)

```
cd <this folder>
node --check js/game.js && node --check js/math.js   # syntax
node smoke.mjs    # headless DOM/canvas stub drives BOTH modes → must print "NONE — controller ran clean end-to-end" twice
node sim.mjs      # Monte-Carlo RTP → Solo low-variance 96.5–96.7%; WTA field 6 = 96.50% AND per-seat ≈16.7% (symmetry)
```

**Visual verification** (real headless Chrome — puppeteer-core is installed in `qa/`):
```
node serve.mjs                      # static server on 127.0.0.1:8178 with no-store headers (run it YOURSELF in a user terminal — background processes started by the agent get killed between turns)
cd qa
node capture-start.mjs              # opening beats: peek → shuffle → first turn (proves name-tag de-collision on the START cluster)
node capture-myturn.mjs             # polls #btn-action → captures the "TAP A GLOWING TILE ▲" hint frame + "CASH OUT <coins> · <mult>x" frame
node wta-shot.mjs out.png           # WTA spin frame
node capture-fixes.mjs prefix      # plays ~34 solo turns via geometric taps, captures every 3rd
```
Reference frames from the QA sign-off live in `qa/frames/` (start-cluster, turn-hint, cashout, bust-banner, peek-bombface, wta-spin) — use them as before/after baselines.

**Ship discipline**: bump `var BUILD = 'build YYYY-MM-DDx'` near the top of `js/game.js` (printed to console) AND the `?v=N` on all 5 asset tags in `index.html`. This is the only stale-cache defense.

## What the last session did

1. **Full 5-agent QA sweep** on the warm-tomb build: game-balance-analyst (math) **PASS** · verotty (regression/RG-C5/perf, ran all gates itself) **PASS, 0 blockers** · jesse (fresh-player comprehension) **PASS** · artotty (casino-AAA art) REVISE · autisk (pixel QA) 1 blocker. Three agents independently converged on the same #1 defect: **Solo name-tags overlapped into mush when 2+ runners clustered on one tile** (following makes this constant, not an edge case).
2. **Fixed the blocker + high-value backlog** (all in `js/game.js` unless noted, all verified in real-browser frames):
   - **Name-tag de-collision**: `drawRunners` groups tokens by cell (`runnerCell`, `occ` map, `r._co = {rank,count}`); Solo now fans co-located orbs (`runnerTarget`, cap 22px per runner); `drawToken` gives a **full name box only to You + the active actor** — everyone else gets a compact ordinal dot; co-located tags **ladder vertically** (`coStep = rank × 18`). WTA's own guard (only You + active pioneer tagged) unchanged.
   - **Figure-ground recess**: play-column scrim deepened (0.34/0.46 alpha) + carved edge lips (shadow line + warm rim light) in `drawBackdrop` — tiles no longer camouflage against the warm wall.
   - **Bomb reads rose**: in `drawTile` the rose wash now ALWAYS applies over the molten-orange bomb sprite (`state === 'bomb' || 'bombHint'`), matching the death semantic.
   - **Hint button**: on your turn with nothing to cash, `#btn-action` reads `TAP A GLOWING TILE ▲` with `.is-hint` style (cyan dashed, breathing — `styles.css`) instead of dead grey "PICK A TILE".
   - **Labels**: `follow · safe · +0` (spells out zero reward) + dark scrim shadow on all tile labels (`drawTurnHelpers`).
   - **CASH OUT shows coins**: `CASH OUT 1.20 · 1.21x` via `settleCents(S.bet, cbps)` in `updateActionButton`.
   - **WTA subtitle dedup**: `pot N OP · winner takes all` (the alive-strip already shows "N still in").
3. **Re-verified after every edit**: syntax OK, smoke clean both modes, RTP byte-identical (all changes render/UI-only).

## Gotchas / learnings (non-obvious — trust these)

- **`#mult-val` has TWO writers**: `tickMultHud` (eased count-up during rounds) vs `updateHud` (exact). A transiently lower top-left multiplier vs the rail/button is **intentional juice, not a bug**. Don't "fix" it.
- **`smoke.mjs` stubs the canvas ctx** — if you use a new ctx API in game.js (e.g. `ellipse`), add a noop to `makeCtx()` in smoke.mjs or smoke throws.
- **No debug hook ships** (`window.__maze` was removed). Puppeteer drivers must work geometrically (tap coordinates / poll DOM text) — see `qa/capture-myturn.mjs` for the button-polling pattern. Old scratchpad diag scripts that used `__maze` are gone and would not work.
- **Forgiving hit-test** (`onCanvasPointer`): a click anywhere in the active-row band snaps to the nearest tile column. Solo accepts `unknown || proven` (follow!), WTA `unknown` only, revealed bombs never. Keyboard number keys mirror the same rule. This fixed the "can't follow" bug — the cause was runners' orbs sitting ABOVE the tight per-tile hitbox.
- **Background processes die between agent turns.** Run `node serve.mjs` in a USER terminal (or `! node serve.mjs` from the prompt). `serve.mjs` sends no-store headers, so no cache worries once it's up. Per DEV-SERVER HYGIENE LAW: before starting a new one, check `netstat -ano | findstr :8178` and only kill a PID whose command line (`Get-CimInstance Win32_Process -Filter "ProcessId=<pid>"`) points at THIS game.
- **Chrome path** for puppeteer-core: `C:\Program Files\Google\Chrome\Application\chrome.exe`, viewport 1180×780 @ deviceScaleFactor 1.5.
- **game-balance-analyst has no Bash tool** — it can only do static analysis. Run `node sim.mjs` yourself and hand it the numbers, or use verotty (which runs gates itself) for empirical claims.
- Art pipeline: tiles/backdrop were generated with Higgsfield (`nano_banana_pro`), cropped/scaled with ffmpeg. Assets: `assets/backdrop-tomb.png`, `tile-stone.png` (sealed), `tile-safe.png` (emerald seal), `tile-bomb.png` (molten crack). `drawTileFace` falls back to procedural stone+glyph if images don't load — keep that fallback alive.
- Copy register: no em-dashes in user-facing strings; emerald=safe, rose=trap/death, cyan=you/action; warm tomb scene + cool accents is the DELIBERATE direction (user chose it over the default cool register).

## What to do next (ranked)

1. **Re-score pass** (artotty protocol REVISE→fix→re-score): dispatch artotty + autisk on the new build with fresh frames from `qa/` drivers + `qa/frames/` baselines. Expect name-tags 3→8+, state-readability 5→7+. Tell them absolute paths + "standalone Canvas2D, not stormforge".
2. **Deferred cosmetic backlog** (all optional, none blocking):
   - Runner orbs → carved-medallion/rim-lit material so they match the painterly tiles (art + `drawToken`).
   - Torch-bloom focal polish: slightly dim/blur backdrop torch at board level (`drawBackdrop`).
   - "PIONEER" wording — plainer verb ("GO FIRST" / "RISK IT") per jesse's 10-year-old lens (copy).
   - WTA "OP" currency unexplained vs Solo's plain balance — one-time tooltip or unify (jesse #4).
   - WTA "WHO FIRST ···" box visually empty vs Solo's timer box (autisk #4).
3. **Coverage frames** jesse asked for: a mid-run revealed-bomb frame + a bust moment are now in `qa/frames/` (peek-bombface, bust-banner) — still missing: a live reveal mid-animation with the ember burst. Nice-to-have.
4. **Never-run QA lenses**: mobile/touch viewports (Pixel 7 / iPhone 14 Pro), accessibility (contrast measured healthy by autisk, but no full WCAG pass), audio design review.
5. **Balance-analyst observations** (no action required, recorded for honesty): WTA pot is presentation (only your ante is real — consider a one-line disclosure in the help modal); `sim.mjs` Solo shuffles turn order randomly while game.js rotates deterministically (RTP-neutral fidelity nit); WTA volatility is inherently extreme (all-or-nothing) — could warrant a volatility label.

## File map

```
index.html         shell + help/fair modals; ?v=N cache-bust on 5 tags
styles.css         dark-glass chassis; .is-hint / .is-cashout button states; tabular-nums on all numeric readouts
js/rng.js          mulberry32 + seed/hash commit (provably-fair)
js/math.js         MazeMath — THE money engine + selfCheck (see contract above)
js/audio.js        MazeAudio — zero-param play fns, module-const timings (RG-C5)
js/game.js         everything else: state machine S.*, render, HUD, both modes (~2200 lines, IIFE)
sim.mjs            Monte-Carlo RTP harness (both modes, strategy sweep)
smoke.mjs          headless end-to-end controller drive (both modes)
serve.mjs          static server :8178, no-store
qa/                puppeteer drivers (puppeteer-core installed here) + frames/ baselines
assets/            backdrop-tomb, tile-stone, tile-safe, tile-bomb (+ legacy backdrop-pyramid)
README.md          player/developer-facing doc (math model, craft notes)
HANDOFF.md         this file — keep it updated at the end of every session
```

**Key `js/game.js` anchors** (grep, don't trust line numbers): `onCanvasPointer` (hit-test) · `runnerCell`/`runnerTarget`/`drawRunners`/`drawToken` (tokens + tags) · `drawTile`/`drawTurnHelpers` (tiles + labels) · `drawBackdrop`/`drawTorchGlow`/`drawDust` (scene) · `spawnBurst`/`updateFx`/`drawParticles` (reveal FX) · `updateActionButton`/`updateHud`/`updateHudWta`/`tickMultHud` (HUD) · `wtaSpinStart`/`wtaNextPioneer`/`wtaApplyReveal` (WTA flow) · `BUILD` const (top).
