# SWOOBAH MAN · Brand Cohesion Audit

Auditor: swoobz-brand-cohesion-qa · 2026-08-05
Bar: AUTOMAT (`originals/vending/`, Tim-named reference) · `originals/assay/AssayExperience.tsx` · `originals/pulse/PulseExperience.tsx` · `originals/_shared/BetConsole/BetConsole.tsx` · `originals/vault/vaultCopy.ts` (tone authority) · `~/.claude/agents/SWOOBZ-DESIGN-SYSTEM.md` (color registry).

## Audit snapshot (IMPORTANT — the files were being edited while this audit ran)

Findings below are pinned to this exact working-tree state. If any file's md5 differs, re-run the two sweep commands in §7 before trusting line numbers.

| File | mtime | md5 |
|---|---|---|
| `index.html` | Aug 5 16:56 | `b7cde312d4176cf29db6c0a5a5282cc8` |
| `styles.css` | Aug 5 16:55 | `4747842c201280ad9fa8579786bfaa3e` |
| `js/ui.js` | Aug 5 16:45 | `07ff86923955e7b3f8c569d65c721d45` |
| `js/game.js` | Aug 5 16:55 | `5184ef5d4ceb3ffe9eb1bd00b3ecfac3` |
| `js/math.js` | Aug 5 16:33 | (labels unchanged since read) |

Between 16:24 and 16:56 the maker's own conform pass already fixed, and this audit CONFIRMS as now-clean: the `<title>` em-dash, the `ARCADE SCORE —` canvas em-dash, the cyan→gold→rose arc gradient (now one-hue gold — the single worst colour violation, gone), the violet maze + lilac/hot-pink/neon-green hunters (now teal ink + registry accents), the violet chassis glow, the mono-everywhere typography (now body-sans + mono opt-in), the stale `#3df0ff` cyan (now registry volt `#00f0ff`), and the unloaded Geist fonts (now Google-Fonts-loaded). Those are NOT re-listed as findings.

## Verdict

**FAIL — 6 rendered em-dashes (BLOCKER class), no SWOOBZ wordmark (HIGH), 1 rendered placeholder em-dash (HIGH), 9 MEDIUM, 4 LOW.** Everything else passes the shipped bar. All fixes below are mechanical.

---

## 1. Findings table

| ID | Sev | File:line | What is wrong | Exact replacement |
|---|---|---|---|---|
| B1 | BLOCKER | `index.html:92` | Em-dash in rendered eyebrow: `VOLATILITY — ALL EXACTLY 96%` | `VOLATILITY · ALL EXACTLY 96%` |
| B2 | BLOCKER | `index.html:128` | Em-dash in footer prose: `a junction — cornering gains` | `a junction. Cornering gains` |
| B3 | BLOCKER | `index.html:130` | Em-dash in footer prose: `the <b>WARDEN</b> — it looks` | `the <b>WARDEN</b>. It looks` |
| B4 | BLOCKER | `index.html:134` | Em-dash in footer prose: `on average — 96.00%.` | `on average: 96.00%.` |
| B5 | BLOCKER | `index.html:136` | Em-dash in footer prose: `Not a real-money build — see <code>…</code>.` | `Not a real-money build (see <code>docs/00-framework-audit.md</code>).` |
| B6 | BLOCKER | `js/ui.js:179` | Em-dash in the settled hint string: `(s.outcome.cappedOut ? ' — CAP' : '')` | `(s.outcome.cappedOut ? ' · CAP' : '')` |
| H1 | HIGH | `index.html:23` | Em-dash as empty-value placeholder, rendered on screen every load: `>— fps<` (distinct, lower class than prose em-dash per prior QA doctrine — but the house gate is ZERO rendered em-dashes) | `>– fps<` (en-dash U+2013 — the Assay settled-placeholder precedent) |
| H2 | HIGH | `js/game.js` (render pipeline, no site exists) | **SWOOBZ wordmark absent from the entire surface.** Every shipped Original embeds the brand mark: AUTOMAT scrolls the SWOOBZ wordmark through its canvas marquee (`VendingMachineCanvas.tsx:905-913`), Pulse fixes a maker's mark `SWOOBZ · VCM-2087` on the chassis (`PulseSceneBackdrop.tsx:254`). Swoobah Man has only its own game logo | Add the canvas watermark exactly as §2 below (primary, per the watermark standard: letters white 3-5% alpha, OO chain volt). Optionally ALSO the Pulse-register maker's mark in the topbar (§2b) |
| M1 | MEDIUM | `styles.css:165, 111, 200` | Micro-labels routed to `var(--body)` (sans). AUTOMAT routes ALL uppercase micro-labels to mono: eyebrow `VendingExperience.tsx:474`, sectionLabel `:487`, balanceLabel `:634`. Convention: mono = numeric/hero/STATUS; sans = prose | `styles.css:165` (.eyebrow): `font-family: var(--body);` → `font-family: var(--mono);` · same one-token swap at `:111` (.balance .k) and `:200` (.hero .cash .k) |
| M2 | MEDIUM | `index.html:74` + `index.html:127-136` + `js/ui.js:171-180` | Numerals inside sans prose render sans. Assay rule (brand-cohesion nit 2026-07-03, `AssayExperience.tsx:836-839`): every inline numeric value gets explicit Geist Mono | Apply the three blocks in §3 verbatim (`.stat`/`.num` classes + CSS + rewritten ui.js hint strings) |
| M3 | MEDIUM | `js/ui.js:61` | `font-family="var(--mono)"` as an SVG **presentation attribute** — `var()` is invalid there, the attribute is dropped, and the pip labels (`2x…5000x`, numerals) now inherit the page's SANS since the body went Geist Sans | Delete ` font-family="var(--mono)"` from the string at `ui.js:61` and add to `styles.css`: `#g-pips text { font-family: var(--mono); }` (style rules apply to SVG text and beat attributes) |
| M4 | MEDIUM | `styles.css:38, 299` + `js/game.js:55` | Danger hue `#ff5d5d` is off-registry. DS blood = `#FF4135` ("danger / loss / bust", the Pulse `T.danger` value). Three sites + one derived rgba | `styles.css:38`: `--danger: #ff4135;` · `styles.css:299`: `rgba(255, 93, 93, 0.3)` → `rgba(255, 65, 53, 0.3)` · `game.js:55`: `danger: '#FF5D5D',` → `danger: '#FF4135',` |
| M5 | MEDIUM | `js/ui.js:59, 61, 79, 80` | JS-generated gauge SVG still carries the pre-conform palette hexes, now orphaned: pip stroke `#3d4675`, label fill `#5a6090` (old navy structure hues, defined nowhere), lit colour `#ffc24d` (old amber; chassis gold is `#f0b542`). The static SVG in `index.html:47-62` was already conformed — the JS half was not | `ui.js:59`: `#3d4675` → `#282d37` · `ui.js:61`: `#5a6090` → `#5c6675` · `ui.js:79`: `lit ? '#ffc24d' : '#3d4675'` → `lit ? '#f0b542' : '#282d37'` · `ui.js:80`: `lit ? '#ffc24d' : '#5a6090'` → `lit ? '#f0b542' : '#5c6675'` |
| M6 | MEDIUM | `styles.css:43-44` (+ dead token `:25`) | Header claims "Every panel … shares ONE plaque material" (AUTOMAT), but panels use a bespoke 3-stop gradient `#171b23/#0f1219/#0b0e14` and the topbar a second gradient. AUTOMAT panels are FLAT: card `rgba(16,20,27,0.86)`, plaque `#14171d` (`VendingExperience.tsx:36-42`) — only KEYS are gradients. The correct AUTOMAT card value is already defined at `:25` as `--card-bg` and used nowhere | `styles.css:43`: `--card: linear-gradient(180deg, #171b23, #0f1219 70%, #0b0e14);` → `--card: var(--card-bg);` · `styles.css:44`: `--plate: linear-gradient(100deg, #0b0e14, var(--plaque) 55%, #0b0e14);` → `--plate: var(--plaque);` |
| M7 | MEDIUM | `styles.css:287` | Volt-cyan focus ring draws around the GOLD `.cta.gate` key — a cyan/gold adjacency moment on the one control that is deliberately gold. (Cyan focus rings elsewhere are a11y-standard and exempt) | Add after `:287`: `.cta.gate:focus-visible { outline-color: var(--value); }` |
| M8 | MEDIUM | `js/game.js:544` | The in-canvas `GATE` plate lights **volt-cyan** when live (`live ? PAL.player : PAL.textDim`), while every other gate cue is GOLD ("gold, because the gate is where your money is", `ui.js:153-155`; `.cta.gate` gold; gate charge fill gold). Cross-surface accent-role contradiction AND a 5th cyan job | `game.js:544`: `ctx.fillStyle = live ? PAL.player : PAL.textDim;` → `ctx.fillStyle = live ? PAL.power : PAL.textDim;` |
| M9 | MEDIUM | `js/math.js:53` | Volatility label `SAVAGE` is aggro-hype vocabulary — the register bar is factual difficulty words (AUTOMAT: `EASY · TIDE / MEDIUM · STORM / HARD · OBSIDIAN`, `vendingProvider.ts:42-46`; this file's own `STEADY/STANDARD/STEEP`) | `label: 'SAVAGE',` → `label: 'SHEER',` (completes the slope ladder steady→standard→steep→sheer, stays factual) |
| L1 | LOW | `styles.css:39` | Dead violet token: `--maze: #5b2bd9` is referenced by NOTHING (canvas palette moved to teal ink at `game.js:45`). A banned-family hex left in the token block WILL re-leak | Delete line 39 |
| L2 | LOW | `styles.css:45-46` | Fallback chains drift from the shipped exact strings (extra `SFMono-Regular, Menlo` / `-apple-system`). Harmless, but the shipped chain is the canon (`VendingExperience.tsx:54-55`, Pulse `T.fontMono/fontBody`) | `:45` → `--mono: "Geist Mono", ui-monospace, monospace;` · `:46` → `--body: "Geist", system-ui, sans-serif;` |
| L3 | LOW | `index.html:136` | `<code>docs/00-framework-audit.md</code>` points at a file that does not exist (`docs/` was only created by this audit) | Either add the file or change the clause to `Not a real-money build.` (delete `(see <code>…</code>)`) |
| L4 | LOW | `index.html:26` | The wager/balance unit is never stated anywhere on the surface. Shipped rule (Pulse `PulseExperience.tsx:100-102`): the unit is set ONCE by the hero row. Non-gating while the wallet is mocked | When wallet lands: `<div class="k">BALANCE</div>` → `<div class="k">BALANCE · USDC</div>` (or the ratified unit) — one site only, do not repeat the unit on chips |

---

## 2. H2 fix — SWOOBZ wordmark (exact code)

### 2a. Canvas watermark (primary — the watermark standard: letters static white ~3-5% alpha, OO chain volt)

Add to `js/game.js`, and call it in `render(s)` immediately after the `ctx.fillRect` background clear and BEFORE `drawMaze(s)` (inside the scaled `ctx.save()` block):

```js
/* SWOOBZ watermark — brand standard: full wordmark in the canvas background,
 * letters static white at ~4% alpha, the OO chain volt at ~5%. Drawn under
 * the maze so it never competes with play. */
function drawWatermark() {
  ctx.save();
  ctx.font = '700 30px "Geist Mono", ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  var cx = VIEW_W / 2, cy = MAZE_Y + (ROWS * TILE) / 2;
  var wOO = ctx.measureText('OO').width;
  var wSW = ctx.measureText('SW').width;
  var wBZ = ctx.measureText('BZ').width;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.fillText('SW', cx - (wOO + wSW) / 2, cy);
  ctx.fillText('BZ', cx + (wOO + wBZ) / 2, cy);
  ctx.fillStyle = 'rgba(0, 240, 255, 0.05)';   // the OO chain, volt
  ctx.fillText('OO', cx, cy);
  ctx.restore();
}
```

Call site in `render(s)`:

```js
    ctx.save();
    ctx.scale(scale, scale);
    drawWatermark();          // ← add this line
    drawMaze(s);
```

### 2b. Optional chassis maker's mark (the Pulse register, `PulseSceneBackdrop.tsx:254`)

`index.html` topbar, after the ENGINE button: `<span class="rtp-badge">SWOOBZ · SBM-224</span>`

---

## 3. M2 fix — inline numerals get mono (exact blocks)

### 3a. `styles.css` — add once (e.g. under the line-75 mono list):

```css
.sub.stat { font-family: var(--mono); }          /* gauge status row is data, not prose */
#cta-hint .num, .legend .num { font-family: var(--mono); }
```

### 3b. `index.html:74` — the gauge status row is status, not prose:

```html
      <div class="sub stat">
```

### 3c. `index.html:126-137` — full corrected footer (folds in B2-B5 + `.num` routing):

```html
<footer class="legend">
  <p><b>Arrows / WASD</b> or swipe to drive · <b>P</b> pause · <b>`</b> engine HUD.
     Start your turn <b>before</b> a junction. Cornering gains you about a tile on a pursuer.</p>
  <p>Every dot is <b class="num">+2%</b> and carries a <b class="num">~1.96%</b> chance of being your last. One dot hides
     the <b>WARDEN</b>. It looks like every other dot, and which one it is was decided by the
     server before you moved. Hunters cost you <b>time, not money</b>: contact is a stun and a
     knockback. Reach <b class="num">5000.00x</b> and the run auto-cashes.</p>
  <p class="warn">Your skill does not change your expected return. Cashing out on the first dot
     and playing to the cap pay the same on average: <span class="num">96.00%</span>. Arcade score has no cash value.</p>
  <p class="warn">Prototype: balance, wallet and the provably-fair commitment are <b>mocked
     client-side</b>. Not a real-money build (see <code>docs/00-framework-audit.md</code>).</p>
</footer>
```

### 3d. `js/ui.js:171-180` — hint strings with mono numerals (folds in B6):

```js
      el.ctaHint.innerHTML = '<span>Drive to the <b>GATE</b> to bank <b class="num">' +
        Math_.formatUsd(Round.liveValueLamports(s)) + '</b></span>';
```

```js
      el.ctaHint.innerHTML = s.outcome.won
        ? '<span>Banked <b class="num">' + Math_.formatUsd(s.outcome.payoutLamports) + '</b> at <b class="num">' +
          Math_.formatMultiplier(s.outcome.multiplierBps) + '</b>' + (s.outcome.cappedOut ? ' · CAP' : '') + '</span>'
        : '<span>The <b>WARDEN</b> was under dot <b class="num">' + (s.survived + 1) + '</b></span>';
```

---

## 4. What PASSES the shipped bar (verified, not sampled)

**Copy tone ("quiet expert at the table") — PASS.** Full rendered-string inventory audited: `SWOOBAH MAN`, `RTP 96.00% · every strategy`, `ENGINE`, `BALANCE`, `HAUL`, `CASH VALUE`, `DOTS/NEXT/MAX`, `SET YOUR RUN`/`RUN LIVE`/`RUN SETTLED`, `VOLATILITY · ALL EXACTLY 96%`, `START RUN`/`CASH OUT AT THE GATE`/`NEW RUN`, `Cash out by walking into the GATE`, `Drive to the GATE to bank …`, `Banked … at …`, `The WARDEN was under dot …`, `LAST RUNS`, `no runs yet`, `BUST n`, `PROVABLY FAIR`, `Commit a run to publish its seed hash.`, `seed hash/client seed/revealed seed`, footer paragraphs, aria-labels (`Lower wager`, `Raise wager`, `Haul gauge`, `Swoobah Man maze`, `Touch controls`, `Up/Left/Down/Right`), canvas strings (`SCORE`, `NO CASH VALUE`, `LAYER`, `GATE`, `PLACE A BET`, `START RUN →`, `READY`, `THE WARDEN`, `BUST`, `DOT n`, `BANKED …`, `PAUSED`), profile labels (`STEADY/STANDARD/STEEP` + M9). Zero exclamation marks, zero predictive copy, zero manufactured urgency, uppercase confined to status/eyebrow register, prose is sentence-case fragments — matches Assay/Pulse. `BUST`/`BANKED` are shipped vocabulary (Pulse `BUSTED` :1285, Assay `CRACKED = BUST` :1844). The RTP-honesty framing (`every strategy`, `ALL EXACTLY 96%`, the skill disclaimer) is exemplary transparency register.

**Banned words — PASS.** Case-insensitive whole-word sweep for jackpot/lucky/mega/massive/epic/legendary/hot/bonanza/huge/"you win"/"you won" across `index.html`, `styles.css`, all seven `js/*.js`, including aria-labels and canvas strings: zero hits. (All `win|won` matches are code identifiers `o.won`/`h.won`, never rendered.)

**Dutch leaks — PASS.** Whole-word sweep (je/jij/jouw/niet/geen/inzet/winst/speel/klik/druk/wacht/opnieuw/terug/volgende/kies/elke/alle/…) across all files: zero hits in rendered strings. (The historic `INZET` string in shared `BetConsole.tsx:108` is a code comment describing the RUG OR RICHES panel — not a leak, and not imported here.)

**Cyan accent economy — PASS after M7/M8.** The chassis self-documents a 4-job budget (marquee span `styles.css:95`, glass interior spill `:137` — now teal maze-ink, chip-selected `:243`, commit CTA `:256`) matching AUTOMAT's doctrine "cyan = player/interactive" (`VendingExperience.tsx:9`). Canvas volt = player only. The two stray cyan moments are M7 (focus ring on the gold key) and M8 (live GATE plate). No cyan touches gold or any warm surface after the maker's arc-gradient fix — hero row is text-white vs gold, gauge is one-hue gold, black plates separate the canvas GATE label. The player sprite transiting the gold gate tile is diegetic sprite overlap, not chrome material contact — ruled not a violation.

**Dark-glass register — PASS with M6.** Room `#07090d`, plaque `#14171d`, ink borders, hairlines, no light-mode surface anywhere. The pure-`#000` CRT interior is the authored in-canvas phosphor void (game spec §6.2) — the chassis around it is plaque, so the DLv2 no-pure-black rule (a chassis rule) is not violated.

**Typography — PASS after M1/M2/M3.** Body Geist Sans + opt-in mono list (`styles.css:74-78`) is the correct shipped convention; Geist/Geist Mono are now actually loaded (`index.html:11-14`, the maze-runner zero-build precedent); canvas fonts use the shipped mono chain.

**Canvas palette — PASS (post-conform).** Walls are documented Pulse-hologram-ink derivations (`#126873` family), orbs/gate registry gold, player registry volt, hunters `#FF2E7E` magenta / `#3DDC97` + `#9FB6E8` (AUTOMAT tier-LED tokens) / `#F2F3EF` bone / `#98A1B3` fog — token-sourced, with the game-doctrine comment ("no hunter wears blood, gold or volt") preserved. `gateIdle #3A2B10` is a documented dimmed-gold filament — acceptable quantised ramp.

---

## 5. Check-by-check summary (the 8 asks)

| # | Check | Verdict |
|---|---|---|
| 1 | Typography (sans body / mono numbers, fallback chains) | PASS after M1, M2, M3 (+ L2 chain alignment). Mono-everywhere already fixed by maker |
| 2 | Colour / cyan economy, warm+cyan & gold+cyan bans | PASS after M7, M8 (+ M4, M5 hue drift). The banned cyan→gold arc blend already fixed by maker |
| 3 | Dark-glass / panel material vs shipped | PASS after M6 (flat plaque, not bespoke gradients) |
| 4 | Copy tone | PASS, one label flag (M9 `SAVAGE`) |
| 5 | Em-dashes | **FAIL — 6 prose instances (B1-B6) + 1 placeholder (H1). List is exhaustive** (incl. `—` escapes; every other hit in the tree is a code comment, which is allowed) |
| 6 | Banned words incl. aria | PASS — zero hits |
| 7 | SWOOBZ wordmark | **FAIL — absent (H2, code supplied)** |
| 8 | Dutch leaks | PASS — zero hits |

## 6. Fix order

1. B1-B6 + H1 (seven one-line string edits — clears the em-dash gate)
2. H2 watermark (one function + one call line)
3. M4, M5, M8 (hex swaps — closes all colour drift)
4. M1, M3, M6, M7 (CSS one-liners)
5. M2 (footer block + two ui.js strings), M9, L1-L3

## 7. Re-verification commands (run after fixes, and after ANY further edit)

```bash
# em-dash: rendered strings only (comments excluded by eye — expect ZERO hits in html body / JS quoted strings)
grep -n "—" index.html
grep -rnoE "'[^']*—[^']*'" js/*.js

# banned vocab + Dutch
grep -rniE "\b(jackpot|lucky|mega|massive|epic|legendary|hot|bonanza|you win|you won)\b" index.html js/*.js styles.css
grep -rniE "\b(je|jij|jouw|niet|geen|inzet|winst|speel|klik|druk|wacht|opnieuw|kies|elke|alle)\b" index.html js/*.js

# orphaned hexes (expect zero once M4/M5/L1 land)
grep -rn "3d4675\|5a6090\|ffc24d\|ff5d5d\|5b2bd9" index.html styles.css js/*.js

# wordmark present
grep -n "drawWatermark\|SWOOBZ" js/game.js
```
