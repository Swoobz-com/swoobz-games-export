# INBOUW-OVERZICHT S10: de goedgekeurde preview naar de echte game

**Status: voorbereiding, niet gestart.** Dit is een plan, geen toestemming. Er is geen code veranderd, er is niets gepubliceerd. Geschreven 2026-09-26 door codotty (alleen lezen). Bron van alles hieronder: `output/REFERENCE-r15/` (ronde 15, vastgezet) en `audio-concept-s9/web/`.

## Voor Tim (kort)

**Wat gaat mee**
- **Flow en timing** (`draw.js`): kiezen, trekking met 10 schoten om de 340 ms in vaste volgorde, landing, boot wordt kist,
  getrokken-niet-gekozen krijgt een ring, afronding, deksels open, nieuwe ronde. De uitslag komt uit de echte game;
  de beweging leest die alleen.
- **Art** (`preview.js`, `preview.css`, `crop-manifest.js`, `lid-geom.js`, `water-mask.js`): de bijgesneden set uit
  `art/s8/crop/` (vlotten a/b/c, boot, kist, schuim, schaduwen), het Lilita-cijferlettertype, de deksel op 50°,
  telefoonindeling (40 tegels, raakvlak ≥ 44 px). Tijdelijk blijft tijdelijk: goudhoop en muntregen.
- **Kanon en sfeer** (`rig.js`, `ambient.js`): het Spine-kanon zoals nu, schot vanaf 5 px van de linkerrand op smalle
  telefoons, waterlicht, vlag en krab (weg onder 480 px).
- **Reduced motion / RUSTIG** (`draw.js` RMT-tabel, `preview.js` RM-pad): rustige lichte vlek en korte overgang naar de
  uitslag, stil kanon, geen granaten, splinters, munten, schudden of flitsen. Het RUSTIG-knopje wordt een instelling
  in de game (voorstel), naast de systeeminstelling.
- **Audio-laag** (`audio-concept-s9/web/s9audio.js` + `audio-data.js`): de acht effecten, ambience, muziekbus met
  ducking, volumeknoppen, kanon C. Alles met nul parameters (RG-C5).
- **Meetgereedschap** (`perf.js`): de PERF-meter, alleen met `?perf=1`, zodat de telefoontest ook op de echte game kan.

**Wat gaat NIET mee**
- De testhaken van de preview (de zeven van de lijst, plus een handvol die ik er bij het nazoeken bij vond, zie deel 2 §3).
- De demo: ▶ PLAY FLOW met de uitleg-teksten, de vaste demotrekking (seed 43), de voorbeeldtrekking met eigen toeval,
  de knoppen BORD 24, SCHAAL en 0.25x slow-mo, de regel "elke ronde met treffers is een winst".
  In de game beslist de echte uitbetaling of de deksels opengaan (uitbetaling ≥ inzet).
- Het kanon-demobestand `cannon-data.js` (alleen de luisterpagina) en de koppel-glue `preview-audio/cues.js` (dat
  luistert mee van buitenaf; in de game roepen we de geluiden direct aan op dezelfde momenten).

**De vier kleine open punten** (verotty ronde 15, alle vier "minor")
1. **Ceremonie-anker op de echte laatste landing.** Nu een harde inbouw-eis, met test (zie hieronder).
2. **V59 op telefoon 360 wankelde één keer** bij 44-47 % CPU. Twee herhalingen waren groen; oorzaak onbekend. Bij de inbouw draait de dekselcontrole 10× op een rustige pc.
3. **RM_REARM_TAIL (30 ms) opnieuw meten op een echt toestel.** Gemeten op 57 Hz; op 238 Hz was het 7,6 ms. Wacht op jouw telefoontest.
4. **Slow-mo schaalt ceremony stop en de deksel-vertraging niet.** Slow-mo gaat niet mee naar de game, dus dit punt vervalt. Turbo krijgt wel eigen waarden voor die twee (turbo is nog niet gekoppeld).

**Inbouw-eis INT-C1 (besloten): de ceremonie wacht op de echte laatste landing** (test INT-C1-T)
De preview rekent de afronding vanaf de *geplande* landingstijd; loopt de laatste landing op een drukke telefoon 97 ms of
meer uit, dan openen de deksels te vroeg. Besluit: het anker is het moment waarop de laatste landing *echt* gebeurde (de
laatste van alle tien). Eerste deksel = het latere van twee momenten: echte laatste landing + de ontworpen 610 ms, óf het
einde van de effecten die dan nog lopen. De marge wordt nooit bovenop zo'n wachttijd opgeteld. Normaal en rustig.
Test: rondes met een hapering van 150 ms en van 300 ms vlak voor de laatste landing, plus een ronde zonder. Geslaagd als het
eerste deksel steeds ≥ 593 ms (610 min één beeldje) na de echte laatste landing opent, volgorde en uitslag gelijk blijven
en V61 groen is. Tegenproef: de oude planning (ronde 15) moet ZAKKEN (verotty mat daar 402 ms).

**Besluiten van Tim, 2026-09-26** (de technische ontwerpbesluiten van S10 zijn hiermee compleet; nog steeds GEEN startsein)
- **INT-C2 besloten:** schakel je naar RUSTIG, dan stopt een lopende mondingsflits meteen en starten al ingeplande
  flitsen niet meer. Trekking, schotvolgorde, landingstijden, uitslag en geluidsinstellingen blijven gelijk.
  Oorzaak: het kanon kijkt alleen bij de start van een schot of rustig aan staat (`preview-s8/rig.js:222`).
- **INT-C3 besloten (nieuw):** de gewone mondingsflits wordt zachter: één compacte lichtpuls per schot die rustig uitdooft;
  de kracht komt uit terugslag, rook en geluid. Daarna controleren we de echte beelden bij normale snelheid, turbo en de
  overstap naar RUSTIG, met WCAG 2.3.1 en 2.3.2 apart gerapporteerd. Dit is art/animatie-werk aan het kanon-rig.
- **Flitscontrole:** V61 (WCAG) is de officiële keuring. V61h (333 ms-huismarge) is alleen diagnose: een goed gemeten
  overschrijding is een waarschuwing. Een fout in het meetinstrument zelf (crash, ongeldige data, een tegenproef die niet
  afgaat) laat de controle ZAKKEN. Een overgeslagen meting heet "niet uitgevoerd", nooit "geslaagd".
- **Geluid:** kanon C blijft op het huidige niveau, de inslag krijgt geen boost; niets wordt automatisch harder gezet.
- **Vaste vergelijking:** `output/REFERENCE-r15/` blijft de vaste vergelijkingsversie. Volgorde op jouw opdracht: eerst
  worden de bestaande controles omgezet naar de `trace()`-bus, pas daarna gaan de bijbehorende testhaken eruit.

> **Expliciet open, beslist Tim.** Muziekkeuze, definitieve geluidsmix en de Spine-licentie blijven expliciet open.
> - **Muziekkeuze:** A (gezellige haven) of B (speels avontuur). Tot je kiest bouwen we de muziekbus met beide.
> - **Definitieve geluidsmix:** kanon C en de inslag blijven voorlopig op de huidige stand (zie hierboven); de definitieve niveaus horen bij de mix, en die blijft open.
> - **Spine-licentie:** Essential lijkt genoeg (`docs/SPINE-LICENCE-S9.md`); zonder licentie wordt het kanon een
>   sprite-strip zonder Spine-runtime.

**Wacht ook op jou**
- Testtoestel (open): toestel en browser nog niet bevestigd, de test op een echt toestel is nog niet gedaan (`docs/TELEFOONTEST-S9.md`).
- Tripo: de open kist met goud (taak 56b6c389) ontbreekt nog; tot dan blijft de goudhoop tijdelijk.
- Art-richting: is `concept/s9-art-target/` de richting, en welke onderdelen eerst.

---

## Part 2: technical transfer map (codotty)

Everything verified by reading or grepping on 2026-09-26 unless marked **(niet geverifieerd)**.

### 1. Constraints that shape the port
- **Money files stay byte-identical**: js/math.js, js/round.js, framework/{audio,cabinet,fair,rank,store,timing}.js.
  Check (run today, 8/8 OK):
  `grep -E 'js/(math|round)\.js|framework/(audio|cabinet|fair|rank|store|timing)\.js' output/phase1-tree-hashes.txt | sha256sum -c -`.
  Don't use the whole file: it also pins game.js, cannon.js, chest-ceremony.js, motion.js, arcade.css and index.html, and those will change.
- `framework/audio.js` and `framework/timing.js` are money files. The S9 audio layer is therefore a **new** module
  (e.g. `js/keno-audio.js`); game.js swaps its import. New timings go in as CSS tokens in `framework/arcade.css`
  (`:root` + `html.turbo`), which timing.js already reads (game.js:18-33 CADENCE_SCHEMA).
- The real game already has the win gate: `won = payout >= wager && payout > 0n` (game.js:529), and `A.playWin()` only on
  `won` (game.js:541). The preview's `DEMO.SETTLE_WIN` (draw.js:48, :383) is replaced by that gate.
  Whether `playWin` stays when the S9 layer has no fanfare is an audio-design call (S9 CUES: "no fanfare in the concept").
- The real game already stamps the last landing with `performance.now()` after `fireCannon` resolves (game.js:503-505),
  but only for the last *index*, not for the latest landing. Requirement INT-C1 below (spec HIT-RULES-D14 S8.48 INT-C1, :1808 at last read) generalises it.
- DEV surface already exists: `trace()` → `swoob:presentation-trace` events, only on file:/localhost (game.js:116, :161-164).
  The ported gates read this bus, not preview globals.
- Vendored Spine runtime and rig data are byte-equal between preview and game (md5 2e00d780… spine-canvas.min.js,
  a8a00531… rig-data.js): no runtime change.

### 2. Transfer map (REFERENCE-r15 file → target)
Risk = blast radius × silence (H/M/L each).

| Source | Target | What changes | Replaces | Proof (gate) | Risk |
|---|---|---|---|---|---|
| `draw.js` run/receive/pump/drain (:328-398) | `js/game.js` runRound (:458-600) | receipt record + frozen presentation queue, `start_k = max(start_{k-1}+step, receive_k)`, step frozen at commit; hit flag read from the outcome's pick set, never from DOM `isPicked` (draw.js:342) | the for-loop shot clock game.js:491-524 | `_s8-play-picks-check.mjs`, `_s9-rearm-ab.mjs` (V62), new `_s10-anchor-check.mjs` (INT-C1-T) | H×H: every round; a timing slip is invisible without the gate |
| `draw.js` hit/drawn beats + RMT (:22-32, :77-288) | `js/chest-ceremony.js` (transformHitToChest :89, markMissSpent :135) | boat→chest group crossfade, drawn ring, RM landing beat; constants → `--rm-*-ms` tokens (names in RMT comment :26) | existing CSS-animationend beats | `_s9-rm-check.mjs` (V60/V61/V62) | H×M |
| `draw.js` ceremony (:291-314) | `chest-ceremony.js` settleChests(hitCells, won) (:188) | lid ladder frames from the frozen cap, RM linear lid crossfade, coins (TEMPORARY); runs only when `won` | current settleChests body | `_s9-lid-check.mjs` (V58/V59), `_s9-rm-check.mjs` | M×M |
| `draw.js` reset (:401-433), effectsDone (:316-326) | `chest-ceremony.js` resetCellPresentation (:73) + re-arm in game.js (:556-560) | chest sink, boat resurface, ring clear; RM re-arm = ceremony end + `RM_REARM_TAIL` (draw.js:18) | resetCellPresentation body | `_s9-rearm-ab.mjs`, `_s9-rm-toggle-check.mjs` | M×M |
| `preview.js` build/idle/pick/unpick/quick/kits (:152-418) | new `js/board-fx.js` (proposal; game.js is 712 lines) called from game.js render | cell DOM, raft/boat idle loops, pick kits, QUICK stagger, `.cell::before` hit area | ensurePickBoat/dismissPickBoat/reconcilePickBoat (game.js:60-96) | `_s8-phone40-check.mjs`, `_s9-touch-check.mjs`, `_s8-play-picks-check.mjs` | H×M: pick input is the only player input |
| `preview.js` layout/numerals (:419-486, :676-760) | `board-fx.js` + `styles.css` | backdrop fit, phone lagoon, homography numerals, scale 1.15 | styles.css board rules (**niet geverifieerd** which rules collide) | `_s9-legibility-check.mjs` (V45/V54), `_shot.mjs` | M×L |
| `preview.js` lid ladder (:487-624) | `board-fx.js` | S8.41 cap computed at idle, frozen at commit, keyed on font + ink | none | `_s9-lid-check.mjs` | M×H: a wrong cap only shows as 1-2 px overlap |
| `preview.js` RM toggle (:69-70, :792-835) | game.js settings drawer + `board-fx.js` | RUSTIG as a player setting (proposal) + `prefers-reduced-motion`; `?rm=1` dropped | game.js:86, chest-ceremony.js:33, cannon-rig.js:39 separate RM reads → one source | `_s9-rm-toggle-check.mjs` | M×M |
| `rig.js` (273) | `js/cannon-rig.js` + `js/cannon.js` (rig.js was ported *from* these, rig.js:2-3) | phone origin x = 5 px (rig.js:24-25, :128), static cannon under RM | the matching code in cannon.js gunForCell/mouth (**niet geverifieerd** line-level diff) | `_s9-phone-origin-check.mjs` (V63) | M×M |
| `ambient.js` (168) | new `js/ambient.js` | water light, flag + crab, < 480 px hidden, RM static | none found by grep (**niet geverifieerd**) | `_s9-layers-probe.mjs`, `_shot.mjs` | L×L |
| `perf.js` (160) | new `js/perf.js`, loaded only with `?perf=1` | unchanged; hooks the trace bus instead of `__s8Perf` (draw.js:55, perf.js:50-51) | none | TELEFOONTEST part B on the game URL | L×L |
| `preview.css` (248) | `styles.css` (board) + `framework/arcade.css` (tokens only) | z-order per preview.css:4-6, Lilita font face, RM glow classes | overlapping styles.css rules | `_s9-legibility-check.mjs`, `_s9-touch-check.mjs` | M×L |
| `crop-manifest.js`, `lid-geom.js`, `water-mask.js` | `js/` as generated data | regenerate from `tools/`, never hand-edit; `?full=1` parity path dropped | none | `_s8-standalone-check.mjs` equivalent on the game | L×M |
| `index.html` stage (`.ground`, `.ambient`, `#fx`, `#veil`) | root `index.html` | stage nodes only, no preview buttons | parts of the current stage | `_shot.mjs` | L×L |
| `s9audio.js` (204) | new `js/keno-audio.js` | direct calls at fire/landing/chest/lid (the cue offsets in CUE :15-27 stay), `anchor(t0)` from the same INT-C1 anchor for the lid cues | `A.playBall/playHit/playWin` calls in game.js (framework/audio.js itself untouched) | swoobz-rg-c5-qa audio re-audit; `output/rgc5-audio-s9/SIGNOFF.md` as baseline | M×H: audio drift is silent in every visual gate |
| `audio-data.js` (3.1 MB base64) | `js/` or `assets/` lazy after first gesture | music A/B bed stays switchable until Tim picks; C is `sfx_04_cannon` (CUES.md:10-11; that the data file already holds C is **niet geverifieerd**) | none | load-time + memory check; Safari/iPhone Ogg Opus is untested (**niet geverifieerd**) | M×H |

### 3. Strip list (REFERENCE-r15, grep-verified line numbers)
HANDOFF list:
- `__s8ProbeStep`: draw.js:333-334
- `__s8ProbeOriginX`: rig.js:128
- `__s8ProbeNoGuard`: draw.js:304-306
- `probeLanding`: draw.js:442-443, export draw.js:452
- `__s8ProbeR13Swap`: draw.js:136, :231, :264-265, :272
- `probeCeremony`: draw.js:450-451, export draw.js:452
- `lidReport({apply})`: preview.js:620-623, `lidProbe` preview.js:499 + :619, export preview.js:844
Not on the HANDOFF list, found by grep (strip or move behind DEV):
- `__s8ProbeR14Lid`: draw.js:176 (no gate references it: dead probe flag)
- `probeChest`: draw.js:435, export :452 (used by the lid and legibility gates, so it moves to the DEV surface)
- `__s8Event` / `__s8Perf` bus: draw.js:55; `__s8Hook`: preview.js:628; globals `window.__s8` preview.js:850-852, `__s8fit` preview.js:737;
  `S8draw` export incl. `log/record/D/DEMO`: draw.js:452-453 → all replaced by `trace()`
- query switches `?still=1` (preview.js:65, :109), `?full=1` (:13), `?board=24` (:55), `?rm=1` (:69)
Demo-only (not ported): `playFlow` + captions preview.js:627-664, `previewDraw` :665-670, `setButtons` :671, `TEMP_NOTE` :673,
`setBoard`/BORD :741, `setScale`/SCHAAL :755, slow-mo `rate` :836-839 (and every `/ rate()`), `demoDraw` + `DEMO` draw.js:38-49,
receipt-stall stub `opts.lateIndex/lateMs` draw.js:394 (becomes a DEV-only gate input), preview footer buttons in index.html.
Kept but marked TEMPORARY: `TEMP_COINS` coin spray (draw.js:11, :132, :164) and the procedural gold (Tim S9 §C).
Acceptance: after the port, `grep -rn "__s8\|S8draw\|probeLanding\|probeCeremony\|lidProbe\|ProbeR1[34]" js/ index.html styles.css framework/arcade.css` returns 0 lines.
**M4, remove before any publication (added S10 M3b, coordinator):** the TEMPORARY music A/B test switch: the `#musicAB` button in
index.html and the `btnMusic` / `showMusic` block in js/game.js (both marked "REMOVE BEFORE ANY PUBLICATION"), and the `?music=a|b`
URL override, which lives in js/keno-audio.js (its owner, audio-design-director, removes or disables it). They stay in for Tim's
phone test until then.
**M4, remove before any publication (added S10 M3b):** the TEST phone PERF meter: `js/perf.js`, its `?perf=1` loader in index.html
and the `window.KenoPerf?.shot(...)` hook in js/game.js (all three marked). Without `?perf=1` nothing of it loads.

### 4. Requirement INT-C1 (spec S8.48, :1808 at last read; the spec is still being edited): ceremony anchor = the actual last landing
- `tLand_k` = `performance.now()` inside the landing handler of shot k (when the impact is applied). `tLast = max_k tLand_k`
  over all 10 shots, not the scheduled `start + FLIGHT` (draw.js:364-365 uses the scheduled time; game.js:505 only the last index).
- Decided by Tim 2026-09-26: `lidStart_0 = max(tLast + GAP, tEffectsEnd)`, with `GAP` = SETTLE_POINT + SETTLE_GAP +
  CEREMONY_STOP = 330 + 200 + 80 = **610 ms** authored (draw.js:15, :17, :295) and `tEffectsEnd` = end of the relevant
  round effects still running (hit/drawn beats incl. chest set, RM swap/highlight, impact clips; never ambient). The gap
  is NEVER added on top of a wait that already holds it (no `tEffectsEnd + GAP`). Lid i = `lidStart_0 + i × LID_STAGGER` (70).
  Same in normal, RM and turbo (turbo uses its own token values).
- Where in `js/game.js` runRound (:458-600): `let lastLandingAt` :489 and the stamp `landingAt = performance.now()` :503
  exist, but :505 only records it for the last *index*; change to `lastLandingAt = Math.max(lastLandingAt, landingAt)`
  on every shot (and keep the hit flag of that shot). The settle point :525 + `Promise.all([waitUntil(settlePoint),
  ...pendingTransforms])` :526 already has the max shape; the lid start must be derived from `tLast + GAP` inside the
  same max, not after `settleAfterPresentation` + a fresh CEREMONY_STOP in `settleChests` :534 (**niet geverifieerd** how
  settleChests times its first lid today).
- Audio: the HINGE/JINGLE `anchor(t0)` uses the lid's effective start, so sound follows the visual.
- **Acceptance test INT-C1-T** `_s10-anchor-check.mjs` (new; reads `swoob:presentation-trace` `landing` + lid-start events, lid start
  taken from the animation's effective `startTime`, not the scheduled time):
  per spec INT-C1-T: seeded round, board 40, normal + RM (turbo once wired), a 150 ms and a separate 300 ms main-thread
  block just before the last landing (as `output/verotty-s9r15/window-probe.mjs:41`), plus a no-block control run;
  desktop 1440×900 and phone 393×852, CPU gate < 60 % before and after. Pass per run: first lid start − tLast ≥ 593 ms
  (610 − one 60 Hz frame); lid order equals the control; round record byte-equal to the control; AND V61 (the WCAG count, spec :1696-1725: FAIL at ≥ 7 general or red transitions per pixel in any half-open 1000 ms window) PASSES.
  V61h HOUSE-MARGIN (not WCAG, spec :1726-1738, 333 ms opposing-pair ≤ 0.09): a correctly measured overrun = WARNING only.
  Instrument rule (Tim 2026-09-26, all gates): an instrument fault (crash, invalid/empty data, a must-fail control that does
  not fire) = FAIL; a skipped measurement is reported "niet uitgevoerd", never PASS.
  Must-fail control: T2 against `output/REFERENCE-r15/keno-s8-motions.html` must FAIL (verotty measured 402 game-ms and a
  0.1914 pair there, `output/verotty-s9r15/window-late.out.txt`). A gate that passes the control is itself broken.

### 4b. Tim's decisions 2026-09-26 (recorded; still NO GO)
- **INT-C2 (decided; spec S8.48 INT-C2 :1837, test INT-C2-T):** on any switch into reduced motion (OS or RUSTIG) a running muzzle flash
  stops at once and already-queued flashes never start. Draw, shot order, landing times, result handling and sound settings unchanged.
  Cause: `preview-s8/rig.js:222` checks `reduced()` only inside `fire()`. The game has the same shape: `js/cannon-rig.js`
  `mode()` :389-392 is read only in `fire()` :397-409, which queues the muzzle clip for a future `S` (:406), and there is no
  `REDUCED` change listener (grep: none). Fix goes in cannon-rig.js: an RM-change handler (OS `REDUCED` :39 + the RUSTIG
  setting) that drops queued `kind: 'muzzle'`/`'fire'` entries and clears the running muzzle tracks, plus an RM re-check in
  the rAF tick before a queued clip starts. Procedural fallback: `js/cannon.js` `fireBurst` :298 / `playGunFire` :360 have no
  RM check (grep) and need the same guard (exact site **niet geverifieerd** beyond this grep).
- **INT-C3 (decided, new):** the normal muzzle flash gets softer: one compact light pulse per shot with a smooth fade-out;
  punch carried by recoil, smoke and sound. Art/animation work on the rig clips `muzzle_a`/`muzzle_b` (cannon-rig.js:26;
  owner rigotty, gate gateotty; re-export needs an Editor seat, so it touches G-LIC). Proof: final-frame capture at normal,
  turbo and the switch into RUSTIG, WCAG 2.3.1 and 2.3.2 reported separately (V61 strict count + area report).
- **V61 (WCAG) is the formal flash gate; V61h is diagnostic only** in every gate above.
- **Sound (current setting kept, final mix open):** cannon C at its current level (`CUE.CANNON` GAIN 0.80), impact without boost (`CUE.HIT` unchanged); no auto raise.
- **S10 technical design decisions are complete.** Still open: music A/B, final mix, Spine licence (G-LIC), test device.
- **Phone test:** model and browser unconfirmed, real-device test not done, so V64 and minor (c) stay open.
- **REFERENCE-r15 stays the fixed comparison.** Tim's order: existing checks move to the `trace()` bus BEFORE the matching probe hooks are removed.

### 5. The other three minors in the port
- (b) V59 flake: run the ported `_s9-lid-check.mjs` 10× on a quiet box at 360×800; any non-D cap → trace before fixing.
  Earlier reruns: `output/verotty-s9r15/v59-phone-rerun1/2.out.txt` both PASS.
- (c) `RM_REARM_TAIL` (draw.js:18): becomes a token; the value is re-set from the real-device re-arm A/B (needs Tim's phone,
  PERF + trace). Until then 30 ms with the note "57 Hz headless".
- (d) slow-mo is not ported, so the unscaled `CEREMONY_STOP`/`LID_STAGGER` (draw.js:295) is moot. If a DEV slow-mo is ever kept,
  both terms get `/ rate()`. Turbo gets its own values (S8.46 item, rg-c5 condition in `output/rgc5-s9/SIGNOFF.md`).
- (e) Phone 4x performance, accepted residuals (coordinator rulings M3b-4/5, 2026-09-28). IDLE: the game's main-thread cost per
  frame at rest is 1.087-1.129 x the preview's (p95 ~21.7 vs ~19.2 ms at 4x, about +2.5 ms for the chrome around the board: ladder,
  marquee, money, controls, ambient). Not chased further; the real phone (V64 via `?perf=1`) decides. TAP: the board's own hit-test
  and style cost is the same in the preview (elementFromPoint 2.7 vs 2.45 ms at 4x), so the tap gate is a PARITY measure against
  REFERENCE-r15 (`_s10-game-perf-check.mjs`), plus an absolute line: no script-attributed task over 50 ms.
  M3d ruling: the tap's p95 tap-to-next-frame is +24 ms over the preview (95 % CI 8 .. 40; game 176 vs 152 ms at 4x), a recorded
  residual: 0 script-attributed long tasks, long-task excess within its allowance, the extra is the game's own chrome. No code chase.
- (f) Sound on the displayed picture (M3f, verotty M-1). Every landing / lid / win cue targets the frame that shows its event +
  `DISPLAY_FRAMES` frame intervals (js/game.js, module const = 1, the vsync presentation floor; measured frame, device-only, never
  outcome-based). A real device may need 1-2: the phone test decides (the screencast display clock read about 2.5 frames in headless,
  which includes capture). Landing, chest, sink, lid and win cues are handed to the sound module just in time (lookahead = output
  latency + 2 frames); the cannon stays on the shot. A stall that starts inside the last lookahead before a landing can still let its
  sound lead: closing that needs a module call that pulls back a scheduled cue (routed to the audio owner).
- (g) Page load at phone 4x (M3g). The board is built in slices (board-fx boot: the water mask first, the frame, one tile per frame,
  the idle loops 8 per frame, the tiles shown 5 per frame top row first, after their art is decoded); the round UI and the cannon rig
  start after it. Worst load task 565-694 ms (M3f) -> 181-221 ms (M3g). Left over 50 ms: the module evaluation of game.js (~100 ms),
  the frame that sets the board-wide tile metrics (~150 ms, mostly style + paint) and a ~200 ms task after the board is up (the rig's
  start-up); `_s10-game-load-check.mjs` records them. A landing sound whose picture a stall delays is re-fired at the new displayed
  frame through the module's cancel handle (§7.7) when it has not started; one that already sounds cannot be pulled back.

### 6. Biggest risk: the gates are bound to the probe surface
All 10 S8/S9 gates load `preview-s8/keno-s8-motions.html`. 8 of them call `__s8*` / `S8draw.*` / `lidReport`
(grep 2026-09-26: rm-check uses 11 such names). Strip the hooks without porting the gates and every gate either crashes or
passes on nothing. That is maximum blast and maximum silence. Mitigation, and Tim's order (2026-09-26): step 1 converts every
existing check to the `trace()` bus BEFORE the matching probe hook is removed; a hook goes only when its gate runs green without it. Controls that need an injected fault run against REFERENCE-r15 where the behaviour is unchanged, or
through a DEV-only override gated like `forceDraw` (game.js:116-117). Never through a production global.

### 7. Order of work (each step ends with its proof; snapshot after every step)
0. Baseline: money check 8/8, `node math-check.mjs && node validate.mjs && node rtp.mjs 20000`, `_shot.mjs`, copy js/ index.html
   styles.css framework/ → `output/pre-s10/`; REFERENCE-r15 `md5sum -c TREE-HASHES.txt` still OK.
1. DEV surface + gate port: trace events (commit, shot, landing, drawn, lid, settle, rearm) + read-only inspector; each gate
   re-pointed to root index.html, run once against REFERENCE-r15 to prove equal verdicts. No visual change yet.
2. Tokens + art: preview.css → styles.css/arcade.css tokens, crop art + font wired. Proof: `_shot.mjs` renders, money 8/8.
3. Board + idle + pick/unpick/QUICK (`board-fx.js`). Proof: phone40, touch, legibility, play-picks, lid-check (V58).
4. Round flow: record/queue split + INT-C1 anchor + ceremony on `won`. Proof: play-picks, `_s10-anchor-check.mjs` incl. control, rearm-ab.
5. RM path + RUSTIG setting. Proof: rm-check (V60-V62), rm-toggle-check.
6. Cannon origin + ambient + INT-C2 (RM switch kills flashes). Proof: phone-origin-check (V63), layers probe, INT-C2-T + control.
7. Turbo for the new beats (RMT.turbo draw.js:27, ceremony tokens). Proof: V60-V62 in turbo + swoobz-rg-c5-qa turbo item.
7b. INT-C3 softer muzzle (rigotty → gateotty). Proof: final frames normal / turbo / RUSTIG switch, 2.3.1 and 2.3.2 separately.
8. Audio layer (music A/B switchable until Tim picks; C at current level, impact unboosted). Proof: rg-c5 audio audit, sync
   −17…+2 ms vs first visible frame as in S9 §D, Safari/iPhone listen check.
9. `perf.js` behind `?perf=1`; strip list; zero-grep from §3. Then the S7 CLOSE §C items (M2 ruling by game-designer,
   `.cell.win-hit-stop *` scope, timing-cache prefill), full gate set, verotty 4-axis + fable diff-only.
