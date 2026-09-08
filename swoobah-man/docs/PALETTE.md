# SWOOBAH MAN — Palette Direction · 2026-08-05

Audited against the shipped Originals (Tim's named colour reference = the AUTOMAT vending
machine) + the canonical DS registry. Every hex below has a single job, a shipped
precedent at file:line, and a measured WCAG ratio where it carries text. Sources:

- `originals/vending/AUTOMAT-DOODLE-SKIN-SPEC.md` (LOCKED direction) + `originals/vending/VendingExperience.tsx:34-56` (`T` tokens)
- `originals/assay/AssayExperience.tsx:73-120` (the documented Abyss rule-of-three)
- `originals/pulse/PulseSceneBackdrop.tsx:87-96` (lab-black bed + titanium triad + holo-grid ink)
- `~/.claude/agents/SWOOBZ-DESIGN-SYSTEM.md` §2 (registry LAB tokens: volt/magenta/fog/bone/ink/coal/slate/line)
- `swoobah-man/styles.css:13-41` (`:root`) + `swoobah-man/js/game.js:32-43` (`PAL`)

---

## 1. Verdict on the current four accents

**Your rule-of-three INSTINCT is correct and survives. Three of the four hues drift and
one is banned outright.**

The assignment "cyan = player, gold = value, red = danger" is literally the documented
Abyss system — `AssayExperience.tsx:73-81`: *"a gold family … = VALUE
(balance/multiplier/haul/chip/ducat/needle), player cyan … = the player
(route/selection/toggles/CTA/sub-light), red (`BLOOD`) = danger."* Keep the assignment.
Snap the hues:

| Current | Verdict | Reason |
|---|---|---|
| `--player #3df0ff` | **SHIFT → volt `#00F0FF`** | Drifted cyan. The vending spec records the convergence ruling: *"`#35e0ff` → `#00F0FF` (registry volt — pulse/vault/oo_fisher already ship on it; AUTOMAT was the outlier)"* (`AUTOMAT-DOODLE-SKIN-SPEC.md:33`). Swoobah would re-create the outlier. |
| `--value #ffc24d` | **SHIFT → gold `#f0b542`** | Drifted gold. `#f0b542` is the cross-Original shared token: *"Gold family `#f0b542` UNCHANGED (shared token with assay/Abyss)"* (`AUTOMAT-DOODLE-SKIN-SPEC.md:38`); defined at `AssayExperience.tsx:100` and `VendingExperience.tsx:52`. Your `--value-lo #8a6a26` is ALREADY assay's `GOLD_DARK` (`AssayExperience.tsx:102`) — you half-borrowed the family; finish the borrow. |
| `--danger #ff5470` | **SHIFT → blood `#ff5d5d`** | Rose drifts magenta-ward — danger reads "vaporwave pink", not loss. Shipped danger is a true red: `BLOOD = '#ff5d5d' // danger — mine / cracked / bust` (`AssayExperience.tsx:93`). (DS-canonical `#FF4135` also clears every pair — 5.5:1 on coal — if brand-QA later wants strict registry; `#ff5d5d` wins here because 8px pixel-font banners need the brighter rung: 6.98:1 vs 6.06:1 on the void.) |
| `--maze #5b2bd9` | **REPLACE — hard veto** | Violet is banned brand-wide regardless of subtlety (the "AI purple" tell), and `#screen`'s paired glow `rgba(91,43,217,0.6)` + `rgba(61,240,255,0.2)` (`styles.css:138-139`) is the exact banned cyan+purple gradient. Deeper problem: it burns an ACCENT on STRUCTURE. No shipped Original does that — structure is always neutral chrome: Pulse titanium (`PulseSceneBackdrop.tsx:90-92`), Assay steel-blue panel family (`AssayExperience.tsx:88-90`), Vending plaque/keyFace (`VendingExperience.tsx:38-40`). The maze is the pixel world's chassis → it moves to the structural register (see §3: dim hologram teal, the Pulse holo-grid identity). |

**Does violet-maze + cyan-player + amber-money + rose-danger read as Swoobz?** No — it
reads generic neon-arcade with the loudest generic-AI tell on top. Violet-on-black with a
cyan halo is Stripe/AI territory; four unrelated accent families means nothing reads
featured. The shipped Swoobz read is: black/ink bed → neutral steel structure → a
volt/gold/blood triad where ONE thing is featured at a time. Also the current violet maze
measures **2.79:1** against the void — it fails even the 3:1 UI floor. The placeholder is
both off-brand and objectively too dim.

---

## 2. FINAL palette — DOM instrument chassis (`styles.css :root`)

Three accent families (volt / gold / blood) — under the 4-6 budget. Everything else is
bed, structure, or text. Values chosen so **no HTML/markup changes are needed**: existing
token names keep their jobs; only values move (plus one optional new token).

### Bed (DS ink→coal→slate ladder — `SWOOBZ-DESIGN-SYSTEM.md:39-44`; Pulse ships it: `LAB_BLACK = '#07080C' // DS ink`, `PulseSceneBackdrop.tsx:89`)

| Token | Hex | The one job | May / may not appear |
|---|---|---|---|
| `--ink` | `#07080C` | Page floor + gradient tails | Everywhere as bed. Never as text. |
| `--deep` | `#0D0F15` | Mid panel bed (card mid-stop) | Beds only. |
| `--lift` | `#161A23` | Card top-stop / raised surface | Beds only. This replaces navy `#141a33` — the current bed is Stake-territory blue-saturated; the DS slate is the desaturated equivalent. |
| recess wells | `#080A10 → #04050A` (gauge), `#05060B → #030409` (fair strip) | Sub-ink recesses (instrument wells sit BELOW the floor) | Wells only. Precedent: assay's sub-bed vignette `INK '#03090f'` sits below its own beds (`AssayExperience.tsx:85`). Value-shift of ink, hue-neutral — replaces the blue-leaning `#080b18/#04050c`. |
| body radial | `#161A23` centre over `--ink` | Ambient top-light | Replaces navy `#10152c` (`styles.css:49`). Assay's equivalent: `radial-gradient(… #0d1119 …)` (`AssayExperience.tsx:1252`). |

### Structure (Pulse titanium triad — `PulseSceneBackdrop.tsx:90-92`)

| Token | Hex | The one job | May / may not appear |
|---|---|---|---|
| `--edge-dark` | `#1a1f26` | Quiet borders (badges, chips at rest, hist) | Borders only — `TITANIUM_DARK`. |
| `--edge` | `#3a4250` | Panel hairlines, card borders, unlit gauge pips | Borders/strokes only — `TITANIUM_MID`. |
| `--edge-lit` | `#6a7384` | Hover/lit edge | Borders only — `TITANIUM_LIGHT`. Never as text (4.0:1 max on keys). |
| `--hairline` | `rgba(255,255,255,0.08)` | Inner hairline | DS `line #FFFFFF14` (`SWOOBZ-DESIGN-SYSTEM.md:42`); assay ships the same `HAIRLINE = 'rgba(255,255,255,0.08)'` (`AssayExperience.tsx:112`). |
| key faces | `#282d37 → #1d2129` | Stepper + d-pad button material | The shipped machine-key gradient, verbatim `AssayExperience.tsx:76` (vending's keys are the same family, `T.keyFace '#232830'` :40). Replaces the too-light `--edge-lit/--edge` button fill — bone on keyTop measures **11.63:1** vs 4.02:1 on the old fill. |

### Text (vending's four-tier system, `VendingExperience.tsx:43-49` — with the dimLift lesson baked in)

| Token | Hex | The one job | Notes |
|---|---|---|---|
| `--bone` | `#e8ecf1` | Primary text | Vending `T.text` (:43). Kills the violet tint of `#e4e8ff`. Never pure `#FFFFFF`. |
| `--muted` | `#b7c1d0` | Secondary text (chips, `.sub`, legend `b`) | Vending `T.dimLift` (:48) — their a11y QA invented this rung because `T.dim` *"measures 4.38-4.63:1 … straddles AA"* (:45-47). We bake the lift in from day one. |
| `--dim` | `#9aa3b2` | Tertiary/label text (9px eyebrows, fairness, legend, pip labels, idle mult) | Vending `T.dim` (:44). **This is the load-bearing fix**: current `--dim #5a6090` carries 9px copy at **2.87:1** (see §4). Shifting both lower tiers up one rung fixes every failure with zero markup changes. |
| `--faint` (optional, new) | `#5c6675` | Decorative-only marks (never copy <14px) | Vending `T.faint` (:49) — their comment: *"fails outright"* for labels. 3.0-3.3:1 here; use only if a decorative tier is genuinely needed. |

### Accents — the triad

| Token | Hex | The one job | May appear | May NOT appear |
|---|---|---|---|---|
| `--player` | `#00F0FF` | **The player + player actions.** Volt job map (vending grammar, `AUTOMAT-DOODLE-SKIN-SPEC.md:41-52`): (1) wordmark span, (2) selected chip/profile border+tint+text (`aria-pressed`), (3) START-RUN CTA fill + all focus rings, (4) the canvas player + lives pips. | Those four jobs + the CRT halo (ambient light pools don't count against the budget — vending's floor pool `rgba(0,240,255,0.10)` lives in its Lighting section, not the cyan job map, spec :108-110). | Never on the gauge/money card, never as a semantic success colour, never a 5th chrome moment. Small volt text (10-12px chip labels) stays `#00F0FF` — the DS `#00B00E` small-text rule was explicitly **REJECTED** for shipped Originals: *"the proposed `#00B00E` green CTA text was REJECTED (brand-preview-only value, nowhere in shipped Originals)"* (spec :39-40, reaffirmed :48-50 with measured 8-10:1). |
| `--value` (+ `--value-hi`, `--value-lo`) | `#f0b542` / `#f5d98a` / `#8a6a26` | **Money.** Balance readout, HAUL gauge (needle, lit pips, motes), hero multiplier, `.hist .w`, gate CTA. | The entire gauge card becomes one gold instrument. **Note the reassignment: `.hero .mult` moves volt → gold.** Assay assigns the multiplier to VALUE by name (`AssayExperience.tsx:75`: *"gold … = VALUE (balance/**multiplier**/haul …)"*); it also kills the only volt×gold adjacency (mult touching cash in one row). Monetary numerals in gold = assay's `ACCENT_NUM` pattern (:103-109). | Never on the player, CTA-start, or chips. Gold is not a hover colour. |
| `--danger` | `#ff5d5d` | **Loss.** `.hist .l`, the bail/danger CTA, error text. | Those three. | Never as a hunter colour (see §3 — the Warden owns it), never as border decoration, never pulsing ambient. |
| ~~`--maze`~~ | **deleted** | — | The world's colour moves into the canvas structural register (§3). The chassis has no fourth accent. | — |

### Component directives (value-only changes)

- `.cta` — **flat volt `#00F0FF` fill** (drop the invented `#6ff6ff` gradient stop; flat
  fills are the arcade grammar and there is no DS cyan lighter than volt), text `--ink
  #07080C` → **14.21:1**. `.cta.danger` — flat `#ff5d5d`, ink text → **6.65:1**.
  `.cta.gate` — `linear-gradient(180deg, #f5d98a, #f0b542)` (both stops shipped assay
  tokens :100-101), ink text → **10.86:1** worst-stop.
- `#screen` box-shadow → `0 0 0 1px var(--edge-dark), 0 0 46px -10px rgba(0,240,255,0.25),
  0 0 100px -26px rgba(41,230,255,0.10)` — single cyan-family halo; the outer wash is
  literally Pulse's `HOLO_GRID = 'rgba(41, 230, 255, 0.10)'` (`PulseSceneBackdrop.tsx:93`).
- `.chip[aria-pressed=true]` → border `rgba(0,240,255,0.45)`, fill `rgba(0,240,255,0.08)`,
  text volt — vending's job-3 selected-chip treatment (spec :43-47).
- `.hist span.w` border → `rgba(240,181,66,0.3)`; `.l` border → `rgba(255,93,93,0.25)`.
- `.mote` → fill `#f5d98a`, glow `rgba(240,181,66,0.85)`.
- `ui.js` gauge: unlit pip stroke `#3a4250`, unlit label `#9aa3b2` (**8.00:1** on the
  well), lit pip+label `#f0b542` (**11.04:1**).

### Pairs that must never touch

1. **volt × gold** — *"cyan never surface-contacts gold"* (`AUTOMAT-DOODLE-SKIN-SPEC.md:53`).
   Enforced structurally: the gauge card is all-gold, player chrome is all-volt; start-CTA
   (volt) and gate-CTA (gold) are never rendered simultaneously; the chip row and the
   balance readout live in different cards.
2. **magenta × anything in the DOM** — `#FF2E7E` is a canvas-only sprite hue (§3). The
   chassis stays a 3-accent surface.
3. **blood × any hunter** — the Warden (run-ender) owns red exclusively; hunters only stun
   (`game.js:45-48`) and must never wear the kill colour.
4. **violet × everything** — deleted from the project. Includes every `rgba(91,43,217,…)`
   derivative.
5. **wall-teal × DOM text roles** — `#126873` is 3.25:1; it is canvas structure, never a
   chassis text/accent.

---

## 3. FINAL pixel-canvas `PAL` (`js/game.js:32-43`)

Constraints held: pure `#000000` void (load-bearing), ≤4 colours per sprite, quantised
ramps (no smooth gradients), never pure `#FFFFFF`. Hue **assignments** all differ from the
arcade original's protected set (original: red-chaser / pink-ambusher / cyan-flanker /
orange-erratic / blue-frightened / blue maze / yellow player).

| Key | Hex | The one job | Precedent |
|---|---|---|---|
| `bg` | `#000000` | The CRT void | Unchanged — canvas-only; the DOM keeps DS ink. |
| `wall` | `#126873` | Neon wireframe maze (structure) | Pulse's hologram ink flattened onto the void: `HOLOGRAM_INK_DIM = 'rgba(41, 230, 255, 0.45)'` (`PulseSceneBackdrop.tsx:94`) → 0.45×(41,230,255) = `#126873`. The world's grid is dim cyan ink — exactly Pulse's holo-grid identity, and the maze stops competing with the accents. **3.25:1** vs void (clears the 3:1 UI floor; the violet it replaces was 2.79:1 — this is brighter AND on-register). Dim desaturated teal ≠ the original's saturated blue maze. |
| `wallDim` | `#093338` | Reserved half-energy wall rung (currently unused; tunnel rows / outer border if ever needed) | Same flatten at half energy. Decorative only (1.54:1). |
| `orb` | `#f0b542` | Money dots | Assay `GOLD` (`AssayExperience.tsx:100`). 11.39:1 vs void. |
| `power` | `#f5d98a` | Power pellets, gate charge, READY/BANKED banner | Assay `GOLD_LIGHT` (:101). **15.17:1** — 8px banner text clears easily. |
| gate inert (`'#3a2f14'` at `game.js:447`) | `#3A2B10` | Cold gate filament | Same derivation as the current literal (gold ×0.24) re-based onto `#f0b542`. Deliberately sub-3:1 — "dark and inert until a run is live" (`game.js:441`). |
| `player` | `#00F0FF` | Swoobah Man + trail + lives pips + debug text | DS volt; convergence ruling `AUTOMAT-DOODLE-SKIN-SPEC.md:33`. **14.91:1** vs void. |
| `playerDim` | `#00848C` | Stun flicker frames | Volt ×0.55, quantised (replaces off-family `#0E7C8C`). 4.68:1 vs void. Only 1.44:1 vs `wall` — acceptable: it alternates with full volt every 4 frames and is a 12px filled blob vs 1px strokes. |
| `text` | `#e8ecf1` | HUD + banners + maze clear-flash | Vending `T.text` (:43). **17.70:1**. |
| `textDim` | `#9aa3b2` | Sub-banner lines, eaten-hunter eyes, "NO CASH VALUE" strip | Vending `T.dim` (:44). **8.26:1** at 7px. |
| `danger` | `#ff5d5d` | **THE WARDEN — exclusively** + BUST banner | Assay `BLOOD` (:93). **6.98:1** at 8px. |

### Hunter sprite register (diegetic 1980 screen — 5 identities, shapes are the primary channel per `game.js:528-531`)

Every hex is a shipped/registry token; no hunter wears blood, gold, volt or orange; every
(role → hue) assignment differs from the original's protected mapping. Vending's rarity
ladder is the shipped precedent for a classification set = steel/ice ramp + sparse chroma,
not a rainbow (`VendingExperience.tsx:424-427`).

| Hunter | Hex | Reads as | Assignment check vs original |
|---|---|---|---|
| `chaser` | `#FF2E7E` | Hot magenta — the aggressor | DS registry magenta (`SWOOBZ-DESIGN-SYSTEM.md:33`). Original chaser was red; hot magenta ≠ the original ambusher's pale `#FFB8FF` either. **5.94:1** vs void. Vs the Warden's red: 1.17:1 hue-adjacent — carried by shape (diamond vs spike-star), size and behaviour; acceptable because NO hunter can end a run, so the collision is cosmetic, not semantic. |
| `ambusher` | `#3ddc97` | Jade — patient | Assay tier LED green (`AssayExperience.tsx:116`). Original ambusher was pink. 11.88:1. |
| `flanker` | `#9fb6e8` | Steel periwinkle | Assay tier LED blue (:124). Original flanker was saturated cyan; pale steel-blue reads clearly apart from the volt player. 10.33:1. |
| `erratic` | `#F2F3EF` | Bone static/noise | DS bone (`SWOOBZ-DESIGN-SYSTEM.md:37`) — not pure white. Original erratic was orange (the current `#FF9E3D` sits next to gold orbs at 8px = money confusion; deleted). 18.84:1. |
| `stalker` | `#98A1B3` | Fog — the one you don't see | DS fog (:36). Big value gap from bone-erratic + hexagon vs chevron. 8.08:1. |

Per-sprite colour count: hunter = body + void visor (+ `text` warning ring in fragile) =
3 ✓ · player = volt + void slot (+ dim on alternate frames) ≤ 3 ✓ · Warden = 1 ✓ ·
maze tile = 1 ✓. Fragile mode stays translucency + shrink + tightening ring (no protected
blue-body/white-flash — already correct, `game.js:531-533`).

---

## 4. Contrast audit (WCAG 2.2 — ≥4.5:1 body, ≥3:1 UI/large)

### Current pairs that FAIL (fix by adopting §2 values — zero markup changes)

| Foreground | Background | Ratio | Where | Verdict |
|---|---|---|---|---|
| `--dim #5a6090` | card top `#141a33` | **2.87:1** | 9px `.eyebrow`, `.balance .k`, `.hero .cash .k`, `.hist .none`, `.profiles small` | **FAIL** — worst offender; must-read 9px copy |
| `--dim #5a6090` | fair strip `#05070f` | **3.36:1** | 9px `.fair` provably-fair copy | **FAIL** (body text needs 4.5) |
| `#5a6090` (ui.js:61) | gauge well `#04050c` | **3.40:1** | 7px SVG pip labels | **FAIL** |
| `PAL.wall #5B2BD9` | `#000000` | **2.79:1** | the entire maze | **FAIL** 3:1 UI floor (+ banned hue) |
| `PAL.wallDim #2A1170` | `#000000` | 1.41:1 | (unused) | banned hue regardless |

Passing-but-drifted (pass numerically, replaced for hue reasons): `--muted #8189b5` 5.04:1,
`--danger #ff5470` 5.51:1, `--bone #e4e8ff` 14.11:1, CTA texts 5.99-13.65:1, canvas
`textDim #7A83A8` 5.64:1, hunters 6.75-16.47:1.

### Proposed pairs — all measured

| Foreground | Background | Ratio | Use | Pass |
|---|---|---|---|---|
| `#e8ecf1` bone | `#161A23` slate | 14.67:1 | body text on card top | ✓ |
| `#e8ecf1` | `#07080C` ink | 16.87:1 | body text on floor | ✓ |
| `#b7c1d0` muted | `#161A23` | 9.58:1 | secondary text | ✓ |
| `#9aa3b2` dim | `#161A23` | 6.84:1 | 9px eyebrows/labels | ✓ |
| `#9aa3b2` | `#0D0F15` coal | 7.53:1 | fairness strip | ✓ |
| `#9aa3b2` | `#04050A` well | 8.00:1 | 7px pip labels | ✓ |
| `#5c6675` faint (optional) | `#0D0F15` | 3.30:1 | decorative only — never copy | ✓ by rule |
| `#f0b542` gold | `#161A23` | 9.45:1 | balance 17px, hist .w 10px, mult 34px | ✓ |
| `#f5d98a` gold-light | `#161A23` | 12.58:1 | mote, gate CTA top | ✓ |
| `#00F0FF` volt | `#161A23` | 12.36:1 | chip text 11px, wordmark | ✓ |
| `#ff5d5d` blood | `#161A23` | 5.78:1 | hist .l 10px | ✓ |
| `#07080C` ink | `#00F0FF` volt | 14.21:1 | CTA label | ✓ |
| `#07080C` | `#f0b542` gold | 10.86:1 | gate CTA label | ✓ |
| `#07080C` | `#ff5d5d` blood | 6.65:1 | danger CTA label 14px | ✓ |
| `#e8ecf1` | `#282d37` keyTop | 11.63:1 | stepper/d-pad glyphs | ✓ |
| **canvas** `#e8ecf1` | `#000000` | 17.70:1 | 7px HUD | ✓ |
| `#9aa3b2` | `#000000` | 8.26:1 | 7px sub-text | ✓ |
| `#f5d98a` | `#000000` | 15.17:1 | 8px READY/BANKED banner | ✓ |
| `#ff5d5d` | `#000000` | 6.98:1 | 8px WARDEN/BUST banner | ✓ |
| `#00F0FF` | `#000000` | 14.91:1 | player, 6px debug | ✓ |
| `#126873` wall | `#000000` | 3.25:1 | 1px wireframe (UI floor) | ✓ |
| hunters (5) | `#000000` | 5.94-18.84:1 | sprites (UI floor) | ✓ |
| `#00F0FF` player | `#126873` wall | 4.58:1 | player pops off the grid | ✓ |

---

## 5. Where the placeholder breaks the shipped accent economy

1. **An accent spent on structure.** Violet-maze gives the WORLD an accent; every shipped
   Original keeps structure neutral (Pulse titanium :90-92, Assay steel panels :88-90,
   Vending plaque/keys :38-40) and spends accents only on player/value/danger.
2. **The banned pair, literally.** `#screen`'s violet+cyan double glow (`styles.css:138-139`)
   is the cyan+purple gradient the brand kit bans by name.
3. **Token drift on all three primaries.** `#3df0ff`≠volt, `#ffc24d`≠gold, `#ff5470`≠blood —
   the exact class of drift the vending convergence ruling closed (spec :33: "AUTOMAT was
   the outlier").
4. **Semantic collision: `PAL.hunters.chaser === PAL.danger`** (`game.js:38-40`). A hunter
   that can only stun wears the same hex as the Warden that ends the run — the kill colour
   must be exclusive to the thing that kills.
5. **Hunter rainbow off-registry.** Orange `#FF9E3D` sits beside gold orbs at sprite size
   (money confusion); `#7CFF5C`/`#FF6BE0`/`#DCE3FF` exist nowhere in shipped Swoobz.
   Shipped classification sets are steel/ice ramps + sparse registry chroma
   (`VendingExperience.tsx:424-427`).
6. **Navy-saturated bed.** `#141a33`/`#0b0e1c` vs the DS ink/coal/slate ladder
   (`SWOOBZ-DESIGN-SYSTEM.md:44`, migration table :105 maps ad-hoc dark beds to it).
7. **Volt×gold adjacency in the hero row** — `.mult` (volt) baseline-touching `.cash .v`
   (gold) violates the never-touch rule (spec :53); assay resolves it by putting the
   multiplier in the VALUE family (:75).
8. **Violet-tinted text ramp** (`#e4e8ff/#8189b5/#5a6090`) vs the shipped cool-neutral
   text system — and its lowest rung carries 9px copy at 2.87:1.

---

## 6. Implementer notes — the repalette raw-literal trap

A palette swap that only edits `:root`/`PAL` leaks the old theme through bare literals
(known Swoobz failure mode from the ASSAY dark-obsidian repalette). Sweep these:

- `styles.css` — `rgba(91,43,217,0.6)` + `rgba(61,240,255,0.2)` (:138-139),
  `rgba(61,240,255,…)` chip pair (:237-238), `#6ff6ff` + `#04121a` (:253-254),
  `#ff8098`/`#2a0510` (:266), `#2a1c02` (:267), `rgba(255,194,77,…)` (:280, :304),
  `rgba(255,84,112,0.25)` (:281), `#10152c` (:49), well gradients (:165, :290).
- `js/ui.js` — `#3d4675` (:59, :79), `#5a6090` (:61, :80), `#ffc24d` (:79, :80).
- `js/game.js` — `'#3a2f14'` (:447); `'rgba(0,0,0,0.72)'` (:657) and `'#000'` (:670) are
  fine (void-family).
- Update the stale comments: `styles.css:5` ("violet is the maze") and the `game.js:28-31`
  placeholder block + `:460` ("Angular, rose" → blood).
- Keep `prefers-reduced-motion` stripping the screen glow (`styles.css:352`) — unchanged.

---

## 7. THE 3D CAST PIGMENTS — the board's own palette (S37 · S38, 2026-09-08)

Sections 1-6 above are the DOM chrome and the legacy 29x19 canvas (`js/game.js` `PAL`), written
2026-08-05. They are still correct for those surfaces and say nothing about the cast that ships on
the XL board: since S32 the thief, the warden and the four ghosts are RENDERED in Blender
(`tools/blender-cast.py`), so their colour is an **albedo under one light rig**, not a hex the engine
draws with. This section is the record of those albedos and of what they measure on the board.

**Where the numbers come from.** A pigment hex is not what the player sees. Every figure below is
taken on the DRAWN sprite — the sheet tile resampled to the engine's own drawn box (`2 · R_CELLS ·
cell`) and composited over the graded lane — at the desktop cell (27.51 px, body ~40 px), by
`output/cast-s38/measure.py`. Measuring on the 256-box sheet is what let two ghosts merge at 12 px in
S37; do not go back to it.

### The four ghosts (`S37_GHOST` in `tools/blender-cast.py`)

| channel | mid (ramp top) | dark (ramp bottom) | hem (emissive rung) | drawn 40 px | L | S | hue |
|---|---|---|---|---|---|---|---|
| cyan | `#11b083` | `#063f45` | `#2ff0d0` | `#699882` | 0.496 | 0.420 | 155.3 |
| violet | `#5a3ff0` | `#1a1560` | `#5a7cff` | `#826cb2` | 0.569 | 0.485 | 261.3 |
| pink | `#961050` | `#4c0d29` | `#ff5f9a` | `#a0606e` | 0.495 | 0.479 | 344.9 |
| **white / BONE** | **`#a68c28`** | **`#6076ae`** | `#ffb44e` | **`#ab9991`** | **0.617** | 0.340 | **16.4** |
| thief (the hero) | — | — | — | `#c2ab83` | 0.638 | 0.693 | 39.9 |

**The white ghost is the BONE, and S38 re-cut it.** The S37 value was `#c4a14a`/`#4d5f96`/`#ffb44e`
and it drew at hue 22.4 with b\* 9.9 — on the board the cohesion re-review measured it at 24.3 deg
against the hero's 27.4, i.e. the bone ghost and the thief read as one pigment family. S38 moved the
mid to a cleaner, more chromatic yellow (the warm LIT side of a bone) and the shadow rung to a
lighter, bluer grey (the cool SHADOW side): drawn hue **22.4 -> 16.4**, b\* **9.9 -> 5.6**, L
**0.626 -> 0.617**, U-facing sclera **7.3 % -> 9.4 %**, and every one of the six ghost pairs still
clears dE00 20 at 12 px AND 40 px (white's own worst pair is pink, 21.27 / 22.32; the family's worst
is still the untouched violet-pink at 20.31 / 21.09). The thief stays strictly the brightest and the
most saturated thing on the board. Nineteen probe renders and the three doors that are CLOSED are
recorded in `output/cast-s38/PROBES.md`.

**The hem rung is not a ghost's to move.** `_rim_shader` lights each body's ember rim with its own hem
colour, so the hem is the S37 one-world device, not a third body colour.

### OPEN DECISION FOR TIM — the "cyan" ghost renders GREEN

`S37_GHOST['cyan']` is named cyan and draws at **hue 155 (green-teal)**; the cohesion reviewer
measured hue 123 on the board. This contract and the pixels disagree, and it is deliberate: a
blue-cyan cannot survive a (1.00, 0.52, 0.22) sun — the light carries almost no blue for the body to
return, which is what "reads sage-grey" measured as in S35 — so S37 fixed the channel by moving the
HUE into green, where the sun still carries 0.52. **Tim decides: rename the channel, or re-hue it and
pay for the blue with a cool key.** (HANDOFF S37 CLOSE §4.3.)

It is not a cosmetic naming question. The green channel is what boxes the white ghost in from above:
at hue >= 50 the cyan-white pair collapses to 18.2 / 16.4 (probes x, y), which is why the S38 bone had
to be bought on the red side of its window instead of as a true khaki bone. Re-hue cyan out of the
green band and `hue > 60` opens for the bone.

### The warden — a second open decision

`S37_WARDEN_BASE` ships at `#503f50` with `w_dark 1.00`, which draws at **L 0.394** — dark bronze, not
obsidian. It is the play gate's arithmetic, not a taste slip: gate 1c measures a RING of the
composited board against the lane, the only Lab axis with room is b\*, and b\* is bought with warm
light on a visible albedo. Obsidian (`#2A2230`, `w_dark 0.05`) draws at L 0.306. Both, at the size the
phone delivers and at 4x, are in `output/cast-s38/warden-obsidian-vs-bronze.png`. If Tim picks
obsidian, 1c has to be re-derived against the RIM or the VISOR rather than against the body mean.
