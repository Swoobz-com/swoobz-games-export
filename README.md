# Swoobz Vending

A standalone, zero-build Swoobz Originals experience: a premium dark vending machine
that vends cosmetic card packs. Pick a pack by slot code (A1 / A2 / A3), watch the full
vend choreography, and open the pack into a 3-card reveal you keep in your collection.

**There is no money path anywhere in this build, by design.** No bets, no balances, no
currency, no RTP. This is the EV-neutral engagement / cosmetic layer. A small energy-pip
row paces the vends (3 pips, one refills every 20 seconds) purely so it is not a
spam-clicker; it never blocks the collection drawer.

## How to run

No build step, no dependencies. Open `index.html` directly (works from `file://`), or
serve the folder with any static server:

```
npx serve .
# or
python -m http.server 8000
```

Then pick a pack. There are three equivalent selection paths:
- Tap a pack in the glass,
- use the keypad (press `A`, then `1` / `2` / `3`), or
- tap a row in the legend sticker-stack (A1 CORE / A2 SIGNAL / A3 MYTHIC).

Each legend row carries a one-line descriptor (CORE `everyday pulls` / SIGNAL `better RARE
odds` / MYTHIC `best EPIC odds`); the same line shows on the mini screen when a pack is
selected. Descriptors stay qualitative on purpose (no odds percentages, no money).

- Press `OK` to vend. `CLR` clears the selection.
- When the pack lands glowing in the lit hatch, press the **PUSH** flap (or tap the hatch)
  to collect it, then **CLAIM ALL** to keep the cards.
- The **COLLECTION** button opens your kept cosmetics.
- The **`i`** button (top bar) opens a small "How it works" modal (pack differences, energy,
  and the free/cosmetics-only note); Escape closes it with a focus trap, like the drawer.
- A quiet `VENDS n/3` label sits beside the energy pips. At zero energy the OK key drops its
  glow to a neutral state (no urgency) and the next pip shows a faint charging shimmer.

## Files

- `index.html` - structure (classic script tags).
- `styles.css` - dark-glass Swoobz register, machine art, all animation curves.
- `js/audio.js` - tiny WebAudio module (`window.SwoobzVendAudio`), zero-param cues,
  feature-detected and silent when unsupported.
- `js/machine.js` - the state machine, procedural packs/coils/cards, and interactions.

## The machine

Modelled on the client's `ref.png` (black chassis, glass coil shelves on the left, a narrow
right control column, wide PUSH flap) with the friendly, well-lit register of `ref2`. The
cabinet stands in a cheap-gradient hall (back-wall ambient glow, a floor plane with a soft
reflection and a grounded contact shadow) and scales up to command the viewport on desktop.
- **Illuminated header ad-panel** with a static, letterspaced SWOOBZ wordmark and an internal
  backlight (soft inner glow + top light bar) so it reads as a lit sign (warm-white, kept
  neutral so the cyan economy stays at four jobs).
- **Backlit shelves**: a warm-white front-top LED strip lights each row so all three shelves
  read stocked and lit; the stock rows (B/C) stay only slightly less saturated, never dead.
- **Front-view helical coils**: each lane's coil is a shaded loop auger (bright near helix +
  darker return ply) that rotates one turn during a vend; the falling pack is a solid opaque
  pack that travels in front of the stock rows, then vanishes into the base.
- **Dispense hatch**: recessed floor + top-lip + dim standby glow at idle (never a black
  hole); on arrival the interior blooms then settles, and the enlarged waiting pack bobs with
  a shine (the near-black MYTHIC pack gets an ember rim so it reads against the dark chute).
- **Lower third**: a lit dispense-tray mouth, a vent grille, and a small SWOOBZ badge plate.
- **Control column** (the side panel the client likes): a right-to-left SWOOBZ LED marquee,
  a mini screen, a keypad (only `A` + `1`/`2`/`3` live), the legend sticker-stack, a
  card-reader slit with a breathing standby LED, and the dispense hatch. A small down-arrow
  above the hatch lights cyan while a pack is waiting inside.

## The packs

Three procedural packs (no image files), one family, distinct designs:
- **A1 CORE** - slate foil, cyan hex seal.
- **A2 SIGNAL** - deep violet foil, cyan+violet seal, holo hairline sheen.
- **A3 MYTHIC** - near-black carbon foil; ember-orange lives only as a hot inner seam and a
  crisp rim glow, with a filled dark-metal seal (bright ember rim + inner glyph). It reads as
  the darkest pack with the most luminous accent, unmistakably the top tier (not a money surface).

Each reveal draws 3 cosmetic cards (table felts, cursors, chat flairs, trails, auras) from
a small per-pack pool with a weighted tier draw (COMMON slate / RARE cyan / EPIC violet).
Because these are cosmetic-only with no fairness surface, `Math.random` is used directly;
there is no seeded RNG and nothing to tune. Each card's glyph tints to its own cosmetic
theme (ember / violet / cyan / slate, not its tier); COMMON gets a real hex-outline glyph.
The reveal escalates by pack tier, FIXED (never by streak / session / value): CORE is
standard, SIGNAL adds a rarity aura behind each card, MYTHIC adds the aura plus slightly
larger cards and a single warm shine sweep. Cards and CLAIM ALL center vertically.

## Choreography timings (module constants, top of `js/machine.js`)

| Constant             | Value    | Beat |
|----------------------|----------|------|
| `COIL_MS`            | 1100 ms  | coil rotation + anticipation tips |
| `DROP_MS`            | 650 ms   | gravity drop + bounce |
| `CHUTE_DELAY_MS`     | 250 ms   | gap before the hatch lights |
| `CHUTE_GLOW_MS`      | 400 ms   | hatch interior glow-in |
| `FLAP_MS`            | 350 ms   | PUSH flap swing |
| `REVEAL_STAGGER_MS`  | 280 ms   | stagger between the 3 card flips |
| `PACK_TO_CENTER_MS`  | 520 ms   | pack scales up to center stage |
| `TEAR_MS`            | 420 ms   | tear strip slides off |
| `CARD_FLIP_MS`       | 520 ms   | one card back-to-face flip |
| `RESTOCK_MS`         | 420 ms   | next pack slides forward |
| `SHAKE_MS`           | 340 ms   | machine settle shake |
| `DONE_HOLD_MS`       | 1500 ms  | "ENJOY" hold before idle copy |
| `ENERGY_MAX`         | 3        | vend energy pips |
| `ENERGY_REFILL_MS`   | 20000 ms | one pip refill interval |
| `IDLE_SUB_MS`        | 4200 ms  | mini-screen second line alternation (idle) |

The coil geometry is also module-const (`COIL_VB_W/H`, `COIL_MID`, `COIL_RX`, `COIL_RY`,
`COIL_SPAN`); the rotation translates the loop pattern by exactly one `COIL_SPAN` (one turn).
The CSS keyframe durations in `styles.css` (`--coil-ms`, `--drop-ms`, `--flap-ms`,
`--chute-glow-ms`, `--bob-ms`, `--marquee-ms`, `--sheen-ms`) mirror these; the marquee
cycles every 9 s. At idle the mini screen alternates its second line between a gentle prompt
and `FREE · COSMETICS ONLY` on a fixed timer.

## Collection storage

Claimed cosmetics are stored in `localStorage` under the key `sv_collection` as JSON
(`{ "<name>": { "tier": "...", "count": N } }`). All reads and writes are wrapped in
`try/catch`, so the game runs fine where storage is unavailable (it just will not persist).

## Accessibility & register

- Restrained cyan economy (four jobs only): selected-slot highlight, the primary CTA
  (OK / PUSH), the LED marquee, and the dispensed-pack glow. Emerald is success/claimed only.
- Keypad buttons are real `<button>`s with aria-labels; the mini screen is an
  `aria-live` status; the reveal is announced ("You pulled: ..."); Escape closes the info
  modal, the reveal (collecting what you pulled), or the drawer; the info modal and drawer
  trap focus; `:focus-visible` outlines throughout.
- `prefers-reduced-motion`: the marquee holds a static SWOOBZ, the foil sheen stops, the
  coil spin and drop become fades/dissolves, the chute bloom/bob and reveal shine are
  removed, and the machine shake is gone.
- Tap targets are at least 40 px (44 px on mobile, where the grid allows), with
  `touch-action: manipulation` on every interactive surface; `safe-area-inset-bottom`
  padding; no flashing above 3 Hz (the marquee is a smooth scroll, not a blink). Animations
  use transforms/opacity only.
- Layout folds for the phone: on portrait (412x915, 393x852) the control stays beside the
  glass and the vertical rhythm compresses so PUSH + hatch + COLLECTION land in the first
  viewport; a short-height (landscape) query shrinks the machine so the loop fits.
