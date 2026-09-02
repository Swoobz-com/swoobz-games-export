# SWOOBAH MAN · PRODUCT-REACTIVE SPEC

> Written 2026-09-02 per `product-reactive-ui` SKILL step 2 ("From a REFERENCE with zero assets"),
> portrait half governed by `mobile-portrait-ui`. Paths relative to the game folder.
> **Every hex and pixel number below is quoted at `file:line`. Nothing here is an adjective.**
> A presentation contract: it changes no money file (`js/xlmath.js`, `js/xlround.js`).

**The one product is the lava board plate** (`characterpacman/board-plate-XL.png`, 2752x1536,
`js/boardxl.js:34`). It never changes. The seven STATES that re-theme it are each a "product".

| # | State | Engine truth | Reference render |
|---|---|---|---|
| S1 | bet-entry (idle) | `phase.kind === 'bet-entry'` (`boardxl.html:196`) | `output/rope-preview/MOCK-topbet.png` |
| S2 | run-up (meter climbing to 1.00x) | `hud().whole === false` (`boardxl.html:182`) | |
| S3 | game, rope DEAD | `ropeDropped() && !ropeLive` (`boardxl.html:190`) | |
| S4 | game, rope LIVE | `hud().ropeLive` (`boardxl.html:189`) | `output/rope-preview/C5-edge-down-full.png` |
| S5 | Buster closing (world held) | `if (play.hunter) return` (`js/xlplay.js:1249`) | |
| S6 | cash-out settled | banner matches `/CASHED|CAP/` (`boardxl.html:194`) | |
| S7 | bust | `phase.kind === 'settled'`, banner not CASHED | |

---

## 1 · SKELETON (frozen across all seven states)

### 1.1 Desktop, as built in `boardxl.html`

| Zone | Element | Position / size | Source |
|---|---|---|---|
| Header | `header` | flex row, `padding 10px 16px`, `border-bottom 1px solid #211e2a`, `flex 0 0 auto` | `boardxl.html:28-29` |
| Header L | `header b` SWOOBAH MAN | first child, `letter-spacing .16em`, weight 700 | `boardxl.html:30` |
| Header L2 | `.tag` XL BOARD · TIM'S MAP | after wordmark, `#6c6880`, `.1em` | `boardxl.html:31` |
| Header R | `.count` lanes/dots/power | `margin-left:auto`, `#ffd94a`, `.08em` | `boardxl.html:32` |
| Stage | `#stage` | `flex 1 1 auto`, `padding 16px`, centred | `boardxl.html:37-38` |
| Stage | `canvas#screen` | fills the padded box, `border-radius 6px`, backing store `availW * dpr` | `boardxl.html:39`, `:232-235` |
| Footer | `footer` | `padding 8px 16px`, `border-top 1px solid #211e2a` | `boardxl.html:41` |
| Footer r1 | `.hud` | flex row, `gap 18px`, wrap | `boardxl.html:48` |
| Footer r1 | 6 `.cell` in fixed order METER · WORTH · BALANCE · DOTS LEFT · BOARDS · ROPE | label `.k` 10px `.14em` `#6c6880`; value `.v` 15px `.04em` | `boardxl.html:49-51`, `:76-81` |
| Footer r1 | `#banner` | `margin-left:auto`, `min-height 18px`, `.12em` | `boardxl.html:55` |
| Footer r2 | `.bet` | flex row, `gap 8px`, `margin-top 6px` | `boardxl.html:57` |
| Footer r2 | `-` / amount / `+` / PLAY, in that order | buttons `padding 3px 12px` `radius 4`; `.amt min-width 84px` centred | `boardxl.html:58-62`, `:85-88` |

**Frozen means frozen.** No state may reorder the six HUD cells, change a font size, move `#banner`
off `margin-left:auto`, or resize the canvas. The board letterboxes INSIDE the canvas box
(`boardxl.html:229-235`); the box itself is skeleton.

### 1.2 Portrait, per Tim's ruling of 2026-08-30 (HANDOFF SESSION 28 §4)

Tim: *"misschien alle betting panels naar boven verplaatsen waar de meter komt? want anders zitten je
duimen in de weg"*. This inverts the Hacksaw grammar (money strip at the bottom) on purpose: this is a
walking game, the thumb sits on the direction control the whole round, so anything under it is hidden
by a hand exactly when it matters. Photographed as `MOCK-topbet.png` (`_qa-mobile-mock.mjs:72-119`,
Pixel 7 412x915 dsf 2.625, `:193`).

| Band | Contents | Geometry | Source |
|---|---|---|---|
| 0 to 44px | identity strip: wordmark, tag, counts | `header padding 10px 12px` | `_qa-mobile-mock.mjs:32` |
| 44px down | `#mk-top` money + bet block, `pointer-events:auto` | `top:44px`, `padding 10px 14px 18px` | `_qa-mobile-mock.mjs:75-77` |
| in `#mk-top` | BALANCE · METER · WORTH, space-between | label 9px `.12em` `#8b93a7`; value 15px `#ffd166` tabular | `_qa-mobile-mock.mjs:78-81` |
| in `#mk-top` | `-` 44x44 · amount (flex 1, 17px) · `+` 44x44 · PLAY 44 high, `padding 0 22px` | `radius 12px` on all four | `_qa-mobile-mock.mjs:83-90` |
| stage | board FULL BLEED, `canvas width:100vw`, `#stage padding 0` | plate is 1.79:1, phone box 0.45:1 | `_qa-mobile-mock.mjs:29-31` |
| thumb zone | `#mk-pad` ONLY. 210x210, centred, `bottom:40px`; four 70x70 arms `radius 18px` | 70 CSS px clears the 44px floor | `_qa-mobile-mock.mjs:91-97` |
| above pad | `#mk-hint` SWIPE TO TURN, `bottom:262px`, 11px `.1em` | | `_qa-mobile-mock.mjs:98-99` |

**Portrait laws.**
1. Nothing but the direction pad and the swipe surface may occupy the bottom 300px. No money, no
   bet, no PLAY, no legend.
2. The dev keyboard legend (`boardxl.html:89-95`) is HIDDEN on touch. It currently renders across six
   wrapped lines on a device with no keyboard (HANDOFF S28 §4).
3. **The letterbox is never black.** The bands above and below the full-bleed board are painted with
   the plate's own cavern wall art (see §5). Today they are `#08070b` page bed (`boardxl.html:25`)
   and read as dead screen, which is the open defect named in `preview.html` section 1.
4. The camera does not move (Tim, HANDOFF S27 §2.3). Consequence: the movement square is
   3.99 to 5.97 CSS px on a Pixel 7 against a measured cast floor of 8.34 CSS px
   (`output/mapround/CASTFLOOR.txt`). Character art must be designed for that number, not fought.

---

## 2 · SKIN CHANNELS (exactly which pixels may change, per state)

MAY change. Everything else is a defect.

| Channel | Element / file | S1 bet-entry | S2 run-up | S3 rope DEAD | S4 rope LIVE | S5 Buster | S6 cash-out | S7 bust |
|---|---|---|---|---|---|---|---|---|
| player alpha | `PLAYER_IDLE_ALPHA` `js/xlplay.js:179` | 0.55 | 1.00 | 1.00 | 1.00 | 1.00, frozen | 1.00 | 1.00 |
| rope ink | `ROPE_DEAD_LIGHT #8e9ab4` @ `0.42` screen (`js/xlplay.js:289-290`) vs `ROPE_LIVE_FILL #ffd166` tint @ `ROPE_LIVE_IGNITE_ALPHA 0.78` (`js/xlplay.js:209`, `:298`) | absent | absent | dead | live | held on the frozen snapshot | as at settle | as at settle |
| appendix glow | `APPENDIX_GLOW_CORE rgba(255,209,102,0.42)` to `APPENDIX_GLOW_EDGE` (`js/xlplay.js:309`), radius `0.66` cells (`:304`), square `1.15` cells (`:308`) | off | off | off | on | held | on | off |
| sign plate alpha | `SIGN_PLATE_DEAD_ALPHA 0.62` / `SIGN_PLATE_LIVE_ALPHA 1.00` (`js/xlplay.js:347-348`) | absent | absent | 0.62 | 1.00 | held | 1.00 | 0.62 |
| sign word alpha | `SIGN_WORD_DEAD_ALPHA 0.42` (`js/xlplay.js:349`); live pulses `SIGN_BLINK_FLOOR 0.55` to 1.00 over `SIGN_BLINK_MS 1100` (`:350-351`) | absent | absent | 0.42 flat | 0.55 to 1.00 | held (driven by `view.ropeLive` and nothing else) | 1.00 | 0.42 |
| meter colour | `.hud .v.meter #ffd166` / `.hud .v.dead #5a6070`, switched on `h.whole` (`boardxl.html:52`, `:54`, `:182`) | dead | dead | meter | meter | held | meter | dead |
| rope readout | text + class, `boardxl.html:189-191` | NOT DROPPED | NOT DROPPED | DROPPED · DEAD UNTIL 1.000x | LIVE · WALK INTO IT | held | as at settle | as at settle |
| banner colour | `#banner #ff5d5d`, `.good #ffd166` on `/CASHED|CAP/` (`boardxl.html:55-56`, `:194`) | empty | empty | empty | empty | empty | good gold | red |
| bet row state | `.bet button:disabled { opacity: .35 }` (`boardxl.html:60`), enabled only in bet-entry/settled (`boardxl.html:196-201`) | enabled | disabled | disabled | disabled | disabled | enabled | enabled |
| PLAY label | `boardxl.html:198` | PLAY | PLAY | PLAY | PLAY | PLAY | NEW ROUND | NEW ROUND |

MAY NOT change in any state, ever.

| Locked | Value | Why | Source |
|---|---|---|---|
| plate pixels | drawn once, never tinted | a `<canvas>` blit onto this context permanently changes its rasterization and moved ~50 units of the plate's own stone once already (gate `13k`, HANDOFF S27 §3) | `js/boardxl.js:345` |
| pellet gold | `#ffd94a`, power ring `rgba(255,217,74,.55)` | a dot is money and money does not re-theme | `js/boardxl.js:306`, `:311` |
| path lights | `rgba(190,245,255,.95)` to `rgba(90,190,255,0)`, core `rgba(226,250,255,.95)` | permanent and state-blind by design, they keep a corridor readable after its dots are gone | `js/boardxl.js:258-269` |
| geometry | `PLAYER_RADIUS_CELLS 0.70`, `ROPE_RADIUS_CELLS 0.55`, `HUNTER_RADIUS_CELLS 0.78`, `SIGN_W_CELLS 3.30`, `SIGN_OUT_CELLS 2.15` | size is never a state channel: it would become a tell | `js/xlplay.js:176`, `:193`, `:361`, `:337-338` |
| timing | `PLAYER_SPEED_CELLS_PER_S 7.2`, `HUNTER_STEP_MS 62` | not indexed by stake, balance, win size or streak (RG-C5) | `js/xlplay.js:370`, `:385-390` |
| type | face, size and tracking anywhere in the skeleton | see §4 | `js/xlplay.js:332-334` |

---

## 3 · PALETTE SOURCE: the board plate owns the colour

Law 2: every accent on screen must be derivable from the product shown. The product is the lava plate,
so the palette is basalt (structure), ember (value and danger), and one cool family that belongs to
the plate's own path lights.

| Hex | Job | Owned by | Source |
|---|---|---|---|
| `#08070b` | page bed behind everything | chassis | `boardxl.html:25` |
| `#0b0a0e` | letterbox bezel, canvas bed | board | `js/boardxl.js:255`, `boardxl.html:39` |
| `#211e2a` | the two structural rules (header, footer) | chassis | `boardxl.html:29`, `:41` |
| `#16131d` / `#2e2a3a` | button face / button edge | chrome | `boardxl.html:58` |
| `#1b1824` / `#2e2a3a` / `#b9b4c8` | key face / key edge / key glyph | chrome | `boardxl.html:42` |
| `#7a576c` | measured basalt under moonlight, the dead rope's ink at 0.62 to 0.82r (113,90,109 and 117,95,114 measured) | rope | `js/xlplay.js:196-206` |
| `rgba(9,11,16,0.72)` | dead rope body fill | rope | `js/xlplay.js:207` |
| `#8e9ab4` @ 0.42 screen | the cold light on a dead rope. Not an accent | rope | `js/xlplay.js:289-290` |
| `#ffd166` | **the ember gold. Money, live rope, live meter, CASHOUT word, good banner** | rope, sign, HUD | `js/xlplay.js:209`, `:336`; `boardxl.html:52`, `:56`, `:62` |
| `#fffbe8` | live rope core highlight | rope | `js/xlplay.js:210` |
| `rgba(255,209,102,0.42)` | live rope halo AND appendix bloom, the same gold | rope, appendix | `js/xlplay.js:211`, `:309` |
| `#ffd94a` | pellet gold. A dot is money, so it is one rung off `#ffd166` on purpose | board | `js/boardxl.js:306` |
| `#ff5d5d` / `#ffe3e3` | hunter fill / hunter core | hunter | `js/xlplay.js:356-357` |
| `#ff5d5d` | bust banner | HUD | `boardxl.html:55` |
| `#d8d6e0` / `#6c6880` / `#5a6070` | body text / label / dead value | chassis | `boardxl.html:25`, `:50`, `:54` |
| `rgba(190,245,255,.95)` to `rgba(90,190,255,0)` | the path lights. **The only cool family, and it belongs to the plate** | board | `js/boardxl.js:264-266` |

### `#00f0ff` player cyan is RETIRED

Tim, 2026-08-28: *"nee de art moet bij de nieuwe board passen lava board art"* (HANDOFF S27 §2.4),
confirming his 2026-08-17 retirement rather than reversing it. It is still on disk, all known-wrong:

| Leak | Where | Replacement family |
|---|---|---|
| `PLAYER_FILL = '#00f0ff'` (+ `PLAYER_CORE '#eafeff'`) | `js/xlplay.js:173-174` | basalt body, ember rim. See below |
| `.hud .v.volt { color: #00f0ff }` | `boardxl.html:53` | delete the class, no HUD value is volt |
| `.bet button.go { border-color: #00f0ff; color: #00f0ff }` | `boardxl.html:61` | `#ffd166` on `#16131d` |
| `#mk-bet .go { background: #7ef7ff }`, `#mk-play { color: #7ef7ff }` | `_qa-mobile-mock.mjs:89`, `:135` | same |

**The replacement family is basalt + ember, gold `#ffd166`.** A DARK basalt body against bright lava:
`docs/REF-MOTION-AND-ART.md` §A1/A3 measured Tim's Mario Party reference at 2.78:1 with the character
as *the darkest thing in frame on the brightest large surface*, no outline, no grounding shadow. Our
cast against the lava's lit rim measured 1.36:1, and that number IS the "reads as a blob" defect
(HANDOFF S27 §5). Ember is the rim and the eye, never the body.

---

## 4 · THE ONE CHROME MATERIAL: basalt stone with ember seams

The CASHOUT sign is already this material: a stone plaque (`output/rope-preview/sign-plate.png`,
`js/xlplay.js:331`) with a recessed panel whose WORD is a light in it. The stone holds still, the word
blinks (`js/xlplay.js:342-346`). Every other chrome surface is built the same way.

| Surface | Material rule | Reacting fill |
|---|---|---|
| Bet steppers `-` / `+` | basalt face `#16131d`, edge `#2e2a3a`, radius 4 desktop / 12 portrait | glyph `#d8d6e0`; `opacity .35` when the round forbids betting (`boardxl.html:60`) |
| PLAY button | same basalt face, ember seam as its border | border and label `#ffd166`; label swaps to NEW ROUND at settle |
| Direction pad (portrait) | basalt at `rgba(18,16,22,.5)` with a `rgba(255,255,255,.13)` hairline (`_qa-mobile-mock.mjs:93-95`) | glyph `#cfd6e4`; ember seam lights only on press |
| Meter frame / HUD cells | no box. Label `#6c6880` over the footer's `#211e2a` rule, which IS the seam | value `#ffd166` live, `#5a6070` dead |
| Sign plate | the stone object of record | plate alpha 0.62 / 1.00; word alpha 0.42 / pulse |
| Letterbox bands | the cavern wall (see §5) | no reaction. Backdrop, not chrome |

**Type is LOCKED to Geist**, already loaded for the sign (`SIGN_FONT_SRC output/font/geist.woff2`,
family `Geist`, stack `Geist, ui-sans-serif, system-ui, sans-serif`, `js/xlplay.js:332-334`;
`preview.html` ships the same stack). One face, one hierarchy, forever. **Only the FILL reacts per
state**, never the face, the size or the tracking. The `boardxl.html` monospace stack (`:26`) is a dev
artefact, replaced by Geist for every user-facing string, `font-variant-numeric: tabular-nums` on
every money value (`_qa-mobile-mock.mjs:58`, `:81`). Text is never baked into generated art (Tim's
ruling, `js/xlplay.js:314-316`): the engine renders every word.

---

## 5 · STAGE vs BACKDROP

| Layer | What it is | Behaviour |
|---|---|---|
| STAGE (constant) | the board plate, contain-fitted and letterboxed into the canvas box, mapped by a homography over four measured corners: tl `577/2752, 164/1536`, tr `2225/2752, 192/1536`, br `2612/2752, 1431/1536`, bl `149/2752, 1419/1536` (`js/boardxl.js:34`, `:47-50`, `:190`, `:345`) | never moves, never tints, never re-scales per state |
| BACKDROP (reactive zone, portrait) | the cavern wall painted into the plate's own margins, outside the four corners above | this is what the portrait letterbox EXTENDS |

The plate already contains its own backdrop: the corner fractions leave 577px of cavern wall left of
the board and 105px above it, out of 2752x1536. The portrait letterbox is `background-size: cover` on
that same file behind the stage plus an edge vignette, per `mobile-portrait-ui` item 6, so the bands
read as more cavern. Props are the plate's own: lava pools, smoke plumes, the two tunnel mouths, the
ember growths in the corners. No sparkle, confetti or particle filler is ever added.

---

## 6 · SACRED ANCHORS (byte-identical in all seven states)

| Anchor | Element | Rule |
|---|---|---|
| Balance | `#hud-balance` (`boardxl.html:78`); portrait BALANCE cell (`_qa-mobile-mock.mjs:78-81`) | same position, same face, same `#d8d6e0` on desktop / `#ffd166` on portrait, in every state. Never re-themed, never blinks, never celebrates |
| Bet amount | `#bet-amt` `.amt min-width 84px` (`boardxl.html:62`, `:86`) | position and width fixed. Only `opacity .35` on the flanking buttons may move |
| Wordmark | `header b` SWOOBAH MAN (`boardxl.html:68`) plus `.tag` | identical pixels, all states, both orientations |
| RG row | `RTP 96.00%` / `NO CASH VALUE` / provably-fair line | not yet on `boardxl.html`. An anchor by this spec: it lands in the header or identity strip, in the neutral base, never inside a reactive zone |

A player screenshotting any two states must see the same frame around two skins.

---

## 7 · QA CHECKLIST, instantiated

Run on REAL renders per `qa-real-render`. Score YES/NO on at least S1, S4 and S6.

| # | Check | Diff these two states | Look at |
|---|---|---|---|
| 1 | every skeleton element pixel-identical | S1 vs S4 | overlay-diff two captures; only §2 channels may differ. `boardxl.html:66-97` is the DOM under test |
| 2 | every accent traceable to the plate | S4 alone | sample `#ffd166` on rope, sign and meter against §3; a hex not in §3 is an orphan |
| 3 | all chrome in one material | S1 vs S6 | bet steppers + PLAY (`boardxl.html:58-62`) vs the sign plate (`js/xlplay.js:331`). Same basalt, same ember seam |
| 4 | type face and hierarchy identical, fill only | S3 vs S4 | `#hud-meter` and the CASHOUT word. `SIGN_FONT_STACK` (`js/xlplay.js:334`) is the only face |
| 5 | active selection wears the state colour | S2 vs S4 | `.v.meter` vs `.v.dead` (`boardxl.html:52-54`, `:182`); the ROPE cell text at `:189-191` |
| 6 | backdrop reacts, stage constant | S1 vs S4 in portrait | the letterbox bands (§5) vs the plate corners (`js/boardxl.js:47-50`) |
| 7 | neutral base at least half the canvas, no two accents fighting | S4 | gold owns rope + sign + appendix only; red owns the hunter only. They are never both at full alpha (S5 freezes the gold layer) |
| 8 | anchors visually identical | S1 vs S7 | `#hud-balance`, `#bet-amt`, `header b` (§6) |
| 9 | props tell THIS product's story | S4 | the appendix bloom is a lit stone square (`js/xlplay.js:302-309`), not a sparkle. No particle layer exists |
| 10 | Frankenstein test, stranger says "same game" | S1 vs S6 side by side | `MOCK-topbet.png` next to `C5-edge-down-full.png` |

Existing hard gates that must stay green after any change here: `node _qa-xl-play.mjs` (68/68, all 15
controls red, `1b` contrast 2.80:1, `7b` core WCAG 12.6:1, HANDOFF S28 §0) and
`node _qa-xl-round.mjs 190000`. **Portrait CSS must not move a single ink assertion** (HANDOFF S28 §5.4).

---

## 8 · WHAT IS NOT DECIDED

Tim's open calls. Nothing in this spec pre-empts them.

1. **Control shape.** Swipe plus floating pad (recommended, `MOCK-swipepad.png`) vs hold-and-drag
   stick (`MOCK-stick.png`) vs big buttons (`MOCK-bigbuttons.png`). Argued from the mechanic:
   `setWant()` queues a turn and the player walks on by itself until a wall (`js/xlplay.js:1770-1777`),
   so a stick's hold buys nothing. Not picked.
2. **A portrait plate.** Plate 1.79:1 against a 0.45:1 phone, so even full-bleed the board is a ~230px
   band on a 915px screen. The camera does not move; whether a second portrait-composed plate gets
   generated is unruled.
3. **Who the characters are.** Player and Buster have no asset on disk. §3 fixes the VALUES and §2 the
   CHANNELS; the species, and whether the monsters need telling apart, are Tim's (HANDOFF S27 §5).
4. **The Buster pause.** `js/xlplay.js:1249` freezes the player for 1054 to 1466ms. Three shapes
   offered, none chosen. Whichever wins, S5 stays "held": moving during the hold reaches the appendix
   and turns a bust into a cash-out (HANDOFF S28 §3.2).
5. **The rope regeneration** (chunky braid, 3 credits) and the weaker live tint. Diagnosed and priced,
   not spent. If it lands, `ROPE_DEAD_STROKE` (`js/xlplay.js:206`) is re-measured, never re-guessed.
