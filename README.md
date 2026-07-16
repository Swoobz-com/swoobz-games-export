# Maze Runner — Glass Bridge

A self-contained, zero-build web game. **Open `index.html` in a browser and it runs** — no
`npm`, no server, no dependencies. (On Windows you can also run `! start "" index.html` from the
Claude prompt to open it in your default browser.)

## Two modes (switch in the top bar)

- **Solo Climb** — descend as deep as you dare and **cash out your own multiplier** any time. Flat
  96.5% RTP, escalating bombs, GOAL = jackpot. (The original mode, described below.)
- **Winner Takes All** — a **pot lobby**. Everyone antes the *same* stake (5 / 10 / 50 / 100 / 150 /
  200 OP, or **create a lobby** open up to 2 min); NPCs fill empty seats at start. Bombs stay **constant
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

- **Register:** dark glass; cyan spent on only four jobs (your token, current multiplier, primary CTA,
  active selection); emerald = safe, rose = bomb; no gold. RG-C5 celebrations are constant regardless
  of streak/amount.
- **Animation** (lifted from `pulse`/`assay`/`vault`): time-based dt-capped rAF (64ms cap), DPR clamp
  at 2, `easeOutCubic`, visible overshoot pop (~1.15) on tile reveal, decaying camera shake on a bomb,
  eased multiplier count-up, `prefers-reduced-motion` collapses effects to end-state.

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
- NPC AI is simple (greedy/balanced/cautious). In the pot mode NPCs pick uniformly (a coin-flip bridge),
  which is faithful to the glass-bridge fantasy; richer "reads" could be added.
