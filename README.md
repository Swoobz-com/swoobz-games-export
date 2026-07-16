# Maze Runner — Glass Bridge

A self-contained, zero-build web game. **Open `index.html` in a browser and it runs** — no
`npm`, no server, no dependencies. (On Windows you can also run `! start "" index.html` from the
Claude prompt to open it in your default browser.)

## Two modes (switch in the top bar)

- **Solo Climb** — descend as deep as you dare and **cash out your own multiplier** any time. Flat
  96.5% RTP, escalating bombs, GOAL = jackpot. (The original mode, described below.)
- **Winner Takes All** — a **pot lobby**. Everyone antes the *same* stake (5.00 / 10.00 / 50.00 / 100.00 /
  150.00 / 200.00 OP — **1 OP = 1.00**, shown to the same two decimals as your balance so it never reads
  as a second, unexplained currency; a one-time coachmark spells this out the first time the lobby opens
  — or **create a lobby** open up to 2 min); NPCs fill empty seats at start. Bombs stay **constant
  every section** (pure attrition, no ramp). A **spin** picks who crosses first; the pack crosses a safe
  panel together; a bomb takes the pioneer out. **Last runner standing takes the whole pot** minus the
  house edge — no cashing out. Win = `field × 0.965` of your stake (field 6 → **×5.79**), with a **1/N**
  chance. Fair by symmetry: the uniform spinner gives every seat an equal shot, so RTP is exactly 96.5%.

## Solo Climb

You start at the top of a descending serpentine maze (**S1 →, S2 ←, S3 →…**, 9 sections down to
the **GOAL**). It's a Squid-Game glass bridge: hidden **bombs** under the panels.

- **Runners take turns** in a **random order that re-shuffles every section** — nobody keeps a
  first-mover edge. You + 3 NPCs (NPCs stand in for absent humans).
- On your turn you either **PIONEER** an untouched tile (risky — but if it holds, you earn a big
  multiplier step; the scarier the board, the bigger the reward) or **FOLLOW** a tile someone
  already crossed (almost no bomb risk, almost no reward — you just move on).
- **Every pick SHOVES the board**: bombs rescramble and ramp up, so whoever acts later has a harder
  time and can't cleanly copy. This is the congestion mechanic *and* the transition animation.
- **Cash out on your turn** to bank `bet × multiplier`, or push all the way to the **GOAL** for the
  max. Land on a bomb and you're out — the drama is watching rivals blow up around you.

## Money model (fair by construction)

Flat **96.5% RTP**. The trick: each safe step multiplies your running multiplier by **1 ÷ (the real
odds you just beat)**, and RTP is folded in once at cash-out. Every step is individually EV-neutral
(`q · 1/q = 1`), so **no strategy out-earns another** — pioneering a scary board pays big, following a
proven tile pays almost nothing, and the house edge is exactly 3.5% no matter how you play or when
you stop. Money is integer cents, truncated (rounded down) at three points — the shown multiplier,
the WTA win multiplier, and final settlement — so each floor is a sub-cent house-favored rounding on
top of the 3.5% edge; none can ever overpay.

Provably fair: one server seed drives every shuffle (turn order, bomb placement, each shove). It's
hashed into a commitment shown before the round and revealed after — replay it to re-derive the run.

## Files

| File | Role |
|---|---|
| `index.html` | shell: HUD + canvas + modals |
| `styles.css` | Swoobz dark-glass register, restrained cyan economy |
| `js/rng.js` | deterministic PRNG (mulberry32) + commitment hash |
| `js/math.js` | pure money engine — odds-faced multiplier, ~96.5% RTP, load-time self-check |
| `js/audio.js` | WebAudio SFX — RG-C5: zero-param `play*()`, module-const timings, identical win fanfare |
| `js/game.js` | controller (turn-based state machine) + Canvas2D renderer + input |
| `sim.mjs` | RTP Monte-Carlo — `node sim.mjs` |
| `smoke.mjs` | headless controller smoke test — `node smoke.mjs` |

## Winner-Takes-All math (fair by symmetry)

No difficulty modes — the risk is self-selected in Solo, and in the pot mode the "difficulty" is fixed
(constant bombs). The pot mode stays 96.5% RTP by a clean symmetry argument rather than tuning: with a
**uniform-random first pioneer** (the spin) on a fixed seating, every seat is the last-standing with
probability exactly **1/N**, so paying the winner `pot × 96.5%` makes each seat's expected return 96.5%.
The first-mover *is* a within-round disadvantage — that's why the spin is random each round, so it
averages out. `wtaPayoutBps(field) = 9650 × field`; one bomb per 5-tile section (q = 20% per crossing).

## Verification

- `node sim.mjs` — Solo RTP holds 96.5% across strategies; **Winner-Takes-All RTP lands 96.42–96.50%**
  for fields 4/6/8 and **every seat wins ~1/N** (printed per-seat — the symmetry proof of fairness).
- `node smoke.mjs` — drives ~6000 solo frames **and ~12000 Winner-Takes-All frames** (mode switch →
  lobby → join → spin → attrition → winner → restart) through the real controller with a stubbed
  DOM/canvas; passes with zero exceptions.

## Craft notes

- **Register:** dark glass with a carved warm-stone chrome laid under it (HUD plaques, rail, controls,
  timer ring) lit by torchlight; cyan is still spent on only four jobs (your token, current multiplier,
  primary CTA, active selection); emerald = safe, rose = bomb. The ember/amber tones are the stone's
  material under torchlight, not a new semantic win color — RG-C5 celebrations stay constant regardless
  of streak/amount.
- **Animation** (lifted from `pulse`/`assay`/`vault`): time-based dt-capped rAF (64ms cap), DPR clamp
  at 2, `easeOutCubic`, visible overshoot pop (~1.15) on tile reveal, decaying camera shake on a bomb,
  eased multiplier count-up, `prefers-reduced-motion` collapses effects to end-state.
- **Living descent:** a depth factor cools/darkens the scene and dims the torches the deeper you go,
  two procedural parallax planes (a far darkening drift, near column shadows that close in slightly
  faster), a section-advance camera overshoot + one-shot torch-bloom pulse, and a recessed stone "well"
  the active row sits in.
- **Sculpted tokens:** runner medallions are cached offscreen-canvas seals (stone disc, bevel ring,
  enamel inlay, a unique glyph per runner) instead of flat dots, built once per (color, radius) so the
  per-frame cost stays one `drawImage`; you carry a glowing cyan gem core.
- **Suspense / death / win beats:** a held-breath pause before a PIONEER tile flips (yours and NPCs'),
  a hit-stop + cracked-tile fall + cool-dark desaturation on your bomb, and a hit-stop + coin-spark
  celebration streaming to the BALANCE readout on a cash-out/GOAL — the celebration's visual size is
  keyed only to a fixed structural depth-milestone table, never the money amount (RG-C5). Winner Takes
  All adds a final-two dim + twin-spotlight cinematic and a comet-trailed spinner.
- **Ambient audio bed:** a quiet brown-noise room tone plus a randomized torch-crackle scheduler runs
  under the round (starts on your first gesture, stops only with the sound toggle) under the existing
  RG-C5 SFX discipline — zero-param `play*()` fns, module-const timings, identical win fanfare every
  time regardless of size or streak.
- **Descent log:** a small presentation-only memory across rounds (`localStorage`: `mr_deepest`,
  `mr_bestx`, `mr_streak` — deepest section reached, best banked multiplier, current cash-out streak),
  shown on the start screen and the rail, with a fixed "NEW DEEPEST DESCENT" flourish on the end banner
  when you beat your own record (a module-const CSS animation, never scaled by depth or money). Guarded
  in try/catch everywhere so it degrades to `--` with no `localStorage` (`file://`, headless tests).
- **Table chat has a cast:** NPCs speak in one of four archetypes — taunter, nervous bottler, reckless
  pioneer, quiet grinder (a cosmetic `voice` tag, separate from the `personality` that still drives
  their risk/cash decisions) — plus a few reactions to YOUR moves: a taunter needles when you pioneer, a
  bottler approves when you follow a safe tile, a dry never-cruel line when you bust, grudging respect
  on a deep cash-out. All Math.random, chance-gated so the table stays sparse, never the money-path rng.
- **Accessibility:** `aria-live` regions on the turn status / chat / banner (plus a visually-hidden
  mirror of the settled multiplier that only updates at rest, never every eased animation frame), a
  global `:focus-visible` outline, 32px-minimum hit targets on the bet chips, and a shared modal
  focus-trap (focuses the close button on open, traps Tab, restores focus on close) used by both the
  how-to and fairness modals — the how-to modal now also auto-opens once on a player's true first load.

## Design decisions (from Tim's direction)

1. Sketch layout: serpentine sections with arrows, bombs, players-on-top boxes, GOAL floor.
2. **Solo Climb:** turn-based glass bridge; you bank your **own** multiplier (fair), rivals are drama.
3. Random turn order + per-pick "shove" that ramps difficulty (the anti-herding / congestion mechanic).
4. Cash-out-anytime is the backbone; GOAL = jackpot climax.
5. **Winner Takes All** (second lobby): equal ante → one pot, **constant** bombs every section, a spin
   picks who goes first, the pack crosses together, **last runner standing takes the pot** (NPC antes are
   house money). RTP 96.5% by symmetry. Preset stakes + a create-lobby (30s cadence / up to 2 min).

## Known simplifications / next steps

- Winner-Takes-All field size is fixed at 6 seats (`WTA_FIELD`); could vary per lobby tier.
- Created lobbies use the same seat-fill as preset lobbies; a real matchmaking backend would replace the
  simulated joiners.
- NPC AI is simple (greedy/balanced/cautious) for the pick/cash decisions themselves; the chat `voice`
  archetype only picks which banter lines an NPC uses and never touches those decisions. In the pot mode
  NPCs pick uniformly (a coin-flip bridge), which is faithful to the glass-bridge fantasy; richer
  "reads" (for decisions and/or voice) could be added.
