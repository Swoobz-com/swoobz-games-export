# DESIGN — Boss-as-HUD + RG-C8 safety surface (implementation-grade spec)

**Author:** game-designer (editorial voice for game-craft) · **Date:** 2026-07-22
**Status:** spec only — Tim decided (1) the 10x pick = **Boss-as-HUD**, (2) the RG-C8 surface = **"Both"**
(embedding shell owns policy; the game ships hooks + a minimal always-accessible in-game entry point).
**Builder:** codotty. **This file changes NO game code.** Two agents are verifying the tree in parallel.

Ground truth read before writing: `HANDOFF.md` (R1–R17), `RESKIN-PLAN.md`, `index.html` (layer stack),
`js/game.js` (state machine + anchors, cited by line below — grep, do not trust the numbers),
`js/intro.js` (the boss-loom recipe of record), `styles.css` (z-index map + boss CSS), `js/roster.js`.

---

## IRON CONSTRAINTS THIS SPEC OBEYS (restated so a builder can check itself)

- `js/math.js` FROZEN at sha256 `c2ded141…` (tag `r11-difficulty-verified`). Both features are
  **presentation/flow-only**. Zero changes to `math.js`. Boss-HUD makes **zero** changes to any
  win/loss/odds/payout/timing logic — it only READS a published state snapshot. RG-C8 adds one
  **additive guard flag** on the ACTION entry points (never on the money path).
- **NO character animation** (Tim's standing law). The boss is a **static keyed webp**. All aliveness is
  container-level: position / scale / translate / brightness ramp / veil tint / taunt text / regime
  colour. Never a sprite, limb, eye, or video animation of the figure himself. **The biwa is part of the
  render** (he holds it) and hatch-opens read as HIS plucks — but that read is carried by **audio +
  a one-shot container/veil bloom**, never by animating his arm.
- **RG-C5 structural law**: audio fns stay zero-param + module-const timings; **no boss reaction may
  scale with wagered value, win value, streak, or session value.** Every boss intensity is a **table
  lookup keyed on `phase` + `regime` (section band)** only — the same doctrine as `TIER_*`/`REGIME_*`.
- Boss register: **cold, observing, taunts your SKILL — never your wallet.** No loss-celebration, no
  "one more run", no "come back", no reference to balance/bet/credits. Escalation-pressure copy is BANNED.
- **No >3Hz anywhere; luminance pulses ≤1.5Hz.** Copy uses middot `·`, never em-dash. Kanji is `罠`.
  No "Infinity Castle" naming; Ronin Zero + `斬` stay OUT.
- **Self-explanatory by watching**: every boss state is one cause→effect motion, no manual needed.
- The boss asset re-key (true-alpha cutout) is **pending Tim's Higgsfield GO**. This spec targets the
  clean cutout AND ships a **degraded mode** over the current dark-baked webp (§B.9).

---

# FEATURE 1 — BOSS-AS-HUD ("the Trap Commander is the tension meter")

**Design verdict.** The abstract meters (ember bar, timer ring) stay for *information*; the Boss becomes
the *emotion*. He is a static loom whose composition state — how close, how bright, how the veil burns,
what he says — is a pure read-out of the game's own phase + depth band. Nothing he does changes odds; he
narrates them. This is the highest identity-gain 10x pick and the lowest math risk because it is a
one-way READ off state the game already computes.

- **MDA.** *Mechanic:* unchanged (commit-reveal descent, frozen math). *Dynamics:* the held-breath before
  a pioneer reveal, the survive/fall swing, the deepening bands. *Aesthetic:* "a cold thing is watching me
  choose." The Boss makes the existing dynamics *legible as a feeling* without touching the mechanic. If
  he ever reacted to bet size, the aesthetic would flip to "the house is goading me" — which is exactly
  the RG-C5 ban, so intensity is regime-only.
- **SDT.** Serves **competence** (his lean-in / recoil is honest feedback on whether you read the floor)
  and **autonomy** (he withdraws when you cash out — your decision, unglorified). He must never punish the
  autonomy of leaving with a "come back" line — that would attack the very axis the game leans on.
- **Flow.** The Boss is a *challenge-signal amplifier*, not a new challenge. His HUNGER lean at the 700ms
  suspense beat (`SUSPENSE_MS`, game.js ~L104/L1627) sits exactly on the flow-critical moment where skill
  (reading the floor) meets challenge (the reveal). He raises perceived stakes without changing real ones.
- **Bartle.** Pure **Achiever** service (Pulse-class: timing, nerve, a witness to your record). A quiet
  **Explorer** hook rides the regime bands (amber→indigo→crimson = "deeper = his true floors") — future
  commander-ladder territory, out of scope here.

## B.1 Player-facing behaviour, beat by beat

1. **At rest** (idle / between rounds): the Commander sits far and dim in his niche, breathing a slow
   luminance pulse. Every so often a cold line surfaces ("The floor is listening.").
2. **Your turn** (`turn`, you active): he leans a hair forward, brightens, and names the moment ("Choose.").
3. **Pick pending** (`suspense`, the 700ms held breath before a pioneer flips): he **surges** — scales up,
   comes closer, the veil warms, the pulse quickens to the band max. **He says nothing** — withheld voice
   IS the tension. This is his signature beat.
4. **You survived** (safe reveal resolves): the hatch opens on a **biwa twang** (his pluck — see §B.11) as
   the boss gives a one-shot **pluck-bloom** on the biwa side, then he **recoils** — pulls back, dims, veil
   cools. One flat, skill-acknowledging line ("You read that one."). He wanted the floor to take you; it
   held. The twang's pitch rises with depth (structural, not value) — the "accelerando" of the intro's
   "The Last Note" concept made playable.
5. **You fell** (`crash` = death): he **leans over the hole** — scales up, drops toward the void, veil
   deepens to its darkest, and the luminance pulse **cuts to nothing** (dead silence sells it, matching the
   existing death = heartbeat-stop). One cold line ("You fell."). Never an invitation to retry.
6. **You cashed out** (`cashout`): he **turns away and recedes**, unimpressed you left with your footing.
   ("You ran.") No "come back."
7. **New band** (section advance, `regime` steps 0→1→2): the castle shears (existing beat) and he
   **re-anchors one step closer**, the veil crossfades amber→indigo→crimson, one band line
   ("The crimson deep. Mine entirely.").
8. **You beat the castle** (`winbeat` at a deep tier): he **recoils fully / turns from the glow-core** —
   you crossed his floors. ("You crossed my castle. Once.")

Cause→effect is one motion each; no state needs explanation.

## B.2 Exact DOM / layer placement

Add ONE container inside `.stage` (index.html, right after the `<canvas id="maze">`, before `#hud-mult`):

```html
<!-- Boss-as-HUD (R19). Presentation-only: reads window.MazeState(), drives container composition.
     Static keyed webp — NO character animation. Decorative → aria-hidden. pointer-events:none so it
     never intercepts a tile tap. Driven by js/bosshud.js (window.MazeBoss). -->
<div class="boss-hud" id="boss-hud" data-state="rest" data-regime="0" aria-hidden="true">
  <div class="boss-niche"></div>                 <!-- degraded-mode dark backing (removed for clean cutout) -->
  <div class="boss-veil" id="boss-veil"></div>   <!-- regime-tinted burn veil under the figure -->
  <img class="boss-fig" id="boss-fig" src="assets/trapcommander.webp?v=9" alt="">
  <div class="boss-taunt" id="boss-taunt"></div> <!-- cold line; decorative, styled arcade caption -->
</div>
```

**Z-order (from `styles.css` audit).** Canvas is the base of `.stage`. The Boss sits **above the canvas
board, below every readout and every overlay**, so it never occludes a number or blocks a tap:

| layer | z-index | source |
|---|---|---|
| `#maze` canvas (board) | auto / 0 | base of `.stage` |
| **`#boss-hud`** | **2** | NEW — above board, below readouts |
| `#hud-mult`, `#hud-timer`, `#turn-status` | (stacking, ~5 region) | must stay legible over the boss |
| `.banner` (result) | 5 | styles.css L399 |
| `.lobby` | 5 | styles.css L399-area |
| topbar | 52 · entry 50 · modal-scrim 55 · intro 60 · introv 62 · shoji 70 | unchanged |

The boss lives **only in the in-round stage**. It is **not** on the entry screen (the entry already has
its own trailer/boss loom, R17) and **not** on the intro (js/intro.js owns that). `pointer-events:none`
on `#boss-hud` is mandatory — the board tap-geometry must pass straight through.

**Position within the stage.** A right-inner **pillar** on desktop/landscape (a vertical slice hugging the
stage's right edge, clear of `#hud-timer` top-right and the mult top-left). Anchored bottom, ~30–42% stage
width, ~64% stage height. On small **portrait** stages the boss is **hidden** (`display:none` below the
breakpoint that already stacks the rail) to protect board legibility — same discipline as the rail.

## B.3 State machine (which game events drive which boss state)

**Integration = one read-only getter, zero logic touch.** Add to game.js a single presentation getter
(no existing line changes):

```js
// Presentation feed for the Boss-HUD (R19). READ-ONLY snapshot of live state. No money-path data drives
// boss intensity (RG-C5): multBps is context only; the boss keys on phase + regime, never on value.
window.MazeState = function () {
  return {
    phase: S.phase,                                   // idle|shuffle|turn|reveal|suspense|hold|shove|gap|cashout|crash|winbeat|ended|lobby|spin|follow
    mode: S.mode,                                     // 'solo' | 'wta'
    regime: (S.section ? regimeFor(S.section.index) : 0),   // 0 amber / 1 indigo / 2 crimson (game.js ~L1059)
    winTier: (S.section ? winTier(S.section.index) : 0),    // 0/1/2 (game.js ~L1656)
    youActive: (S.phase === 'turn' && S.runners[S.active] && S.runners[S.active].isYou) || false,
    youAlive: (typeof you === 'function' && you()) ? !!you().alive : true
  };
};
```

`js/bosshud.js` **rAF-polls `window.MazeState()` and diffs** — it needs no events pushed to it, so game.js
flow is untouched. Every boss transition is an **edge** the poller derives from the snapshot:

| game state (from snapshot) | edge detected | boss state | anchor in game.js (grep) |
|---|---|---|---|
| `phase` ∈ {idle, ended, lobby, shuffle} | steady | **REST** | `setMode` L587, `endRound` L561 |
| `phase == turn` && `youActive` | enter | **WATCH** | turn set L351/L758 |
| `phase == suspense` | enter | **HUNGER** (lean-in) | `beginSuspense` L1627, `SUSPENSE_MS` L104 |
| `phase` ∈ {hold, shove, gap} following a SAFE reveal | enter | **RECOIL** | L425/L446/L971 |
| `phase == crash` | enter | **SATISFY** (death) | `beginDeathBeat` L1636, L406/L800 |
| `phase == cashout` | enter | **WITHDRAW** | `cashOut` L475/L457 |
| `regime` increments (0→1, 1→2) | change | **SHIFT** (band) | `regimeFor` L1059, castle-shift L1062+ |
| `phase == winbeat` && `winTier ≥ 1` | enter | **DEFEAT** (takeover) | `beginWinBeat` L1660, L488/L863 |
| `phase == winbeat` && `winTier == 0` | enter | **WITHDRAW** (shallow win = same recede) | — |

Notes: RECOIL fires only on a **safe** resolution (phase left `suspense`/`reveal` and you are still
alive). If the poller sees `crash` it is SATISFY, not RECOIL — check `crash` first. A death during the
suspense beat goes HUNGER→SATISFY directly (the surge collapses over the hole). WTA uses the same table;
`youAlive==false` during a WTA `crash` is still SATISFY (the floor took a seat).

## B.4 Timing table (module-const, keyframe style, Hz-checked)

All values are **module consts** in `js/bosshud.js`. `regime` indexes are `[amber, indigo, crimson]`.
The luminance pulse is a single brightness peak per cycle → flash rate = 1/cycle.

| token | property | from → to | duration | easing | Hz |
|---|---|---|---|---|---|
| `BOSS_IN_MS` | opacity / translateY | 0→rest · +12px→0 | 1400 | ease-out | one-shot |
| `BOSS_BREATH_MS[regime]` | filter brightness | lo↔hi (single peak) | **1400 / 1100 / 900** | ease-in-out | **0.71 / 0.91 / 1.11** |
| `BOSS_WATCH_MS` | scale / translateY | rest→1.04 · 0→−6px | 380 | ease-out | one-shot |
| `BOSS_HUNGER_MS` | scale / translateY / veil / brightness | →1.10 · →−14px · →hungerVeil · →hungerHi | 620 | ease-out | one-shot (fits inside SUSPENSE_MS 700) |
| `BOSS_HUNGER_PULSE_MS` | brightness (during the hold after the surge) | lo↔hi single peak | **833** | ease-in-out | **1.20** (== intro heartbeat) |
| `BOSS_PLUCK_MS` | biwa-side brightness/veil bloom (fires on the safe hatch-open, with the twang) | lo→hi→lo single peak | 300 | ease-out | one-shot, non-repeating (successive reveals are ≥~700ms apart via SUSPENSE_MS/hold, so the effective bloom rate stays <1.5Hz) |
| `BOSS_RECOIL_MS` | scale / translateY / brightness | →0.96 · →+8px · →recoilLo | 560 | ease-out | one-shot |
| `BOSS_SATISFY_MS` | scale / translateY / veil | →1.12 · →+18px · →satisfyVeil(darkest) | 480 | ease-in | one-shot → HOLD, **pulse OFF** |
| `BOSS_WITHDRAW_MS` | translateX / scale / opacity | →+18px · →0.90 · →withdrawOpacity | 620 | ease-in | one-shot |
| `BOSS_SHIFT_MS` | translateY / veil hue | +10px→0 · amber→indigo→crimson crossfade | 520 (== `CAM_BEAT_MS`) | easeOutBack-ish | one-shot |
| `BOSS_DEFEAT_MS` | scale / translateX / opacity / brightness | →0.86 · →−20px · →defeatOpacity · →lo | `WIN_BEAT_MS` | ease-in-out | one-shot |
| `BOSS_TAUNT_HOLD_MS` | taunt text opacity | 0→1→(hold)→0 | 240 in · dwell · 240 out | linear | ≤1 event |
| `BOSS_IDLE_TAUNT_MS` | idle line cadence | — | **7000** (module const, never value-scaled) | — | ≤0.15 |

**Anchor table** (rest position steps closer each band, capped at regime 2 — table-driven per RG-C5):

| `BOSS_ANCHOR[regime]` | scale (rest) | vertical anchor |
|---|---|---|
| 0 amber | 0.82 | high / far |
| 1 indigo | 0.90 | mid |
| 2 crimson | 0.98 | low / near (capped) |

**Hz audit:** max luminance rate = 1.20Hz (HUNGER hold) < 1.5Hz law < 3Hz ban. No hard white; brightness
ramps between dim and warm only. Every duration is a named const; none derive from bet/win/streak/session.

## B.5 Copy table (RG-C5-clean; cold, skill-taunting; middot only; no wallet, no "one more")

Module-const arrays in `js/bosshud.js`; picked round-robin or by a **visual** hash (never `S.round.rng`).
HUNGER is deliberately **silent**.

```
REST (idle cadence):    "The floor is listening."
                        "Every hatch below is mine."
                        "You descend. The castle decides the rest."

WATCH (your turn):      "Choose."
                        "Pick a hatch · I will remember which."
                        "Your move. The floor waits."

HUNGER (suspense):      —  (no line; the surge carries it)

RECOIL (you survived):  "You read that one."
                        "The floor held."
                        "Well stepped · for now."

SHIFT[regime]:          [0] "Deeper. The castle turns."
                        [1] "My second floor · fewer stand here."
                        [2] "The crimson deep. Mine entirely."

SATISFY (you fell):     "You fell."
                        "The floor was never yours."
                        "Gone · as I opened it."

WITHDRAW (cash out):    "You ran."
                        "You kept your footing. Rare."
                        "Out · with what the castle allowed."

DEFEAT (you won deep):  "You crossed my castle. Once."
                        "The deep let you pass · it will not forget."
```

**Banned in every line (auto-reject in QA):** "again", "one more", "come back", "next time", "try",
"lucky"(as wallet-luck), any reference to balance / bet / win amount / credits / streak, any `—` em-dash.

## B.6 Asset list — deriving the cutout(s) from the green-screen masters (FREE, no Higgsfield spend)

**Source solved (Tim, mid-flight):** `inputvideo/` holds three **2048×2048 green-screen masters** of the
same locked boss identity (ivory/vermillion oni-mask samurai mecha, ward-paper hat, sashimono banners),
**holding the biwa**:

| master | pose | best HUD use |
|---|---|---|
| `inputvideo/character1.png` | standing 3/4 **frontal**, biwa held | **PRIMARY** — REST / WATCH / HUNGER loom; also replaces the entry + intro boss |
| `inputvideo/character2.png` | **one-knee kneel** (looking down) | optional SATISFY pose (leans over the hole) |
| `inputvideo/character.png` | standing **side profile**, foot on stool (turned) | optional WITHDRAW / DEFEAT pose (turned away) |

The alpha channel is nominal (uniform 255) but the **green keys cleanly with the proven roster recipe**
(the same one that keyed the fighters, `RESKIN-PLAN.md` / HANDOFF gotchas):

```
ffmpeg -i inputvideo/character1.png -vf \
  "colorkey=0x00FF00:0.28:0.08,despill=type=green:mix=0.6:expand=0.3,crop=<loom>,scale=-1:1536,format=rgba" \
  -frames:v 1 boss-loom.png
cwebp -q 90 -alpha_q 100 boss-loom.png -o assets/trapcommander.webp
```

- **Format:** WebP with a **real alpha channel** (from the key). This RETIRES the screen-blend +
  radial-mask + dark-veil-under hack (styles.css L671-674 intro, L985-993 entry) wherever the cutout
  renders — it becomes a plain alpha `<img>`.
- **Crop (`<loom>`):** upper-body — crown of head to mid-torso **including the biwa in hand** (the pluck
  read depends on the instrument being visible), centred, facing the viewer.
- **Resolution:** scale to **1536px tall** (masters are 2048² — downscaling only, stays crisp). Largest
  layout ≈ 0.42 × ~900px stage ≈ 360px × 2 DPR = 720px, so 1536 has headroom.
- **Alpha edge:** despill any green fringe (`despill … expand=0.3`), ≤1px feather, transparent outside
  the figure. Verify no green halo on the ward-paper hat edges and the banner tips (thin features key last).
- **Weight:** ≤180KB at q90.
- **Filenames:** primary → **`assets/trapcommander.webp`** in place (drop-in; bump `?v` on ALL tags per
  ship discipline — this upgrades the HUD **and** the entry/intro boss at once). Optional pose variants →
  `assets/trapcommander-kneel.webp` (from `character2.png`) and `assets/trapcommander-turn.webp` (from
  `character.png`), pointed at only by `#boss-fig` for SATISFY / WITHDRAW.

**On the optional pose-swaps:** swapping `#boss-fig[src]` between these static keyed poses on a discrete
state change is an **image swap** (like swapping the taunt text), **not** limb/sprite animation — one
crossfade, no interpolation of the figure. It stays inside the no-animation law. It is nonetheless flagged
as an **open question** (§open) because it edges toward "the character moves"; the safe default ships the
single frontal loom for all states and conveys state purely by container composition + veil + text.

## B.7 Accessibility

- **prefers-reduced-motion:** no scale/translate transitions, no brightness pulse, no heartbeat. The boss
  renders a **static** resting frame at the regime brightness; state changes swap **only the taunt text and
  a static veil tint** (no motion). Death shows a static "You fell." — no surge, no pulse, ever.
- **aria:** the whole `#boss-hud` is `aria-hidden="true"` (decorative flavor). The Boss NEVER carries
  information a player needs to act — your turn, you fell, you banked are already announced by
  `#turn-status` / `#banner` aria-live. This keeps the screen-reader stream clean.
- **Legibility:** boss z-order sits below `#hud-mult` / `#hud-timer` / `#turn-status`; a screenshot with
  the boss present must show every readout unobstructed. Hidden entirely on small portrait stages.
- **Colour:** state is conveyed by **position + scale + text**, not colour alone (veil tint is redundant
  reinforcement), satisfying the same triple-channel rule as the difficulty selector.

## B.8 QA acceptance checklist (+ force hooks)

**Dev-gated force hook** (NOT shipped to prod — the game ships no debug hook by default; gate behind
`location.search.includes('bossdev')` so a driver can opt in and a player never can):

```js
if (location.search.indexOf('bossdev') >= 0) {
  window.__bossForce = function (state, regime) { /* set data-state + data-regime, run that transition */ };
}
```

Every boss state must be deterministically triggerable: `rest, watch, hunger, pluck, recoil, satisfy,
withdraw, shift(0|1|2), defeat(1|2)`. A verify driver asserts, per state:

1. `#boss-hud[data-state]` equals the forced state and `[data-regime]` equals the band.
2. Container transform end-state matches the §B.4 keyframe target (scale/translate within tolerance).
3. The correct taunt line class shows; HUNGER shows **no** line; the line passes the §B.5 banned-word scan.
4. Veil tint class matches regime (0 amber / 1 indigo / 2 crimson).
5. **No luminance component exceeds 1.5Hz** (measure with the fleet's frame-flash method; HUNGER hold must
   read ≤1.20Hz, SATISFY must read **pulse off**).
6. reduced-motion path: static frame + text swap only, **zero** transitions, no pulse.
7. `pointer-events:none` proven: a synthetic tap at a tile covered by the boss pillar still hits the tile
   (board geometry unaffected).
8. Boss never occludes a readout (screenshot check with mult/timer/status live).
9. Hidden on the portrait breakpoint; present as a pillar on desktop/landscape.

**Regression (unchanged battery):** `node --check js/game.js js/bosshud.js`; `node smoke.mjs` prints
**both** "NONE — controller ran clean" lines and exits (js/bosshud.js must be guarded like js/intro.js so
smoke — which loads no DOM/styles — gains **zero** behaviour); `node sim.mjs` EXACT
(96.72/96.68/96.66/96.50; difficulty cells in band; WTA symmetric); `sha256 js/math.js` unchanged;
`qa/capture-start.mjs` UNMODIFIED still lands a playable game after Escape.

## B.9 DEGRADED MODE (footnote — only if the keying batch is deferred)

The green-screen masters make a clean alpha cutout free and immediate (§B.6), so degraded mode is now a
**fallback only if R19 ships before the keying batch (R20)**. In that case the boss renders over the
**current** dark-baked `trapcommander.webp` using the proven stopgap: `.boss-niche` provides a coal-glass
dark backing so `mix-blend-mode:screen` + radial mask `ellipse 46% 47% at 50% 42%, #000 42%, transparent
62%` + dark-veil-under + `filter:brightness(0.42) contrast(1.28) saturate(0.9)` (styles.css L985-993, the
R14/R15 entry-boss values) key him against a guaranteed-dark field, **boxed in the niche pillar** rather
than looming free. Every state transition / veil / taunt / timing works identically (they are container
transforms). The keyed cutout (R20) simply drops `.boss-niche` + the screen-blend/mask and lets him loom
free — a swap, not a re-architecture. **Preferred path: key first (R20 is free), skip degraded mode.**

## B.11 THE BIWA MOTIF — his signature mechanic ("every twang opens a trap door")

Tim (mid-flight): the intro's concept is that the Boss plays the biwa and each twang springs a trap door
("The Last Note", `inputvideo/CHARACTER-VIDEO-HANDOFF.md` / `CINEMATIC-PLAN.md`). The HUD carries that
cause→effect into play: **the hatch opening IS his pluck.** Self-explanatory by watching — you hear the
twang, the floor gives, the boss blooms on the biwa side.

**Assets (exist, free):** `inputvideo/audio-stems/biwa-twang-1-low.wav … biwa-twang-6-high.wav` (six
isolated rising-pitch plucks) + `biwa-twangs-pack.wav`. Copy the six into **`assets/audio/`** as
`biwa-twang-1.wav … biwa-twang-6.wav` (new dir; the pack is not shipped).

**Where it fires:** the **safe hatch-open** of a pioneer reveal (the honest "he opened the way"). The
existing wooden `playHatchOpen` (audio.js, zero-param) stays as the mechanical layer; the biwa twang is a
**layered voice** at the same call site. Wire it at the two open sites (`applyReveal` safe path, and the
intro's `playHatchOpen` beat, js/intro.js L144).

**RG-C5-clean pitch mapping (structural — depth only, NEVER value):** pitch rises with **section index**,
the same structural escalation as the REGIME bands and `TIER_*`. Follow the verotty/rg-c5-approved YŪREI
pattern exactly — a **fixed array of zero-param cue fns, indexed by an EVENT/structural property**:

```js
// audio.js — six zero-param sample players, low→high (RG-C5: each fn takes NO args)
MazeAudio.biwaTwang = [twang1, twang2, twang3, twang4, twang5, twang6];  // decoded on first unlock
// game.js call site (structural index, clamped — NOT bet/win/streak/session):
A.biwaTwang[Math.min(S.section.index, 5)]();   // S0→1-low … S5+→6-high
```

The index is `S.section.index` (a structural property), clamped to the 6 samples — the pitch is a pure
function of **how deep you are**, identical for every player, every stake. It **never** reads `S.bet`,
`rawMult`, streak, or session value. This is byte-for-byte the pattern rg-c5 signed off for
`SFX_COL_SETTLE[c]()` / `SFX_WIN_TIER[tier.id]()`.

**Death does NOT get a triumphant twang** (RG-C5: no loss-celebration audio). On a trap the existing
`playFall` + heartbeat-cut carries it; the biwa is the sound of a *safe* passage he grants, not of your
fall. (Open question: whether death should toll the single lowest twang once — default is no.)

**Sample-load discipline (audio.js is synth-only today):** add a small decoder that fetches + decodes the
six wavs on the first sound-unlock gesture, **feature-detected** exactly like the existing WebAudio nodes
(headless/smoke has no AudioContext → no fetch, no decode, process still exits silently) and gated by the
sound toggle. Amplitude is byte-identical per sample (no value-scaled gain). This is a real audio
capability change → its own batch + a fresh rg-c5 structural pass (§Build R21-audio).

## B.10 Non-goals (Boss-HUD)

- No eye / limb / sprite / video animation of the figure (law).
- No intensity, pulse rate, closeness, or copy that scales with bet / win / streak / session value (RG-C5).
- No audio heartbeat bed in this batch (R19 is visual-only; a dread bed is a separate compliance-gated
  option, §Build R21).
- No boss on very small portrait stages (board legibility wins).
- The boss conveys no required information (decorative, aria-hidden).
- No loss-celebration, no retry/return invitation, no wallet reference (register + RG-C5).
- No boss on the entry screen HUD (entry already owns its loom/trailer).

---

# FEATURE 2 — RG-C8 SAFETY SURFACE ("Both": shell owns policy, game ships hooks + a minimal entry point)

**Design verdict.** The game is embedded by the Swoobz platform shell. The shell is the authority for
session limits, loss/deposit limits, reality-checks, and self-exclusion. The game's job is to (a) **report**
the two facts only it knows — a stake was placed, a round settled — and **obey** policy the shell pushes
(reality-check, forced-idle, self-exclusion), and (b) carry a **minimal, always-accessible in-game entry
point** so a player can reach safer-play tools from inside the game without hunting the shell chrome. This
is a clean seam: the game never implements limit logic, never stores RG state, never touches funds.

- **MDA.** *Mechanic:* the money mechanic is untouched; RG-C8 adds a **gate** (a lock that blocks the NEXT
  round when policy says stop) and a **channel** (postMessage). *Dynamics:* a forced-idle ends the session
  gracefully — the in-flight round always resolves and credits (deferred-credit guard respected), then no
  new round starts. *Aesthetic:* "the game respects when I've had enough" — trust, not friction.
- **SDT.** Serves **autonomy** at the deepest level: a self-exclusion path that is always one tap away, and
  a reality-check that pauses at a safe point, protect the player's real-world agency. Nothing here can be
  suppressed forever — that permanence is the point.
- **Flow / Bartle.** Out of scope as a flow lever; it is a safety rail. It must be **frictionless when
  unused and unmissable when needed** — never nagging mid-suspense, always reachable at rest.

## C.1 Hook contract — the shell ↔ game protocol

Transport: `window.postMessage`. All messages share one envelope so nothing else on the page is mistaken
for RG traffic:

```js
{ ns: 'swoobz.rg', v: 1, type: '<name>', payload: { ... } }
```

**Security (mandatory):** the game validates `event.origin` against an allowlist supplied at load
(query param or the parent's own origin) and **ignores** any message from an unknown origin or without the
exact `ns`/`v`. The game **never** accepts money, balance, or odds over this channel — the shell pushes
**policy only**; game money stays sourced from the game itself.

### Game → Shell (outbound — the game reports)

| type | payload | fired when |
|---|---|---|
| `game.ready` | `{ name:'trap-castle', version }` | on load (handshake) |
| `stake.placed` | `{ amount, currency, mode, ts }` | at each round start (START DESCENT / WTA ante) |
| `round.settled` | `{ stake, returned, net, ts }` | at credit / round end |
| `player.requestedSafetyTools` | `{ ts }` | player taps "Set limits" in the in-game panel |
| `player.requestedSelfExclusion` | `{ ts }` | player taps "Self-exclude" in the in-game panel |
| `player.acknowledgedRealityCheck` | `{ ts }` | player acknowledges a pushed reality-check |

### Shell → Game (inbound — the game obeys)

| type | payload | game behaviour |
|---|---|---|
| `config` | `{ currencyLabel, limitsAvailable, selfExclusionAvailable, locale, allowedOrigin }` | handshake reply; configures the in-game panel |
| `session.info` | `{ elapsedMs, stakesTotal, currency }` | refresh the numbers shown in the in-game panel (shell owns the clock) |
| `realityCheck` | `{ message }` | pause at the next safe point, show the message, require an explicit **Acknowledge** to continue (not dismissible-forever) |
| `limit.state` | `{ reached, kind, message }` | if `reached` → enter **forced-idle** (block new rounds; show `message`) |
| `forceIdle` | `{ on, reason }` | enter/exit the locked idle overlay |
| `selfExcluded` | `{ redirectUrl }` | lock the game fully; if `redirectUrl`, post `navigate` back for the shell to handle |

**Handshake / standalone fallback.** On load the game posts `game.ready` and waits ~1.5s for `config`.
If none arrives (standalone / dev / this repo served bare), the game runs in **standalone RG mode**: the
in-game affordance still appears but opens a neutral panel ("Safer-play tools are provided by your
platform.") — never a dead end — and no forced-idle is possible. This keeps the bare build honest and
puppeteer-testable, and means smoke (no postMessage, no DOM) gains zero behaviour.

## C.2 Forced-idle — respecting the money-path guards (flow-only, no math touch)

Forced-idle is an **additive guard flag**, not a money change. Spec:

- Add `S.locked = { on:false, message:'' }` to state.
- The three ACTION entry points check it and **no-op** when locked, showing the shell overlay instead:
  `startRound`/`onAction` (game.js ~L3575), the entry `START DESCENT` handler, and the WTA `+ JOIN`
  (`joinLobby`, game.js ~L688-area).
- **Never interrupts an in-flight round.** If a limit is reached mid-round, the current round **resolves
  and credits normally** (the `winbeat` deferred-credit path L920/L977 and its four guards are untouched);
  the lock only prevents the **next** start. This mirrors the existing `setMode` mid-round guard
  (`S.phase !== 'idle' && … 'ended' && … 'lobby'` → refuse, game.js L589).
- On lock, show a `.rg-idle` overlay (shell message + the safety chip). On `forceIdle{on:false}` or a fresh
  `limit.state{reached:false}`, clear the flag and re-enable.
- `selfExcluded` is a **terminal** lock: the overlay stays, START is dead, and the game posts `navigate`
  if a `redirectUrl` was given.

This touches **only** flow gates on the action entry points. No line in `math.js`, no odds, no payout, no
timing of the reveal/beat machinery changes. Re-run the full battery to prove it (sim byte-identical).

## C.3 Minimal in-game UI (always-accessible entry point)

Three surfaces, each ≥44px, none dismissible-forever:

**1. Persistent safety chip (topbar).** Add to `.top-actions` (index.html, beside `#btn-help`/`#btn-sound`):

```html
<button id="btn-safer" class="icon-btn safer-btn" title="Safer play" aria-label="Safer play tools">🛟</button>
```

Spec **≥44px** for this control specifically — it **overrides** the in-game 40px icon-btn floor (RG
requirement). It must be visible on **every** screen and must **never** collapse to `display:none`
(unlike the "20" bet chip). Tapping opens the Safety panel.

> **Constraint interaction (must-fix, from the R15 landscape work):** the entry screen in phone-landscape
> HIDES the topbar via `body:has(#entry-overlay:not([hidden])) .topbar { display:none }` (R15). That would
> hide the topbar safety chip while the entry is up. Therefore the **entry panel must carry its own
> "Play safe" text-link** near the footer (§surface 3), so the always-accessible requirement holds even
> when the topbar is suppressed. Do not rely on the topbar chip alone.

**2. Help-modal "Play safe" section.** Add a block to `#help-modal` with the same entry point plus a
permanent disclosure line: session time + stakes this session (from `session.info`, or "provided by your
platform" in standalone), and buttons that open the shell's Limits and Self-exclusion.

**3. Safety panel + entry-screen link.** A small modal (`#rg-modal`, reusing the existing focus-trap
`openModal`/`closeModal`, game.js ~L-openModal) containing:
- session elapsed + stakes total (shell-provided) or the standalone notice;
- **Set limits** → posts `player.requestedSafetyTools` (shell opens its own UI);
- **Self-exclude** → posts `player.requestedSelfExclusion`;
- a reality-check **Acknowledge** button when one is pushed.
And a `.entry-safer` text-link in `.entry-panel-foot` (near `START DESCENT`) that opens the same panel —
this is the entry-landscape fallback for the hidden topbar.

**Not dismissible-forever:** the persistent chip always re-opens the panel; a pushed `realityCheck`
requires an explicit Acknowledge each time (it re-shows on each shell push — no permanent suppression, no
localStorage "seen" flag for RG surfaces).

## C.4 Accessibility

- Every RG control ≥44px, keyboard-reachable, focus-visible, in the modal focus-trap.
- Works mobile **portrait and landscape**: the entry-panel link covers the landscape-topbar-hidden case;
  the panel itself uses the entry-overlay `overflow-y:auto` safety net (R15) so it never clips on a short
  viewport.
- The forced-idle overlay and reality-check use `role="dialog"` + `aria-live="assertive"` for the message.
- Currency shown via `config.currencyLabel` (the game shows bare decimals today; the shell supplies the
  denomination — this is the same platform-shell hand-off noted in HANDOFF next-steps).

## C.5 QA acceptance checklist (+ force hooks)

**Dev-gated shell simulator** for testing without a real parent (gate behind `?rgdev`): a tiny harness that
posts the inbound messages and records the outbound ones. A driver asserts:

1. `game.ready` posts on load; on `config`, the panel reflects `limitsAvailable`/`selfExclusionAvailable`.
2. `stake.placed` fires on START DESCENT and on WTA ante with the right amount/mode; `round.settled` fires
   at credit.
3. `realityCheck` pauses at a safe point (not mid-suspense), shows the message, blocks until Acknowledge,
   posts `player.acknowledgedRealityCheck`, then resumes — and **re-shows** on a second push (no permanent
   suppress).
4. `limit.state{reached:true}` mid-round: the **current round still credits** (deferred-credit intact),
   THEN new starts are blocked and the idle overlay shows; a subsequent `{reached:false}` re-enables.
5. `forceIdle{on:true}` blocks START/JOIN/entry-start; `{on:false}` restores.
6. `selfExcluded{redirectUrl}` locks terminally and posts `navigate`.
7. Origin security: a message from a non-allowlisted origin, or missing `ns`/`v`, is ignored.
8. Standalone (no shell): chip + panel present, panel shows the neutral notice, no forced-idle possible.
9. The safety chip is ≥44px, present on every screen, present in entry-landscape via the entry link
   (topbar hidden), not dismissible-forever.

**Regression:** `node --check` on touched files; `node smoke.mjs` both NONE (RG code is DOM/postMessage —
guarded so smoke's no-DOM/no-postMessage path gains zero behaviour); `node sim.mjs` EXACT; `sha256
js/math.js` unchanged; `qa/capture-start.mjs` UNMODIFIED still lands a playable game.

## C.6 Non-goals (RG-C8)

- The game does NOT implement limit-setting, the session clock authority, loss/deposit limits,
  self-exclusion registry, KYC, or age gating — all shell-owned.
- The game does NOT persist RG state in localStorage (policy is the shell's; the game only reflects live).
- Forced-idle does NOT seize funds or interrupt an in-flight round — it gates the next start only.
- The game does NOT trust any money/balance/odds value received over postMessage.
- No RG surface is behind a "don't show again" flag (permanence is required).

---

# BUILD ORDER & BATCH BOUNDARIES (each independently verifiable by the existing playbook)

Each batch is one commit; the orchestrator verifies independently (LOOK at the frames), then commits.
Playbook per batch: `node --check` · `node smoke.mjs` (both "NONE —") · `node sim.mjs` (EXACT rows) ·
`sha256 js/math.js` frozen · `qa/capture-start.mjs` UNMODIFIED passes.

| batch | scope | dependency | independently verifiable by |
|---|---|---|---|
| **R18 — RG-C8** | hook contract (postMessage envelope + handshake + standalone fallback) · `S.locked` guard on the 3 action entry points · reality-check / forced-idle / self-exclusion overlays · topbar safety chip + entry-panel link + help section · dev `?rgdev` shell sim + `qa/rg-c8-proof.mjs` | **none** (no art dep) — recommend FIRST: it is ship-gating compliance | §C.5 checklist + full battery; sim byte-identical proves zero math touch |
| **R19 — Boss-HUD core (degraded mode)** | `js/bosshud.js` (window.MazeBoss) · `#boss-hud` DOM · CSS pillar + `.boss-niche` degraded recipe · `window.MazeState()` read-only getter · full state machine + copy tables + reduced-motion + aria-hidden · dev `?bossdev` force hook + `qa/bosshud-proof.mjs` | reads `window.MazeState()` only; ships over the current webp | §B.8 checklist + full battery; smoke both NONE proves the module is smoke-inert |
| **R20 — Boss cutout (key the free masters)** | key `inputvideo/character1.png` → `assets/trapcommander.webp` (true alpha, §B.6) · drop `.boss-niche` + screen-blend/mask/veil-under · un-box to a free loom · also cleans the entry/intro boss (retire their veil hack) · optional pose variants · bump `?v` across all tags | **none** — masters exist, no Higgsfield spend (was a GO gate, now moot) | §B.6 asset check + visual proof; math untouched |
| **R21-biwa — biwa twang audio** | copy the 6 wavs → `assets/audio/` · audio.js `biwaTwang[]` zero-param sample players + feature-detected loader · wire the section-indexed twang at the safe-open sites + intro · `BOSS_PLUCK_MS` bloom | **fresh rg-c5 structural pass** (real audio-capability change) | §B.11 mapping + rg-c5 pass; smoke stays silent + exits; sim EXACT |
| **R21-opt — optional enhancements** | boss hover-lean toward the hovered column (published hover-x; container translate only, no eye animation) · optional dread heartbeat bed during HUNGER (zero-param, regime-tabled) | **igaming-compliance + rg-c5 sign-off** for any persistent bed | §B.8 + rg-c5 structural pass |

**Recommended order: R18 first** (compliance ship-gate, no external dependency), then **R20** (key the free
masters — cheap, and it means R19 never needs degraded mode), then **R19** (Boss-HUD core over the clean
cutout), then **R21-biwa** (the motif audio, after its rg-c5 pass), R21-opt last. R18 and the R20 keying
are fully independent and can run in parallel. (If a maker is free before the keying lands, R19 can still
ship in degraded mode §B.9 and swap the asset later.)

---

# CROSS-DOMAIN HAND-OFFS

- **solana-blueteam (math/Anchor):** nothing to do — both features are presentation/flow-only and prove it
  by leaving `sim.mjs` byte-identical and `math.js` sha256 frozen. If R18's `stake.placed`/`round.settled`
  reporting is ever wired to on-chain settlement events, that integration is theirs, not this spec's.
- **igaming-compliance (RG framework):** owns the **shell** side of the C.1 contract — the actual limit
  logic, session clock, reality-check cadence, self-exclusion registry, and the copy of the shell's own
  panels. Must ratify the C.1 message names/shape and the forced-idle "in-flight round always resolves"
  rule. Gates R21's audio bed.
- **token-economist (economy curves):** no change — the Boss never touches EV/RTP; his intensity is
  regime-tabled, not value-driven. `stake.placed`/`round.settled` payloads may feed their session-economy
  telemetry if desired (read-only).
- **audio / rg-c5:** owns the R21-biwa batch — the six-sample zero-param `biwaTwang[]`, the section-indexed
  call, the feature-detected loader, and a fresh structural pass confirming the pitch maps to `S.section
  .index` only (never value) and smoke stays silent + exits. The green-screen keying (R20) uses the
  existing roster ffmpeg recipe — no new art dependency, no Higgsfield spend.
- **DLv2 / design-system:** the safety chip, the RG modals, and the boss taunt caption must use the season
  register tokens already in `styles.css` (coal-glass hairline panels, mono letterspaced caption, the
  accent economy — no new colour). The boss veil tints reuse the existing `REGIME_*` palette. Motion
  discipline (≤1.5Hz) is already the house law here.

---

# WHAT I'D SHIP NEXT (one scoped recommendation)

**Build R18 (RG-C8) first, standalone-mode only, this week.** It is the ship-gating compliance surface,
has zero art dependency, and its hardest design question (how forced-idle coexists with the deferred-credit
guard) is already answered in §C.2. Shipping it in standalone mode — chip + panel + the neutral
"provided by your platform" notice + the postMessage handshake stubbed — lets the full battery prove the
math is untouched and gives the platform team a live contract to wire against, without waiting on any GO.
R19's Boss-HUD (degraded mode) is the very next batch and needs nothing from anyone.

## OPEN QUESTIONS FOR TIM (small)

1. **RG-C8 self-exclusion redirect:** does the shell handle navigation, or should the game post a
   `navigate` and blank itself? (Spec assumes shell handles; game posts `navigate` as a courtesy.)
2. **Safety chip glyph:** placeholder is 🛟 — confirm the season-register icon (a mono glyph or a small SVG
   in the accent economy) so it reads as "safer play," not a game control.
3. **Boss pose-swaps:** ship the single frontal loom (`character1.png`) for all states (safe default), or
   also swap to the kneel (`character2.png`) on death and the turned side-profile (`character.png`) on
   cash-out? These are discrete static image swaps, not animation (§B.6), but they edge toward "he moves" —
   your call. (Higgsfield GO is now **moot** — the masters are in `inputvideo/`, keyed free.)
4. **Death twang:** default is NO biwa on a fall (no loss-celebration audio, §B.11). Toll the single
   lowest twang once on death, or keep it silent (just `playFall` + heartbeat-cut)?
5. **Boss on WTA:** spec treats WTA `crash` as SATISFY (a seat fell). Confirm the Commander should react to
   OTHER seats' falls, or only to yours. (Recommendation: only yours + the final elimination, to keep him
   personal, not a scoreboard.)
</content>
</invoke>
