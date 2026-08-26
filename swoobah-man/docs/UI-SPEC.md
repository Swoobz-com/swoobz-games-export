# SWOOBAH MAN — chassis LAYOUT + MATERIAL spec

> Art-direction of record for `swoobah-man/index.html` + `swoobah-man/styles.css`.
> Derived from the shipped Originals. **AUTOMAT is the primary reference** (Tim:
> "check how we did the vending machine (buttons, colours)").
> Every value below traces to a `file:line` in a shipped Original. Where a value is
> derived rather than quoted, the derivation is written out so it is not a judgement call.
>
> Paths are relative to the export root
> `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\`.
>
> This spec is **vanilla CSS + DOM only**. No React, no JSX, no styled-components.

Sections:
1. What AUTOMAT actually does (quoted values)
2. The system the Originals share (spacing / radius / elevation / type / touch)
3. Rule-of-three verdict for Swoobah Man
4. Token block (drop-in `:root`)
5. Layout spec — desktop, zone by zone
6. Layout spec — `<=900px`
7. Component blocks (drop-in CSS)
8. HTML structure changes
9. RANKED backlog
10. Companion changes outside `styles.css` / `index.html`
11. RG-C5 + anti-slop assertions
12. Verification checklist

---

## 1. What AUTOMAT actually does

### 1.1 Colour tokens

`originals/vending/VendingExperience.tsx:34-56`:

| Token | Value | Line |
|---|---|---|
| `room` | `#07090d` | :35 |
| `plaque` | `#14171d` | :37 |
| `ink` | `rgba(13, 15, 21, 0.95)` | :39 |
| `keyFace` | `#232830` | :40 |
| `card` | `rgba(16, 20, 27, 0.86)` | :41 |
| `cardEdge` | `rgba(122, 134, 152, 0.22)` | :42 |
| `text` | `#e8ecf1` | :43 |
| `dim` | `#9aa3b2` | :44 |
| `dimLift` | `#b7c1d0` | :48 |
| `faint` | `#5c6675` | :46 |
| `cyan` | `#00F0FF` | :50 |
| `cyanDim` | `rgba(0, 240, 255, 0.14)` | :51 |
| `gold` | `#f0b542` | :52 |
| `goldDim` | `rgba(240, 181, 66, 0.14)` | :53 |
| compliance grey | `#828c9c` | :1680, :2017 |

Per-tier key/plaque/frame/label (`TIER_UI`, :142-172) — the `easy` set, which is the
one Swoobah Man should adopt because it is the neutral-with-gold-frame variant:

```
plaqueTop    #1b1f24     :149
plaqueBottom #11151b     :150
keyTop       #293039     :151
keyBottom    #1d222a     :152
frame        rgba(240, 181, 66, 0.13)   :153
label        rgba(240, 181, 66, 0.8)    :154
```

**Cyan is on a job map.** `originals/vending/AUTOMAT-DOODLE-SKIN-SPEC.md:41-57` names
every cyan instance: (1) marquee wordmark, (2) glass interior top-light, (3) selected
chip border+tint, (4) the VEND CTA border + dim fill. "Anything else cyan → demote to
neutral. Rule: cyan never surface-contacts gold or porcelain." (`:52-53`).

**`#00F0FF` is not negotiable.** `AUTOMAT-DOODLE-SKIN-SPEC.md:33` migrated
`#35e0ff -> #00F0FF` with the note "registry volt — pulse/vault/oo_fisher already ship
on it; AUTOMAT was the outlier".

**Gold is `#f0b542`, not the registry `#FFC83D`.** `AUTOMAT-DOODLE-SKIN-SPEC.md:38-39`:
"Gold family `#f0b542` UNCHANGED (shared token with assay/Abyss)". Same value at
`originals/assay/AssayExperience.tsx:100`. Use `#f0b542`.

**The rejected value.** `AUTOMAT-DOODLE-SKIN-SPEC.md:39-40`: "the proposed `#00B00E`
green CTA text was REJECTED (brand-preview-only value, nowhere in shipped Originals)".
Do not introduce it.

### 1.2 The card / plaque

`VendingExperience.tsx:230-297` — `Card`. Anatomy, in paint order:

```
background:  linear-gradient(180deg, rgba(17,21,27,0.72) 0%, rgba(10,13,17,0.82) 100%),   :239
             var(--tier-panel) center / cover no-repeat,                                   :240
             linear-gradient(180deg, #191d25 0%, #10141a 100%)                             :241
border:      2px solid rgba(13,15,21,0.95)          :243   <- 2px COAL, not a light hairline
borderRadius:12                                      :244
padding:     16px 16px 14px                          :245
boxShadow:   inset 0 1px 0 rgba(255,255,255,0.10),
             inset 0 -1px 0 rgba(0,0,0,0.4),
             0 8px 18px rgba(0,0,0,0.4)              :246-247
```

Plus three sub-elements:

- **Accent seam** `:252-265` — `position:absolute; top:0; left:14; right:14; height:2;
  border-radius:1; background: var(--tier-led); opacity:0.45`.
- **Inner double-line frame** `:268-277` — `position:absolute; inset:4; border-radius:8;
  border:1px solid rgba(240,181,66,0.13); pointer-events:none`.
- **Two plaque rivets** `:279-294` — `top:8`, one at `left:8` and one at `right:8`,
  `4x4`, `border-radius:2`, `background:#0a0c10`,
  `box-shadow: inset 0 1px 1px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.14)`.

**The single most characteristic AUTOMAT move is the 2px near-black border.** Every
panel is *outlined in coal ink*, not edged in a lighter hairline. It comes from the
doodle-cabinet structure-ink law: `AUTOMAT-DOODLE-SKIN-SPEC.md:89-92` — "Double-stroke:
3.5px coal under-stroke on BODY/GLASS/TRAY paths ... 2px coal under-strokes on packs +
header base ... Separation from doodles = weight + precision (structure unwobbled),
same ink."

### 1.3 The card label

`VendingExperience.tsx:300-317` — `Label`:

```
fontFamily:    Geist Mono
fontSize:      11
fontWeight:    600
letterSpacing: 0.14em
color:         var(--tier-label, rgba(240, 181, 66, 0.78))
marginBottom:  10
paddingBottom: 6
borderBottom:  1px solid rgba(255,255,255,0.07)
```

It is a **gold placard with a rule under it**, not a grey micro-caption.

### 1.4 The three button tiers

**Base — `btnBase`, `VendingExperience.tsx:319-331`:**

```
fontFamily:  Geist Mono
fontWeight:  600
border:      1.5px solid rgba(13,15,21,0.95)      <- coal border again
borderRadius:9
background:  linear-gradient(180deg, #282d37 0%, #1d2129 100%)
boxShadow:   inset 0 1px 0 rgba(255,255,255,0.10), inset 0 -2px 3px rgba(0,0,0,0.4)
color:       #cfd5df
minHeight:   44
minWidth:    44
touchAction: manipulation
```

**Tier A — KEY (raised, holds a value).** `btnBase` verbatim. Shipped on the two
`<select>` dropdowns (`selectStyle`, `:69-87` — same gradient, same coal 1.5px border,
same radius 9, same bevel, `minHeight:44`, `colorScheme:'dark'`) and on the *dead* CTA.

**Tier B — CHIP (flat, selectable).** `SmallBtn`, `:333-369`. Spreads `btnBase` then
overrides:

```
fontSize:  13
padding:   0 12px
border-color: active ? #00F0FF : rgba(122,134,152,0.22)      :360
background:   active ? rgba(0,240,255,0.14) : rgba(255,255,255,0.04)   :361
color:        active ? #00F0FF : #e8ecf1                     :362
opacity:      disabled ? 0.4 : 1                             :363
```

Note it keeps `btnBase`'s bevel `boxShadow` and its `1.5px` border width — only the
border *colour* and the fill change. `aria-pressed={active}` `:354`.

**Tier C — CTA.** `VendingExperience.tsx:1748-1764`. This is the value Tim is pointing
at:

```
live:  borderColor #00F0FF
       background  linear-gradient(180deg, rgba(0,240,255,0.18), rgba(0,240,255,0.07))
       boxShadow   0 0 18px rgba(0,240,255,0.22), inset 0 1px 0 rgba(255,255,255,0.14)
       color       #00F0FF
dead:  borderColor rgba(13,15,21,0.95)
       background  #232830
       boxShadow   btnBase's own bevel
       color       #5c6675
both:  fontSize 16, fontWeight 800, letterSpacing 0.1em, padding '16px 0'
```

**AUTOMAT's primary CTA is NOT a solid accent slab.** It is a *dim wash + accent border
+ accent text + a soft halo* on the same key body. And it is **not inside a card** —
`:1733-1735` "The one button, right under the machine choice (Tim)"; it is a bare
full-width `<button>` sitting directly in the `vend-controls` flex column between two
`Card`s.

### 1.5 Value chips / history pills

`PackChip`, `:385-401`: mono 13/700, `padding:'9px 0'`, `width:62`, `borderRadius:9`,
border `#f0b542` when gold else `rgba(122,134,152,0.22)`, background
`rgba(240,181,66,0.14)` when gold else `rgba(255,255,255,0.04)`, glow
`0 0 14px rgba(240,181,66,0.14)` only when gold.

History pills, `:1916-1930`: mono 12/600, `padding:'5px 9px'`, `borderRadius:8`,
border gold-or-`cardEdge`, colour `gold : text : faint`. **A losing round is `faint`
neutral, never red** — `:9-11` "No red needed (a dud pays 0; it is not 'danger', just
an empty wrap)".

### 1.6 Settled receipt

`:951-963` — the same `Card` plus `border:'1px solid rgba(13,15,21,0.9)'`,
`boxShadow:'inset 0 1px 0 rgba(255,255,255,0.09), inset 0 -1px 0 rgba(0,0,0,0.45), 0 18px 40px rgba(0,0,0,0.5)'`,
`width:'min(430px, 92%)'`, four rivets at `7/8` (`:965-984`), overlay
`radial-gradient(72% 62% at 50% 46%, rgba(4,6,9,0.72) 0%, rgba(4,6,9,0.42) 62%, rgba(4,6,9,0.08) 100%)`
+ `backdrop-filter: blur(3px)`, `borderRadius:18` (`:943-948`).
Payout hero: mono 800 **40px**, gold **only when `payout >= wager`** (`:1002-1004`,
"RG-C2: a partial-loss return must not wear win styling").
`COLLECT` button: `btnBase` + `borderColor cyan, background cyanDim, color cyan` (`:1053-1055`).

### 1.7 Room / page background

`:1248-1253`, four layers, back to front bottom-of-list-first:

```
radial-gradient(120% 95% at 50% 45%, rgba(0,0,0,0) 58%, rgba(4,5,8,0.55) 100%)      /* outer ink vignette */
radial-gradient(460px 260px at 50% 8%,  <spillTop>    0%, rgba(0,0,0,0) 70%)        /* header-height spill */
radial-gradient(760px 240px at 50% 86%, <spillBottom> 0%, rgba(0,0,0,0) 62%)        /* floor-contact pool  */
radial-gradient(1100px 760px at 50% 46%, #0d1119 0%, #07090d 58%, #050609 100%)     /* base room           */
```

`spillTop` / `spillBottom` alphas are `0.05` / `0.08` (`:117-118`, `:125-126`).
Root padding `28px 16px 40px` (`:1258`).
`AUTOMAT-DOODLE-SKIN-SPEC.md:108-111` states the rule: the room glow follows the
machine's own light, it is **static, never phase-synced to the canvas**.

### 1.8 Focus ring

`:1401-1407`:

```
button:focus-visible, select:focus-visible, [role="button"]:focus-visible, a:focus-visible {
  outline: 2px solid #e8ecf1;
  outline-offset: 2px;
}
```

Deliberately **neutral, not cyan** — "a light neutral outline that clears >=3:1 on all
three (dark) tier backgrounds, so a future CSS reset can never silently strip the
fragile browser-default ring".

### 1.9 Shell + responsive

`:1308-1352`:

```
.vend-shell { display:grid; grid-template-columns: minmax(0,560px) 320px; gap:24px; align-items:start; }

@media (max-width: 940px) and (orientation: portrait) {
  .vend-shell { grid-template-columns: minmax(0,1fr); max-width: 560px; }
}
@media (max-width: 940px) and (orientation: landscape) {
  .vend-root  { padding: 6px 12px 10px !important; }
  .vend-shell { grid-template-columns: minmax(0,210px) minmax(0,300px); gap:14px; align-items:start; }
  .vend-controls { gap: 6px !important; }
  .vend-card     { padding: 8px 13px 7px !important; }
  .vend-id-sub, .vend-machine-caption { display: none !important; }
  .vend-cta { padding-top:12px !important; padding-bottom:12px !important; }
}
```

The landscape branch exists for a reason worth quoting, because Swoobah Man has the
identical hazard — `:1309-1311`: "Width-only would also catch landscape phones and hand
them the stack — where the first paint is machine-glass only (mobile-QA CRITICAL)."
And `:1320-1327`: no transform-scale, because "a down-scale shrank every touch target
below the 44px floor ... Instead we COMPACT the real layout".

Control column is a plain flex column: `display:flex; flexDirection:column; gap:12`
(`:1626`).

### 1.10 The help overlay

AUTOMAT has **no wall of legend text on the page**. All of it sits behind one `?` key
in the identity plaque (`:1640-1655`, `btnBase` + `borderRadius:22`, `fontSize:16`,
`color: dim`) opening a fixed overlay (`:1941-1960`):

```
position:fixed; inset:0; z-index:30; display:flex; align-items:center; justify-content:center;
background: rgba(3,5,8,0.7); backdrop-filter: blur(4px); padding:16px;
inner: width min(480px, 100%), a Card with maxHeight '86dvh', overflowY auto
prose: fontSize 13, color dim, lineHeight 1.65   (:1972)
sub-heads: color text, fontWeight 600, marginBottom 4   (:1973)
footer line: mono 11, #828c9c, centered   (:2017)
```

---

## 2. The system the Originals share

### 2.1 Spacing scale

`originals/vault/VaultExperience.tsx:324-327` states it outright: **"Spacing scale
(8 / 12 / 16 / 24)."** Observed jobs:

| px | Job | Precedent |
|---|---|---|
| 6 | chip-row gap only | vending `:1693`, `:1914`; BetConsole `chipRow` `:553` |
| 8 | intra-card element gap, button-row gap | vending `:1791`, `:1805`, `:1853`; vault `gutterCard.gap` `:7742`; BetConsole `wagerBlock` `:489` |
| 10 | control-column card gap (vault variant) | vault `CONTROL_COL_CARD_GAP` `:338` |
| 12 | control-column card gap (AUTOMAT), grid row-gap | vending `:1626`; vault `GRID_GAP` `:328`; BetConsole `panel.gap` `:409` |
| 14 | card BOTTOM padding | vending `:245`; vault `gutterCard` `:7739` |
| 16 | card SIDE padding | vending `:245`; vault `:7739` |
| 24 | board <-> control-column gutter | vending `:1308`; vault `GRID_GUTTER` `:339`; assay `RAIL_GAP_PX` `:334` |
| 32 | divider inset inside one wide instrument band | BetConsole `columnsRow.gap` `:442` |

### 2.2 Radius scale

| px | Job | Precedent |
|---|---|---|
| 2 | rivet | vending `:287` |
| 8 | inner double-line frame, history pill, small chip, stepper | vending `:273`, `:1923`; BetConsole `:519`, `:568`; vault `commitButton` `:6274` |
| 9 | key / chip button, select | vending `:323`, `:396`, `:79` |
| 10 | recessed window (wager, TO WIN, options drawer), commit | BetConsole `:499`, `:605`, `:618`, `:721` |
| 12 | card / plate / bottom-bar top corners | vending `:244`; vault `VAULT_PLATE_RADIUS` `:221`, `actionBar` `:6363`; assay `:1292` |
| 16 | the board card itself | assay `:1177` |
| 18 | settled overlay | vending `:947` |
| 999 | pill, gauge bezel | BetConsole `optionsPill` `:657`; assay `TallyDial` `:2624` |

### 2.3 Elevation law

**Light comes from directly above.** Every raised surface carries a white inset on its
TOP edge and a black inset on its BOTTOM edge; every recessed surface inverts it.

| Recipe | Value | Precedent |
|---|---|---|
| RAISED card | `inset 0 1px 0 rgba(255,255,255,0.10), inset 0 -1px 0 rgba(0,0,0,0.4), 0 8px 18px rgba(0,0,0,0.4)` | vending `:246-247` |
| RAISED plate (tighter) | `inset 0 1px 0 <hl>, inset 0 -1px 0 rgba(0,0,0,0.32), 0 3px 8px rgba(0,0,0,0.30)` | vault `VAULT_PLATE_SHADOW` `:222-223` |
| RAISED key | `inset 0 1px 0 rgba(255,255,255,0.10), inset 0 -2px 3px rgba(0,0,0,0.4)` | vending `:325` |
| RECESSED window (shallow) | `inset 0 2px 6px rgba(0,0,0,0.45)` | BetConsole `wagerWindow` `:500` |
| RECESSED instrument (deep) | `inset 0 3px 8px rgba(0,0,0,0.7), inset 0 0 0 1px rgba(240,181,66,0.06), inset 0 1px 0 rgba(255,255,255,0.04)` | assay `GAUGE_WINDOW` `:159-164` |
| DOMINANT (settled receipt) | `inset 0 1px 0 rgba(255,255,255,0.09), inset 0 -1px 0 rgba(0,0,0,0.45), 0 18px 40px rgba(0,0,0,0.5)` | vending `:961-962` |
| BOTTOM BAR | `0 -16px 24px rgba(0,0,0,0.30), inset 0 1px 0 rgba(255,197,61,0.10)` | vault `actionBar` `:6364` |

Assay names the two materials explicitly (`AssayExperience.tsx:139-142`): **PLATE** =
"the dark plaque surface skinning the header console bar"; **GAUGE_WINDOW** = "a
recessed instrument readout (deep inset shadow + a faint gold hairline)".

```
PLATE_CONSOLE:  linear-gradient(100deg, INK, STONE_DEEP 55%, INK)     assay :146-148
GAUGE_WINDOW:   linear-gradient(180deg, INK 0%, STONE_DEEP 100%)
                + 1px solid BRASS_DARK
                + the deep recess shadow above                        assay :159-164
```

### 2.4 Typography

Two families only. `VendingExperience.tsx:54-55`: `mono: '"Geist Mono", ui-monospace,
monospace'`, `sans: '"Geist", system-ui, sans-serif'`. The root sets **sans**
(`:1255 fontFamily: T.sans`); mono is applied per element.

| Role | Spec | Precedent |
|---|---|---|
| card label / eyebrow | mono 11 / 600 / `0.14em` / gold-0.78 + bottom rule | vending `:304-311` |
| sub-label inside a card | mono 9 / 700 / `0.24em` / label colour | BetConsole `sectionLabel` `:487` |
| micro eyebrow (`SWOOBZ ORIGINALS`) | mono 10 / `0.22em` / faint | vending `:1630` |
| game wordmark | **sans** 800 / 22 / `0.06em` | vending `:1633` |
| topbar tape | mono 12 / 700 / `0.14em` / uppercase | vault `:7922-7928` |
| statusbar tape | mono 11 / `0.14em` | vault `:8081-8083` |
| money hero | mono 800 / 40 (44 in a wide card, 30 narrow) | vending `:999-1000`; assay `:1356-1357` |
| companion multiplier | mono 18 (15 narrow) | assay `:1366` |
| wager value | mono 26 / 800 / tabular | BetConsole `:544-551` |
| chip / key label | mono 13 / 600 | vending `:357` |
| history pill | mono 12 / 600 | vending `:1919-1921` |
| body prose | sans 13 / line-height 1.65 | vending `:1972` |
| compliance line | mono 9.5-11 / `#828c9c` / centered | vending `:1679-1683`, `:2017` |

All numerals get `font-variant-numeric: tabular-nums` (BetConsole `:551`, `:610`, `:635`).

### 2.5 Touch + a11y floors

- **44px minimum on every interactive element.** vending `btnBase` `:328-329`;
  BetConsole `chip` `:562`, `stepBtnHit` `:531-532`, `commit` `:715`, `optionsPill`
  `:654`, `cancel` `:696`. BetConsole `:502-511` documents why: a 34x34 stepper failed
  WCAG 2.5.5, and the fix was to grow the *hit area*, not the swatch.
- **`touch-action: manipulation` on every control** and on the panel itself
  (BetConsole `:412-418` explains the intersection rule).
- **Any label `<=13px` uses `dimLift #b7c1d0`.** vending `:45-48`: "`T.dim` measures
  4.38-4.63:1 there (straddles AA 4.5) and `T.faint` fails outright — use `dimLift` for
  any `<=13px` label that must stay readable (a11y QA 2026-07-22)."
- Focus ring is neutral `#e8ecf1`, never the accent (vending `:1401-1407`).

### 2.6 The BetConsole contract

`originals/_shared/BetConsole/BetConsole.tsx:12-18` — four clauses, all binding:

1. One big, unmissable wager amount + quick-pick chips.
2. **A live "TO WIN" line — you see what you're playing for BEFORE you commit.**
3. Game-specific choices in one obvious place; advanced controls behind one drawer.
4. **ONE dominant commit button — the only full-accent element on the panel.**

And `:19-21`: "Opaque, not glass — it has authority over the scene, it doesn't bleed it."

Material values:

```
wagerWindow  padding '9px 12px', background rgba(0,0,0,0.30),
             border 1px rgba(255,255,255,0.06), radius 10,
             boxShadow inset 0 2px 6px rgba(0,0,0,0.45)          :491-501
wagerValue   mono 26/800, tabular-nums, flex:1, centered          :544-552
toWin        padding '9px 12px', radius 10, background rgba(0,0,0,0.22),
             border 1px rgba(255,255,255,0.05)                    :600-608
toWinLabel   mono 9/700/0.2em, textDim                            :609
toWinValue   mono 15/800, money, tabular-nums                     :610
toWinSub     marginLeft auto, mono 11, textMuted                  :611
```

### 2.7 Vault's grid chassis

`VaultExperience.tsx:304-323` + `:7895-7909`:

```
GRID_TOPBAR_H  56       :318
GRID_HUD_H     64       :322   (held identical across phases so board-Y never shifts)
GRID_STATUS_H  40       :323
GRID_CTRL_WIDTH 320     :317
GRID_GAP       12       :328
GRID_GUTTER    24       :339

desktopGrid:
  gridTemplateColumns: `1fr 320px`
  gridTemplateRows:    `56px 64px auto 40px`
  gridTemplateAreas:   '"topbar topbar" "hud control" "board control" "status status"'
  columnGap: 24; rowGap: 12
```

Topbar `borderBottom: 1px solid rgba(255,255,255,0.06)` (`:7920`, `T.borderSubtle`
`:103`); statusbar `borderTop` the same (`:8078`). Neither has a card background,
a radius, or a shadow. Topbar carries `NAME roundId · phase` left, session meta centre,
`BALANCE · value` right (`:3983-3991`). Statusbar carries one status line left and the
history strip right (`:4021-4023`).

Control column: `display:flex; flexDirection:column; gap:10; width:320;
alignSelf:'start'` (`:8058-8069`). `alignSelf:'start'` is load-bearing — `:7769-7781`
records the rejected alternative: stretching cards to fill leftover height is "the same
'spread it apart and call it filled' anti-pattern Tim rejected".

### 2.8 Assay's TallyDial (the gauge instrument of record)

`AssayExperience.tsx:2611-2709`:

```
BRASS_HI #c99b45   BRASS_MD #8a6a26   BRASS_LO #3a2e18          :2611-2613
bezel:  width/height per size (lg 168x91, sm 96x48)              :2596
        border-radius 999, overflow hidden
        background radial-gradient(circle at 50% 40%, #c99b45 0%, #8a6a26 55%, #3a2e18 100%)
        box-shadow inset 0 2px 3px rgba(0,0,0,0.5),
                   inset 0 -1px 0 rgba(245,217,138,0.15),
                   0 0 10px rgba(240,181,66,0.22)                :2619-2628
face:   absolute inset 3, border-radius 999,
        background linear-gradient(180deg, STONE_DEEP, INK),
        box-shadow inset 0 2px 5px rgba(0,0,0,0.6)               :2633-2641
ring:   circle r=48, stroke FRAME_HAIRLINE, strokeWidth 1.5      :2646
track:  arc, stroke BRASS_LO, strokeWidth 5, round caps          :2647
fill:   same arc, CYAN gradient, strokeWidth 5, pathLength 100,
        strokeDasharray `${frac*100} 100`,
        transition stroke-dasharray 320ms cubic-bezier(.3,.7,.3,1)  :2648-2662
ticks:  lit -> GOLD @0.95 sw2 ; unlit -> BRASS_HI @0.72 sw1.4
        unlit gets filter drop-shadow(0 0 1.5px rgba(199,154,92,0.4))  :2671-2690
needle: GOLD, strokeWidth 2.4, transform-origin centre,
        transition transform 320ms cubic-bezier(.34,1.4,.4,1)    :2691-2708
pivot:  circle r=4 fill GOLD stroke BRASS_LO strokeWidth 1       :2709
```

The colour split is a rule, not a choice — `:2607-2609`: "brass bezel/track, a CYAN
progress arc (the line's progress = player), a GOLD needle (value), gold tick marks."
And `:80-81`: "Cyan + gold stay spatially separated."

---

## 3. Rule-of-three verdict for Swoobah Man

You asked me to say if the assignment is wrong. **It is half wrong, and the wrong half
is the load-bearing one.**

**Correct:** cyan = the player, amber/gold = money, rose = danger. That is exactly
assay's triad (`AssayExperience.tsx:73-93`: gold = VALUE, `PLAYER` cyan = the player,
`BLOOD` = danger) and AUTOMAT's pair-plus-neutral (`VendingExperience.tsx:9-11`).

**Wrong:** *violet = the maze/world*, applied as a chassis hue.

In every shipped Original the **world is the neutral bed, never an accent**. Assay's
world is `#03090f / #081b28 / #103042` — desaturated deep-water (`AssayExperience.tsx:85-87`).
Vault's is `#1B2330 -> #090F18` (`:219`). AUTOMAT's is `#191d25 -> #10141a` (`:241`) on a
`#07090d` room (`:35`). Swoobah Man instead makes violet a fourth saturated accent AND
the bed: `--maze #5b2bd9`, `--lift #141a33`, `--deep #0b0e1c`, `--edge #2a3157`,
`--edge-lit #3d4675`, `--bone #e4e8ff` are all violet-cast (`styles.css:16-34`), and the
CRT halo is violet-led (`styles.css:138`). Result: the cabinet and the game are the same
hue, so the CRT stops reading as a lit screen in a dark room and starts reading as a
slightly brighter patch of the page.

**The fix is a scoping rule, not a re-hue. Do not change what violet MEANS. Change where
it is allowed to exist:**

> **Violet is LIGHT, never a surface.** It exists inside the CRT (the maze walls) and as
> the light that screen throws onto the cabinet and the floor. It never fills a panel,
> a border, a chip, or a text colour in the DOM chassis.

That gives violet exactly one chassis job — the screen bloom + floor-contact pool — and
it is the honest lighting model, the same one AUTOMAT uses for its cyan neon
(`AUTOMAT-DOODLE-SKIN-SPEC.md:108-111`: floor-contact pool
`radial-gradient(ellipse at 50% 88%, rgba(0,240,255,0.10), transparent 40%)` because the
machine's sign is cyan). Swoobah Man's machine glows violet, so the pool is violet.

**Two further corrections inside the correct half:**

1. **The hexes are near-misses of shipped tokens.** `--player #3df0ff` -> `#00F0FF`
   (`AUTOMAT-DOODLE-SKIN-SPEC.md:33` explicitly retired the `#35e0ff`-family value as
   "the outlier"). `--value #ffc24d` -> `#f0b542` (`:38-39`, `AssayExperience.tsx:100`).
   `--danger #ff5470` -> `#e5484d` (`VendingExperience.tsx:132`, `:1067`).
2. **Cyan and gold currently surface-contact.** `styles.css:177-187` puts a 34px cyan
   multiplier and a 19px amber cash value on one baseline row, and `index.html:36-40`
   runs a single arc gradient cyan -> amber -> rose. Both break
   `AUTOMAT-DOODLE-SKIN-SPEC.md:53` ("cyan never surface-contacts gold") and
   `AssayExperience.tsx:80-81`. The arc gradient is additionally an **RG-C5 hazard**: the
   arc's colour changes with the size of the win. Fixed in §7.4 and §7.6.

**Cyan job map for Swoobah Man (exactly four, mirroring `AUTOMAT-DOODLE-SKIN-SPEC.md:41-52`):**

1. The marquee wordmark accent (`SWOOBAH·MAN`, the `<span>`).
2. The HAUL gauge progress arc.
3. Selected chip border + tint (wager presets, volatility profiles).
4. The CTA border + dim fill + halo.

Anything else cyan gets demoted to neutral. In particular **delete the cyan component
of the `#screen` box-shadow** (`styles.css:139`) — that would be a fifth.

**Gold job map (value only):** the money hero, MAX WIN, the balance, lit gauge pips, the
gauge needle + bezel, the mote, won-history pills, the card label placard colour, the
`0.06` gold hairline inside every recess. Gold never lands on an interactive border.

**Rose job map (danger only):** the settled-loss delta and the Buster paragraph in the help
overlay. **Not** the history strip — AUTOMAT `:1925` colours a past loss `faint`, and
`:9-11` argues why.

---

## 4. Token block — drop-in replacement for `styles.css:13-41`

```css
:root {
  /* ── bed. Registry ink/coal/slate (SWOOBZ-DESIGN-SYSTEM.md §2), which is what
        AUTOMAT's #07090d room and vault's #03070d canvas both sit in. ───────── */
  --ink:   #07080C;                          /* deepest floor                      */
  --coal:  #0D0F15;                          /* raised background                  */
  --slate: #161A23;                          /* surface / gauge track              */

  /* ── structure ink. AUTOMAT's ONE outline ink, VendingExperience.tsx:39 ────── */
  --ink-line: rgba(13, 15, 21, 0.95);

  /* ── plate. VaultExperience.tsx:219 (VAULT_PLATE_FILL) ────────────────────── */
  --plate-top:    #1B2330;
  --plate-bottom: #090F18;
  --card: linear-gradient(180deg, rgba(17,21,27,0.72) 0%, rgba(10,13,17,0.82) 100%),
          linear-gradient(180deg, #1B2330 0%, #090F18 100%);

  /* ── console plate. AssayExperience.tsx:146-148 (PLATE_CONSOLE) ───────────── */
  --plate: linear-gradient(100deg, #07080C, #161A23 55%, #07080C);

  /* ── key face. VendingExperience.tsx:151-152 (TIER_UI.easy), :40 ──────────── */
  --key-top:    #293039;
  --key-bottom: #1D222A;
  --key-face:   #232830;

  /* ── hairlines ────────────────────────────────────────────────────────────── */
  --hairline:   rgba(255, 255, 255, 0.07);   /* VendingExperience.tsx:311        */
  --rule:       rgba(255, 255, 255, 0.06);   /* vault T.borderSubtle :103        */
  --edge-soft:  rgba(122, 134, 152, 0.22);   /* VendingExperience.tsx:42         */
  --edge-frame: rgba(240, 181, 66, 0.13);    /* VendingExperience.tsx:153        */

  /* ── text. VendingExperience.tsx:43-49, :1680 ─────────────────────────────── */
  --text:       #e8ecf1;
  --muted:      #9aa3b2;
  --muted-lift: #b7c1d0;                     /* MANDATORY for any <=13px label   */
  --faint:      #5c6675;
  --compliance: #828c9c;

  /* ── rule of three ────────────────────────────────────────────────────────── */
  --player:      #00F0FF;                    /* volt. AUTOMAT-DOODLE-SKIN-SPEC.md:33 */
  --player-dim:  rgba(0, 240, 255, 0.14);    /* VendingExperience.tsx:51         */
  --player-wash: linear-gradient(180deg, rgba(0,240,255,0.18), rgba(0,240,255,0.07)); /* :1751 */
  --player-halo: 0 0 18px rgba(0, 240, 255, 0.22);                                    /* :1752 */
  --value:       #f0b542;                    /* VendingExperience.tsx:52, assay:100 */
  --value-dim:   rgba(240, 181, 66, 0.14);   /* VendingExperience.tsx:53         */
  --value-hi:    #f5d98a;                    /* AssayExperience.tsx:101          */
  --value-lo:    #8a6a26;                    /* AssayExperience.tsx:102          */
  --danger:      #e5484d;                    /* VendingExperience.tsx:132, :1067 */
  /* NB — the one place AUTOMAT and Abyss disagree. AUTOMAT's red is #e5484d
     (:132 hard-tier LED, :1067 verify-fail); assay's BLOOD is #ff5d5d (:93);
     vault's is #FF4D4D (:119). AUTOMAT wins here because Tim named it AND
     because in this chassis rose lands only on the settled-loss delta and one
     help-overlay word — both large, both on dark plate, so the calmer rung is
     right. If a prior swoobah pass already set `#ff5d5d` because the 8px
     pixel-font CANVAS banner shares the token, keep #ff5d5d in `js/game.js`
     PAL.danger and let the chassis run #e5484d: unlike gold (§10 C2), the
     danger hue is NOT required to be byte-identical across canvas and chassis
     (AssayExperience.tsx:79-81 binds only the gold family). Do not split gold. */

  /* ── brass, for the gauge bezel only. AssayExperience.tsx:2611-2613 ───────── */
  --brass-hi: #c99b45;
  --brass-md: #8a6a26;
  --brass-lo: #3a2e18;

  /* ── the world. LIGHT ONLY — never a fill, a border or a text colour. ─────── */
  --maze: #5B2BD9;                           /* == game.js:34 PAL.wall           */

  /* ── type ─────────────────────────────────────────────────────────────────── */
  --mono: "Geist Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
  --body: "Geist", system-ui, -apple-system, sans-serif;

  /* ── radius scale (§2.2) ──────────────────────────────────────────────────── */
  --r-rivet: 2px;
  --r-inner: 8px;
  --r-key:   9px;
  --r-win:   10px;
  --r:       12px;

  /* ── elevation recipes (§2.3) ─────────────────────────────────────────────── */
  --el-card:  inset 0 1px 0 rgba(255,255,255,0.10),
              inset 0 -1px 0 rgba(0,0,0,0.4),
              0 8px 18px rgba(0,0,0,0.4);                 /* VendingExperience.tsx:246-247 */
  --el-key:   inset 0 1px 0 rgba(255,255,255,0.10),
              inset 0 -2px 3px rgba(0,0,0,0.4);           /* VendingExperience.tsx:325     */
  --el-press: inset 0 -1px 0 rgba(255,255,255,0.06),
              inset 0 2px 4px rgba(0,0,0,0.5);            /* = --el-key inverted           */
  --el-win:   inset 0 2px 6px rgba(0,0,0,0.45);           /* BetConsole.tsx:500            */
  --el-gauge: inset 0 3px 8px rgba(0,0,0,0.7),
              inset 0 0 0 1px rgba(240,181,66,0.06),
              inset 0 1px 0 rgba(255,255,255,0.04);       /* AssayExperience.tsx:162-163   */
  --el-dock:  0 -16px 24px rgba(0,0,0,0.30),
              inset 0 1px 0 rgba(255,197,61,0.10);        /* VaultExperience.tsx:6364      */

  /* ── recessed instrument surfaces ─────────────────────────────────────────── */
  --gauge-window: linear-gradient(180deg, #07080C 0%, #0D0F15 100%); /* assay :160 re-hued to our bed */

  /* ── layout constants ─────────────────────────────────────────────────────── */
  --col-w:  320px;                           /* VendingExperience.tsx:1308, vault :317 */
  --gutter: 24px;                            /* VendingExperience.tsx:1308, vault :339 */
  --stage-w: 560px;                          /* VendingExperience.tsx:1308             */
  --shell-w: 904px;                          /* 560 + 24 + 320                          */
}
```

`--el-press` is the only derived recipe on the page: it is `--el-key` with the two
insets swapped and softened (`0 1px 0 white .10` -> `0 -1px 0 white .06`;
`0 -2px 3px black .4` -> `0 2px 4px black .5`), i.e. the same light source with the key
pushed below the plate line. AUTOMAT ships no `:active` state, so this is stated
explicitly rather than left to you.

---

## 5. Layout spec — desktop (`>900px`)

### 5.1 Stacking order (back to front)

| z | Layer | Notes |
|---|---|---|
| 0 | `body` background (4 radial layers, §7.1) | static, never phase-synced (`AUTOMAT-DOODLE-SKIN-SPEC.md:108-111`) |
| 1 | `.topbar`, `.shell`, `.legend` | no z-index needed; document flow |
| 2 | `.card`, `#stage` | `position: relative` for the rivets/frame pseudo-elements |
| 3 | `.card::before` (inner frame), `.card::after` (rivets) | `pointer-events: none` |
| 4 | `.crt::before` / `.crt::after` (glass highlight + wedge) | `pointer-events: none` — must not eat swipe input |
| 30 | `.help` overlay | `VendingExperience.tsx:1949` |
| 40 | `.mote` | already correct at `styles.css:305` |

### 5.2 Vertical zones

```
28px          body padding-top                       VendingExperience.tsx:1258
56px   ZONE 1 .topbar    (hairline bottom, no card)  VaultExperience.tsx:318, :7920
12px          gap                                    VaultExperience.tsx:328 (GRID_GAP)
auto   ZONE 2 .shell     (grid: stage | column)
12px          gap
40px   ZONE 3 .legend    (statusbar, hairline top)   VaultExperience.tsx:323, :8078
40px          body padding-bottom                    VendingExperience.tsx:1258
```

All three zones share `width:100%; max-width: var(--shell-w) /* 904px */; margin: 0 auto`.

### 5.3 ZONE 1 — topbar (56px)

```
[ SWOOBZ ORIGINALS · RTP 96.00% · PROVABLY FAIR · PLAY SAFE ]   ......   [ BALANCE  1,000.00 ]  [ ? ]
```

- No background, no border, no radius. One `border-bottom: 1px solid var(--rule)`.
  Precedent: `VaultExperience.tsx:7912-7921`.
- Left tape: mono 12 / 700 / `0.14em` / uppercase / `--text`, `white-space:nowrap;
  overflow:hidden; text-overflow:ellipsis` (`:7922-7931`). Content is AUTOMAT's
  compliance line (`VendingExperience.tsx:1686`).
- Right: `BALANCE` caption mono 8 / 700 / `0.2em` / `--faint` above a mono 17 / 700 /
  `--value` / tabular value (BetConsole `balanceLabel`/`balanceValue` `:634-635`,
  scaled to the topbar).
- `?` key: chip material, `border-radius: 22px`, `font-size:16`, `color: var(--muted)`
  (`VendingExperience.tsx:1646-1652`).
- **The game wordmark leaves the topbar.** It moves to the cabinet marquee (§5.4). One
  home per element.
- **`fps` + `ENGINE` leave the topbar.** They move to the statusbar right (§5.6).

### 5.4 ZONE 2a — the stage (560px track)

```
grid-template-columns: minmax(0, 560px) 320px;   gap: 24px;   align-items: start;
```
`560 / 320 / 24` are AUTOMAT's literals (`VendingExperience.tsx:1308`).
`320` is also vault's `GRID_CTRL_WIDTH` (`:317`).

`#stage` is a `.card` (same material, same 2px coal border, same rivets, same inner
frame) with `padding: 16px` on all four sides. Content, top to bottom:

```
┌─ #stage ─────────────────────────────────────────────── 560 ──┐
│  16px padding                                                  │
│  ┌─ .marquee ──────────────────────────────────── 525 ──┐      │  PLATE_CONSOLE, key border
│  │ SWOOBZ ORIGINALS                                     │      │  mono 10 / 0.22em / faint
│  │ SWOOBAH·MAN                       RTP 96.00%         │      │  sans 800 / 22 / 0.06em
│  └──────────────────────────────────────────────────────┘      │
│  12px                                                          │
│              ┌─ .crt ── 448 ──┐                                │  canvas 224x288 @ scale 2
│      38.5px  │   #screen      │  38.5px   <- the RAIL band     │
│              └────────────────┘                                │
│  12px                                                          │
│  ARROWS · WASD · SWIPE TO DRIVE — P PAUSE                      │  mono 10 / 1.6 / muted-lift
│  16px padding                                                  │
└────────────────────────────────────────────────────────────────┘
```

**Why 560 and not a shrink-wrap.** `game.js:362-375` sizes the canvas from
`document.getElementById('stage').clientWidth`, and `:364-366` records the reason it
cannot read its own height: "the stage sizes itself to the canvas, so reading its height
to size the canvas is a chicken-and-egg that pins the scale at 1x". The same is true
horizontally — the stage track must be a *fixed* width the canvas can be measured
against. 560 with `padding:16` yields `560 - 32 = 528`; `floor(528 / 224) = 2`, so the
canvas renders 448x576 and the leftover is `(525 - 448) / 2 = 38.5px` per side.

**Those 38.5px flanks are the cabinet rails, not dead space.** AUTOMAT does exactly
this: the machine canvas is `maxWidth: 520, margin: '0 auto'` inside a 560 stage
(`VendingExperience.tsx:1441`), and its 36px flanks are the doodle rails
(`AUTOMAT-DOODLE-SKIN-SPEC.md:74-75`, `RAIL_L/RAIL_R ... x:42-78 / x:442-478`). The
marquee and the legend strip run the full 525 so the flanks read as the cabinet's side
rails framing a smaller screen, which is what an arcade cabinet is. Do not delete them
and do not stretch the canvas to fill them.

The vertical budget is capped at `min(innerHeight * 0.74, 780)` (`game.js:368`), and
scale 3 needs 864px, so **scale is 2 on every realistic viewport**. The 560 track is
therefore stable, not a moving target.

**`.crt`** is a new `<div>` wrapping the canvas. It carries the moulded bezel and the
glass cues that a `<canvas>` with `alpha:false` cannot carry itself (an inset shadow on
the canvas is painted beneath its own opaque bitmap and would be invisible). See §7.3.

### 5.5 ZONE 2b — the control column (320px)

`display:flex; flex-direction:column; gap:12px` — `VendingExperience.tsx:1626`.

```
┌── .card  HAUL ──────────────────────── 320 ──┐
│ HAUL                                          │  gold placard + rule
│ ┌─ .gauge-well ─────────────────────────────┐ │  brass bezel, radius 999
│ │        [ arc + pips + needle ]            │ │  cyan arc, gold needle
│ └───────────────────────────────────────────┘ │
│ CASH VALUE                                    │  mono 11 / 700 / 0.2em / muted-lift
│ 128.14          12.81x                        │  mono 40 gold  +  mono 18 value-hi
│ ─────────────────────────────────────────     │  hairline
│ DOTS 770                         NEXT 12.85x  │  mono 11 / muted-lift
└───────────────────────────────────────────────┘
        12px
┌── .card  SET YOUR RUN ───────────────────────┐
│ SET YOUR RUN                                  │
│ ┌─ .wager-win ──────────────────────────────┐ │  recessed, radius 10
│ │  [ − ]        10.00        [ + ]          │ │  44px chips + mono 26/800
│ └───────────────────────────────────────────┘ │
│ [ 1.00 ][ 5.00 ][ 10.00 ][ 25.00 ][ 50.00 ]   │  chips, gap 6, 44 min-height
│ VOLATILITY — ALL EXACTLY 96%                  │  mono 9 / 700 / 0.24em sub-label
│ [ STEADY   ][ SWINGY  ]                       │  chips, 2-col grid, gap 6
│ [ SPIKY    ][ WILD    ]                       │
│ ┌─ .towin ──────────────────────────────────┐ │  recessed, radius 10
│ │ MAX WIN   50,000.00      at the 5000x cap │ │  mono 9 / mono 15 gold / mono 11
│ └───────────────────────────────────────────┘ │
└───────────────────────────────────────────────┘
        12px
┌── .dock (bare, NOT a card) ──────────────────┐
│ ███  START RUN  ███                           │  the CTA, full width, cyan wash
│ Cash out on the ROPE — live from 1.00x        │  mono 11 / muted-lift, centered
│ [ d-pad: hidden on desktop ]                  │
└───────────────────────────────────────────────┘
        12px
┌── .card  LAST RUNS ──────────────────────────┐
│ LAST RUNS                                     │
│ [12.80x][BUST 3][4.02x][BUST 11][1.30x]       │  pills, gap 6
└───────────────────────────────────────────────┘
        12px
┌── .card  PROVABLY FAIR ──────────────────────┐
│ PROVABLY FAIR                                 │
│ ▸ SEED COMMITMENT                             │  <details> summary, mono 11 / 0.12em
│   (recessed GAUGE_WINDOW printout when open)  │
└───────────────────────────────────────────────┘
```

**The CTA is not inside a card.** `VendingExperience.tsx:1733-1735` is explicit and
Tim-attributed: "The one button, right under the machine choice (Tim)". It sits bare in
the flex column between the console card and the history card. `.dock` is a transparent
wrapper that exists only so the same element can become the fixed bottom bar at
`<=900px` (§6) without moving in the DOM.

**Card order rationale.** AUTOMAT's order is identity -> choice -> **CTA** -> toggles ->
value cards -> history (`:1627-1934`). Swoobah Man's identity moved into the marquee, so
the column opens on the instrument (HAUL), then the choice (console), then the CTA, then
the retrospective cards. Same shape.

### 5.6 ZONE 3 — statusbar (40px)

```
[ RUN UP TO 1.00x · 96% GET WHOLE · THEN +0.35% A DOT · SKILL DOES NOT CHANGE YOUR RETURN ]  ...  [ 60 fps ] [ ENGINE ]
```

- `border-top: 1px solid var(--rule)`, no background, no radius
  (`VaultExperience.tsx:8070-8079`).
- Left tape mono 11 / `0.14em` / `--muted-lift` (`:8081-8083`).
- Right: the `fps` badge and the `ENGINE` ghost, both chip material at a reduced height
  (see §7.5 `.ghost`).
- **The four-paragraph footer legend is deleted from the page** and moves into the help
  overlay behind the `?` (§7.9). AUTOMAT carries the identical body of copy that way
  (`VendingExperience.tsx:1940-2024`) and shows only a one-line compliance strip inline
  (`:1686`).

---

## 6. Layout spec — `<=900px`

Mirror AUTOMAT's two-branch split exactly (`VendingExperience.tsx:1309-1352`), including
its reason: a width-only media query hands landscape phones a stack "where the first
paint is machine-glass only (mobile-QA CRITICAL)".

### 6.1 Portrait `<=900px`

```
body      padding: 12px 12px calc(150px + env(safe-area-inset-bottom));  /* clears the fixed dock */
.topbar / .shell / .legend   max-width: 560px;              /* VendingExperience.tsx:1313 */
.shell    grid-template-columns: minmax(0, 1fr);            /* :1313 */
.col      gap: 12px;
.dock     position: fixed; left:0; right:0; bottom:0;       /* vault actionBar :6356-6369 */
```

Column order top to bottom: **stage -> HAUL -> console -> history -> fairness**, with
the dock lifted out of flow to the bottom of the viewport. Rationale: at `<=900px` the
stage is a full-width card, so the gauge and the console both sit within one scroll of
it, and the two controls that need the thumb (the CTA and the d-pad) are pinned to the
thumb zone rather than being the 5th and 6th elements down the page. Today the d-pad is
the last element in the document *after* the footer (`index.html:104-111`), i.e. four
cards below the screen it drives.

Dock interior at `<=900px`:

```
┌─ .dock (fixed) ────────────────────────────────── 100% ──┐
│ ┌ .dpad 144 ┐  ┌───────── .cta (flex:1) ─────────────┐   │
│ │   [▲]     │  │                                     │   │
│ │ [◀][▼][▶] │  │            START RUN                │   │
│ └───────────┘  └─────────────────────────────────────┘   │
│ Cash out on the ROPE — live from 1.00x                    │
└───────────────────────────────────────────────────────────┘
```

`.dpad` is a 3x2 grid of 44x44 keys with `gap:6` -> `3*44 + 2*6 = 144px` wide,
`2*44 + 6 = 94px` tall. Dock height = `12 + 94 + 8 + 16 + safe-area` ≈ 130-150px, hence
the `body` bottom padding above. 44px is the floor from `VendingExperience.tsx:328-329`;
BetConsole `:502-511` records what happens when it is not held.

### 6.2 Landscape `<=900px`

Keep two columns. Compact the real layout; never `transform: scale` (`:1320-1327`).

```css
@media (max-width: 900px) and (orientation: landscape) {
  body   { padding: 6px 12px 10px; }                       /* VendingExperience.tsx:1328 */
  .topbar, .shell, .legend { max-width: 600px; }
  .shell { grid-template-columns: minmax(0, 260px) minmax(0, 320px); gap: 14px; } /* :1330-1331 */
  .col   { gap: 6px; }                                     /* :1335 */
  .card, #stage { padding: 8px 13px 7px; }                 /* :1336 */
  .marquee, .cabinet-legend, .legend { display: none; }    /* :1347-1348 pattern */
  .cta   { padding-top: 12px; padding-bottom: 12px; }      /* :1351 */
  .dock  { position: static; }
  .dpad  { /* stays visible: it is the only input in landscape */ }
}
```

`260px` for the stage track is derived, not quoted: at a 412px-tall landscape viewport
the height budget is `min(412 * 0.74, 780) = 305`, `floor(305 / 288) = 1`, so the canvas
is 224px wide; `224 + 2*13 padding + 2*1.5 border + 7 slack = 260`. AUTOMAT's literal
`210` (`:1330`) is sized for its own 520-wide machine art and would clip a 224px canvas.

---

## 7. Component blocks (drop-in CSS)

### 7.1 Page

```css
* { box-sizing: border-box; }

html, body {
  margin: 0;
  min-height: 100%;
  /* Room stack, VendingExperience.tsx:1248-1253. Spill alphas 0.05 / 0.08 from
     :117-118. Hue is violet because the machine's own light is violet
     (AUTOMAT-DOODLE-SKIN-SPEC.md:108-111 — the pool follows the sign). STATIC. */
  background:
    radial-gradient(120% 95% at 50% 45%, rgba(0,0,0,0) 58%, rgba(4,5,8,0.55) 100%),
    radial-gradient(460px 260px at 50% 8%,  rgba(91,43,217,0.05) 0%, rgba(0,0,0,0) 70%),
    radial-gradient(760px 240px at 50% 86%, rgba(91,43,217,0.08) 0%, rgba(0,0,0,0) 62%),
    radial-gradient(1100px 760px at 50% 46%, #0d1119 0%, #07090d 58%, #050609 100%);
  background-attachment: fixed;
  color: var(--text);
  font-family: var(--body);            /* SANS root — VendingExperience.tsx:1255 */
  -webkit-font-smoothing: antialiased;
  overscroll-behavior: none;
}

body {
  min-height: 100vh;
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 28px 16px 40px;             /* VendingExperience.tsx:1258 */
  gap: 12px;                           /* VaultExperience.tsx:328 GRID_GAP */
}
```

### 7.2 Card

```css
.card, #stage {
  position: relative;
  background: var(--card);                              /* VendingExperience.tsx:239-241 */
  border: 2px solid var(--ink-line);                    /* :243 — coal, not a hairline   */
  border-radius: var(--r);                              /* :244                          */
  padding: 16px 16px 14px;                              /* :245                          */
  box-shadow: var(--el-card);                           /* :246-247                      */
}

/* Inner double-line frame — VendingExperience.tsx:268-277 */
.card::before, #stage::before {
  content: "";
  position: absolute;
  inset: 4px;
  border-radius: var(--r-inner);
  border: 1px solid var(--edge-frame);
  pointer-events: none;
}

/* Plaque rivets — VendingExperience.tsx:279-294. Two 4px coal dots at top 8 /
   left 8 / right 8, each ringed 0 0 0 1px rgba(255,255,255,0.14). Drawn as two
   radial-gradients so no extra DOM is needed; the :290 `inset 0 1px 1px` on a
   4px dot is the one detail omitted (sub-pixel on a 4px circle). */
.card::after, #stage::after {
  content: "";
  position: absolute;
  top: 8px; left: 8px; right: 8px;
  height: 6px;
  pointer-events: none;
  background-repeat: no-repeat;
  background-size: 6px 6px, 6px 6px;
  background-position: left top, right top;
  background-image:
    radial-gradient(circle at 3px 3px, #0a0c10 0 2px, rgba(255,255,255,0.14) 2px 3px, transparent 3px),
    radial-gradient(circle at 3px 3px, #0a0c10 0 2px, rgba(255,255,255,0.14) 2px 3px, transparent 3px);
}

#stage {
  display: block;
  padding: 16px;
  touch-action: none;
}

/* Card label / eyebrow — VendingExperience.tsx:303-312 verbatim */
.eyebrow {
  font-family: var(--mono);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.14em;
  color: rgba(240, 181, 66, 0.78);
  margin: 0 0 10px;
  padding-bottom: 6px;
  border-bottom: 1px solid var(--hairline);
}

/* Sub-label inside a card — BetConsole.tsx:487 (sectionLabel) */
.sublabel {
  font-family: var(--mono);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.24em;
  color: rgba(240, 181, 66, 0.78);
  margin: 12px 0 6px;
}

.col { display: flex; flex-direction: column; gap: 12px; }   /* VendingExperience.tsx:1626 */
```

### 7.3 Marquee, CRT, cabinet legend

```css
.marquee {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  background: var(--plate);                        /* AssayExperience.tsx:146-148 */
  border: 1.5px solid var(--ink-line);             /* VendingExperience.tsx:322   */
  border-radius: var(--r-key);                     /* :323                        */
  box-shadow: var(--el-key);                       /* :325                        */
  margin-bottom: 12px;
}
.marquee .k {                                      /* VendingExperience.tsx:1630 */
  font-family: var(--mono);
  font-size: 10px;
  letter-spacing: 0.22em;
  color: var(--faint);
}
.marquee .name {                                   /* VendingExperience.tsx:1633 — SANS */
  font-family: var(--body);
  font-weight: 800;
  font-size: 22px;
  letter-spacing: 0.06em;
  line-height: 1.1;
  margin-top: 2px;
  color: var(--text);
}
.marquee .name span { color: var(--player); }      /* cyan job 1 */
.marquee .rtp {
  font-family: var(--mono);
  font-size: 11px;
  letter-spacing: 0.06em;
  color: var(--muted-lift);
  white-space: nowrap;
}

/* The CRT. A moulded bezel drawn as concentric box-shadow rings, plus the two
   glass cues from AUTOMAT-DOODLE-SKIN-SPEC.md:95 (1px white top-edge highlight
   + corner wedge triangle). The wrapper exists because <canvas> is painted with
   alpha:false, so an inset shadow on the canvas itself sits under its own opaque
   bitmap and never shows. */
.crt {
  position: relative;
  display: block;
  width: max-content;
  margin: 0 auto;
  line-height: 0;
  border-radius: 4px;
  box-shadow:
    0 0 0 1px var(--ink-line),                     /* structure ink, AUTOMAT-DOODLE-SKIN-SPEC.md:89-92 */
    0 0 0 7px var(--plate-top),                    /* moulded bezel, VaultExperience.tsx:219 top stop  */
    0 0 0 8px var(--ink-line),                     /* outer coal rim                                   */
    0 0 60px -12px rgba(91, 43, 217, 0.55),        /* screen bloom — violet, the maze's own light      */
    0 14px 30px -14px rgba(0, 0, 0, 0.8);          /* contact shadow                                   */
}
.crt::before {                                     /* glass top-edge highlight */
  content: "";
  position: absolute;
  inset: 0;
  border-radius: 4px;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
  pointer-events: none;
  z-index: 1;
}
.crt::after {                                      /* corner wedge, AUTOMAT-DOODLE-SKIN-SPEC.md:95 */
  content: "";
  position: absolute;
  inset: 0;
  border-radius: 4px;
  background: linear-gradient(135deg, rgba(255,255,255,0.10), rgba(255,255,255,0) 42%);
  pointer-events: none;
  z-index: 1;
}

#screen {
  display: block;
  image-rendering: pixelated;
  background: #000;
  border-radius: 4px;
}

.cabinet-legend {
  margin-top: 12px;
  font-family: var(--mono);
  font-size: 10px;
  line-height: 1.6;
  letter-spacing: 0.06em;
  color: var(--muted-lift);                        /* <=13px -> dimLift, VendingExperience.tsx:45-48 */
  text-align: center;
}
```

`pointer-events: none` on both pseudo-elements is load-bearing: `#stage` has
`touch-action:none` and the game reads swipe off the canvas.

### 7.4 The gauge

```css
/* Brass bezel — AssayExperience.tsx:2616-2628, colours :2611-2613 */
.gauge-well {
  position: relative;
  margin: 2px auto 0;
  padding: 0;
  overflow: hidden;
  border-radius: 999px;
  background: radial-gradient(circle at 50% 40%,
              var(--brass-hi) 0%, var(--brass-md) 55%, var(--brass-lo) 100%);
  box-shadow:
    inset 0 2px 3px rgba(0,0,0,0.5),
    inset 0 -1px 0 rgba(245,217,138,0.15),
    0 0 10px rgba(240,181,66,0.22);
}
/* Recessed dark face — AssayExperience.tsx:2633-2641 */
.gauge-well::before {
  content: "";
  position: absolute;
  inset: 3px;
  border-radius: 999px;
  background: linear-gradient(180deg, var(--coal), var(--ink));
  box-shadow: inset 0 2px 5px rgba(0,0,0,0.6);
  pointer-events: none;
}
.gauge-well svg { position: relative; display: block; width: 100%; height: auto; }
```

SVG attribute changes in `index.html:34-50`:

| Element | From | To | Precedent |
|---|---|---|---|
| `<defs>` `#arcGrad` | 3 stops cyan/amber/rose | **delete the whole `<defs>`** | `AUTOMAT-DOODLE-SKIN-SPEC.md:53`; RG-C5 (see §11) |
| `#g-track` stroke | `#1a2038` | `#161A23` (`--slate`) | registry slate |
| `#g-fill` stroke | `url(#arcGrad)` | `#00F0FF` | assay `:2648-2662` runs ONE hue family on the arc; volt is ours |
| `#g-needle` stroke | `#ffe9a8` | `#f0b542` | assay `:2696` |
| `#g-needle` stroke-width | `2.2` | `2.4` | assay `:2697` |
| `#g-needle` opacity (idle) | `0.25` | `0.25` (unchanged) | — |
| pivot `<circle>` | `fill="#0b0e1c" stroke="#3d4675"` | `fill="#f0b542" stroke="#3a2e18" stroke-width="1"` | assay `:2709` |

Optional, ranked low: `stroke-width` on track+fill `9 -> 7.5`. Derivation: assay runs
`strokeWidth 5` on `r=42` (`:2647`, `:2652`) = ratio `0.119`; our `r=62` (`js/ui.js:27`)
gives `62 * 0.119 = 7.4`. Purely proportional; leave at 9 if you prefer the heavier read.

Pip colours live in `js/ui.js` — see §10.

### 7.5 Buttons — the three tiers

```css
/* ── TIER B: CHIP. VendingExperience.tsx:319-331 + :355-364 ─────────────────── */
.chip, .ghost {
  font-family: var(--mono);
  font-size: 13px;
  font-weight: 600;
  min-height: 44px;
  min-width: 44px;
  padding: 0 12px;
  border: 1.5px solid var(--edge-soft);
  border-radius: var(--r-key);
  background: rgba(255, 255, 255, 0.04);
  box-shadow: var(--el-key);
  color: var(--text);
  cursor: pointer;
  touch-action: manipulation;
  transition: transform 90ms ease;
}
.chip[aria-pressed="true"] {
  border-color: var(--player);
  background: var(--player-dim);
  color: var(--player);
}
.chip:disabled, .ghost:disabled { opacity: 0.4; cursor: not-allowed; }
.chip:active, .ghost:active { transform: translateY(1px); box-shadow: var(--el-press); }

.chips { display: flex; gap: 6px; margin-top: 10px; }           /* VendingExperience.tsx:1693 */
.chips .chip { flex: 1; padding: 0 4px; }
.profiles { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; }
.profiles .chip {
  display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  gap: 2px; padding: 6px 8px; line-height: 1.15;
}
.profiles .chip small { font-size: 9px; color: var(--muted-lift); }

/* topbar/statusbar variant: same skin, reduced height (not a primary control) */
.ghost { font-size: 10px; letter-spacing: 0.1em; min-height: 30px; padding: 0 10px; color: var(--muted); }
.ghost.round { border-radius: 22px; font-size: 16px; min-width: 44px; min-height: 44px; padding: 0; }

/* ── TIER A: KEY (raised, physical). VendingExperience.tsx:319-331 ─────────── */
.dpad {
  display: none;
  grid-template-columns: repeat(3, 44px);
  grid-template-rows: repeat(2, 44px);
  gap: 6px;
  flex: 0 0 144px;
}
.dpad button {
  font-family: var(--mono);
  font-size: 14px;
  color: var(--text);
  background: linear-gradient(180deg, var(--key-top) 0%, var(--key-bottom) 100%);
  border: 1.5px solid var(--ink-line);
  border-radius: var(--r-key);
  box-shadow: var(--el-key);
  cursor: pointer;
  touch-action: manipulation;
  transition: transform 90ms ease;
}
.dpad button:active { transform: translateY(1px); box-shadow: var(--el-press); }
.dpad [data-dir="up"]    { grid-column: 2; grid-row: 1; }
.dpad [data-dir="left"]  { grid-column: 1; grid-row: 2; }
.dpad [data-dir="down"]  { grid-column: 2; grid-row: 2; }
.dpad [data-dir="right"] { grid-column: 3; grid-row: 2; }
@media (hover: none) and (pointer: coarse) { .dpad { display: grid; } }

/* ── TIER C: THE ONE CTA. VendingExperience.tsx:1748-1764 ─────────────────── */
.cta {
  width: 100%;
  font-family: var(--mono);
  font-size: 16px;
  font-weight: 800;
  letter-spacing: 0.1em;
  padding: 16px 0;
  min-height: 44px;
  border: 1.5px solid var(--player);
  border-radius: var(--r-key);
  background: var(--player-wash);
  box-shadow: var(--player-halo), inset 0 1px 0 rgba(255,255,255,0.14);
  color: var(--player);
  cursor: pointer;
  touch-action: manipulation;
  transition: filter 120ms ease, transform 90ms ease;
}
.cta:hover { filter: brightness(1.08); }
.cta:active { transform: translateY(1px); }

/* Dead key — VendingExperience.tsx:1759-1762 */
.cta:disabled {
  border-color: var(--ink-line);
  background: var(--key-face);
  box-shadow: var(--el-key);
  color: var(--faint);
  cursor: not-allowed;
  filter: none;
}

/* ACTIVE phase: js/ui.js:165-167 sets class 'cta gate' + disabled. A disabled
   raised button reads as broken; make it what it actually is — a recessed
   instrument readout. GAUGE_WINDOW material, AssayExperience.tsx:159-164. */
.cta.gate:disabled {
  border: 1px solid var(--plate-top);
  background: var(--gauge-window);
  box-shadow: var(--el-gauge);
  color: var(--value-hi);
  font-size: 13px;
  letter-spacing: 0.18em;
  cursor: default;
}

/* Focus ring — VendingExperience.tsx:1401-1407. Neutral, never the accent. */
button:focus-visible,
select:focus-visible,
summary:focus-visible,
[role="button"]:focus-visible,
a:focus-visible {
  outline: 2px solid #e8ecf1;
  outline-offset: 2px;
}
```

`.cta.danger` (`styles.css:266`) is dead CSS — `js/ui.js:166,172,180` only ever sets
`'cta gate'` or `'cta'`. **Delete it.** That the settled CTA is byte-identical after a
5000x win and after a bust is an RG-C5 property worth keeping deliberately.

### 7.6 HAUL readout

```css
.hero { margin-top: 12px; }
.hero .k {                                          /* assay TO WIN cap label :1338 */
  font-family: var(--mono);
  font-size: 11px; font-weight: 700; letter-spacing: 0.2em;
  color: var(--muted-lift);
}
.hero .row {                                        /* assay :1353 */
  display: flex; align-items: baseline; gap: 8px; margin-top: 2px;
}
.hero .v {                                          /* VendingExperience.tsx:997-1001 */
  font-family: var(--mono);
  font-size: 40px; line-height: 1.02; font-weight: 700;
  color: var(--value);
  font-variant-numeric: tabular-nums;
}
.hero .v.flat { color: var(--text); }               /* RG-C2, VendingExperience.tsx:1002-1004 */
.hero .mult {                                       /* assay :1366 */
  font-family: var(--mono);
  font-size: 18px;
  color: var(--value-hi);
  font-variant-numeric: tabular-nums;
}
.hero .mult.idle { color: var(--faint); }

.sub {
  display: flex; justify-content: space-between;
  font-family: var(--mono); font-size: 11px;
  color: var(--muted-lift);
  margin-top: 10px; padding-top: 8px;
  border-top: 1px solid var(--hairline);
}
.sub b { color: var(--text); font-weight: 600; font-variant-numeric: tabular-nums; }

@media (max-width: 900px) { .hero .v { font-size: 30px; } .hero .mult { font-size: 15px; } }
```

The 30/15 pair at `<=900px` is assay's own narrow fallback (`:1357`, `:1366`).

**Why money is now the hero.** Assay's TO WIN plaque is "11px 'TO WIN' cap label, the
44px GOLD amount, the 18px multiplier — one gold value at hero weight"
(`AssayExperience.tsx:1284-1286`). AUTOMAT's settled hero is the 40px payout
(`:997-1008`). No shipped Original makes the multiplier the largest number; the
multiplier is a rate, the money is the thing. Today `styles.css:177-187` has it
inverted, and the inversion is also what puts a cyan numeral against a gold numeral on
one baseline.

### 7.7 Bet console interior

```css
/* Recessed counter window — BetConsole.tsx:491-501 */
.wager-win {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: 9px 12px;
  background: rgba(0, 0, 0, 0.30);
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: var(--r-win);
  box-shadow: var(--el-win);
}
.wager-amt {                                        /* BetConsole.tsx:544-551 */
  flex: 1; text-align: center;
  font-family: var(--mono); font-size: 26px; font-weight: 800;
  color: var(--text);
  font-variant-numeric: tabular-nums;
}
.step { flex: none; width: 44px; height: 44px; font-size: 20px; padding: 0; }  /* uses .chip skin */

/* MAX WIN — the clarity line. BetConsole.tsx:600-611 (toWin) */
.towin {
  display: flex; align-items: baseline; gap: 8px;
  padding: 9px 12px;
  border-radius: var(--r-win);
  background: rgba(0, 0, 0, 0.22);
  border: 1px solid rgba(255, 255, 255, 0.05);
  margin-top: 12px;
}
.towin .k { font-family: var(--mono); font-size: 9px; font-weight: 700; letter-spacing: 0.2em; color: var(--faint); }
.towin .v { font-family: var(--mono); font-size: 15px; font-weight: 800; color: var(--value); font-variant-numeric: tabular-nums; }
.towin .s { margin-left: auto; font-family: var(--mono); font-size: 11px; color: var(--muted); }

/* CTA hint under the button */
.dock { display: flex; flex-direction: column; gap: 8px; }
.cta-hint {
  font-family: var(--mono); font-size: 11px;
  color: var(--muted-lift); text-align: center; line-height: 1.4;
}
.cta-hint b { color: var(--text); font-weight: 600; }
```

`.step` inherits the `.chip` skin, so the `−`/`+` are 44x44 chips in a recessed window —
the AUTOMAT `SmallBtn` + `select` pairing (`VendingExperience.tsx:1805-1846`) expressed
without a dropdown.

### 7.8 History + fairness

```css
.hist { display: flex; gap: 6px; flex-wrap: wrap; }             /* VendingExperience.tsx:1914 */
.hist span {                                                     /* :1916-1926 */
  font-family: var(--mono); font-size: 12px; font-weight: 600;
  padding: 5px 9px;
  border-radius: var(--r-inner);
  border: 1px solid var(--edge-soft);
  color: var(--text);
  font-variant-numeric: tabular-nums;
}
.hist span.w { color: var(--value); border-color: var(--value); }
.hist span.l { color: var(--faint); border-color: var(--edge-soft); }  /* :1925 — a past loss is faint, not red */
.hist .none  { color: var(--faint); border: none; padding-left: 0; }

.fairwrap > summary {
  font-family: var(--mono); font-size: 11px; letter-spacing: 0.12em;
  color: var(--muted); cursor: pointer; list-style: none;
}
.fairwrap > summary::-webkit-details-marker { display: none; }
.fairwrap > summary::before { content: "▸ "; color: var(--faint); }
.fairwrap[open] > summary::before { content: "▾ "; }

.fair {                                                          /* AssayExperience.tsx:1644-1662 */
  margin-top: 8px;
  font-family: var(--mono); font-size: 10px;
  color: var(--muted); line-height: 1.6; word-break: break-all;
  background: var(--gauge-window);
  border: 1px solid var(--plate-top);
  border-radius: var(--r-inner);
  padding: 8px 9px;
  box-shadow: var(--el-gauge);
}
.fair b { color: var(--muted-lift); font-weight: 600; }
```

### 7.9 Topbar, statusbar, dock, help overlay

```css
.topbar {
  width: 100%; max-width: var(--shell-w);
  min-height: 56px;                                  /* VaultExperience.tsx:318 */
  display: flex; align-items: center; gap: 14px;     /* :7917 */
  border-bottom: 1px solid var(--rule);              /* :7920 */
  background: none; border-radius: 0; box-shadow: none; padding: 0;
}
.topbar .tape {                                      /* :7922-7931 */
  font-family: var(--mono); font-size: 12px; font-weight: 700;
  letter-spacing: 0.14em; text-transform: uppercase;
  color: var(--text);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  min-width: 0;
}
.topbar .spacer { margin-left: auto; }
.balance { text-align: right; line-height: 1.2; }
.balance .k { font-family: var(--mono); font-size: 8px; font-weight: 700; letter-spacing: 0.2em; color: var(--faint); }
.balance .v { font-family: var(--mono); font-size: 17px; font-weight: 700; color: var(--value); font-variant-numeric: tabular-nums; }

.shell {
  width: 100%; max-width: var(--shell-w);
  display: grid;
  grid-template-columns: minmax(0, var(--stage-w)) var(--col-w);
  gap: var(--gutter);
  align-items: start;                                /* VendingExperience.tsx:1308 */
}

.legend {                                             /* the 40px statusbar */
  width: 100%; max-width: var(--shell-w);
  min-height: 40px;                                  /* VaultExperience.tsx:323 */
  display: flex; align-items: center; gap: 16px;     /* :8076 */
  border-top: 1px solid var(--rule);                 /* :8078 */
}
.legend .tape {
  font-family: var(--mono); font-size: 11px; letter-spacing: 0.14em;  /* :8081-8083 */
  color: var(--muted-lift);
  min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.legend .spacer { margin-left: auto; }
.legend .dev { display: flex; gap: 8px; align-items: center; }

/* HELP OVERLAY — VendingExperience.tsx:1941-1960 */
.help {
  position: fixed; inset: 0; z-index: 30;
  display: none; align-items: center; justify-content: center;
  background: rgba(3, 5, 8, 0.7);
  backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px);
  padding: 16px;
}
.help.on { display: flex; }
.help .card { width: min(480px, 100%); max-height: 86dvh; overflow-y: auto; }
.help h4 { font-family: var(--body); font-size: 13px; font-weight: 600; color: var(--text); margin: 0 0 4px; }
.help p  { font-family: var(--body); font-size: 13px; line-height: 1.65; color: var(--muted); margin: 0 0 12px; }
.help p b { color: var(--text); font-weight: 600; }
.help .compliance {
  font-family: var(--mono); font-size: 11px; color: var(--compliance);
  text-align: center; margin: 0;
}
```

### 7.10 Mote + reduced motion (keep, retune)

```css
.mote {
  position: fixed;
  width: 7px; height: 7px; margin: -3.5px 0 0 -3.5px;
  border-radius: 50%;
  background: var(--value-hi);
  box-shadow: 0 0 8px 1px rgba(240, 181, 66, 0.85);   /* --value family */
  pointer-events: none;
  z-index: 40;
  transition: transform 520ms cubic-bezier(0.34, 0.28, 0.2, 1), opacity 520ms ease-in;
}
@keyframes gaugeKick { 0% { transform: scale(1); } 38% { transform: scale(1.035); } 100% { transform: scale(1); } }
.gauge-well.kick { animation: gaugeKick 260ms ease-out; }

@media (prefers-reduced-motion: reduce) {
  .mote { transition-duration: 200ms; }
  .gauge-well.kick { animation: none; }
  .crt { box-shadow: 0 0 0 1px var(--ink-line), 0 0 0 7px var(--plate-top), 0 0 0 8px var(--ink-line); }
  .cta, .chip, .ghost, .dpad button { transition: none; }
}
```

The mote stays. It is not a particle system: one element per confirmed economic event,
a fixed 520ms module-const duration, no emitter, no ambient loop. It is assay's
`COIN_FLY_MS = 520` (`AssayExperience.tsx:168`) expressed in CSS, and `js/ui.js:22` is
already keyed to the same number. The only change is the shadow hue.

---

## 8. HTML structure changes

### 8.1 Topbar — replace `index.html:11-21`

```html
<header class="topbar">
  <span class="tape">SWOOBZ ORIGINALS · RTP 96.00% · PROVABLY FAIR · PLAY SAFE</span>
  <div class="spacer"></div>
  <div class="balance">
    <div class="k">BALANCE</div>
    <div class="v" id="balance">1000.00</div>
  </div>
  <button id="btn-help" class="ghost round" type="button" aria-label="How it works" aria-expanded="false">?</button>
</header>
```

### 8.2 Stage — replace `index.html:24-26`

```html
<section id="stage">
  <div class="marquee">
    <div>
      <div class="k">SWOOBZ ORIGINALS</div>
      <div class="name">SWOOBAH<span>·MAN</span></div>
    </div>
    <div class="rtp">96.00% RTP</div>
  </div>
  <div class="crt">
    <canvas id="screen" width="224" height="288" aria-label="Swoobah Man maze"></canvas>
  </div>
  <p class="cabinet-legend">ARROWS · WASD · SWIPE TO DRIVE — P PAUSE</p>
</section>
```

### 8.3 HAUL card hero — replace `index.html:53-65`

```html
<div class="hero">
  <div class="k">CASH VALUE</div>
  <div class="row">
    <div class="v" id="cash">0.00</div>
    <div class="mult idle" id="mult">0.000x</div>
  </div>
</div>

<div class="sub">
  <span>DOTS <b id="rung">0</b></span>
  <span>NEXT <b id="next">0.025x</b></span>
</div>
```

`MAX 5000.00x` leaves this row and becomes the MAX WIN block in the console. `js/ui.js`
touches `#mult`, `#cash`, `#rung`, `#next` by id only (`:210-215`), so moving them is
safe.

### 8.4 Bet console + dock — replace `index.html:69-87`

```html
<div class="card" id="console-card">
  <div class="eyebrow" id="console-eyebrow">SET YOUR RUN</div>

  <div id="bet-controls">
    <div class="wager-win">
      <button class="chip step" id="w-down" type="button" aria-label="Lower wager">−</button>
      <div class="wager-amt" id="wager">10.00</div>
      <button class="chip step" id="w-up" type="button" aria-label="Raise wager">+</button>
    </div>
    <div class="chips" id="chips"></div>
    <div class="sublabel">VOLATILITY — ALL EXACTLY 96%</div>
    <div class="profiles" id="profiles"></div>
    <div class="towin">
      <span class="k">MAX WIN</span>
      <span class="v" id="maxwin">50,000.00</span>
      <span class="s">at the 5000.00x cap</span>
    </div>
  </div>
</div>

<div class="dock">
  <div class="dock-row">
    <nav class="dpad" aria-label="Touch controls">
      <button data-dir="up"    type="button" aria-label="Up">▲</button>
      <button data-dir="left"  type="button" aria-label="Left">◀</button>
      <button data-dir="down"  type="button" aria-label="Down">▼</button>
      <button data-dir="right" type="button" aria-label="Right">▶</button>
    </nav>
    <button class="cta" id="cta" type="button">START RUN</button>
  </div>
  <div class="cta-hint" id="cta-hint">
    <span>Cash out on the <b>ROPE</b> — live from <b>1.00x</b></span>
  </div>
</div>
```

```css
.dock-row { display: flex; align-items: stretch; gap: 12px; }
@media (max-width: 900px) and (orientation: portrait) {
  .dock {
    position: fixed; left: 0; right: 0; bottom: 0; z-index: 20;
    background: linear-gradient(180deg, var(--plate-top) 0%, var(--plate-bottom) 100%);
    border-top: 1px solid var(--edge-frame);
    border-left: 1px solid var(--edge-frame);
    border-right: 1px solid var(--edge-frame);
    border-radius: var(--r) var(--r) 0 0;
    box-shadow: var(--el-dock);
    padding: 12px 16px calc(16px + env(safe-area-inset-bottom));
  }
}
```
(vault `actionBar`, `VaultExperience.tsx:6356-6369`.)

The old `<nav class="dpad">` at `index.html:104-111` is deleted; the `.row` wrapper is
gone because the d-pad is now a CSS grid. `js/game.js` binds `[data-dir]` buttons, so
flattening is safe as long as the four `data-dir` attributes survive — they do.

### 8.5 Fairness card — replace `index.html:96-99`

```html
<div class="card">
  <div class="eyebrow">PROVABLY FAIR</div>
  <details class="fairwrap">
    <summary>SEED COMMITMENT</summary>
    <div class="fair" id="fair">Commit a run to publish its seed hash.</div>
  </details>
</div>
```

### 8.6 Statusbar + help overlay — replace `index.html:113-124`

```html
<footer class="legend">
  <span class="tape">RUN UP TO 1.00x · 96% GET WHOLE · THEN +0.35% A DOT · SKILL DOES NOT CHANGE YOUR RETURN</span>
  <div class="spacer"></div>
  <div class="dev">
    <span id="fps" class="ghost">— fps</span>
    <button id="btn-debug" class="ghost" type="button">ENGINE</button>
  </div>
</footer>

<div class="help" id="help" role="dialog" aria-modal="true" aria-label="How it works">
  <div class="card">
    <div class="eyebrow">HOW IT WORKS</div>
    <h4>Driving</h4>
    <p><b>Arrows / WASD</b> or swipe to drive. <b>P</b> pauses. Driving picks which dots
       you eat and when — the round was decided by the server before you moved, so it
       cannot pick what they pay.</p>
    <h4>The run-up</h4>
    <p>You start on <b>0.00x</b> and climb <b>+0.025x</b> a rung, <b>40</b> rungs to
       <b>1.00x</b>. The Buster is live from the first dot: <b>96</b> runs in <b>100</b>
       get whole, and the <b>4</b> that do not are the whole house edge.</p>
    <h4>The ladder</h4>
    <p>From <b>1.00x</b> every dot is <b>+0.35%</b>, and <b>1.00x</b> is the floor from
       then on — the meter can be cut, never below your stake. The top is the
       <b>5000.00x</b> cap at rung <b>2438</b>, where the run cashes itself.</p>
    <h4>The monsters and the Buster</h4>
    <p>A monster deals a <b>tik</b> — exactly <b>2%</b> of dots. It costs progress, never
       your run: <b>4</b> rungs (<b>0.10x</b>) in the run-up, about <b>10%</b> on the
       ladder. The <b>BUSTER</b> is the only thing that takes everything, and it is rare
       — about <b>0.14%</b> of dots up the ladder, <b>0.34%</b> on the floor rung. Some
       approaches are fakes, and you cannot tell until it reaches you.</p>
    <h4>Cashing out</h4>
    <p>The <b>ROPE</b> falls on dot <b>10</b> and stays where it fell. It is dead until
       the meter reaches <b>1.00x</b>, so the earliest cash-out is your stake back, never a
       loss. Walk onto it after that and you bank the meter.</p>
    <h4>Fairness</h4>
    <p>Your skill does not change your expected return. Cashing out on the first dot you
       can and playing to the cap pay the same on average — <b>96.00%</b>, and so does
       every rule in between. Arcade score has no cash value.</p>
    <p>Prototype: balance, wallet and the provably-fair commitment are <b>mocked
       client-side</b>. Not a real-money build.</p>
    <p class="compliance">PLAY SAFE · SET LIMITS BEFORE YOU PLAY</p>
  </div>
</div>
```

Structure and copy shape follow `VendingExperience.tsx:1972-2019` (sub-head + paragraph
pairs, compliance line last).

---

## 9. RANKED backlog

Ranked by how far each item moves the design, not by effort. Items 1-6 are the ones that
change whether it reads as a Swoobz Original.

| # | Change | To | Because |
|---|---|---|---|
| **1** | `.cta` solid cyan fill with dark ink (`styles.css:254`, `background: linear-gradient(180deg,#6ff6ff,var(--player)); color:#04121a`) | AUTOMAT's dim-wash CTA: `border 1.5px #00F0FF`, `background linear-gradient(180deg, rgba(0,240,255,0.18), rgba(0,240,255,0.07))`, `box-shadow 0 0 18px rgba(0,240,255,0.22), inset 0 1px 0 rgba(255,255,255,0.14)`, `color #00F0FF`, `16px 0` padding, `font-size 16 / 800 / 0.1em` — §7.5 | `VendingExperience.tsx:1748-1764`. A solid cyan slab is the brightest object on the page and it out-shouts the CRT; AUTOMAT's wash keeps the machine the hero. This is the single value Tim is pointing at. |
| **2** | `.card` 1px `--edge` hairline + no drop shadow (`styles.css:145-151`) | 2px `rgba(13,15,21,0.95)` coal border, `padding 16px 16px 14px`, `box-shadow inset 0 1px 0 rgba(255,255,255,0.10), inset 0 -1px 0 rgba(0,0,0,0.4), 0 8px 18px rgba(0,0,0,0.4)`, plus `::before` inner gold frame at `inset:4 / radius 8 / 1px rgba(240,181,66,0.13)` and `::after` twin rivets — §7.2 | `VendingExperience.tsx:243-294`; the coal-outline law at `AUTOMAT-DOODLE-SKIN-SPEC.md:89-92`. Panels currently float with no contact shadow and no structure ink, which is why they read as divs rather than bolted plaques. |
| **3** | Violet-cast bed (`--ink #05060c`, `--deep #0b0e1c`, `--lift #141a33`, `--edge #2a3157`, `--edge-lit #3d4675`, `--bone #e4e8ff`, `styles.css:15-34`) | Registry ink/coal/slate + vault's steel plate + AUTOMAT's text ramp — the whole `:root` in §4 | `SWOOBZ-DESIGN-SYSTEM.md:39-41`; `VaultExperience.tsx:219`; `VendingExperience.tsx:43-48`. In every shipped Original the world is a desaturated bed and the accents carry meaning (`AssayExperience.tsx:85-87`, `VendingExperience.tsx:35,241`). A violet cabinet behind a violet screen kills the CRT. See §3. |
| **4** | Hero row: 34px cyan multiplier dominant, 19px amber cash secondary (`styles.css:177-187`) | 11px cap label / **40px gold cash** / 18px `#f5d98a` multiplier on one baseline row — §7.6 + the HTML in §8.3 | `AssayExperience.tsx:1284-1286` ("the 44px GOLD amount, the 18px multiplier — one gold value at hero weight"), `:1353-1369`; `VendingExperience.tsx:997-1008`. Also removes a cyan/gold surface contact banned by `AUTOMAT-DOODLE-SKIN-SPEC.md:53`. |
| **5** | `.eyebrow` 9px / `0.2em` / `--dim #5a6090`, no rule (`styles.css:153-158`) | mono 11 / 600 / `0.14em` / `rgba(240,181,66,0.78)` / `margin 0 0 10px` / `padding-bottom 6px` / `border-bottom 1px rgba(255,255,255,0.07)` — §7.2 | `VendingExperience.tsx:303-312`. Turns five grey micro-captions into five machined gold placards in one declaration. It is the cheapest large move on this list. |
| **6** | Buttons: `.step` light `--edge-lit` border at 38x38 (`styles.css:202-211`), `.chip` 32px min-height (`:222-234`), `.ghost` 28px (`:341-346`), d-pad 58x46 flex rows (`:316-327`) | The three-tier system in §7.5 — every control 44x44 minimum, `1.5px` **coal** border, `radius 9`, `--el-key` bevel, `--el-press` on `:active`, chips flat `rgba(255,255,255,0.04)` with `--edge-soft` hairline, selected = cyan border + `rgba(0,240,255,0.14)` + cyan text | `VendingExperience.tsx:319-331` (btnBase), `:355-364` (SmallBtn active/disabled), `:328-329` (44px floor); BetConsole `:502-511` records the WCAG 2.5.5 failure this fixes. Light borders on dark keys is the inverse of the shipped grammar. |
| **7** | Gauge arc 3-stop gradient cyan→amber→rose (`index.html:36-40`), flat `.gauge-well` well (`styles.css:161-167`) | Delete `<defs>`; flat `#00F0FF` arc, `#f0b542` needle at `2.4`, gold pivot; well becomes assay's brass bezel (`radius 999`, radial `#c99b45/#8a6a26/#3a2e18`, `::before` recessed face at `inset:3`) — §7.4 | `AssayExperience.tsx:2607-2709`, esp. `:2607-2609` ("brass bezel/track, a CYAN progress arc, a GOLD needle, gold tick marks"). The gradient also makes the arc's colour a function of win size — see §11. |
| **8** | Wager row: bare flex, 24px value, no window (`styles.css:201-219`) | BetConsole's recessed counter window: `padding 9px 12px`, `background rgba(0,0,0,0.30)`, `border 1px rgba(255,255,255,0.06)`, `radius 10`, `box-shadow inset 0 2px 6px rgba(0,0,0,0.45)`, value mono 26/800 tabular — §7.7 + §8.4 | `BetConsole.tsx:491-501`, `:544-552`, `:490` ("reads as a machined display, not a form input"). |
| **9** | The four-paragraph footer legend (`index.html:113-124`, `styles.css:330-339`) | A 40px statusbar with one tape line + the dev chips, and all the copy behind a `?` help overlay — §7.9, §8.6 | `VaultExperience.tsx:8070-8083` (statusbar); `VendingExperience.tsx:1640-1655` + `:1940-2024` (AUTOMAT keeps zero legend prose on the page). This is the largest single reduction in visual noise available. |
| **10** | Topbar is a full PLATE card with border + radius + inset (`styles.css:68-79`) | A 56px hairline tape: no background, no radius, one `border-bottom: 1px solid rgba(255,255,255,0.06)`, mono 12/700/`0.14em` left, BALANCE right, `?` far right — §7.9, §8.1 | `VaultExperience.tsx:318`, `:7912-7931`, `T.borderSubtle :103`. A carded topbar is a third competing plaque above two real ones. |
| **11** | CTA lives inside the console card (`index.html:83`) | Bare in the column inside `.dock`, between the console card and the history card — §8.4 | `VendingExperience.tsx:1733-1735`, Tim-attributed: "The one button, right under the machine choice (Tim)". |
| **12** | d-pad is the last element in the document, after the footer (`index.html:104-111`) | Inside `.dock`; a 3x2 grid of 44px KEY-material buttons; `.dock` becomes `position:fixed` bottom bar at `<=900px` portrait with vault's `actionBar` material — §7.5, §8.4 | `VaultExperience.tsx:6356-6369`; the 44px floor at `VendingExperience.tsx:328-329`. On a phone the primary input is currently four cards below the screen it drives. |
| **13** | Spacing off-scale: shell gap 14, col gap 12, card padding 13/14, body padding 14/14/28 (`styles.css:63-64`, `110-113`, `143-150`) | `8 / 12 / 16 / 24`: body `28px 16px 40px`, shell gap 24, col gap 12, card padding `16px 16px 14px`, chip gap 6, button-row gap 8 — §2.1, §4, §7.1 | `VaultExperience.tsx:324-327` states the scale; `VendingExperience.tsx:1258`, `:1308`, `:1626`, `:245`, `:1693`. |
| **14** | Column 340px, shell max-width 1080 (`styles.css:110`) | `grid-template-columns: minmax(0, 560px) 320px`, `max-width: 904px` on topbar / shell / statusbar — §5.2, §7.9 | `VendingExperience.tsx:1308`; `VaultExperience.tsx:317` (`GRID_CTRL_WIDTH = 320`). 320 is the number every Original ships. |
| **15** | Canvas sits bare in `#stage` with a 1px ring and a violet+cyan halo (`styles.css:131-140`) | `.crt` wrapper with a moulded bezel (`0 0 0 1px ink, 0 0 0 7px #1B2330, 0 0 0 8px ink`), the violet bloom, a contact shadow, and the two glass cues on `::before`/`::after` — §7.3 | `AUTOMAT-DOODLE-SKIN-SPEC.md:95` (glass top-edge highlight + corner wedge); `:100-101` (2-tone flat fills + coal rims + 1px white top highlights). **Delete the cyan component at `styles.css:139`** — it is a fifth cyan job. |
| **16** | No marquee; wordmark in the topbar (`index.html:12`) | `.marquee` inside `#stage`: PLATE_CONSOLE material, key border/radius/bevel, `SWOOBZ ORIGINALS` micro-eyebrow + sans-800-22 wordmark + RTP — §7.3, §8.2 | `AssayExperience.tsx:146-148` (PLATE_CONSOLE); `VendingExperience.tsx:1630-1638` (eyebrow 10/`0.22em`/faint over a sans 800/22/`0.06em` name). Also earns the 38.5px rail flanks around the canvas. |
| **17** | No "what am I playing for" line anywhere before commit | `.towin` MAX WIN block in the console: `padding 9px 12px`, `radius 10`, `rgba(0,0,0,0.22)`, `1px rgba(255,255,255,0.05)`, label mono 9/700/`0.2em`, value mono 15/800 gold, sub mono 11 — §7.7, §8.4 | `BetConsole.tsx:12-15` clause 2 ("A live 'TO WIN' line — you see what you're playing for BEFORE you commit") and `:600-611`. AUTOMAT's equivalent is labelled MAX WIN (`VendingExperience.tsx:1906-1907`), which is the honest label here. |
| **18** | Active-phase CTA is a disabled amber-filled button (`styles.css:267` + `js/ui.js:165-167`) | `.cta.gate:disabled` becomes a recessed GAUGE_WINDOW readout: `1px solid var(--plate-top)`, `--gauge-window` fill, `--el-gauge`, `color #f5d98a`, 13px/`0.18em` — §7.5 | `AssayExperience.tsx:139-142`, `:159-164` (GAUGE_WINDOW = "a recessed instrument readout"). A glowing disabled button reads as broken chrome; the machine is telling you something, so make it a readout. CSS-only — `js/ui.js` already sets `class="cta gate"` + `disabled`. |
| **19** | Everything is Geist Mono (`styles.css:52`) | `body { font-family: var(--body) }`; mono applied per element (labels, numerals, buttons, tapes, fairness) | `VendingExperience.tsx:1255` (`fontFamily: T.sans` on the root), `:1633` (the wordmark is sans), `:1972` (prose is sans). All-mono reads as a terminal, not a machine. |
| **20** | History: 10px pills, radius 6, losses in rose (`styles.css:271-282`) | mono 12/600, `padding 5px 9px`, `radius 8`; win = gold border + gold text; **loss = `--faint` text + `--edge-soft` border** — §7.8 | `VendingExperience.tsx:1916-1930`, esp. `:1925`; the rationale at `:9-11` ("No red needed ... it is not 'danger'"). Keeps the strip from becoming a wall of alarm. |
| **21** | Focus ring is cyan (`styles.css:268`) | `outline: 2px solid #e8ecf1; outline-offset: 2px` on `button/select/summary/[role=button]/a:focus-visible` | `VendingExperience.tsx:1401-1407` — deliberately neutral so it cannot be confused with the cyan "selected" state. |
| **22** | Any `<=13px` label on `--dim #5a6090` (`.eyebrow`, `.sub`, `.hist`, `.fair`, `.balance .k`, `.hero .cash .k`, `styles.css:102,157,186,192,277,286`) | `--muted-lift #b7c1d0` for every label at or under 13px | `VendingExperience.tsx:45-48` — the measured a11y finding: "`T.dim` measures 4.38-4.63:1 ... and `T.faint` fails outright — use `dimLift` for any `<=13px` label". |
| **23** | Fairness card dumps the full hash inline (`index.html:96-99`, `styles.css:285-295`) | `<details>` with a `SEED COMMITMENT` summary; `.fair` gets GAUGE_WINDOW material (`--gauge-window` + `1px solid var(--plate-top)` + `--el-gauge`) | `VendingExperience.tsx:1061-1070` (fairness behind a `<details>`); `AssayExperience.tsx:1644-1662` ("the fairness printout is a real recessed instrument"). |
| **24** | Mobile is a bare `grid-template-columns: 1fr` at 900px (`styles.css:115-117`) | The two-branch split in §6: portrait stacks at `max-width:560px` with a fixed dock; landscape keeps two columns at `260px / 320px` and compacts padding | `VendingExperience.tsx:1309-1352`, esp. `:1309-1311` ("Width-only would also catch landscape phones ... the first paint is machine-glass only (mobile-QA CRITICAL)") and `:1320-1327` (compact, never `transform:scale`). |
| **25** | `.mote` shadow `rgba(255,194,77,0.85)`; `.cta.danger` (`styles.css:266, 304`) | Mote shadow -> `rgba(240,181,66,0.85)`; **delete `.cta.danger`** entirely | `VendingExperience.tsx:52` (the gold token). `.cta.danger` is unreachable: `js/ui.js:166,172,180` only ever writes `'cta gate'` or `'cta'`. |
| **26** | Radius drift: `.hist` 6, `.ghost` 7, `#screen` 3 (`styles.css:277,344,135`) | `.hist` 8, `.ghost` 9 (or 22 for the round `?`), `#screen` 4 | §2.2 scale: `VendingExperience.tsx:1923` (8), `:323` (9), `:1648` (22). |
| **27** | Gauge arc `stroke-width="9"` (`index.html:43,45`) | `7.5` | Derived, optional: assay runs `strokeWidth 5` on `r=42` (`AssayExperience.tsx:2647,2652`) = `0.119`; our `r=62` (`js/ui.js:27`) gives `7.4`. Leave at 9 if you prefer the heavier read. |

---

## 10. Companion changes outside `styles.css` / `index.html`

Listed separately so items 1-27 can be applied and verified on their own. Each is given
verbatim so none of them is a judgement call.

| # | File:line | Change | Because |
|---|---|---|---|
| C1 | `js/game.js:367` | `var maxW = wrap.clientWidth - 28;` -> `var maxW = wrap.clientWidth - 32;` | **Hard dependency of backlog item 13.** `28` is the current `2 * 14px` stage padding (`styles.css:124`). Item 13 sets it to `2 * 16px`. Without this the canvas may be measured 4px wider than the content box. |
| C2 | `js/game.js:35` | `orb: '#FFC24D'` -> `orb: '#f0b542'` | The money hue is the ONE token that must be byte-identical across canvas and chassis: `AssayExperience.tsx:79-81` — "Converges with `AssayGridCanvas.tsx`'s `COL` object — the gold family is IDENTICAL across both files." The player cyan and the danger red may legitimately differ between the arcade canvas and the DOM cabinet; the gold may not. Leave `power`, `player`, `wall`, `danger` and the hunter hues alone — they are the arcade register and they are correct. |
| C3 | `js/ui.js:59` | `stroke="#3d4675"` -> `stroke="#c99b45" stroke-opacity="0.72"` | Unlit tick colour. `AssayExperience.tsx:2678,2681` — unlit ticks are `BRASS_HI` at `0.72`, not a dark grey; `:2666-2670` records the autisk finding that dark-grey-on-dark ticks were "barely readable". |
| C4 | `js/ui.js:61` | `fill="#5a6090"` -> `fill="#5c6675"`, and `font-family="var(--mono)"` -> `font-family="Geist Mono, ui-monospace, monospace"` | `--faint` (`VendingExperience.tsx:46`). CSS custom properties do not resolve inside SVG presentation attributes; the literal stack is required. |
| C5 | `js/ui.js:79-80` | `'#ffc24d'` -> `'#f0b542'` (lit pip + lit label); `'#3d4675'` -> `'#c99b45'` (unlit pip); `'#5a6090'` -> `'#5c6675'` (unlit label) | Same as C2/C3/C4 — the pip ladder is the gauge's value read. |
| C6 | `js/ui.js` `render()`, after line 156 | `el.cash.classList.toggle('flat', !(active ? Round.liveValueLamports(s) >= s.wagerLamports : settled && s.outcome.won && s.outcome.payoutLamports >= s.wagerLamports));` | RG-C2. `VendingExperience.tsx:1002-1004`: "Gold ONLY on a net win ... a partial-loss return must not wear win styling." Drives `.hero .v.flat` from §7.6. |
| C7 | `js/ui.js` `bind()` + `render()` | Add `maxwin: $('maxwin')` to the `el` map and, in `render()`, `el.maxwin.textContent = Math_.formatUsd(s.wagerLamports * 5000n);` | Feeds the MAX WIN block (backlog item 17). Confirm the cap constant against `js/tables.js` before wiring; if the cap lives there, read it rather than hardcoding `5000n`. |
| C8 | `js/ui.js` `bind()` | `$('btn-help').addEventListener('click', function () { var h = $('help'); var on = h.classList.toggle('on'); $('btn-help').setAttribute('aria-expanded', String(on)); });` and `$('help').addEventListener('click', function (e) { if (e.target === this) this.classList.remove('on'); });` | Drives the help overlay (backlog item 9). Click-outside-to-close mirrors `VendingExperience.tsx:1945` + `:1959`. |
| C9 | `js/ui.js:152` | Leave as is | Confirmed safe: it writes `el.mult.style.color = ... : ''`, and the empty string clears the inline style so `.hero .mult` / `.hero .mult.idle` from §7.6 take effect. No change needed — recorded so it is not "fixed" by accident. |

---

## 11. RG-C5 and anti-slop assertions

**RG-C5 (no styling may scale with win size, streak or session value).**

- **One live violation is fixed by this spec.** The gauge arc's `#arcGrad`
  (`index.html:36-40`) runs cyan -> amber -> rose across the meter, so the arc's colour
  is a direct function of how much you are up. Backlog item 7 replaces it with a single
  flat `#00F0FF`. Assay's dial does the same thing correctly: the arc is one hue family
  and only its *length* changes (`AssayExperience.tsx:2648-2662`).
- The settled CTA is already byte-identical after a 5000x win and after a bust
  (`js/ui.js:171-172` writes `className = 'cta'` in both cases). Item 25's deletion of
  `.cta.danger` makes that structural rather than incidental. Do not reintroduce a
  win-coloured or loss-coloured commit button.
- Every duration in this spec is a fixed constant: mote `520ms` (= `js/ui.js:22`,
  = `AssayExperience.tsx:168`), gauge kick `260ms` (= `js/ui.js:24`, =
  `AssayExperience.tsx:170`), press `90ms`, CTA filter `120ms`. None is derived from a
  payout, a streak or a balance.
- The CTA halo is a fixed `0 0 18px rgba(0,240,255,0.22)` (`VendingExperience.tsx:1752`).
  It does not brighten with the haul. The gauge bezel glow is a fixed
  `0 0 10px rgba(240,181,66,0.22)` (`AssayExperience.tsx:2628`). Same rule.
- The RG-C2 corollary is added, not merely preserved: gold on the cash hero only when
  net-up (C6), per `VendingExperience.tsx:1002-1004`.

**Anti-slop.**

- **No particle system, no confetti, no atmospheric drift** is introduced or retained.
  The room background is four static radial gradients with no animation
  (`AUTOMAT-DOODLE-SKIN-SPEC.md:108-111`: "Room (DOM, static — never phase-synced to
  canvas)").
- **The `.mote` is not a particle effect and must not be deleted.** One DOM node per
  confirmed dot collection, a fixed 520ms transit, a hard cancel on bust
  (`js/ui.js:131-136`, which already implements the fix assay shipped twice). That is a
  value-transfer animation tied to a real economic event, which is exactly the allowed
  category.
- The two moving things in the chassis are the gauge needle/arc (a real instrument
  reading a real value) and the press states. Nothing idles, shimmers, twinkles or
  breathes. The `LAMP_BREATHE_MS` ambient class of effect (`AssayExperience.tsx:180`) is
  **not** adopted: Swoobah Man's light source is a live CRT, and a second, slower
  ambient sway competing with it would be decoration without intent.
- The 38.5px rail flanks either side of the canvas are given content (marquee above,
  legend below, full stage width) rather than being filled with texture. Stretching the
  canvas to fill them, or spreading the column cards to fill leftover height, is the
  anti-pattern vault names at `VaultExperience.tsx:7769-7781`.

---

## 12. Verification checklist

Apply, then check each of these. Every one is objective.

**Values**
- [ ] No `#3df0ff`, `#ffc24d`, `#ff5470`, `#5a6090`, `#8189b5`, `#e4e8ff`, `#141a33`, `#2a3157`, `#3d4675` remains anywhere in `styles.css`.
- [ ] `#5B2BD9` appears in `styles.css` only inside `rgba(91,43,217,...)` on `html/body` background and `.crt` box-shadow. Never as a `border-color`, `background-color` or `color`.
- [ ] `#00F0FF` / `rgba(0,240,255,...)` appears in exactly four jobs: marquee `span`, gauge `#g-fill`, `.chip[aria-pressed="true"]`, `.cta`.
- [ ] `#f0b542` is the only gold in both `styles.css` and `js/game.js` `PAL.orb`.

**Geometry**
- [ ] At 1440x900: topbar / shell / statusbar all measure 904px wide; the stage track measures 560; the column measures 320; the gap between them measures 24.
- [ ] The canvas measures 448x576 (scale 2) and sits centred in the stage with ~38-39px either side.
- [ ] Every `<button>` measures at least 44x44 in the devtools box model. Check: `w-down`, `w-up`, each wager chip, each profile chip, `cta`, `btn-help`, `btn-debug`, each `[data-dir]`.
- [ ] Card padding reads `16px 16px 14px`; column gap reads `12px`; chip rows read `6px`.

**Material**
- [ ] Every `.card` and `#stage` shows a visible near-black outline, a thin gold inner frame 4px in, and two small rivets at the top corners.
- [ ] Every card label is gold with a hairline rule under it.
- [ ] The CTA is a cyan-outlined dim wash with cyan text, not a solid cyan slab.
- [ ] The gauge sits in a brass ring with a dark recessed face; the arc is one cyan hue; the needle and lit pips are gold.

**Behaviour**
- [ ] Tab through the page: the focus ring is white-neutral, never cyan.
- [ ] Press and hold any chip / key / CTA: it moves down 1px and the bevel inverts.
- [ ] Start a run: the CTA becomes a recessed dark readout, not a glowing disabled button.
- [ ] Settle a win and settle a bust: the CTA is pixel-identical in both.
- [ ] `?` opens a blurred overlay; clicking the backdrop closes it; no legend prose remains on the page.

**Mobile**
- [ ] Pixel 7 portrait (412x915): single column, `max-width` 560, the dock is pinned to the bottom with the d-pad and the CTA side by side, and nothing is hidden behind it.
- [ ] Pixel 7 landscape (915x412): still two columns; the canvas, the gauge, the CTA and the d-pad are all visible at first paint without scrolling.
- [ ] No horizontal scrollbar at 320px, 412px, 768px, 900px, 901px, 1440px.

**Contrast (any checker, 4.5:1 floor)**
- [ ] `rgba(240,181,66,0.78)` label over `#1B2330` — expect ~5.7:1.
- [ ] `#b7c1d0` over `#1B2330` — expect ~8.7:1.
- [ ] `#00F0FF` over `#0D0F15` on the CTA text.
- [ ] `#f0b542` over `#1B2330` on the 40px money hero.
