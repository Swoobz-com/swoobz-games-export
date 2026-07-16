# HANDOFF — Swoobz Vending (for the next Claude session)

**Status: commit `88f91cd` (F2 polish round) — built 2026-07-16 from Tim's reference pack, through
a 4-lens verify fleet (all REVISE) + F1 fix round + artotty re-score (REVISE, polish) + F2 polish
round. Final artotty delta verdict was in flight at handoff time; check the git log / session
notes for the outcome.**

## What this is

Standalone **zero-build** pack-vending-machine experience (classic script tags, NO React/Vite).
Runs from file:// or any static server (`node qa/server.cjs` serves on 127.0.0.1:8311). A premium
dark Swoobz vending machine: pick a pack by slot code (A1 CORE / A2 SIGNAL / A3 MYTHIC) via
keypad, glass tap, or the legend sticker cards; the machine vends it (coil spin, drop, lit chute,
PUSH claim), the pack tears open into a 3-card cosmetic reveal, claims persist to a collection
drawer.

Built from `..\input\vending\`: ref.png (control column anatomy Tim loves), ref2.jpg (backlit
shelves + lit header + sticker labels), vending1.jpg (pack shelves), vending.jpg (hall mood),
refprocess.mp4 (vend choreography incl the lit-from-inside chute).

## Hard design contract

1. **NO MONEY PATH, by design.** No bets, balance, currency, odds percentages. Energy pips
   (3, one refills per 20s) are quiet pacing, not currency; descriptors stay qualitative
   ('better RARE odds'). If Tim ever wants PAID packs that is a NEW wired decision (fairness
   surface, seeded RNG, RG review) — do not drift into it.
2. **Swoobz register**: dark glass, 4-job cyan economy (selected slot, primary CTA, marquee,
   dispensed-pack glow); ember/violet are content colors, not accents; warm tray/shelf light is
   deliberate (warm+cyan collision ban: never make the tray cyan); no em-dashes in copy; no
   scuffs/wear (clean premium).
3. **Marquee**: the right-to-left SWOOBZ scroll on the side column is Tim's explicit wish — the
   loop is seamless, leave its mechanics alone. The header SWOOBZ plate is static by design.
4. **RG-C5-style structure**: all choreography durations are module consts at the top of
   machine.js (mirrored as CSS custom properties); audio zero-param/module-const; reveal
   escalation is FIXED per pack tier (CORE/SIGNAL/MYTHIC), never value/streak-derived.
5. **Dev hooks are gated**: `window.__sv` (select/vend/setEnergy) + `__svState` exist ONLY with
   `?dev=1` in the URL. setEnergy bypasses the energy pacing (the product's only scarcity) —
   never ship it ungated.

## Verify playbook

```
node --check js/machine.js && node --check js/audio.js
node qa/server.cjs            # 127.0.0.1:8311 (port is hardcoded, arg ignored)
```
puppeteer-core: `require('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules/puppeteer-core')`,
Chrome executablePath `'C:/Program Files/Google/Chrome/Application/chrome.exe'` (FORWARD slashes in
both, backslashes get eaten by shell escaping). Drivers: qa/driver.cjs, fx-capture.cjs etc.
Gate: zero console errors, reduce-motion run clean, mobile fold (PUSH+hatch+COLLECTION inside first
viewport at 412x915 AND 393x852), landscape fits at 915x412 (max-height:500px query, orientation
feature does NOT match under puppeteer emulation — use max-height).
Frame history in qa/frames/: v1 builder proofs (a-..g2-), verify-fleet lens captures, fx1-* (F1),
rescore-* (artotty pass 2), f2-* (F2), final-* (artotty pass 3).

## Score history (artotty, prev -> F1 -> F2 target)

machine presence 3 -> 6 · shelf appeal 4 -> 6 · control column 7 -> 8 · vend drama 4 -> 7 ·
reveal payoff 5 -> 6 · cohesion 7 -> 8 · MYTHIC distinctiveness 3 -> 6 · lower third 3 -> 5.
F2 addressed the five sub-7 dims (MYTHIC gilded-ember seal, tray glow+bloom, readable hall floor
line, per-category reveal glyphs, coil ply, drawer swatch theme colors).

## Gotchas / learnings

- **The server hardcodes 8311** (`qa/server.cjs` ignores its port arg).
- **Cache-bust**: index.html carries ?v=N on styles.css/machine.js tags — bump together on ship
  (currently v3).
- The four-lens fleet found mobile-fold and landscape issues the desktop-focused builder missed:
  always run the mobile lens on this project (control column drops below glass only under 360px;
  landscape hides legend + card reader by design).
- localStorage keys: `sv_collection` (claimed cosmetics). All access try/catch guarded.
- Category field `cat` in CARD_POOLS drives the per-item reveal glyph (felt/trail/aura/cursor/
  emote/back) — new cosmetics need a cat or they fall back to the hex chip.

## Next steps (ranked)

1. Read the final artotty delta verdict (final-* frames); close any residuals it lists.
2. Never-run lenses: a11y deep pass (focus traps + aria exist, no full WCAG audit yet), audio
   design review of js/audio.js (palette is functional, could be richer), RG copy sweep.
3. Ideas Tim floated that are NOT built: nothing pending — the A1/A2/A3 pick, marquee, and vend
   process were the full brief. Possible extensions if asked: more rows live (B/C), pack-specific
   vend flourishes, a Higgsfield-generated hall backdrop (credit-gated, ask first).
4. If this ships INSIDE the Swoobz shell, wire the collection to the real cosmetics inventory
   (currently local-only demo state).
