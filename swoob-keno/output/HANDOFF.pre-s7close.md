# HANDOFF — SWOOB KENO + the Swoobz Originals framework v1

**This is Swoob Keno's own brief.** Read it top to bottom, then `framework/FRAMEWORK.md`. User is **Tim**
(writes Dutch, reply in Dutch). He decides design, art and every credit spend. Nothing here is in git.

Working dir: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export`
This game: `swoob-keno/` — standalone, zero-build, no dependencies. Opens over `file://`.

```
node serve.mjs 5330           →  http://localhost:5330/     (only for a phone or Puppeteer)
node math-check.mjs && node validate.mjs && node rtp.mjs 20000     (all three must print OK)
node _shot.mjs 5330 output/shots      (real renders: desktop 1440x900 · Pixel 7 · iPhone 14 Pro; VIEW them)
```

## 🟥 SESSION 6 (2026-09-21, Fable 5.1, claude-mix OPENAI profile) — PHASE 1 BUILT, DUAL-VERIFIED FAIL, ESCALATED TO TIM. READ THIS, then S5 CLOSE below.

### 0. How to start
1. `~/CLIProxyAPI/claude-mix.cmd` + startup check (this session: proxy on, OPENAI 39/2/10/7/1/1, probes game-designer = claude-opus-5, codotty = gpt-5.6-sol(high)). Tim fixed the launcher's helper model (ANTHROPIC_SMALL_FAST_MODEL / ANTHROPIC_DEFAULT_HAIKU_MODEL = claude-haiku-4-5-20251001, rule added to AGENTS.md § 1 line 139): after a RESTART WebSearch works in mix mode → Phase 0 research becomes possible (gpt-5.6-luna researcher, then game-designer distils into docs/HIT-RULES-D14.md). Check with one WebSearch first.
2. `node serve.mjs 5332`. Gates: `node math-check.mjs && node validate.mjs && node rtp.mjs 20000 && node _shot.mjs 5332 output/shots` (_shot now asserts + exits non-zero).
3. Tree of record for this block: `output/phase1-tree-hashes.txt` (15 files). Pre-Phase-1 copy: `output/pre-phase1/` (js, framework, _shot.mjs — NOT index.html, my omission; index.html sha went cb284abb → 02458339). Diff: `output/phase1.diff`. Notes: `output/phase1-verify-notes.txt`.

### 1. What happened
- Jev route Phase 1 → codotty_sol 0.94 (conf 0.92), spec_first noul 0.48 → no spec gate, judgement 0.82. `output/jev/s6-phase1-route.json`.
- codotty (gpt-5.6-sol) built Phase 1 items 1-7: new js/cannon.js + framework/timing.js, game.js overlap (10-hit 5445 ms), cannon beat, swell/rock, phone harbour, easing family + pointerdown ack, defect closure, d14 numeral, 50 CSS `-ms` custom props single-source. Money files byte-identical (pins unchanged). Report: docs/PHASE1-BUILD-LOG.md. Its own three verifier rounds do NOT count (Jev noul "maker-dispatched verifier is independent" = 0.06).
- Jev verify route → verotty_opus 1.00 (conf 1.00). `output/jev/s6-phase1-verify-route.json`.
- **verotty (opus) r1: FAIL** — acceptance FAIL, regression PASS, security PASS, performance FAIL. 0 blockers, 2 MAJOR, 7 MINOR. Renders `output/shots-verotty-r1/`, log `~/.claude/agents/logs/run-20260921T0000Z-verotty.md`.
- **second-opinion (fable, diff-only): DISAGREE**, 5 MAJOR. Two settled by the orchestrator as facts: forceDraw pre-exists (pre-tree round.js:87, DEV-gated) and reconcilePickBoat is `.hit`-aware (game.js:62). Three stand.
- Design hook flagged Geist font (index.html:10) and `.spent-foam` border (arcade.css:716): both classified false positives (DS typeface of record; foam arc is drawn with border+radius+clip). Nothing changed.

### 2. Findings for the fix round (owner codotty, then FRESH verotty + second-opinion)
MAJOR (agreed by both or measured):
- M1 arcade.css:869-875 phone harbour top-band L: 412x915 = 40.29 (pass), **393x852 = 37.23 (fail, bar > 40)**. Add 393x852 to the probe.
- M2 game.js:356-370 long tasks at 4x CPU during the 10-hit ceremony: 76 ms and 125 ms (law: none > 50). Cause = synchronous post-settle store.set + renderMeta + round.next. Defer past the ceremony.
- M3 (second-opinion) js/cannon.js:91 `throw` after `round.commit()` with no try/finally → balance debited, busy stuck, round.next never called = a new hang-a-round path. Wrap the presentation loop so any throw still reaches round.next.
- M4 (second-opinion) game.js:332-336 pick/unpick SOUND now fires on pointerdown regardless of whether togglePick changed state (full card, locked board). Item 5 asked for the VISUAL ack on pointerdown only.
- M5 (second-opinion, needs a TIM/RG-C5 ruling, see §3) arcade.css:763-766,788 no-win chest brightened .72/.60 → .94/.92 to separate spent from no-win; the dim WAS the anti-LDW mechanism for unpaid hits.
MINOR: V14/V9 bars overshoot by setTimeout drift (82.5 / 453 ms vs ≤ 80 / ≤ 450) → motion-director tolerance ruling or CSS-clocked stop; V15 stagger +19 ms; numeral height 53-55 % vs 55-60 (crop definition unrecorded; contrast 5.43-6.29:1 fine); `--hit-flash-delay-ms` 0 vs spec 100 unrecorded; motion.js RUNG_MS dead literal + game.js:324 `% 3400` duplicates --rock-period; gunForCell not nearest for the middle column in portrait (8/40) and 4/40 desktop; `.board:has(.impact-hit-stop)` pauses the 25 s swell 80 ms per hit (fixed clock drifts); harbour only in `portrait`, landscape phone = coal; pick-boat will-change + infinite anims = ~30 layers (the ≤ 2 claim is raft-face only); "teal bloom off" only hides per-cell .burst; _shot asserts nothing about timing/chests; diff of record lacks index.html + styles.css.

### 3. TIM RULED (2026-09-21, verbatim "a ja b winst c prima moet zo dopamine gevoel geven zodat ze longer sticken")
- (a) In-draw hit acknowledgement (cannon + flash + boat→chest at every hit, also in a round that ends below wager) = ALLOWED. The hit is information; settlement of a sub-wager round stays silent and unlit (already proven). M5 therefore NOT a defect on this axis.
- (b) Exact 1.00x return = WIN. `won = payout >= wager` (game.js:341) stays as is.
- (c) No-win chest at 94 % brightness = FINE. Design intent: the hit itself must give the dopamine feeling so players stick longer (retention). The dim is not an anti-LDW mechanism any more; the only LDW guard is: payout < wager → settlement silent + unlit.
- Order: RESTART FIRST for Phase 0 research (WebSearch works after restart), then the fix round with M1-M4 (M5 dropped) + HIT-RULES cadence in one codotty round → fresh verotty + second-opinion.
- RG-C5 caveat for the fix brief: the in-draw hit feedback must stay IDENTICAL for every hit regardless of bet, pick count, running hit count or eventual payout (it already is, verotty measured no correlation).

### 3b. TIM RULED (2026-09-22, S7): CANNON = SPINE RIG + TURBO 100
Verbatim: "ja het moet wel een animatie rig hebben soort van recoil met vuur wanneer hij het schip raakt en als ze op turbo zetten met 100 spins zal t hele dopamine hit zijn".
- The cannon gets a REAL animation rig (rigotty, gpt-6-astra, via spine-mcp): recoil + muzzle fire, with a distinct fire/impact beat when the shell HITS a ship. Replaces the procedural cannon in js/cannon.js as the source of the motion (wiring stays in JS). Moves from "not planned" to Phase 4 item 0, or earlier if the fix round is green first.
- TURBO mode with 100 rounds (autoplay) is wanted: the whole sequence must be one dopamine stream. OPEN for the designer + RG-C5: autoplay-100 is a regulated feature (loss limit, stop-on-win, visible stop button, no acceleration of feedback over the run); per-hit feedback must stay identical in turbo, only cadence compresses. game-designer rules the turbo cadence in HIT-RULES-D14; rg-c5 reviewer signs it before codotty builds it.

### 3c. TIM RULED (2026-09-22, S7, after seeing output/shots-s7-board/): TILE CONTENT SCALE + NUMERALS + MOTION
Verbatim: "de nummers in de tegels zijn niet heel mooi die moeten echt aligned. de schepen/kisten zien er nog steeds te klein uit, niet zoals de artifacts generation waar we heen zouden gaan. het moet echt een grotere kist en schip zijn, gescaled met de tegel. en wanneer gaan we alles een motion geven?"
- NUMERALS: must be truly aligned (one baseline, one optical centre per cell, identical size across 1-40; the current cream numerals sit visibly off-centre and vary). Owner: codotty in the fix round; autisk measures per-cell bbox centre vs cell centre (tolerance ≤ 2 px) + identical cap height across all 40.
- SHIP + CHEST SCALE: the boat (picked) and the chest (hit) must SCALE WITH THE TILE, like the `/assetgeneration` build preview that set the direction, not the small corner sprites now. Target = the artifact-generation look; numeric floor = the existing "≥ 55 % hull" rule is too low for Tim, so hull/chest occupy ≥ 70 % of the cell's shorter side (artotty may raise). Numeral stays legible over/beside it (≥ 4.5:1). Owner: codotty (CSS scale + placement) first; if the sprites lack resolution at that size, plateotty re-cuts at 2x (Phase 3 spend, ASK).
- MOTION: Tim asks when everything gets motion. Answer of record: cannon Spine rig (rigotty) right after the fix round; ambient life (dolphin, gulls, campfire, sails, caustics) = Phase 4 rigotty; chest/boat per-hit motion = cadence already in HIT-RULES; sound = Phase 2. Show Tim the board again after the fix round + the rig, before any spend.

### 3d. S7 FIX ROUND STOPPED ON QUOTA (2026-09-22) — TREE IS HALF-EDITED, NOT VERIFIED, NOT OF RECORD
codotty (gpt-5.6-sol) was dispatched with A (M1-M4) + B (HIT-RULES cadence) + C (turbo/autoplay-100) + D1 numerals + D2 ship/chest scale + E minors. It died mid-run: `429 usage_limit_reached` for gpt-5.6-sol(high) via provider codex. Rule 2: NO substitution, the round is INCOMPLETE. No PHASE1B-BUILD-LOG.md, no s7.diff, no shots-s7-fix.
State left behind: money files (js/math.js, js/round.js, framework/fair.js, store.js, rank.js) still match output/phase1-tree-hashes.txt = pinned OK. Seven presentation files differ from the Phase-1 tree of record: js/game.js, js/cannon.js, js/chest-ceremony.js, framework/motion.js, framework/arcade.css, index.html, styles.css (+ _shot.mjs). A complete pre-copy exists: `output/pre-s7/` (index.html, styles.css, js/, framework/, _shot.mjs, probes). To ROLL BACK: copy output/pre-s7/* over the tree, then `sha256sum -c output/phase1-tree-hashes.txt` must print all OK. To RESUME: a fresh codotty run reads this block, diffs live vs output/pre-s7/ to see what it already did, finishes the brief, and produces the log + diff + hashes; then FRESH verotty + second-opinion.
Rigotty cannon rig (gpt-6-astra) is blocked on the same tree being green first; Tim's open call (impact beat on ship vs cannon) still unanswered.

### 3e. S7 DAY 2 (2026-09-23, Opus 5.5 orchestrator, NATIVE, profile ALL-CLAUDE 42/6/10/1/fabi) — FIX ROUND BUILT, RIG BUILT, VERIFYING
- Startup check: native (no proxy), validator ALL-CLAUDE OK, probes verotty = claude-opus-5-5, second-opinion = claude-fable-5-1. codotty/rigotty now on claude-opus-5-5, so the sol quota wall of §3d is gone.
- Jev: fix-round resume → codotty_opus55 0.79 (conf 0.73) `output/jev/s7-fixround-resume-route.json`; rig → rigotty_opus55 0.82 (conf 0.76) `s7-cannon-rig-route.json`; verify → verotty_opus55 0.98 (conf 0.97) `s7-verify-route.json`.
- codotty RESUME = PARTIAL: all items A-F built, 4 gates pass, money sha OK, frozen tree `output/s7-tree-hashes.txt` (19 files, verified OK), diff `output/s7.diff` (10 files), log `docs/PHASE1B-BUILD-LOG.md`, shots `output/shots-s7-fix/`. Timing probes only passed on a pre-final run (machine at 94-100 % CPU on the final tree). D1 numerals ≤ 1.52 px off-centre; D2 boat 75-76 %, chest 72-73 % of cell side. installRig({leadMs, fire, impact}) seam in js/cannon.js. Open: lid rises 3-5 px into gap above cell; phone win plate under autoplay pill; igaming-compliance has not signed A1-A10.
- Orchestrator eye on shots: numerals now centred (Tim's ask met); chests bigger but the numeral sits ON the chest (cells 1/13/28) = clutter → proposal: numeral to a small corner badge when the cell is occupied (artotty to rule). Phone TURBO/AUTO circles overlap the title bar corners.
- rigotty = BUILT, self-check only: `art/r3/rig/` (cannon_tl/tr/bl/br/left/right.json, impact.json, swoob_rig.atlas/png, WIRING.md, render/ sheets+gifs). Anims: idle, fire 320 ms, fire_turbo 145 ms, fire_reduced, puff_a/b/c; impact hit 240 ms, splash 300 ms. V30-V32 self-check pass. **BLOCKER for desktop: the four desktop gun plates face AWAY from the board** (muzzle fx fires off-screen); phone guns OK. measure.json recoil axes were wrong (bl/br 175-179° off) → rig uses barrel axes measured from plates. Hit-stop excludes the cannon (designer to confirm). Missing plates for plateotty (SPEND, ask Tim): 4 desktop gun cuts facing the board, clean bases under guns, desktop cuts without scenery, barrel separate from carriage, water-column plate, splash_3 re-cut.
- second-opinion (fable, diff-only) dispatched on output/s7.diff; verotty (opus 5.5) dispatched 4-axis with a CPU-load rule (> 60 % = COULD NOT RUN, never pass). OneDrive sync was at ~85 % CPU. gateotty on the rig NOT yet run (after verotty, to keep the machine quiet).
- **second-opinion (fable) = DISAGREE, 3 MAJOR + 7 MINOR.** Orchestrator settled: MAJOR 3 (motion.js removed COUNT_MS/RUNG_MS, countMoney now needs a 5th arg) REFUTED by repo-wide grep: only 3 callers, all in keno js/game.js:428/488/489, all pass 5 args; no other importer. MAJOR 1 (turbo compresses the hit beat 430→260, chest-land, splash, raft dip) = the code FOLLOWS HIT-RULES §2.2 (hit beat is in the COMPRESSED list, 260 ms floor); the orchestrator's brief to fable was stricter than the spec → routed as an RG-C5 ruling to swoobz-rg-c5-qa (Jev rgc5_qa_sonnet 1.00, `output/jev/s7-rgc5-route.json`), which also signs A1-A10 (never signed at Phase 0). MAJOR 2 (open chest lid overflows the cell ≤ 7 %, measured but never asserted) STANDS → Tim/artotty: accept or contain. MINORs for the next codotty round: JS timing literals game.js:525-526, suppressClick swallows one keyboard PLAY after a pointer round (game.js:837-846/486), recovered round returns null → autoplay net line understates (game.js:683-698/805-807), frozenTurbo written never read (793), resize mid-draw forces a layout read (215/217), impact hit-stop 80→60 without derivation, portrait .ground darkening .22→.10 outside the brief.
- **swoobz-rg-c5-qa (sonnet-5) = FAIL, 1 CRITICAL** (`output/rgc5-s7/SIGNOFF.md`). A1-A10 all PASS; FIXED list byte-identical normal vs turbo (flash/hit-stop/ceremony-hitstop not in html.turbo, audio.js untouched). **Disputed turbo hit-beat compression = COMPLIANT-WITH-CONDITION, condition met** (pre-run frozen mode, not outcome-coupled, 260 ms floor) → second-opinion MAJOR 1 CLOSED. CRITICAL (A8/A4): js/game.js:529 `return settled;` in runRound()'s catch is fixed before the finally's `settled = await round.settle()` (:539) → an error-recovered round is dropped from autoplay played/wagered/returned (js/game.js:592-596): the mandated end-of-run summary + live `n/N · net` pill can understate. Same defect as fable's MINOR. MEDIUM: V37 (negative-net summary probe) not implemented. LOW: game.js:394-395 timing literals; frozenTurbo dead field.
- **verotty (opus 5.5) = FAIL, 0 BLOCKER, 3 MAJOR** (`output/verotty-s7/NOTES.md`, tree 19/19 OK, money OK). MAJOR: (1) game.js:428 balance count-up started at commit is not cancelled on error recovery → display shows 999.00 while ledger is 1009 (2/3 injection points); (2) M1 arcade.css:920 luminance holds at swell phase 0 but drops below 40 at 12.5 s (iPhone 38.97, 393x852 39.51) → gate on the MIN over 4 swell phases + add margin; (3) styles.css:59 autoplay pill covers the win plate on all 3 phones (2408 px²). MINOR: M1 instrument can't tell harbour from flat teal; numeral on chest = clutter (5.7:1 only via glow, 3.57:1 on chest); lid +4-5.5 px into gap; spent-foam arc (arcade.css:749) strikes through centred numerals (S7 regression); boat covers 69 % of hit flash; will-change base class 56-64 layers. Eye (b) TURBO/AUTO overlap NOT confirmed (5 px gap). **Performance + ALL timing probes = COULD NOT RUN (CPU 68-100 %, OneDrive sync) = MISSING verification.**
- Jev r2: fixes → codotty 0.82 (conf 0.76), taste → artotty 0.82 (conf 0.76), `output/jev/s7-r2-route.json`. artotty dispatched FIRST (read-only ruling → `output/artotty-s7/RULING.md`) so codotty r2 does everything in ONE round: verotty 3 MAJOR + rgc5 CRITICAL (return-in-catch) + fable/rgc5 MINORs + artotty ruling. Then fresh verotty (on a QUIET box) + second-opinion + gateotty on the rig.
- **gateotty (opus 5.5) on the rig = FAIL** (`art/r3/rig/VERIFY-gateotty.md`, md5 of all 16 rig files unchanged). V30/V31/V32 PASS (≤ 1.5e-13 px, 0 cut-offs, all 6 guns, steady + jittery clocks) and normal-fire beat sheet PASS on every row, recoil axis correct on all 6. **BLOCKER: the six gun plates were cut from the OLD backdrop (`backdrop/revision-20260919/previous-*.png`, 0 px match); the game ships `backdrop/desktop-d14.png` on desktop AND phone (arcade.css:916,920), which has its OWN painted cannons at the lower towers facing the board** → the desktop "facing away" problem = rig aligned to a picture the player never sees. Hit burst does NOT deliver Tim's "vuur wanneer hij het schip raakt": 12 % of cell lit at impact (gate ≥ 30 %), 58 % fire-coloured (≥ 60-70 %), 11 % white (≤ 8 %) → knobs: burst scale 0.75→1.25 (1.5 at 140 ms), flame radius 31.5→38, shards start ≥ 25 % out, + an orange flame plate (plateotty). Refuted: fire_turbo halves the kick-out too (peak +40/overshoot +75/settle +105); blur patch shows ~200 ms not 100, 26-38 % of gun area. WIRING.md must say: start clip + set start time INSIDE the animation frame, AFTER the update (else 20-69 px drift, up to 18 cut-offs in turbo). Ruling: hit-stop excluding the cannon is RIGHT; fix HIT-RULES T3 line 70 + cadence row 5a to "struck cell only". Muzzle flash reads as candle then grey steam, detached up to 19.5 px from the recoiling barrel.
- NEXT for the rig (SPEND, ask Tim): plateotty re-cuts the guns FROM desktop-d14.png (the shipped backdrop; muzzle toward board, clean base via inpaint, separate barrel) + orange flame plate + wider muzzle flash → rigotty rebuild → gateotty re-verify. Phone backdrop question: d14 is used on phone too, so the phone guns must come from the same plate.
- **codotty r2 = DONE except timing** (log "Round 2" in docs/PHASE1B-BUILD-LOG.md, diff `output/s7r2.diff`, tree `output/s7r2-tree-hashes.txt` 19/19 verified, shots `output/shots-s7r2/`). A1 display = ledger after recovery at 4 injection points (+ a second leak on the win path found and fixed, game.js:423/514/574); A2 phone dark veil removed, min over 4 swell phases desktop 53.20 / Pixel 7 45.87 / iPhone 41.68 / 393x852 42.21, gate now also needs image detail and fails flat teal on all 4; A3 pill moved bottom-left on phones, 0 px² overlap; B recovered round counted (game.js:556/585), V37 pass; C all 5 minors, layers 15 desktop / 18 Pixel 7 in pick phase (47/42 mid-draw); D artotty ruling built (badge top-left, open chest 90 %, boat 92 %, flash 92-93 % visible, foam ≥ 8.9 % below digit). Open: M2 unproven (boat idle wobble moved to main thread to cut layers); open-chest overshoot 1.12 lifts the lid ~4.8 % above the cell < 120 ms (artotty/motion-director); cadence/M2 NOT RUN (CPU 100 %).
- Orchestrator eye on shots-s7r2: badge-on-occupied reads well, chest is now the hero of the tile. Phone: old-backdrop gun sprites still drawn over the control bar (bottom-left + near CLEAR) = gateotty blocker; large empty teal band between pay ladder and controls on phones.
- MACHINE LOAD source (2026-09-23): 12 headless Blender processes `blender -b --factory-startup --python hard_clip_repair.py` from ANOTHER project + OneDrive sync. Not ours, not killed. Verification split: second-opinion (diff) + verotty r2 NON-TIMING now; a separate timing-only verotty (cadence, V9/V14/V24-V26, V33/V34, M2, fps) waits for a quiet box (< 60 % CPU).
- **second-opinion on s7r2.diff = DISAGREE, 3 MAJOR + 4 MINOR.** MAJOR: A1 fixed + probed on the WIN path only (loss-path recovery unmeasured); open-chest overshoot 1.12 violates "lid inside the cell" for < 120 ms every open and the probe computes but does not gate it (→ artotty re-rule or overshoot ≤ 1.067); M2 + cadence NOT RUN on the final tree while the boat rock moved to the main thread (@property --rock-angle) = exactly what M2 catches. MINOR: @property fallback (Safari < 16.4: boats flip ±1.6° discretely); V37(b) never asserts the live pill; A3 excludes the drawer toggle and phones < 390 px (at 320 px pill max-width collapses to 72 px); M1 texture threshold 6 + 25 s swell phases underived, luminance alone still can't tell flat teal. Items 1, 3-5 + pill forwarded to the running verotty r2 as an addendum.
- **verotty r2 (non-timing) = PASS, 0 BLOCKER, 0 MAJOR, 6 MINOR** (`output/verotty-s7r2/NOTES.md`, tree 19/19 before + after, money OK). Display = ledger after recovery 14/14 incl. LOSS paths (0.98x, 0x) → fable MAJOR 1 CLOSED by measurement. V37 3/3; pill 0 px² on 7 phones incl. 360/320 + drawer toggle; badge spread 0 px, 10.6-11.7:1 no glow; boat 92 % contained; flash 93-94 % visible; foam ≥ 8.9 % below digit; D1 ≤ 1.63 px; layers idle 14, 10 picks 15/18/18, mid-draw 44-53. Gates: "20/20 mutations caught · VALIDATE OK · picks 10 measured 94.950% exact 96.320% z=-1.52 OK · RTP OK", _shot 6/6. MINOR: overshoot 1.12 lifts the lid 2.86-3.96 px (4.83 %) for 11 ms (stays in the row gap; fix = overshoot ≤ 1.066); M1 flat-teal still passes brightness-only, texture term decides, iPhone clears 41.5 by 0.18 in its run; game.js:279 STOP label 0/10 while pill 1/10 (pre-existing); no-@property engines: boats snap ±1.6°; old gun sprites with hard rectangular edges over the phone bar (rig blocker); empty teal band 39-106 px between pay ladder and controls on phones.
- **DISAGREEMENT → TIM (not auto-merged):** open-chest overshoot 1.12: fable = MAJOR (violates "lid inside the cell"), verotty = MINOR (11 ms, inside the gap). Orchestrator recommendation: set overshoot to 1.066 (one CSS value, no downside) in the next codotty touch.
- **STATUS S7:** code tree s7r2 = verified on every axis EXCEPT timing (cadence, V9/V14/V24-V26, V33/V34, M2, fps) = MISSING verification, not a pass. NOT shippable until the quiet-box timing pass is green. Rig = FAIL (old backdrop). Spend question to Tim open (≤ $1.20: plateotty re-cut guns from desktop-d14.png + orange flame plate + wider muzzle → rigotty → gateotty).

### 3e-bis. TIM RULED (2026-09-23): "voor 1 prima 2 akkoord"
- (1) SPEND YES, cap $1.20: plateotty re-cuts the guns from desktop-d14.png + orange flame plate + wider muzzle flash → rigotty → gateotty.
- (2) Open-chest overshoot 1.12 → ≤ 1.066 AGREED (closes the fable/verotty disagreement); batched into the codotty rig-wiring round.
- (3) The "phone image" question was an orchestrator error: the 1082x2402 image was the orchestrator's own Pixel 7 screenshot metadata (412x915 @ DPR 2.625), not a picture from Tim. Question withdrawn.

### 3e-ter. plateotty on d14 guns (2026-09-23) — spend ≤ $0.40 of $1.20
- Jev plateotty 0.98 (conf 0.97) `output/jev/s7-plates-route.json`. Output `art/r3/gun-d14/` (MANIFEST.md, QA-art.md, PACK-LOG.md, qa_montage.png, handoff_rigotty.json).
- FACT: d14's painted cannons are EMPTY wooden carriages (no barrel). Only bl + br (lower towers), aiming −28.4°, ~10° off board centre, ~82 % on screen at 1440x900. Upper towers: no guns → drop tl/tr. PHONE portrait: NO gun visible (only backdrop x≈1028-1724 on screen); proposal `phone/bastion_bl/br.png` pinned in bottom corners at ~0.30 scale (aims ~45° off centre) — unseen in game.
- Mode A = carriage recoils (layers basepatch → carriage → occluder); Mode B = generated iron barrel (`barrel/`, 3.9-6.2° off axis). Base patch seam PASS (bl ΔL 3.73/ΔE 3.63 mean, br 2.44/2.56), ~60 % of surrounding detail. Rest composite (0,0) shift, fringe 0.70 px.
- Fire/muzzle plates are PROCEDURAL flat vector starbursts (orchestrator eye: clip-art look, off the painted d14 register). Gate conflict: gateotty's "≥ 30 % lit" is unreachable with fire-hue pixels on a tan raft (L > 143).
- Taste gate → artotty (Jev 0.78, conf 0.72, `s7-platejudge-route.json`) → `output/artotty-s7/RULING-GUNS.md`: Mode A/B, fire style (regenerate painted within ≈ $0.80?), redefined fire gate, phone placement, base patch. Then rigotty rebuild → gateotty → codotty wiring round (+ overshoot ≤ 1.066, STOP label, @property fallback, remove old gun sprites) → verotty + fable (+ timing on a quiet box) → show Tim.

### 3e-quater. artotty RULING-GUNS (2026-09-23) → plateotty round 2
- `output/artotty-s7/RULING-GUNS.md`: Mode B barrel (d14 shows barrels), tilt within ≤ 6.5° up / ≤ 1.5° other (pass), remap violet-grey iron rgb(87,74,85) → bronze (ΔE00 vs stone 11.1 → 15.4, free); barrel +3° kick, flash + shell follow the barrel axis. Fire = REPAINT in d14 style, 2 sheets × 3 frames (muzzle 292 ms, hit 250 ms, identical every hit). NEW fire gate replaces gateotty's luminance gate (real raft rgb(162,131,91)): changed area ≥ 45 % cell for ≥ 83 ms, ≥ 50 % fire-hue, ≥ 12 % brightness-contrast share, ≤ 2 % pure white, clear at 292 ms, must-fail flat orange disc. Phone = ONE bastion bottom-left, 0.30 scale (162×152 CSS px), right edge ≤ 35.3 % width, gun +15° toward board; teal band stays empty. Base patch accepted; stale shadow behind the right gun must go. **Tim gets ONE choice later, from a real phone screenshot: single gun bottom-left vs off-screen fallback.** Current build still shows old guns (broken upper-tower guns on desktop, top-down cannon + stray barrel tip on phone) → codotty removes them when the rig lands.
- plateotty r2 dispatched (Jev 0.86, conf 0.81, `output/jev/s7-plates-r2-route.json`), ≤ $0.80 remaining of Tim's $1.20.

### 3e-quinquies. plateotty r2 (2026-09-23) — $0.30, running total $0.70 of $1.20
- `art/r3/gun-d14/r2/`: bronze barrels (ΔE 5.4/5.1 to d14 barrel, 15.8 to stone; 1.45× d14 chroma; d14-exact alt kept), painted muzzle blast 3 frames (rotated onto barrel axis, F0 shrunk 0.58×) + painted hit fire 3 frames (fireball w/ scorch → flames + splinters → smoke ring) + additive core, 0 green over black/white; phone bastion_bl_r2 (162×151.8 CSS px, right edge 35.3 %, top 86.4 %, aim −49.6°) + mocks `r2/phone/mock_pixel7_bastion030*.png`; shadow removed from the static floor (seam PASS) and delivered as a layer that recoils with the cart; handoff `r2/handoff_rigotty.json`.
- Fire gate self-check: FAILS at 1 cell (desktop a 22-32 % vs 45), PASSES at 1.4 cells (desktop 52.9/64.9, phone 50.5/61.7); must-fail orange disc fails as required.
- Orchestrator eye: painted fire now matches the d14 register; phone bastion mock reads as part of the world (big step up from the top-down sprite). Three residuals (hit scale 1.4 cells, bronze chroma, F0 size) + floor +7.3/+4.8 L* sent back to the same artotty instance to rule as "R2 residuals" in RULING-GUNS.md. Then rigotty rebuild.

### 3e-sexies. artotty R2 residuals FINAL → rigotty v2 + plateotty floor fix (2026-09-23)
- R2 residuals (end of RULING-GUNS.md): hit fire 1.4 cells desktop + phone (F0 0.8 then full; spill ≤ 0.2 cell; 0 px overlap with neighbour numerals); barrel = `r2/barrel/barrel_<g>_alt_d14exact.png` (new gates: ≥ 8.5 ΔE from wood, ≥ 11 from stone, ≤ 8 from d14 barrel); muzzle F0 back to full size (~157 px, ≥ 0.75 × F1); floor revealed under recoil must be ≤ +3 L* (free fix).
- Jev: rig → rigotty 1.00, floor → plateotty 1.00 (`output/jev/s7-rig-r2-route.json`). rigotty builds `art/r3/rig/v2/` (bl + br desktop, phone bastion bl, WIRING call order for installRig); plateotty adjusts basepatch_r2_<g>.png in place (originals in r2/patch/pre-l-fix/). Next: gateotty on v2 → codotty wiring round → verotty + fable (+ timing on a quiet box) → Tim sees the board.

### 3e-septies. rig v2 BUILT (rigotty self-check PASS) → gateotty v2 (2026-09-23)
- plateotty floor fix ($0): basepatch_r2 bl +7.32→+0.15 L*, br +4.79→−0.03, seams PASS, md5 bl f855988b… br 2bc54278…; residual: ragged top edge of shadow_bl.png shows more against the darker floor.
- rigotty `art/r3/rig/v2/`: cannon_bl/br/phone.json + impact.json + swoob_rig_v2.atlas/png + WIRING.md. Clips: fire 320 ms (peak −18 % +3° at +80, overshoot +4 % at +200, still +260), fire_turbo 145 ms (peak +40, overshoot +75, still +105), fire_reduced 100 ms, muzzle_a/b 291.7 ms painted (0-42/42-125/125-292), hit 250 ms (1.4 cells, F0 0.8), splash 300 ms (round-1 plates), idle static. Self-check: V30/31/32 0 deviation, wrong call orders fail as they should; muzzle gap 0 px; rest (0,0) vs d14 + bastion; fire gate on cell 13 passes (a-e); must-fail disc fails (a) but PASSES (c) on a boat cell (covers dark sail) → gate soundness question; neighbour numerals 0 px, spill ≤ 0.17 cell. Missing plates: splash foam ring, water column, splash_3 clipped, idle sway.
- Orchestrator eye: muzzle fire + smoke + recoil read well on desktop bl and phone bastion; hit sequence clean. Flag: dark vertical band over ~left third of every frame of sheet_round_normal_bl.png (off-screen marker or artefact?) → asked gateotty.
- gateotty v2 dispatched (Jev 0.99, conf 0.99, `output/jev/s7-gateotty-v2-route.json`) → `art/r3/rig/v2/VERIFY-gateotty-v2.md`.

### 3e-octies. gateotty v2 = FAIL, 2 MAJOR (2026-09-23) → three parallel runs
- `art/r3/rig/v2/VERIFY-gateotty-v2.md`, md5 of 3467 v2 files unchanged. PASS: plates provably from shipped d14 (24/24 md5, carriages 97.8 % within 2/255), rest 0 px, WIRING tick order exact (wrong order fails), beat sheet normal + turbo, rig fire passes all 5 terms on 5 hosts, numerals 0 px, spill ≤ 0.170, barrel vs wood/stone pass (bl wood margin 0.23). MAJOR: (1) fire gate UNSOUND — flat #F58220 disc passes all terms (term c paid by covering sail/numeral) → fix: measure (c) on the fire layer over flat raft rgb(162,131,91), ≥ 20 % (real fire 26.3 %, discs 0.0 %); (2) floor under recoil on the displayed composite +6.5 (bl) / +13.1 (br) / +11.5 (phone), not ±3 (plateotty excluded the shadow layer; phone never fixed). Eye: the dark band on my sheet = sheet artefact (0.450× left of the viewport edge); at 1024x768 bl is 100 % off-screen. MINOR: F2 smoke 1.67 CSS px off barrel; barrel-vs-d14 sample undefined (2.9 vs 12.7); 4 flecks on barrel_bl; shadow_bl 53 px hard edge.
- Jev `output/jev/s7-v2fix-route.json`: plates → plateotty 1.00; gate ratify → artotty 0.67 (conf 0.56); wiring → codotty 0.89 (conf 0.85).
- Running in parallel: plateotty free plate fixes (same filenames, originals in r2/pre-v2fix/); artotty ratifies "Fire gate v2" + defines the barrel sample (appended to RULING-GUNS.md); codotty ROUND 3 = rig wiring (vendored Spine 4.3 runtime, file:// safe, installRig seam with WIRING tick order, desktop bl/br over d14 via cover transform, phone bastion overlay, old gun sprites removed, overshoot 1.066, STOP label, @property fallback) → `output/s7r3.diff`, `s7r3-tree-hashes.txt`, `shots-s7r3/`. Pre-copy `output/pre-s7r3/`.
- After: rigotty touch (F2 seat ~10 px back, 1024x768 off-screen note, re-export with fixed plates) → gateotty delta → verotty + fable on s7r3 (+ timing on a quiet box) → show Tim. NOTE: Spine Runtimes need a Spine editor licence — codotty states it, Tim decides.

### 3e-nonies. Fire gate v2 FINAL + plateotty v2fix (2026-09-23)
- artotty "Fire gate v2" (RULING-GUNS.md): term (c) measured on the fire layer over flat raft rgb(162,131,91), ≥ 20 % on the same 2 consecutive frames that pass (a), desktop + phone; must-fail SET = flat #F58220 discs at 0.8/1.0/1.2/1.4 cell + two-tone disc (pale 40 % core) at 1.0; real fire 26.3 % → rig passes unchanged. Barrel-vs-d14 sample = plateotty's D14_CAPS capsule strips per gun (bl (190,1205)-(400,1105) r32, br (2575,1215)-(2350,1110) r32 in d14.jpg px), new barrel shrunk 25 % of diameter, drop first 12 %/last 8 % of length, ΔE00 of means ≤ 8, capsule within 4 px of an edge = invalid.
- plateotty v2fix ($0): ragged patch gone (bl, br, phone), edge step ±3 L* every frame, shadow top edge hard px 53/47 → 0 (lobed shape remains, 6.4/5.4 px), barrel flecks 5 → 1 (wood ΔE 8.73 kept, fringe +29.6 → +17.6), seams PASS. gateotty reading C still +15.7/+16.5/+7.7 — ring is parapet shade (L* 39) vs adjacent floor 47; cannot reach ±3 without a ghost → sent to artotty to define the floor band ("Floor gate v2") + rule on the phone occluder's pale serrated wedge over the front wheel. New md5s: basepatch_r2_bl f3116b84…, br 8a9b8701…, bastion_bl_r2 3f46bd80…, shadow_bl 3ab7dddd…, shadow_br fa29a928…, barrel_bl_alt_d14exact d66a0a41… → rigotty must re-pack these six (+ F2 seat ~10 px back, 1024x768 note), then codotty re-runs its rig-data converter.

### 3e-decies. codotty ROUND 3 = rig WIRED, PARTIAL (timing unproven) (2026-09-23)
- Log "Round 3 (rig wiring)" in docs/PHASE1B-BUILD-LOG.md; diff `output/s7r3.diff`; tree `output/s7r3-tree-hashes.txt`; gates `output/s7r3-gates.txt` (4 gates exit 0, money byte-identical); probes `output/s7r3-probe/`, `_s7r3-probe.mjs` (13/14 groups pass); strips `output/shots-s7r3/strip-desktop.png`, `strip-pixel7.png`.
- Runtime: official spine-canvas 4.3.13 vendored unmodified in `vendor/spine-canvas-4.3.13/` (LICENSE + SOURCE.txt). **Licence: covers the game only if each user holds a Spine Editor licence → TIM DECIDES.** Rig data = classic script `js/rig-data.js` built by `node _build-rig-data.mjs` (`--check` flags stale data) → RE-RUN after rigotty's re-pack. Own draw loop for the additive impact core (spine-canvas ignores blend modes). `js/cannon-rig.js`: one gun canvas (desktop inside backdrop layer, bl+br remapped on resize; phone pinned bottom-left), pool of 3 impact canvases lent to the struck tile (above boat + flash, below numeral + badge); procedural cannon = fallback; forced throws in fire/impact/tick/load all settle + re-arm.
- All 6 old gun images removed (DOM, CSS, network). Overshoot 1.066 (lid −0.03 px; 1.12 control fails). STOP label = pill (0/187 mismatches). @property fallback smooth. Rest (0,0) at 1440x900 + 1920x1080. Idle = no redraws.
- file://: works in Firefox and Chrome-with-file-access; vanilla Chrome was already blocked before this round (module scripts).
- NOT proven: cadence/M2 NOT RUN (CPU 85-100 %); V30 on Pixel 7 failed 1 mode per full run during 2.3-2.5 s frame-delivery pauses (pre-r3 tree pauses too, 2/8 vs 3/8 runs); chest probe timing items fail + 2 hangs at CPU 100 % (same set on the pre tree).
- Open calls: phone fallback reading (bastion must clear the plaque vs literal "< 40 % → 0.24"); fire draws above the white flash; impacts still play under prefers-reduced-motion; `_s7-probe.mjs` stale (old guns, 1.12) → superseded by `_s7r3-probe.mjs`.
- Orchestrator eye on strips: desktop bl/br painted cannons fire alternately (flame + smoke + visible shell) → fireball + splinters on 13 → smoke ring → chest; upper-tower old guns gone. Phone bastion fires, impact identical. Reads as intended.

### 3e-undecies. plates DONE, rig re-packed, codotty round 4 (2026-09-23)
- plateotty v2fix2 ($0): phone occluder re-cut `r2/phone/occluder_phone.png` (bastion-local (114,201), 265x164): 0 px over the wheel at rest (was 297), edge RMS 0.13 px, notch smoothed into one scoop. Floor gate v2 passes every frame with ≥ 300 revealed px (bl/br/phone). artotty FINAL: min revealed area 300 backdrop px (thin frames = d14's own contact line, rest image must stay 0 px); phone parapet stays clean (no moving-shadow shade on the stone top). **Gun plates: no open rulings left.**
- rigotty re-pack ($0), `art/r3/rig/v2/` (prev in `v2/prev-v2fix/`): 7 plate md5s verified; cannon_bl 57de7372, cannon_br fdc82bfb, cannon_phone 66fd8a7b, impact 0bb802bc, atlas 964b1fd8 (2048x1024 first-fit), png 06429d1b, WIRING 131176ba. F2 smoke seated 19 px back (gap ≤ 0.39 px solid, previous 12-15.6). Fire gate v2 c_flat 26.5/26.1 desktop, 26.5/25.7 phone; must-fail set fails (0.0 % / 13.7 %). V30/V31/V32 unchanged 0/0/9-of-9. **New fact: aspect < ~1.36 (1024x768) → BOTH desktop guns off-screen** (symmetric crop) → WIRING: decide visibility per round, fall back to the bastion rig. F0/F1 muzzle flash edges still up to 4.0 px gap at the mouth edges (not changed). Turbo timing sentence in WIRING ready to paste into HIT-RULES §2.1.
- Load 2026-09-23 ~17:30: CPU 99-100 %; foreign Blender (~43 %), OneDrive, an orphan whole-disk `find / -path *node_modules/@esotericsoftware/spine-core/package.json` (PID 40608, parent gone, not killed), several spine-mcp/uv python servers, another project's vite on 5190.
- Jev r4 route: game_feel_engineer 0.52 / codotty 0.40, confidence 0.37 < 0.5 → POLICY DEFAULT codotty (builder of the wiring) — `output/jev/s7r4-route.json`. codotty round 4: re-run `_build-rig-data.mjs`, per-round gun visibility + bastion fallback for aspect < 1.36, retire stale `_s7-probe.mjs` assertions → `output/s7r4.diff`, `s7r4-tree-hashes.txt`, `shots-s7r4/`. THEN: gateotty delta on the re-pack + verotty + fable on s7r4 (timing only on a quiet box) → show Tim.

### 3e-duodecies. codotty round 4 DONE → final triple verification (2026-09-23)
- Round 4 (log "Round 4"): rig data rebuilt (7 md5s embedded, 25th region occluder_phone); visibility per round (mouth + ≥ 50 % rest px on screen, frozen at round start, re-decided at round end); desktop guns at 1440x900/1920x1080/1280x720, bastion at 1024x768/1280x1024/1180x820 (k 0.30, 0 px over board/controls), phones unchanged 0.30; stale `_s7-probe.mjs` guns group retired, D4 reads live overshoot, dead gunRect5 fault injection replaced by a real mid-round throw. Gates `output/s7r4-gates.txt`: math OK, validate 20/20, rtp picks 10 95.83 % z −0.52, _shot 6/6, money OK, `_s7r3-probe` 13/13, `_s7r4-probe` 3/3. Timing NOT RUN (CPU 77-96 %). Round-3 strips were overwritten by the r3 probe (now writes to its own folder; copies in `output/shots-s7r4/r3probe/`). Art call for artotty later: between W/H 1.36-1.49 d14's painted cannons are partly visible but silent while the bastion fires.
- Frozen tree `output/s7r4-tree-hashes.txt` 34/34 verified. Jev `output/jev/s7-final-verify-route.json`: verotty 1.00, second-opinion 1.00, gateotty 0.90. Dispatched in parallel: verotty on rounds 3+4 (→ `output/verotty-s7r4/`), second-opinion on s7r3.diff + s7r4.diff, gateotty delta on the re-packed rig (→ `art/r3/rig/v2/VERIFY-gateotty-v2-delta.md`).

### 3e-terdecies. final triple verification — partial results (2026-09-23)
- **second-opinion (fable) on s7r3.diff + s7r4.diff = DISAGREE, 2 MAJOR.** MAJOR 1: `beginGunRound()` (game.js, before round.commit() inside the round's try; cannon.js ~166-175 → gunLayout → blockedRects reads getBoundingClientRect/checkVisibility + notifyLayout) has NO try/catch (endGunRound does) → a throw loses the PLAY press; no probe hits it (cellRect5 only throws in 'drawing'). MAJOR 2: the retired `_s7-probe` guns group asserted chosen === nearest per cell; nothing replaced "nearest VISIBLE gun fires" (s7r4.diff L379-408). MINOR: muzzle variant `r.n++ % 2` never reset (alternates by lifetime parity; OK only if muzzle_a/b are equal); file:// visibility uses a quad-fill fallback on tainted canvas (decision may differ from http near W/H 1.51); bastion overlap checked on the rest box only (fire frame may paint over controls). Unjudgeable from diff: vendored runtime hash, rig-data --check. All forwarded to the running verotty as an addendum to MEASURE.
- **gateotty delta on re-packed rig = FAIL on literal gate text, 0 MAJOR** (`art/r3/rig/v2/VERIFY-gateotty-v2-delta.md`, md5 manifest f48b2366… unchanged). Both round-2 MAJORs closed; motion byte-identical; phone occluder PASS (0 px over wheel, edge RMS 0.148/0.612, rear wheel 98.7 % hidden); F2 gap 0.0; flecks 5→1; fringe 29.6→17.6; shadow hard px 53→0; rest (0,0). Residuals are gate WORDING: floor 300 px raw vs after-exclusion (4 thin frames fail by 0.07-1.16 L*), revealed-side exclusions (−13.5 ↔ +5.7 L*), stone block = alpha ≥ 0.99 (42 px rim); barrel capsules touch the painted edge + d14.jpg ≠ shipped png by 60-65/255; c_flat on cell px = 20.11-20.21 % (margin 0.1-0.2) vs maker's 26.5 % (cell + ring). F0/F1 mouth gap 4.0-4.4 px for one 42 ms frame: accepted, no gate. → sent to artotty to close as "Gate wording v3 (final)".
- verotty on rounds 3+4 still running.
- **artotty "Gate wording v3 (final)" RULED** (RULING-GUNS.md): floor 300 px counted AFTER exclusions; exclusions apply to both sides; stone block = alpha ≥ 0.99 (rim exempt) → PASS. Barrel reference = d14.jpg (the shipped png has empty carts), capsules radius 20 (32 withdrawn), new barrel r16 at 20-88 % length, d14 barrels POOLED (same bronze, different light) → bl 3.09, br 1.12 PASS. c_flat basis = cell + 15 % ring (as the area term) → 26.1-26.6 %, controls ≤ 14.3 → PASS. **All rig art gates PASS, no art change.** Optional kept: F0 flash 3 px back (rigotty dispatched, Jev rigotty 1.00, `output/jev/s7-f0-route.json`, prev export in v2/prev-f0/); phone rim shadow: skip. codotty must re-run `_build-rig-data.mjs` after the F0 change.


### 3e-quattuordecies. verotty s7r4 = PASS non-timing → codotty round 5 (2026-09-23)
- rigotty F0 seat ($0): mouth gap bl 4.0→1.0, br 4.39→2.0, phone 4.2→1.0; only `muzzle_flash_0` x changed in muzzle_a/b; animation blocks byte-identical; new md5 cannon_bl 8c578bf1, cannon_br a3a5a5b0, cannon_phone 66ff13c4 (prev in v2/prev-f0/); floor gate 96/96 still pass.
- **verotty on s7r3+s7r4 = PASS non-timing, 0 BLOCKER, 0 MAJOR, 7 MINOR** (`output/verotty-s7r4/NOTES.md`). Tick order exact (20 rounds × 30 clips); rest (0,0) at 1440/1920/1280; bastion 0 painted px over board/controls across a firing round on 7 views; gun freeze 16/16; nearest visible gun 200/200; impact ≤ 1.35 cells, 0 px over neighbour numerals; forced throws settle; lid −0.03 px; STOP = pill 0/675; idle 0 redraws; gates "20/20 mutations · VALIDATE OK · picks 10 96.940 % exact 96.320 % z=0.60 · RTP OK", _shot 6/6; display = ledger 18/18; V37 3/3; V36 12/12; vendored runtime byte-identical to npm 4.3.13 (sha1/sha512); rig-data = source JSON; layers idle 15 (was 14), draw 43-48; 1 pooled impact canvas reused. Fire→impact 322.6-398.5 ms normal / 140.9-171.5 turbo at CPU 90-100 % = COULD NOT RUN. Fable MAJOR 1 measured as MINOR (lost press, no money, not stuck); fable MAJOR 2 behaviour correct 200/200 but the probe coverage gap is real. MINOR: autoplay pill inside the bastion box (covers the front wheel at 360x780, pill readable) → artotty; idle layers 15 → re-baseline; muzzle a/b identical (alternation harmless); quad fallback unreachable in tested browsers; impact spill hidden under right/lower neighbour tiles (one straight fire edge) → artotty; phone scale reading → artotty to ratify. Eye: desktop + Pixel 7 read as "cannon fires at my boat, hit burns, then a chest".
- Verifier disagreement on severity resolved by FIXING both (cheap), not escalated: codotty round 5 (Jev game_feel 0.58 / codotty 0.40, conf 0.44 < 0.5 → policy default codotty, `output/jev/s7r5-route.json`): try/catch beginGunRound + fault probe, restore nearest-visible-gun assertion for 40 cells, re-run rig-data converter. Then delta verify (verotty + fable on s7r5.diff) → SHOW TIM.

### 3e-quindecies. round 5 built; fable on s7r5.diff = DISAGREE (1 MAJOR on probe quality) (2026-09-23)
- codotty r5 (log "Round 5"): beginGunRound try/catch in js/cannon.js (keeps lastSelection or procedural; game.js unchanged); `_s7r5-probe.mjs begin` 6/6 (fails 6/6 on pre-r5 code); nearest-visible-gun over 40 cells 8/8; rig data rebuilt (--check current, 3 new cannon md5s). Gates `output/s7r5-gates.txt` (math OK, 20/20, rtp 96.200 % z −0.13, _shot 6/6, money OK; `_s7r3-probe` 13/13 on re-run at 57 % CPU). Tree `output/s7r5-tree-hashes.txt` 34/34 verified; diff `output/s7r5.diff` (992 lines incl. rig-data + probe).
- Jev `output/jev/s7r5-verify-route.json`: verotty 1.00, second-opinion 1.00.
- **fable = DISAGREE.** Old MAJOR 1 (lost PLAY press) CLOSED. Old MAJOR 2 only half closed → new MAJOR: the probe's "nearest VISIBLE" takes visibility from `gunLayout().guns[*].available` (the flag under test, diff 941/963) → circular; mode for d1024 logged but not asserted (956/977); gunPixels null → visible = mouthOn only (476). Fix = assert expected mode per view + mouth inside the viewport from the probe's own numbers + share ≥ 0.5. MINOR "beginGunRound return type changed" REFUTED by orchestrator grep: game.js:459 ignores the return. MINOR: Spine→procedural mid-session branch untested (near-unreachable); persistent-fault case relies on game.js's catch (recoveredViaCatch recorded, not asserted). Clean: rig-data only 3 cannon hashes, muzzle_flash_0 x = 3 px × attachment scale, no timing literals, no eval/fetch, RG-C5 per round.
- Waiting on verotty r5 (independent nearest-visible check with its own instrument + timing if CPU < 60 %). If behaviour is proven there, the remaining item is probe quality only → a few lines for codotty.

### 3e-sedecies-pre. verotty r5 (timing ran!) + codotty round 6 (2026-09-23)
- **verotty r5 = FAIL, 1 MAJOR (M2), 3 MINOR** (`output/verotty-s7r5/NOTES.md`). All r5 claims held: beginGunRound 11/11 win + 5/5 sub-wager + 5/5 zero, PLAY never lost (pre-r5 control fails 3/3); nearest visible gun 40/40 on 1440/1280/1024/Pixel 7 with its OWN instrument (behaviour proven; fable's circular-probe MAJOR was about probe quality only); F0 live gap ≤ 0.5 plate px. **TIMING RAN FOR THE FIRST TIME (CPU-gated): cadence 10-hit 5338-5342 ms (≤ 5380), shot 10 at origin+3059.7-3063.3, V9 max 439.9 (≤ 466), V14 61-69 (≤ 96), V25 loss 4234-4244 ≤ win, PLAY back 1.0-4.5 ms after last beat, V33 turbo 2742-2750 / loss 2056, V34 landing spread 4.6 ms, fire→impact 319.8-332.2 normal / 140.3-151.9 turbo.** fps not measurable headless. M2: 3/6 CPU-gated runs had 51-113 ms ceremony long tasks when CPU rose mid-run; quiet runs clean.
- Jev r6: game_feel 0.58 / codotty 0.39, conf 0.43 < 0.5 → POLICY DEFAULT codotty (`output/jev/s7r6-route.json`).
- **codotty round 6** (log "Round 6", diff `output/s7r6.diff`, tree `output/s7r6-tree-hashes.txt` 36/36 verified, gates `output/s7r6-gates.txt`, M2 log `output/s7r6-m2-gate.txt`, traces `output/s7r6-trace/`, probe `_s7r6-m2.mjs`): trace attribution = (1) one style recalc of ~105 elements from `.cell.win-hit-stop *` in framework/arcade.css + render rewriting PLAY/AUTO/:has() unchanged; (2) getComputedStyle timing reads forcing recalc in hit/status/ladder (7-125 profiler hits per round); (3) endGunRound layout read → 51-56 ms task. Fixed: timing cache per root class list (0 forced reads), render writes only changes, end-of-round layout check in its own task, probe polling → event wait. M2 gate 17/18 clean (1 turbo run 58 ms pure style/layout at CPU 47→45), idle control 6/6; A/B at synthetic 10-thread load 1/15 → 0/15; at 12-thread load 52.4/73.4 ms tasks remain with only 0.5/1.2 ms real work (CPU wait). **Remaining lever NOT applied (maker treated arcade.css as pinned): scope `.cell.win-hit-stop *` to the chest nodes (tested on a copy: 9.1 → 5.5 ms at 4x)** — or spread hit-stop over 2 frames (touches HIT-RULES §3.1) — or spec owner rules the M2 load condition. fable probe MAJOR fixed (visibility from probe's own numbers, expected mode asserted, must-fail control: forced-visible copy fires 40/40 from off-screen guns = fails as required). Procedural lock: one selection per round (control on old cannon.js moved 8 bursts). Gates: math OK, 20/20, rtp OK, _shot 6/6, money OK, _s7r3 13/13, _s7r4 3/3, _s7r5 all; cadence 5350 ms, turbo 2753. Maker slip: ran `chrome.exe --version` (may have opened a window in Tim's Chrome).
- Final verification of r6 dispatched (Jev verotty 1.00 / second-opinion 1.00, `output/jev/s7r6-verify-route.json`) → `output/verotty-s7r6/` + fable on s7r6.diff.

### 3e-sedecies-post. fable on s7r6.diff = DISAGREE → MAJOR REFUTED by orchestrator (2026-09-23)
- Round-5 probe MAJOR CLOSED (visibility from the probe's own numbers, EXPECTED_MODE per view, mutant control anchored).
- New MAJOR (suspicion): timing cache keyed on documentElement.className only; reduced-motion / viewport media queries or data-rig could change tokens. **REFUTED by grep:** every `--*-ms` token in framework/arcade.css + styles.css is defined ONLY under `:root` and `html.turbo`; none inside any @media block or attribute selector → the className key covers every token change; the code comment "html.turbo is the only thing that changes the tokens" is correct.
- MINOR for the next codotty touch: (1) cannon.js 706-720 deferred re-decide: if a gunLayout() call lands between endGunRound and the 0 ms timer, `before === new selection` short-circuits and the skipped notifyLayout leaves rig canvases placed for the previous selection (narrow); (2) probe must-fail controls can pass for the wrong reason (`fired === null` / empty burst list) → require control.mode === 'desktop' and 40 fired shots, and tenBursts in proclock.

### 3e-sedecies. TIM RULED (2026-09-23 evening): TRIPO 3D via Chrome extension for BOAT + CANNON
Verbatim: "je mag chrome extensie de tripo credits gebruiken voor boot en kanon generation en boot generation maak eerst je agents run af daarna mag je de update eerst de handoff voor keno dan ga ik de chat clearen daarna mag je verder vanaf handoff als ik t zeg zorg dat alles erin zit".
- PERMISSION: use Tripo credits through the Chrome extension (claude-in-chrome) to generate the BOAT and the CANNON (3D). Order Tim set: (1) finish the running agent run (codotty r6 + its verification), (2) update this HANDOFF with everything, (3) Tim clears the chat, (4) continue from HANDOFF ONLY when Tim says so.
- Review page for Tim (private artifact): https://claude.ai/artifact/NezqrNbkt2isjVuHonrcJd (v2). Its source lived in session scratch; in a new session update it by passing that URL as `url`.
- Tim's two open questions (asked on that page, unanswered): (a) Spine Editor licence (vendored spine-canvas 4.3.13 needs one); (b) prefers-reduced-motion: impacts still play (cannon already flash-only) - keep, or reduce the impact to a flash?

### 3e-septendecies. TRIPO BRIEF FOR TIM (2026-09-23 evening)
Tim asked for a markdown + folder so he can generate the boats, chests (and cannon) himself in Tripo. Delivered: `swoob-keno/tripo-brief/TRIPO-BRIEF.md` (Dutch) + `tripo-brief/ref/` (d14-full.jpg; d14 crops of 3 pick boats, beach chest, left/right cannon, galleon; current game sprites boat/chest closed-mid-open-coins/cannon barrel+carriage/raft tile; desktop render; `_contact.png`) + empty `tripo-brief/out/` where Tim drops GLBs: `boat.glb`, `chest-closed.glb`, `chest-open.glb` (or one chest with a separate lid part), `cannon.glb` (barrel + carriage separate if Tripo parts works), optional `boat-tier1/2/3.glb`. When GLBs land: render at the d14 camera (high 3/4, light upper-right) via Blender MCP, cut to game sizes (boat 432x488, chest 352x352, cannon fitted to the d14 tower plates), artotty taste gate, codotty/rigotty wire (chest lid rig, cannon barrel separate), full verify. Tim may instead let the orchestrator drive Tripo via the Chrome extension (permission §3e-sedecies), only when he says go.

### 3f. S7 RESUME POINT (next session starts HERE)
1. Startup check. Check CPU: `Get-CimInstance Win32_Processor` load; the 12 headless Blender `hard_clip_repair.py` processes belong to another project — do not kill.
2. When CPU < 60 %: timing-only verotty on tree `output/s7r2-tree-hashes.txt` (cadence ≤ 5380 ms, V9/V14 +16 ms tolerance, V24-V26, V33/V34 turbo, M2 long tasks at 4x CPU with the boat rock on the main thread, fps). If M2 fails: move the boat rock back to the compositor (≈ +20 layers).
3. Small codotty touch (one round, then fresh verotty + fable): overshoot 1.12 → ≤ 1.066 (if Tim agrees), STOP label = pill count (game.js:279), @property fallback for the boat rock, phone empty teal band (artotty to rule).
4. Rig, only after Tim's spend yes: plateotty re-cut guns FROM desktop-d14.png (the painted lower-tower cannons that already face the board; clean base via inpaint; separate barrel) + orange flame plate + wider muzzle → rigotty rebuild (burst scale 1.25→1.5, flame radius 38, shards ≥ 25 % out; WIRING: start clip inside the animation frame AFTER the update) → gateotty. Then codotty wires the rig via installRig() and removes the old gun sprites. Then show Tim the board.
5. Fix HIT-RULES text: T3 line 70 + cadence row 5a hit-stop = "struck cell only" (gateotty ruling); §2.1 list all 7 clips + turbo recoil timings (peak +40, overshoot +75, settle +105).








### 4. DO NEXT, in this order (nothing open for Tim; no credits needed for steps 1-5)
1. Startup check (AGENTS.md § 1). Then ONE throwaway WebSearch: if it still 400s on claude-haiku, the launcher fix did not take; tell Tim, do not work around it.
2. Phase 0a research: Jev-route, expected gpt-5.6-luna (wotty or markt-onderzoek-assistent). Brief = HANDOFF S5 §3 wording + `output/jev/hit-satisfaction-research-route.json`; output `docs/RESEARCH-HIT-SATISFACTION.md` (game-feel numbers, Stake/Hacksaw hit choreography, retention science, sound psychology, 12 ranked techniques each with RG-C5 status). Tell it Tim's ruling in §3 (hits may celebrate; the LDW guard is settlement-only).
3. Phase 0b distil: game-designer (claude-opus-5) → `docs/HIT-RULES-D14.md` per PLAN Phase 0 (adopt / adopt-with-constraint / refuse per technique, one Jev choice each, logged in the doc). Gate: motion-director reads for bans, rg-c5 reviewer signs the constraint list. Also let it rule the V9/V14 tolerance question (MOTION-SPEC-CHEST.md:134,139) and record `--hit-flash-delay-ms` 0 vs spec 100.
4. Fix round: ONE codotty (gpt-5.6-sol) run = M1-M4 from §2 + the HIT-RULES cadence retune (values only via the CSS `-ms` props) + the minors it can close for free (RUNG_MS dead literal, `% 3400` → read --rock-period, gunForCell nearest-corner for the middle column, add 393x852 to the probe, diff of record must include index.html + styles.css). M5 is DROPPED (Tim §3). Money files stay pinned; hashes in §0 of S5.
5. Freeze tree → FRESH verotty (opus, 4-axis, own instruments) + second-opinion (fable, diff-only, diff built from a COMPLETE pre-copy this time). Disagreement → Tim. Then artotty r3 on the live composite (PLAN Phase 1 last line).
6. Only after 5 passes: Phase 2 sound (codotty from AUDIO-SPEC-D14.md, retimed 340 ms/88 BPM → 300 ms/100 BPM per codotty's note; audition gate first, nobody has heard it), then Phase 3 art (≈ $0.90 + $0.30, ASK before spending), Phase 4 ambient rigs, Phase 5 gates.
7. Impeccable design hook: Geist font (index.html:10) and `.spent-foam` border (arcade.css:716) are FALSE POSITIVES (DS typeface of record; foam arc drawn with border+radius+clip). Not suppressed in config (Tim has not confirmed); expect them to re-fire.

### 3-old. Open for Tim (answered above, kept for the record)
1. **M5 / anti-LDW boundary (RG-C5 ruling):** (a) in-draw hit acknowledgement (playHit + flash + chest transform DURING the draw) in a round that ends below wager — inside or outside the anti-LDW law? Settlement itself is proven silent/unlit. (b) `won = payout >= wager`: exact 1.00x lights and sounds — keep or make it strict? (c) no-win chest at 94 % brightness vs the old 72 % dim.
2. Go for the fix round as listed in §2 (codotty → fresh verotty + second-opinion)? Or first Phase 0 research after the restart, so HIT-RULES can retune the cadence in the same round?
3. Still open from S5: numeral look (default d14 cream bevel was built; verotty measured it, fine).

## 🟥 SESSION 5 CLOSE (2026-09-20/21, Fable 5.1, claude-mix OPENAI profile) — READ THIS FIRST, then `docs/PLAN-S6-RETENTION-ALIVENESS.md`

### 0. How to start (5 minutes)
1. `~/CLIProxyAPI/claude-mix.cmd` (sol/astra/luna impossible on native). Startup check per `~/.claude/agents/AGENTS.md` § 1
   (this session: proxy on, OPENAI 39/2/10/6/1/1, probes game-designer = claude-opus-5, codotty = gpt-5.6-sol(high)).
2. `node serve.mjs 5332` → http://localhost:5332/ is the GAME (desktop = d14 harbour, raft cells, boat→chest); the art record is
   http://localhost:5332/art/r3/preview/index.html (newest block on top). Artifact publishing does not work in mix mode.
3. Jev before every dispatch (`node ~/.claude/scripts/jev.mjs req.json`, shape `~/.claude/memory/jev-request-shape.md`; this
   session's 9 requests in `output/jev/*.json` are templates). NEW RULE (Tim 2026-09-20): doubt between doing it yourself and an
   agent id is ITSELF a Jev choice — put `orchestrator_direct` in the criteria. Log choice/probabilities/confidence per dispatch.
4. Gates after any game edit: `node math-check.mjs && node validate.mjs && node rtp.mjs 20000` + `node _shot.mjs <port> output/shots`
   (NB `_shot.mjs` only LOGS, no assertion, and its fixed 4.8 s "settled" shot lands mid-ceremony now — fix is Phase 1 item 6).
   Money files hash-pinned: js/math.js c5cf993d… · js/round.js faca2e52… · framework/fair.js 7dfba4b2… (unchanged all session).
   Frozen-tree hashes of the verified build: `output/d14-chest-tree-hashes.txt`.

### 1. Tim's rulings this session (all answered, none open except §4)
- d14 = YES ("d14 ziet er goed uit"). Rafts must LIE like d14's; picking a number shows a BOAT on that raft.
- WIN GRAMMAR: pick = boat · ball hits the pick = boat becomes a closed TREASURE CHEST · round pays = all chests SPRING OPEN with
  coins · miss = boat sinks, raft stays visibly spent.
- After seeing it: "underwhelming — smooth effect, boten levendiger, environment leeft niet, geen muziek en kanonschoten; echt
  zoals in de foto als ref". Then: RESEARCH the most satisfying hit animation for max short-term retention (dopamine on hit),
  sound + effects in service of it, and PLAN everything after it → `docs/PLAN-S6-RETENTION-ALIVENESS.md` (Phases 0-5).
- Jev arbitrates Fable-vs-agent doubt (saved: ~/.claude/memory/jev-arbitrates-fable-vs-astra.md + CLAUDE.md).

### 2. What exists and works (verified, desktop)
Raft cells (art/r3/deck/raft_cell.png tan d14 plank, + lit f23c4158… real lit wood, + glow, + shadow), pick boat, chest set
(closed/mid/open/coins/shadow), cleaned d14 plate (art/r3/backdrop/desktop-d14.png, LOCAL inpaint, native 2752x1536, $0),
wiring: js/chest-ceremony.js (new) + js/game.js 13-54/89-125/249-304 + framework/arcade.css 507-781 implementing
docs/MOTION-SPEC-CHEST.md (pick pop 220 · hit transform 430 · sink 280 + spent raft · win: 80 ms hit-stop, chests open in
reading order @70 ms, mid→open overshoot, glow two-hump, one coin layer per chest · no-win dim). verotty r2: old MAJOR closed,
21/23 probes PASS, gates green, 0 long tasks @4x CPU, timing identical across 3 payouts. State shots: output/shots-chest/
(taken with the OLD flat lit raft; installed lit raft only in art/r3/deck/composite-proof-lit.png). Judge crops: art/r3/deck/_judge/.

### 3. What is NOT good yet (backlog of record, owners in the plan)
verotty r2 FAIL 2 MAJOR: M1 numeral on the LIT plank 1.2:1 fill (stroke carries it at 3.2:1) · M2 coins sprite = 10 blobs/1 node
vs spec 12. second-opinion DISAGREE: _shot.mjs fixed-time settled shot + no assert · .hit-flash z 6 over the numeral 42 ms ·
chest-ceremony.js:95-99 inverted fallback guard (can hang a round) · CSS/JS timings duplicated (300 vs 180). artotty r2 REVISE
3/3/2/2/2: lit raft L 179/sat 123 vs d14 204/145 (cream-white not gold) · raft sat 119 vs 150, one vertical seam vs 3 planks,
logs not darker · numeral outline reads as UI (d14: bevel + cast shadow, 55-60 % of face, no contour) · chest mahogany+brass vs
d14 cream+silver · spent = cold grey slab, collapses with no-win · board-wide teal bloom = UI · coins = banned symmetric fan ·
phone still coal (plate parked after 2 fails; attempt 2 = base, brief must say WHERE props go in frame-%).
aliveness-director 10/30 BLOCKED: idle life 0 (static; on phone the harbour does not exist, arcade.css:767 gate), depth 1,
playHit fires 320 ms before the ball lands, everything silent, generic ball instead of a cannon. Particles: none (keep).
AUDIO-SPEC-D14.md written (synth-only, 88 BPM so shots land on 8ths, coins+sink = ONE round cue, loss silent) — NOBODY HAS
HEARD IT; audition gate first. RESEARCH-HIT-SATISFACTION.md does NOT exist: wotty (luna) stopped correctly — `WebSearch` fails in mix mode with
`400 unknown provider for model claude-haiku` (the tool's internal model can't route through the proxy; aliveness-director hit the
same on WebFetch). NOT a quota/substitution case: it is infrastructure. Do Phase 0 research in a NATIVE session
(`~/CLIProxyAPI/claude-native.cmd`, luna is impossible there, so dispatch `markt-onderzoek-assistent`/a claude-opus-5 researcher
or search yourself), brief verbatim in `output/jev/hit-satisfaction-research-route.json` + the plan Phase 0; OR fix the proxy's
haiku route first (CLIProxyAPI config: map claude-haiku* to a real model).

### 4. Open for Tim (only one)
NUMERAL on picked/hit rafts: (a) artotty's d14 look = cream glyph, top bevel, warm cast shadow, big, no outline, never shrunk
(orchestrator's recommendation, DEFAULT if unanswered) · (b) verotty's = restore the dark badge background for a guaranteed 7:1.
Everything else in §1 is ruled. Phase 0 needs the research → native session or proxy fix (see §3). No credit is needed for Phases 0-2; Phase 3 art ≈ $0.90 + phone $0.30 → ask before spending.

### 5. Money + housekeeping
r3 spend ≈ $4.56 / 8 (this session $1.50: sprites 0.45 + chest/raft 0.45 + lit 0.30 + phone 0.30; inpaint $0).
Kill your own server PID when done (5332 was the orchestrator's; agents used 5333-5337, all cleared). Puppeteer profiles in %TEMP%.
Cross-project memory written: jev-arbitrates-fable-vs-astra.md; camera-before-luminance-gates.md addendum (text-contrast gate
on a light anchor face = category error: give the glyph its own region).

### 6. Learnings (S5)
- Three independent verifiers (verotty, artotty, second-opinion) converged on ONE defect (miss == idle) — that is the item to
  fix first, always. · A gate pair "match the anchor's brightness" + "4.5:1 text on it" is impossible on a light face; plateotty
  correctly refused; write the glyph's own region into the brief. · Edit models keep what they like; the LOCAL native inpaint
  (patch cloning + Poisson) cleared 48 rafts for $0 after two paid AI fills failed. · A maker that runs its own verotty/artotty
  inside its task is still the maker's loop; the independent pass is the orchestrator's. · Jev at conf 0.37 → policy default,
  say so (spec-first went to animotty on that rule and it paid: 23 probes came out of it). · "Underwhelming" decomposed to
  numbers: idle life 0, depth 1, sound lead 320 ms, no causal agent — the fix is the cannon, not more polish on the chest.

## 🟥 SESSION 4 CLOSE (2026-09-19/20, Fable 5.1, claude-mix OPENAI profile) — READ THIS FIRST, then `art/r3/D14-GAP-PLAN.md`

**TIM HAS LOOKED AT NOTHING AND ANSWERED NOTHING from this session.** He ended it with "ik heb nog niks bekeken of
beantwoord dus onthou dit". Every "decision" below is the orchestrator's working assumption, not a ruling. The next session
starts by SHOWING him the preview and ASKING the questions in §4 before spending a credit.

### 0. How to start (5 minutes)
1. Launch `~/CLIProxyAPI/claude-mix.cmd` (astra / sol / inpaint work is impossible on native). Startup check per
   `~/.claude/agents/AGENTS.md` § 1 (this session: proxy on, profile OPENAI 39/6/2/10/1/1, probes verotty = claude-opus-5,
   plateotty = gpt-6-astra(high), both real names).
2. `node serve.mjs 5332` from this folder and open **http://localhost:5332/art/r3/preview/index.html** for Tim. That page
   is the whole visual record of the session, newest block on top. Artifact publishing does NOT work in mix mode (the
   proxy token blocks the claude.ai login); serve locally, or publish from a native session.
3. Before every dispatch: one Jev call (`node ~/.claude/scripts/jev.mjs req.json`, shape in
   `~/.claude/memory/jev-request-shape.md`; the seven requests of this session sit in `output/jev/*.json` as templates).
   Log choice / probabilities / confidence in the dispatch line. Confidence < 0.5 → policy default, say so.
4. Gates after ANY game edit: `node math-check.mjs && node validate.mjs && node rtp.mjs 20000` (all OK at close) and
   `node _shot.mjs <port> output/shots` (overflow 0). Money files (`js/math.js`, `js/round.js`, `framework/fair.js`) are
   hash-pinned; codotty's report carries the unchanged SHA-256s.

### 1. What happened (chronological, with the money)
| step | agent (id) | result | $ |
|---|---|---|---|
| backdrops regen on the old rect | plateotty (astra) | PARTIAL: band gates pass, scene missing (65 % dead tiles under the board) | 0.90 |
| judge | artotty (opus) | REVISE both; voided the impossible 4.5:1 cell-vs-timber line → 3.0:1 non-text on the gutter ring + a cell bevel (spec §7 amended in place); ranked residuals; phone blocked on layout | 0 |
| desktop density re-roll | plateotty | FAIL on its own gates but visibly the d14 register; orchestrator accepted it AS A PLATE (option 1); superseded the same evening, see below | 0.30 |
| phone one-cannon regen | plateotty | killed mid-run after Tim's rejection; its single generation had already missed the rect | 0.30 |
| **Tim's rejection** | — | "dit lijkt er totaal niet op: het board is te klein, pay table inklapbaar zoals Stake, 4 torens waar de kanonnen in staan"; then "we willen anker d14"; then "gebruik blender om de kanon te maken als het nodig is" | — |
| layout rebuild | codotty (sol) + verotty (opus, 3 rounds → PASS) | **BUILD GREEN**: board 54 % wide / 88 px cells / centred like d14; paytable + history + ranks in a Stake-style left drawer (closed by default, key `swoobkeno:layoutDrawerOpen`); one bottom plaque; four 322×322 corner-free blocks on desktop, 158×158 bottom-left on phones; `html.gfx` = transparent board panel + 1 px bevel / 2 px contact shadow; `_rects.mjs` → `art/r3/live-rects.json`; miss-number contrast 3.09 → 7.06:1 | 0 |
| d14 gap analysis | promptotty (astra) | `art/r3/D14-GAP-PLAN.md` (transcribed by the orchestrator: promptotty has no Write tool). Verdict: our plates had the WRONG CAMERA (near-overhead vs d14's elevated three-quarter) because every brief said "preserve the overhead plate"; rebuild the backdrop FROM d14 via image-edit + a geometry guide; cells = one reusable raft sprite; Blender only for the cannon | 0 |
| d14 edit proof | plateotty | 2K proof via `fal-ai/nano-banana-pro/edit` (d14 + guide): **identity kept** (camera, masonry, beach, both galleons, four towers) but the board region still holds d14's numbered rafts; the two lower towers already carry a wooden carriage; no 16:10 on the endpoint, so 48 px mirrored top/bottom | 0.15 |
| board fill | inpaintotty (astra) | FAIL: `flux-pro/v1/fill` removed the rafts but returned 1440×800 (not native 2752×1536) and invented a dark circular rim; outside-mask pixels byte-identical (0 diff) | 0.21 |
| **r3 cumulative** | | | **≈ 3.06 of 8.00** |

State on disk: `art/r3/backdrop/desktop.png` = the density re-roll (old camera, superseded, do NOT ship);
`art/r3/backdrop/phone.png` = the morning two-cannon plate (old rect, superseded). The d14 lineage lives in
`art/r3/backdrop/revision-20260919/d14/`: `desktop-proof-native.png` 2752×1536 = THE keeper so far (`desktop-proof.png`
there is actually the 1440×900 preview), `d14-guide-desktop.png`, the rejected fill + mask + numbers. Boats / dolphin /
tentacle / cut guns / deck / fx from 2026-09-18 are untouched (hash-checked every run), but the cut guns belong to old
plates and boat tiers 1-2 have cream sails (d14 picks are black-sailed). Live layout shots: `output/shots-layout/`.

### 2. Learnings (cross-project ones also in ~/.claude/memory/, see §5)
- **A camera mismatch cannot be prompted away.** Four backdrop rounds passed their luminance gates and all looked wrong,
  because the brief locked the wrong camera. Gate the CAMERA first (tower sidewalls / hull sides visible: yes/no) before
  any band statistic. The numbers were honest every time; they measured the wrong thing.
- **Layout before plate.** A 36 %-wide board next to a 320 px paytable column can never composite like a 54 % mockup.
  Reshape the DOM to the anchor's proportions, export the REAL rects, then generate. Tim saw this in one glance.
- **Edit models keep what they like.** nano-banana-pro/edit reproduced d14 faithfully and ignored "remove every raft" in
  the same prompt. Two removal strategies failed (prompt, mask fill). Do not try a third of the same kind: hide the region
  under game sprites (route 1 in §4) or shrink the hole.
- **Mask-fill models change resolution.** flux-pro fill returned 1440×800 for a 2752×1536 input. Check the output size
  BEFORE measuring seams; never upscale a fill.
- **Two contradictory gate lines = a category error, not a tie.** 4.5:1 (text) vs band ≤ 115 was impossible; the fix was
  WCAG 1.4.11 non-text 3:1 plus a bevel, ruled with a number, spec amended in place.
- **The water rms ≥ 5 gate was mis-calibrated** on one measurement of one plate (all 232k windows of the next plate sat
  below 5, native water included). Re-derive it on d14 before reusing.
- **Producers leave debris**: a 17 MB Puppeteer profile landed in `art/r3/backdrop/revision-20260919/browser-profile/`
  (delete it; later briefs said "user-data in %TEMP%" and that held). promptotty cannot write files: ask for the report
  in the reply and transcribe, or brief plateotty to write it.
- **Jev readings that steered**: plate producer plateotty 0.71 (conf 0.61); judge cohesion_gate 0.70 vs artotty 0.28
  (policy overrode: spec §8 names artotty, the cohesion gate runs last); phone plate plateotty 0.97 (0.95);
  shrink-board-for-one-cannon noul 0.28 (superseded by Tim's rejection); layout → codotty 0.96 (0.94), spec needed 0.42;
  d14 advice → promptotty 0.80 (0.73), one-plate-from-d14 0.77; d14 plate producer plateotty 0.51 vs direct 0.49
  (conf 0.26 → policy); board fill → inpaintotty 1.00 (0.99), mask model 0.92. artotty's gate-conflict ruling: 1.00.

### 3. Do next, in this order
1. Show Tim the preview. Ask §4. Nothing that costs money until he answers.
2. Board region (his route): **route 1** = plateotty makes the d14 raft-cell sprite (D14-GAP-PLAN "Raft cell sprite",
   one keyed tile, $0.15 + 1 correction), codotty wires it as the `.cell` background under `html.gfx`, then inpaintotty
   clears only the SLIVERS still visible between and around cells with small masks (≤ 60 px), never one big hole.
   **route 2** = one more nano-banana edit on the proof ($0.15, uncertain). **route 3** = board from y 330, cells 71 px,
   then a native-resolution fill of the smaller hole.
3. Then the 4K desktop final via the same edit recipe with a 16:10 reframe instruction (no mirroring); promote to
   `art/r3/backdrop/desktop.png` only after artotty (opus) judges the live composite; keep `pre-d14/` copies.
4. Blender cannon (Tim: yes if useful): rigotty or plateotty on astra, ONE model, four orientations under one world light
   (D14-GAP-PLAN "Blender"), recoil layer from the same object, RGBA at 4×; replaces the wooden carriages painted on the
   two lower towers (inpaint those two small patches). Then gateotty on the recoil.
5. Phone plate from the same d14 reference + `live-rects.json` pixel7 / iphone (D14-GAP-PLAN "Phone"), one cannon
   bottom-left (Tim's earlier wish, unconfirmed), $0.30.
6. Boats: darken the sails of tiers 1-2 locally ($0); dolphin + tentacle to rigotty; FX atlas packing (only loose PNGs
   exist today).
7. codotty: wire sea / fx canvases + the toggle + a material pass on the chrome (D14-GAP-PLAN "chrome": weathered teal
   wood, bronze edge, cream type; the coal-glass DS panels read as a different product on the harbour, artotty 2/5).
8. Gates: verotty, mobile-touch (drawer + plaque are new), jesse ("do I get that the corner cannons fire when a ball hits
   MY boat?"), rg-c5 (rank cannons, bet-tier boats, ambient life is not reward), cohesion gate, autisk; snapshot of record.

### 4. Open questions for Tim (nothing answered yet)
1. Is the d14 proof (preview top block, left image) the plate? Identity yes / no.
2. Board region: route 1 (raft sprites hide d14's own rafts, slivers inpainted) / route 2 (one more edit) / route 3
   (smaller board from y 330)?
3. Top row vs beach + hulls (beach ends y 274, hulls y 326, board starts y 235): A cells 80 px + board 40 px down /
   B cells 71 px from y 330 / C repaint the scene higher in the 4K pass.
4. Confirm: one cannon on the phone (his 2026-09-19 wording), Blender for the cannon, the chrome material pass.
5. Still open from before: a second named win tier, risk tiers, audio never judged, radar parked.

### 5. Housekeeping
- Delete `art/r3/backdrop/revision-20260919/browser-profile/` (17 MB Chrome debris).
- `docs/ART-BUILD-SPEC-R3.md` §7 contrast line was amended 2026-09-19 (3.0:1 gutter ring + bevel); its water rms gate
  and its "overhead" wording are WRONG per D14-GAP-PLAN and need a rewrite before the next plateotty round.
- Kill your own dev-server PID when done (this session ran 5332; plateotty used 5331, codotty 5333, all cleared).
- Cross-project memory written this session: `~/.claude/memory/camera-before-luminance-gates.md` (MEMORY.md has the line).

## 🟨 NEXT SESSION = OPENAI PROFILE, READ `docs/ART-BUILD-SPEC-R3.md` FIRST (Tim, 2026-09-18 late evening)

Tim: "zet alles klaar voor de volgende sessie, bedenk hoe alles moet werken, zodat ik dit in een sessie met OpenAI
kan oppakken en jij het niet twee keer hoeft te doen." So the Fable session STOPPED building and wrote the complete
plan: `docs/ART-BUILD-SPEC-R3.md` (idea · state on disk · layer architecture · the three call sites in game.js ·
RG-C5/anti-LDW binding rules · keyframe tables for cannon / dolphin / tentacle / breathing set · perf gate · asset
inventory with gates · roster with concrete ids · ordered run-book · Tim's open decisions · budget). Start through
`~/CLIProxyAPI/claude-mix.cmd`, run the startup check, then spec §9 step 1. plateotty round 3 LANDED ($1.50, `art/r3/`): boats / dolphin / tentacle / cut cannons / FX are GOOD and KEEP;
the two backdrops FAIL the look (bible's dark-channel band = black void under the board; top cannons hidden by the
side panels; phone plate flat black) -> bible section 0 4b + spec section 7 amend the gate to a RAFT DECK under the
cells; step 1 regenerates only the backdrops. Learnings ledger has the PARTIAL verdict. A plateotty round-3 run was
still in flight when the spec was first written (CLAUDE profile, $8 cap, target `art/r3/`): if `art/r3/qa_montage.png` + `PACK-LOG.md`
exist, its passed classes are NOT regenerated (spec §2, last bullet).

## 🎨 SESSION 3 (2026-09-18, Fable 5.1) — Tim rejected the naval pack, 10 DIRECTION PREVIEWS delivered

Tim, verbatim intent: "ik vind het nog niet echt een hele game worden, het moet levendiger worden, samenkomen, je mag
meer veranderen, de schepen zien er ook niet mooi uit, maak 10 previews in fal zodat ik kan kiezen welke kant ik op wil."
So the round-2 pack in `art/gen/` (dark sea, grey grid, low-poly hulls) is REJECTED as a look, not as a mechanic; the
brief (picks = vehicles, four corners fire on a hit, tier by bet, count by rank, no-graphics toggle) still stands.

Delivered: `art/directions/d01.jpg … d10.jpg` (nano-banana-pro, 2752×1536, 16:9, $0.15 each, plus one mis-fired 1:1 of
direction 1 = 11 generations ≈ $1.65), `results.json` (prompt + fal URL per image), `contact.jpg`, `index.html` +
`web_d*.jpg`. Picker page = artifact **fc4b4925-9187-4d7e-a5f9-0571d9754217**. Each image is a full game mockup: environment,
8×5 board integrated into the world, picks as vehicles, four corner emplacements (one firing), HUD strip.
1 Tropical harbour midday · 2 Pirate cove sunset · 3 Storm armada night (= the current naval idea, alive) · 4 Neon harbour
2099 (only one inside the Swoobz coal/volt/gold palette) · 5 Toy bathtub fleet (biggest risk + biggest differentiator) ·
6 Deep-sea bioluminescent · 7 Sky fleet above the clouds · 8 Arctic aurora · 9 Space armada · 10 Lantern festival harbour.
Jev routing of record: orchestrator_direct 0.77 (plateotty 0.01, opus-then-plateotty 0.22), confidence 0.69; judgement
noul 0.95 → briefs written by Fable, fal called directly, no producer agent. Nothing wired, nothing in the game changed.

TIM CHOSE 1+2 ("we gaan richting de 1 en 2") = TROPICAL PIRATE HARBOUR. Step 2 fired the same evening: four blend
anchors `art/directions/d11-d14.jpg` (A midday · B golden hour · C sunset · D midday as 3D render), same world in all four
(turquoise lagoon in a wood-and-stone pirate fort, galleons, treasure, kraken, raft tiles, black-sail pick boats, bronze
corner cannons), on the same artifact in a gold box on top. $0.60. Jev for the bible rewrite: game_art_director 0.75
(theme_composer 0.24), confidence 0.66, noul 0.95 → game-art-director dispatched to overwrite `art/THEME-AND-GRAMMAR.md`
for this direction (LANDED, PASS: 207 lines; band rule inverted for daylight = board is the DARKEST resting mass, band mean L <= 58 /
max 120 / std-dev <= 22 painted as a deep channel; phone plate authored natively 9:16 with a BOTTOM gun deck instead of
corners; boat tier reads as MAST COUNT; a raft deck registered to the board rect so the DS gutters show wet plank; it
recommends GOLDEN HOUR = B; it REFUSED dolphins / parrots / kraken / torches near the board as "celebrations that fire on
nothing", which cuts into the "levendig" Tim asked for: OPEN POINT, orchestrator wants clocked ambient life (gulls,
one dolphin arc, palm sway) kept in the OUTER frame; Tim decides). TIM CHOSE D (2026-09-18 evening): "top down wat leuker, mario party vibes, uniek", AND ruled ambient life IN: a dolphin
that jumps smoothly, a kraken tentacle that moves, "echt een levendig omgeving". Bible §0 records the rulings and
overrides §2 (register = stylised 3D render, midday), §4b (answered), §6 (outer-frame life is a requirement, clocked,
RG-C5-neutral, graphics-mode only). Style anchor of record = `art/directions/d14.jpg`. ROUND 3 DISPATCHED (Jev: producer plateotty 0.96 conf 0.94 · judge artotty 1.00 · noul 0.81): plateotty builds
`art/r3/` (desktop + phone backdrops against the band gate on the REAL rects, raft deck, 3 boat tiers top-down on
green, cut guns per corner, dolphin poses + tentacle segment plate for Spine, procedural FX, qa_montage, PACK-LOG),
$8 cap. Then artotty judges the composites, then rigotty (cannon fire, dolphin arc, tentacle sway) → gateotty →
animotty, then wiring per START HERE step 3, then the perf gate in both modes.
NEXT after that: `/assetgeneration build` with the chosen anchor (backdrop 16:9 + 9:16 against the REAL board rects,
raft tiles, 3 boat tiers, corner emplacement + cut gun, procedural FX), plateotty → artotty, freeze rigs, wire.

(old line, superseded) NEXT: Tim picks a number (or two to blend). Then: theme-composer + game-art-director rewrite `art/THEME-AND-GRAMMAR.md`
for that direction (the round-2 §4b amendments are void), then `/assetgeneration build` on the chosen mockup as the
style anchor (backdrop 16:9 + 9:16 with the REAL board rects from artotty's review, tiles, 3 vehicle tiers, corner
emplacement + cut gun, FX), plateotty → artotty, freeze rigs (gateotty/animotty), then wire per the START HERE list.
Learned: the Jev request shape is `questions:{id:{type:'choice',instructions,criteria:{key:desc}}}` / `{type:'noul',instructions}`
(a `choices` array, a `question` field or nested `choice:{}` all 422); fal MCP `submit_job` takes aspect_ratio INSIDE `input`.

## ⚡ START HERE — zero-context brief for a new Fable 5.1 session (written 2026-09-18, close of session 2)

**Who / how.** User is Tim (writes Dutch, reply in Dutch). He decides design, art and every credit spend.
You orchestrate. Before every dispatch and every structured decision (routing, ranking, extraction,
verification) ask Jev (`node ~/.claude/scripts/jev.mjs <req.json>`, skill `typesafe-ai`) and log choice /
probabilities / confidence next to the decision; AGENTS.md § 1 decides, Jev advises. First thing in the
session: the 4-step startup check in `~/.claude/agents/AGENTS.md` § 1 "Startup check" (this session ran on
the native launcher in the CLAUDE profile, so every agent incl. rg-c5 and plateotty answered as its Claude
counterpart). Nothing here is in git. One dev server per game: `node serve.mjs 5330`, kill your own PID.

**What this is.** A client-only keno Original (40 numbers, pick 1-10, 10 drawn, one classic table, exact
RTP 96.17-96.55 % per pick count, commit-reveal receipt that re-derives draw AND money with the picks in
the round key) on a NEW zero-build framework in `framework/` (fair · rank · audio · motion · cabinet ·
store · arcade.css; contract in `framework/FRAMEWORK.md`). Register = the Swoobz DS (coal glass, volt =
player, gold = money, Anton / Geist Mono). Anti-LDW law: payout < wager is a LOSS, nothing lights, nothing
sounds. RG-C5: every timing a const, only the named 10x+ shake is value-gated. Board = Stake layout, 8×5
landscape on desktop, 5×8 portrait on phones. Dev hook `?forceDraw=1,13,28,…` (localhost/file only) reaches
any ceremony; the receipt then reads MISMATCH by design.

**Where it stands.** `node math-check.mjs && node validate.mjs && node rtp.mjs 20000` → all OK, 20/20
mutations caught, deterministic. verotty R4 PASS · rg-c5 ×2 ATTESTED PASS · jesse R5 PASS · mobile-touch R4
closed all its items; ONE fix landed after it (rank-up on a losing round is a toast, the plate is a one-line
pill beside the wordmark on phones) that nobody has re-attested. `_shot.mjs` renders five viewports
(overflow 0 everywhere, smallest tap target 44.0); `_measure.mjs` prints the per-element height budget.

**Art = the current work.** Tim's brief ("eerst de art"): corner gun turrets that fire on every hit, picks
are boats, more turrets the more you play (ruled: keyed to RANK, not autoplay rounds), a nicer ship per bet
band (wood / steel / cruiser), a radar at the bottom (parked, Tim's call), a NO-GRAPHICS toggle, both modes
equally smooth, "reall smooth recoil"; tools fal + Blender + Spine. Round 1 (my Blender primitives) was
rejected: "nog niet echt mooi". Round 2 by plateotty ($1.35 of $5, `art/gen/`): landscape sea plate with
the four emplacements painted in, phone plate with one, the gun CUT from the plate as a recoil layer, three
isometric 3D-shaded hulls. Preview = artifact 60dd44e6-1255-46e9-863e-8f94ad7db593 (`art/preview.html`,
built by `art/build_preview.py` from `preview-src/` + `gen/`; live canvas demo with the graphics toggle).
artotty verdict REVISE, numbers in ART PASS 2 below and `art/gen/REVIEW-artotty.md`. NOTHING of the art
is wired into the game (LAW 0 of `/assetgeneration`: freeze the rigs first). Bible:
`art/THEME-AND-GRAMMAR.md` (+ § 4b round-2 amendments). Round-1 rig: `art/spine/turret/turret.json`
(`fire` = kick −13.3 px, spring return 0.4 s; `idle` ±3°). Market layouts: `docs/REFERENCE-KENO-LAYOUTS.md`.

**Do next, in this order.**
1. Ask Tim, before spending anything: is the round-2 look THE look (he has the preview link), and does he
   want the radar built or parked. Then ART ROUND 3 exactly as artotty ordered it: phone plate regenerated
   at 412×915 with the whole turret inside the bottom 28.6 % (~$0.15, nano-banana-pro); `--surface-3` made
   translucent (ONE token; re-measure the ladder and keep picked-cell CR ≥ 4.5); steel + cruiser hulls
   regraded and re-cut at full res (0 credits; dE 0.30 today); TR/BR emplacements re-lit, not mirrored; gun
   cut for the other three corners; recoil ceiling 8 plate-px over the hot base_patch. Measure intrusion
   against the REAL board rect (desktop (448,113)-(969,403) of 1440×900), never against 62 % × 70 %.
   Dispatch plateotty (producer) → artotty (judge); Jev-route both; game files stay off limits to producers.
2. FREEZE the pack: gateotty on the turret rig / fire beat, animotty motion-flow against the frozen recoil
   curve (kick −13 px in 2 frames, spring return with two decaying overshoots over 22 frames, base sink 4 %).
3. Wire (only after 2): `<canvas id="sea">` behind `.cabinet`, `<canvas id="fx">` over the board, boats as
   `.cell.picked` backgrounds, gun layers in the corners, the toggle as a class on `<html>` persisted in the
   store, three `if (gfx)` call sites in `js/game.js` (hit → nearest turret fires, non-pick → wake, settle).
   Gate: P95 ≤ 16.7 ms at 4× CPU throttle on 412×915 AND 1440×900 in BOTH modes; clean mode has no canvas
   in the DOM at all.
4. Re-gate: mobile-touch delta (plate/toast placement, still unattested), jesse ("does a stranger get that
   the corners shoot when a ball hits MY boat"), swoobz-rg-c5-qa on bet-tier ships + rank-turrets,
   swoobz-cohesion-gate; then a verotty snapshot of record (md5 of every file).
5. Tim's open product calls: a second NAMED win tier (50x+) or not (jesse: with RG-C5 the 100x ceiling
   cannot read as the ceiling); risk tiers (the market has 4-5, we have one); audio has never been judged.

**Learnings that WILL bite again** (details in Learnings + ART PASS sections, cross-project ones in
`~/.claude/memory/`).
- Verifiers refuse a moving target: never edit the tree while an agent measures it. Freeze, then dispatch.
- The anti-LDW class MIGRATES (plate → money label → ladder rung → erased hit marks): every surface that
  marks an outcome keys on `payout >= wager`, never on `payout > 0` and never on "you landed here".
- A commitment that omits the player's choice verifies a forged choice: the picks are in the round key.
- CSS: a phone/desktop override placed EARLIER than the base rule loses on equal specificity (bit three
  times: money strip, plate keyframes, the 8-column board); an orphan `}` left by moving a block silently
  drops the following rules. Count braces, give overrides a parent selector, MEASURE with `_measure.mjs`.
- Grid: a child pinned to `grid-column: 1 / -1` is placed first; give the siblings explicit `grid-row`.
- Height budget `--chrome-h` must include the 34 px safe-area inset AND the small viewport (745 px).
- Spine via MCP: hand-written bezier arrays for translate/scale need 8 values (4 → NaN → invisible); use
  `spine_set_keys` with named eases; it MERGES keys, so empty the animation before re-keying.
- Blender via MCP: a render goes black when a collection hide-toggle touches the lights; keep camera +
  lights in the master collection.
- fal: seedream's "green screen" is a mottled teal, key on a hue band; a diffusion model cannot make an
  alpha shoulder (FX stay procedural); a GENERATED gun cannot register to a painted base (IoU 0.77), CUT it.
- The bible's sea colour #17555f (luma 73) cannot average L ≤ 30; open water is painted near-black.
- Measure intrusion against the REAL board rect from a screenshot, not the design's assumed rectangle.
- Preview > 16 MB when assets are embedded twice; one JS map for demo assets, downscaled `preview-src/`.
- Bash tool: two heredocs in one call fail; Write-tool files may carry CRLF (normalise before multi-line
  replaces); puppeteer from a subfolder via `createRequire('../package.json')`.

---

## In sixty seconds (2026-09-17, session 1)

Tim asked for a new Original, KENO, and with it a NEW Swoobz Originals framework "wat mooier is",
optimised for retention + acquisition, on the basis of the FINISHED games (Automat, Abyss Line) and the
Swoobz Design System (`https://swoobz-player-git-staging-tim-ruiterkamps-projects.vercel.app/ds`). His
rulings during the session, in order: visuals come later, first the basis · the boardwalk-arcade look
(orange marquee bulbs, comic ink) is REJECTED · "gaat vooral om smooth effecten / transitions" · the DS
page IS the Swoobz style, art gets adjusted later.

What stands: 40 numbers, pick 1-10, 10 drawn, one classic pay table, exact RTP 96.17-96.55% per pick
count, provably-fair commit-reveal with a receipt that re-derives draw AND money, a rank spine
(EV-neutral), share link, history, stats, portrait-first layout in the Swoobz register, a rAF tween layer
(money count-up, balls that travel in, ladder rungs that slide), anti-LDW (a loss gets nothing).

## Decisions (with the Jev readings that informed them)

Tim's order: every structured decision goes through TypeSafe Jev (`node ~/.claude/scripts/jev.mjs`).
- Framework family: zero-build vanilla 0.99 (React quartet 0.00). Confidence 0.99. Followed.
- Keno shape: 40/10/10 (Stake canon) 0.93 vs 80/20 0.07. Followed.
- Risk tiers in v1: 0.28 → one table now, tiers later. Followed.
- v1 feature set: instant play 0.89 · lucky numbers 0.64 · history 0.63 · mute/reduced-motion 0.65 ·
  share card 0.57 · stats 0.53 · rank ladder 0.15 · showcase 0.23 · skins 0.23. **Overrode** the rank
  ladder/showcase (built them): the engagement-layer standard makes the rank spine THE retention surface.
  Skins stay out.
- QA routing: claude-opus-5 0.99, "needs judgement" 0.17 → verotty, jesse, mobile-touch, rg-c5 dispatched.

## What the QA said (and what was done) — rounds 1 to 3, 2026-09-17

**Money (verotty).** R1 FAIL (non-deterministic gate, blind double-credit, XSS via the share link, no fair.js
mutants, receipt not money-bound) → all fixed. R2 FAIL on ONE new MAJOR: the picks were not committed, so a
self-consistent forged share link (picks := drawn) verified as 10/10 → the sorted picks now go into the round
key (`picksCommit`, length-prefixed, integers only, no duplicates), P8c/P8d/P8e/P8f/P10 properties, 20
mutations. R3 PASS (0 blockers, 0 majors). R4 delta on the last minors: PENDING at the time of writing.
Gates on HEAD: math-check OK · validate 20/20 deterministic · rtp OK.

**RG-C5.** ATTESTED PASS (first run 2026-09-17, in the CLAUDE profile on claude-sonnet-5). One hygiene note
(dormant `playMiss`) applied. Copy re-check after the R3 copy changes: PENDING.

**Fresh player (jesse).** R1 FAIL (PLAY unreachable, green sub-stake WIN, rank chip, LUCKY, notation) → fixed.
R2 FAIL on one red: the win plate printed the GROSS (+1.90) while header/balance said +0.90 → plate prints the
NET, subline "hits · mult · returned gross"; WIN label → THIS ROUND; plate anchored in the header (never over
board or ladder); ladder caption "hits → × your bet · swipe for more"; "?" drawer is HOW TO PLAY · PAY TABLE with
the rules on top; LAST CARD → SAME NUMBERS; rounds count from 1 in header AND receipt; PLAY reads "settling"
during the plate dwell. R3: PENDING.

**Mobile touch.** R1 FAIL → 8/11 closed. R2 FAIL: the height budget could not absorb a 34 px home indicator
or the small viewport (URL bar up: iPhone 390x745 overflowed 118 px); at-rest clip; rank chip hard-cut; no
landscape gate; a phone media block that LOST to the base rule by source order; and, found by me while fixing,
an orphan `}` left by moving that block, which made the browser drop EVERY `.money` rule (the strip rendered
180 px tall). Fixes: bet stepper (− / +) moved INTO the money strip beside the bet value so the controls row is
ONE row (QUICK · SAME NUMBERS · PLAY · CLEAR) that never grows; phone `--chrome-h` 396, single-line header
(round number hidden on phones), hero 66, gaps 5; `.ladder:empty {display:none}` + a permanent caption row so
rest == picked; rank chip wrapper `min-width:0` + two-line label; landscape ≤ 520 px → rotate gate; history
chip 44; `touch-action` everywhere. `_shot.mjs` now measures five viewports incl. 390x745 + `--safe-b: 34px`:
overflow 0 at rest / picked / settled on all five, smallest target 44.0. `_measure.mjs` prints the per-element
height budget (use it BEFORE guessing at `--chrome-h`). R3: PENDING.

**Round 4 (after all four R3 verdicts).** jesse R3 FAIL: the loss-as-win class migrated a third time, to the
ladder rung (a 0.98x hit lit the rung in full win cyan) → the marked rung is now styled by OUTCOME (`won` only
when the rung pays ≥ 1.00x, else a neutral `here` outline); THIS ROUND shows the SIGNED NET; swipe hint from 5
picks; plate moved over the PLAY disc (nothing to read there while settling); history rail counts from 1.
mobile R3 FAIL on two text metrics → result strings shortened (`1/3 · back 0.98 · net -0.02`), rank label
clamped to two lines, board + PLAY unlock the moment the money settles (plates run async). verotty R4 PASS →
its two minors applied (rail numbering, stats range clamp). RG-C5 copy re-check ATTESTED PASS. NEW dev-only
force hook (force-state-hooks): `?forceDraw=1,13,28,2,3,4,5,6,7,8` on localhost/file sets the draw so the
10x/100x ceremony and a sub-stake return can be reached on demand; the receipt then reads MISMATCH by design.
`_force.mjs` captures a forced 3/3 win. jesse R4: the r3 red is CLOSED (a 0.98x return lights nothing anywhere) and there is no dead window, but
my "unlock the board at settle" fix created a NEW red: the pick-phase render wiped the hit fills as the plate
faded in, so the winner could not see which numbers won. Fixed: hit / miss / drawn marks now survive until the
player touches the card (`holdResult` guards the cell re-render; a cell tap, QUICK, SAME NUMBERS or PLAY clears
them). Plate back in the header as a one-line pill on phones (it was sitting on the PLAY disc), header reads
"NEXT · ROUND #n" while picking, bet floor/ceiling toast. Verified with `_force.mjs`: 3 hit + 7 drawn marks
present at plate time on both viewports. jesse R5 (delta): PASS, the erasure red pixel-proven closed (hit fills and drawn rings constant from t=1.2 s
through 6.5 s past the plate; clear on cell tap / QUICK / SAME NUMBERS). mobile R4: H1/H2/M1 all CLOSED with margin,
overflow 0/20 cells, but a new HIGH on the header plate: a RANK-UP plate on a LOSING round covered the loss line
100% for the dwell. Final fixes (after both agents finished, tree then frozen): rank-up on a loss is a silent
toast (plate only on wins); the phone plate is a 30 px one-liner to the RIGHT of the wordmark inside the header
(no wordmark clip, 7 px from the top); toast moved under the header (it sat on the BET control); rank title 7
"Boardwalk Regular" → "Regular" so the chip keeps its points line; colour legend line in the info drawer.
Last-minute: the phone plate first sat on a guessed `left:118px` and clipped the wordmark, then on a measured
`title.offsetWidth + 12` but the base `.plate.show` keyframes (later in the file) still applied translateX(-50%);
fixed with `.marquee .plate*` specificity in the phone block. Verified: `_force.mjs` 3 hit + 7 drawn marks at plate time, `_shot.mjs` overflow 0 on all five viewports,
math-check OK, validate 20/20, rtp OK. NOT re-attested after these last fixes by mobile-touch or jesse (both
loops closed); a fresh mobile-touch delta on the plate + toast is the first thing to run next session. jesse escalates one product
decision to Tim: with RG-C5 (identical celebration regardless of value) the 100x ceiling can never read as the
ceiling; only the named 10x+ shake tier exists. Sound remains unjudged by any agent (headless has no capture).
Tier escalation (jesse's ask) stays OFF by policy: RG-C5, the only named tier is the 10x+ shake.

**Reference research** (markt-onderzoek-assistent, claude-sonnet-5): `docs/REFERENCE-KENO-LAYOUTS.md`. Stake,
Rainbet, Roobet, Gamdom all run 40 / pick 1-10 / 10 drawn (verified through their provably-fair verifiers, not
review sites). All have 4-5 risk tiers; we have one. Not findable from text: desktop board position, reveal
tempo in ms, mobile portrait layout.

## Learnings

- Bash tool: TWO heredocs in one command fail to parse here. One heredoc per call, or Write a script.
- Files written by the Write tool can carry CRLF; multi-line `replace` patterns in a mutation battery then
  silently "drift". validate.mjs normalises `\r\n` on read.
- A mutation caught "by accident" (a TypeError) is not coverage. The battery now asserts the property.
- A statistical uniformity test cannot catch a 0.06% modulo bias; test the ARITHMETIC (`limit % n === 0`).
- Puppeteer from a subfolder: `createRequire(new URL('../package.json', import.meta.url))('puppeteer-core')`.
- Tim reads "finished games" as Automat + Abyss Line, NOT pulse/vault (those are old). Ask before studying.
- A phone override that appears EARLIER in the sheet than the base rule loses on equal specificity; the plate
  keyframes bit twice. Either order the phone block last or give it a parent selector.
- Moving a CSS block by string slicing can leave an orphan `}`; the browser then silently drops the next rules.
  Count braces after any block move, and MEASURE (`_measure.mjs`) instead of reasoning about `--chrome-h`.
- A grid child pinned to `grid-column: 1 / -1` is placed BEFORE auto items; without explicit `grid-row` the
  auto siblings fall onto their own rows.
- A commitment that omits the player's choice verifies a forged choice. Anything the player supplies that
  changes the payout must be in the round key.
- Never edit a live tree while a verifier measures it (verotty and mobile-touch both flagged mid-run edits).

## ART PASS 1 (2026-09-18, Tim: "eerst de art work") — the naval layer
Brief: turrets in four corners that fire on every hit, picks are boats, more turrets as you play, nicer ship
per bet, radar at the bottom, a NO-GRAPHICS toggle, both modes equally smooth; tools fal + Blender + Spine.
Reference = Cash Command (Play'n GO) corners + sea (`input/`). Phase B bible: `art/THEME-AND-GRAMMAR.md`
(register low-poly per Jev 0.99; turret count by RANK not autoplay per Jev 0.78; ship tier by bet band kept,
Jev 0.38; Canvas2D overlay; anti-LDW + RG-C5 as before). Tim approved "Ja, ga" + ~$6 fal; spent $0.12.
Made: backdrop B (seedream v4, `art/fal/`), rock A keyed on hue (seedream's "green screen" is mottled teal,
a green-dominance key fails; `art/key_rocks.py`), turret modelled in Blender via MCP (`art/blender/`, base +
gun layers, gun pivot from the housing centroid), three hull tiers wood/steel/cruiser idle+lit
(`art/sprites/`), procedural FX atlas (`art/fx/`, real alpha shoulders), Spine turret rig `art/spine/turret/`
(idle scan ±3° 3.2 s; FIRE = kick −13 px along the barrel in 2 f + spring return with two decaying overshoots
over 22 f + base sink 4%; Tim: "really smooth recoil") rendered to strips `sprites/turret_*_strip.png`.
Gotchas banked: hand-written Spine bezier arrays for translate/scale need 8 values (4 → NaN → invisible), use
spine_set_keys with named eases; spine_set_keys MERGES keys, wipe the animation first to re-key; a Blender
render goes black when a collection hide toggles the lights' collection → keep cam/lights in the master
collection. Preview page `art/preview.html` (builder `art/build_preview.py`, 2.1 MB, live canvas demo with
the graphics toggle, P95 4.2 ms) published as an artifact. NOT wired into the game (LAW 0: freeze rigs first).
Open for Tim (in the preview): phone corner placement (a/b/c), radar build or park, turret look.
Next after his calls: gateotty on the turret rig, animotty on the fire beat, then wire (two canvases + the
three fx call sites + toggle), both-modes perf gate at 4× throttle, artotty/cohesion/jesse/rg-c5.

## ART PASS 2 (2026-09-18, Tim: "liggende map, schepen 3D, één turret op de telefoon, art nog niet mooi, gebruik de
asset-generation agents, bij het Stake-bord blijven")
Game change: desktop board is now the Stake 8×5 LANDSCAPE grid (`.stage .board` in the desktop media block; a
bare `.board` override lost to the base rule by source order, same trap as the phone block), phone stays 5×8.
Overflow 0, cells 53.8 px desktop. Pack round 2 by plateotty (opus, Jev 0.77/0.99), $1.35 of $5, nano-banana-pro:
`art/gen/sea/sea_landscape.png` (four emplacements PAINTED INTO the plate, board band L 29.0 with no darkening,
stone in band 5.1 %), `art/gen/phone/sea_portrait.png` (one emplacement, band L 25.1), `art/gen/gun/gun_cut.png`
+ `base_patch.png` (the gun CUT from the plate; a generated gun registered at IoU 0.77 and was rejected),
`art/gen/boats/` three tiers isometric 3D-shaded from ONE generation (headroom 90/89/89, S 0.63/0.61/0.62,
IoU idle-lit 1.000), `art/gen/manifest.json`, `REVIEW-plateotty.md`, `art/PACK-LOG.md`. Bible amended (§3 sea
colour demoted to crests, §4b round-2 amendments). Preview v2 on the same artifact (60dd44e6…): live demo on
the 8×5 board with the real plate, the cut gun recoiling bottom-left (other three flash only until they get a
cut layer), phone demo with one emplacement; P95 4.3 ms on a 2048 px canvas. artotty verdict (run-20260917T233200Z-artotty.md, `art/gen/REVIEW-artotty.md`): REVISE. Sea REVISE, PHONE
REJECT, gun cut SHIP, boats REVISE, cohesion "separate nice pieces". THE finding: everyone measured against a
62%x70% board rect, but the REAL desktop board is 36%x32% (448,113)-(969,403); on the real rect the sea plate
has 0.00% stone in band, so the "cells 32/39 on stone" residual does not exist. Real problems: (1) phone plate:
the gun barrel is 86.5% hidden under the board, cover-fit crops 19.3%; regenerate at 412x915 = 0.4503 with the
whole turret inside the bottom 28.6% (~$0.15); (2) cells are fully opaque so the sea is 0% behind every number
and the composite is near-monochrome (chroma 5.79 vs Cash Command 22.76): ONE token, `--surface-3` translucent
(cost: picked-cell contrast -7.7%, still CR 6.5 vs 4.5 bar); (3) steel vs cruiser hulls dE 0.30 (tier = length
only) → regrade + re-cut at full res, no credits; (4) one-light rule broken on TR/BR emplacements (mirrored, not
re-lit); base_patch +10.4 L hot → recoil ceiling 8 plate-px. Phone numbers must be re-taken once the sea
canvas fit mode is real code. Residuals named by the maker: cells 32/39 sit on
stone at 80 %; top guns need their own layers; the demo's mirrored patch band showed a seam (removed).

## WHAT TO DO NEXT (in order)

0. ART ROUND 3 (Tim's go): phone plate regenerate (bottom 28.6%), --surface-3 translucent token + re-measure the ladder, boat regrade at full res, re-light TR/BR, then FREEZE; then gateotty/animotty on the fire beat, then wiring (two canvases + 3 fx call sites + toggle) and the both-modes 4x-throttle gate.
1. mobile-touch delta on the final plate/toast placement (build after 2026-09-18 00:30); then verotty snapshot
   of record (all files md5) so the next change is a NEW version.
2. Tim looks at it (phone first): `output/shots/*.png` or open `index.html`. His call on the register, and on
   jesse's escalation: with RG-C5 the 100x ceiling cannot read as the ceiling; only the named 10x+ shake exists.
   A second NAMED tier (e.g. 50x+) is allowed by the rule; a value-scaled one is not.
3. Audio has never been judged (five jesse rounds, no capture path). Needs a listening session, human or a
   Web Audio capture harness.
3. Smoothness pass with Tim in the loop: he said "smooth effecten / transitions" is the point. Candidates:
   ball arc instead of a straight drop, ladder rung count-up, a settle sweep across the hits, the plate.
4. Art pass (later, Tim's word): icons, ground scene, the header. Tokens only.
5. Risk tiers (low/medium/high) = per-tier `PAYTABLE_BPS` + TAG; re-run all three gates per tier.
6. Live host: server-side seed mint + commitment; the client already re-derives everything.

## Files

`index.html` · `styles.css` (game-only overrides, empty) · `js/math.js` · `js/round.js` · `js/game.js` ·
`framework/{fair,rank,audio,motion,cabinet,store}.js` · `framework/arcade.css` · `framework/FRAMEWORK.md` ·
gates `math-check.mjs` `validate.mjs` `rtp.mjs` · `serve.mjs` · `_shot.mjs` (captures) · `_phone.html`
(two exact-size iframes for a desktop browser) · `output/shots/` · `output/qa-jesse/` (jesse's 83 shots).
