# SWOOBZ ORIGINALS framework v1 — `swoob-keno/framework/`

Born 2026-09-17 with Swoob Keno. Tim's brief: "van het Swoobz Original framework een nieuw framework
maken wat mooier is", optimised for RETENTION and ACQUISITION, on the basis of the FINISHED games
(Automat = `originals/vending`, Abyss Line = `originals/assay`) and the Swoobz Design System
(`swoobz-player /ds`). Art pass comes later; the tokens are the only thing that should move then.

## What it is

A zero-build, dependency-free layer a new Original copies (or imports by relative path). Seven files:

| file | owns | law |
|---|---|---|
| `fair.js` | Glass Box: SHA-256 counter stream, partial Fisher-Yates with rejection sampling (`rejectionLimit`), commit-reveal, the PICKS in the round key, `verifyReceipt(r, moneyBinder)` | same inputs → same draw in every runtime; the receipt re-derives the draw AND the money, and only verifies for the card actually played |
| `rank.js` | progression spine: bigint points, loss-amplified 1.5x, monotonic fail-closed rank, titles | PROGRESSION ECONOMY ONLY, never imported by a math/round module (validate.mjs proves it) |
| `audio.js` | WebAudio synth kit | zero-param `play*()`, module-const Hz/ms/gain, NO loss cue (anti-LDW) |
| `motion.js` | one rAF loop: `tween`, `countMoney`, `dropBall`, `EASE.outExpo/outCubic/outBack` | nothing snaps; const durations; reduced-motion jumps to the end value |
| `cabinet.js` | DOM helpers: money formatting, plates (const dwell), toast, drawers, share link ↔ receipt (whitelisted), receipt render (text nodes only), rank chip + showcase, history, stats | no money math; formatting only |
| `store.js` | try/catch localStorage | the page renders correctly with nothing stored |
| `arcade.css` | the Swoobz register: tokens, cabinet grid, header, stage/cells, ladder, pill controls, money strip, drawers, plates, reduced-motion | portrait is a LAYOUT; cell height from the viewport HEIGHT budget (`--chrome-h`), never from width |

The game itself is the classic quartet in vanilla form: `js/math.js` (pure bigint) · `js/round.js` (state
machine + ledger) · `js/game.js` (DOM) · `framework/audio.js`. Gates: `math-check.mjs` (exact rational
RTP band) · `validate.mjs` (properties + 19 mutations across math/round/fair, deterministic via
`opts.serverSeeds`) · `rtp.mjs` (Monte-Carlo THROUGH the seeded round machine + ledger reconciliation).

## The register (from the DS + Automat + Abyss Line)

- Surfaces: coal `#07090d` → glass `rgba(16,20,27,.86)` + hairline `rgba(122,134,152,.22)`; inset 1px white 6% top light; soft panel shadow `0 24px 60px rgba(0,0,0,.6)`. No hard shadows, no bulbs, no scanlines, no comic ink.
- Rule of three: **volt cyan `#00D0DE` = the player** (picks, hits, CTA, progress) · **gold `#f0b542` = money** (WIN value, win plate, big rungs) · **blood `#ff5d5d` = danger** (only in the receipt's MISMATCH). Nothing else gets to be a colour.
- Type: Anton (display, uppercase, .06em) · Geist (body) · Geist Mono (every number, every micro label at 10–11px, .14–.18em tracking).
- Motion: out-expo `cubic-bezier(.16,1,.3,1)` for every arrival, `ease-in` for every departure; modals/plates = opacity + travel, never scale; money counts up over 420 ms; a ball travels in over 320 ms inside a 340 ms step.
- Anti-LDW (DS law): `payout < wager` is a LOSS → zero animation, zero sound, zero plate, neutral copy ("1/5 · back 0.24 · net -0.76"). `payout > 0` is NOT a win. The class MIGRATES: it was caught in the plate (gross as gain), then the money-strip label, then the ladder rung. Rule: EVERY surface that marks the outcome (plate, value colour, header, rung, history chip) keys on `payout >= wager`, never on `payout > 0` or "you landed here".
- Force hook (force-state-hooks): `createRound({ forceDraw })`, exposed as `?forceDraw=` on localhost/file only, so rare ceremonies are reachable for QA; the receipt reads MISMATCH under a forced draw, by design.
- RG-C5: every timing/amplitude is a module const; a 1000x and a 0.98x get the identical plate and cue.

## Retention + acquisition surfaces (EV-neutral, no dark patterns)

Acquisition: instant play over `file://` (no login, no tutorial modal, self-explanatory board + live pay ladder) · share card = the fairness receipt as a `?verify=` link that opens straight into the receipt and re-verifies on the recipient's device · `?ref=` plumbed to storage (no backend).
Retention: rank chip always visible with the player's own points and progress · showcase ladder (earned / next / locked) · last card (LAST CARD) + quick pick · history chips per round (`#n · hits/picks · net`) · personal stats (rounds, best hits, best multiplier, favourite number after 5 rounds) · mute + reduced-motion persisted.
Banned and absent: expiry/FOMO, pressure copy, loss-indexed money reward, near-miss copy, value-scaled celebration.

## How the next Original uses it

1. Copy `framework/` (or reference it relatively). Keep the file names; the game imports by name.
2. Write `js/math.js` in the same discipline (bigint, bps, floor once, load-time drift gate) and `js/round.js` with the same phase guard (`phase`, never a flag on the outcome) and `opts.serverSeeds` for the gates.
3. Reuse `arcade.css` class names (`.cabinet .marquee .stage .cell .ladder .controls .btn.hero .money .rankchip .drawer .plate`) so the portrait/desktop grammar and the height budget come for free; put game-only rules in `styles.css`.
4. Copy the three gates and edit the properties; keep the mutation battery and make it deterministic.
5. QA with the roster: verotty (money), jesse (fresh player), swoobz-mobile-touch-qa (portrait), swoobz-rg-c5-qa (gpt-5.6-luna in the OPENAI profile: needs claude-mix; claude-sonnet-5 in the CLAUDE profile).

## Known residuals (2026-09-17)

- Icons in the money strip are system glyphs (☰ ⚖ ? 🔊). Art pass.
- RG-C5 audit: ATTESTED PASS 2026-09-17 (run log run-20260917T203243Z-swoobz-rg-c5-qa.md); its one hygiene note (dormant playMiss) is applied.
- The server seed is minted locally; a live host must mint and commit server-side.
- One pay table (classic). Risk tiers (low/medium/high) are a paytable-only change: `PAYTABLE_BPS` per tier + the TAG.
