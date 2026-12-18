# HANDOFF — RONIN ZERO ARMORY (pack machine, streetfighter/pack-machine)

**Built 2026-07-20 from Tim's brief: a second vending machine (sibling of
`swoobz-vending`, fresh code) for STANDOFF, RONIN ZERO Season 00 themed
(beta.swoobz.com/season register: near-black ink, blood-red radial glow, seismo
rings, ghost kanji, heavy condensed type). DEMO build, live-verified headless
(driver + driver2, frames VIEWED), zero console errors.**

## What it is

Zero-build static page (classic scripts, file:// safe): `index.html` + `styles.css`
+ `js/machine.js` + `js/audio.js`. Serve with `node qa/server.cjs` → 127.0.0.1:8322
(port hardcoded).

- **Packs**: Z1 WANDERER $5 · Z2 BLADE $10 · Z3 WARLORD $25 · Z4 ZERO $50 —
  paid from a resettable DEMO wallet ($250 start, `rz_wallet_cents`). Higher price
  = better top-tier odds. "DEMO · NO REAL MONEY" is always on screen. If this ever
  becomes REAL money that is a NEW wired decision (seeded fair RNG, RG review).
- **Roster**: Tim's `input/vending/NOT  FINAL MKOMBAT` set — 56 fighters, PFP art
  downscaled to 512px webp in `assets/roster/` — + RONIN ZERO (crest card until his
  art lands). Tier split per Tim's rule (humans low, monsters high):
  18 COMMON / 14 UNCOMMON humans · 9 RARE (elites + lesser dead) · 7 EPIC (beasts/
  constructs) · 5 LEGENDARY (oni-class yokai) · 4 MYTHICAL (Lich, Hydra, Onryo,
  RONIN ZERO). Edit the `ROSTER` table in machine.js to re-tier; `F(id,name,tier)`
  maps id → `assets/roster/<id>.webp`.
- **Flow**: select (glass tap / keypad / legend) → OK → coin clink + coil vend →
  drop → lit chute → PUSH flap → pack tear → 3 cards flip (best last) → tier-colored
  opening scene → ENLIST ALL → barracks (`rz_barracks`).
- **Tier scenes** (rarity-keyed, fixed): common ash · uncommon green · rare blue ·
  epic purple · legendary gold · MYTHICAL RED full takeover (breathing wash + red
  seismo rings + double gong). Scene = `scene-<tier>` class on `.reveal`, keyed to
  the best card in the pack.
- **Visible tier PREVIEW strip** (Tim's ask): 6 buttons under the machine play any
  tier's opening with demo cards — nothing spent, nothing enlisted, "PREVIEW ·
  NOTHING SPENT" tag shown.
- **Transparency**: real draw weights rendered verbatim on the info panel (odds
  table) AND the WHAT YOU CAN WIN overlay (all fighters by tier + per-pack tier
  chance chips); legend rows carry LEG/MYTH % per pack; mini shows PAID/CHANGE
  after every buy.

## Verify playbook

```
node --check js/machine.js && node --check js/audio.js
node qa/server.cjs                # 127.0.0.1:8322
node qa/driver.cjs                # full buy round + deny + odds + mobile frames
node qa/driver2.cjs               # mythical scene, previews, prize pool, flap
```
puppeteer-core from the export root `node_modules`, Chrome at
`C:/Program Files/Google/Chrome/Application/chrome.exe` (forward slashes in both).
Frames land in `qa/frames/` — VIEW them, don't trust the JSON alone.
Dev hooks gated on `?dev=1`: `__rz.{state,setBalance,select,vend,claim,claimAll,
forceTier,preview,openInfo,openPrizes}`.

## Gotchas / learnings

- `.overlay { display:flex }` silently defeats the `hidden` attribute — the
  `.overlay[hidden], .toast[hidden] { display:none }` rule is LOAD-BEARING.
- `.push-flap` needs `z-index: 3` or the glass (z-index 1 + full column height)
  buries the PUSH door invisibly.
- Roster webps were made with ffmpeg (512px, q82) from the 1024px PFPs; originals
  stay in `input/vending/NOT  FINAL MKOMBAT` (also has full-body art, unused).
- RG-C5 structure held: durations module-const (mirrored as CSS custom props),
  audio zero-param, scene/cue escalation rarity-keyed only.
- Cache-bust `?v=N` on styles/machine/audio tags — currently v2, bump together.

## Next steps (ranked)

1. RONIN ZERO's real art when Tim delivers it (set `art` on the roster row).
2. Full-body art on cards / a card-detail view (full-body PNGs already exist).
3. Pity / duplicate economy (shards?) if Tim wants progression depth.
4. artotty/autisk visual pass + jesse comprehension gate before any ship.
5. If it ships inside the Swoobz shell: wire barracks to real inventory.
