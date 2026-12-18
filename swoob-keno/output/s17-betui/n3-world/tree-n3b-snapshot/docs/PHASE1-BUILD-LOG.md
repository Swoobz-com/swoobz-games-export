# Phase 1 build log — 2026-09-21

Verdict: PASS. Verotty round 3 returned PASS with 0 blockers and 0 majors. This was presentation-only; the three money files stayed byte-identical.

## Items 1-7

1. DONE — awaited hit transforms now overlap via `pendingTransforms`, with one `Promise.all` after the reveal loop (`js/game.js:300-329`). A forced 10-hit round measured 5445 ms, down from 9.3 s and within the 5500 ms target.
2. DONE — cannon layer and outcome-blind flight in `js/cannon.js:7-109`, sprite nodes in `index.html:16-22`, and FX/recoil CSS in `framework/arcade.css:105-143`. Shell flight is 260 ms, smoke is one directional 420 ms puff, landing divergence happens only after `await fireCannon`, and `playHit` lands within 0.20 ms. Impact hit-stop pauses the board and boat at `framework/arcade.css:817-820`.
3. DONE — ground ±6 px and board ±3 px on one 25 s clock (`framework/arcade.css:98-102`), boat/chest rock 3.4 s ±1.6 degrees with phase from cell index (`js/game.js:125`, `framework/arcade.css:743,795,843`). Raft-face `will-change` peaks at 2 (`framework/arcade.css:684`).
4. DONE — portrait uses `desktop-d14.png` at 50% 34% with a 22% scrim (`framework/arcade.css:869-875`). `phone-d14.png` is not wired. Pixel 7 top-band luminance measured 40.29 L against the >40 bar.
5. DONE — one arrival/leave easing family starts at `framework/arcade.css:26-29`; status, controls, drawers, pick/sink and ceremony use it. Pointerdown press acknowledgement is bound at `js/game.js:145-157`.
6. DONE — fallback race is guarded and always resolves (`js/chest-ceremony.js:119-130`); `_shot.mjs:44-67` waits for and asserts settle, overflow and 44 px targets; hit flash is z2 under the z4 numeral; timing values live in CSS and JS reads them through `framework/timing.js`; spent is warm and distinct from no-win; no-win dim measured 12.00 L; boat bounds are 100% inside the cell; no board-wide teal bloom remains.
7. DONE — fixed cream glyph, top bevel, warm cast shadow, no contour, no state movement (`framework/arcade.css:689-705`). Height measured 55.42% desktop, 55.76% Pixel 7 and 55.93% iPhone 14 Pro. Cream-vs-shadow contrast measured 6.49:1, 7.05:1 and 7.38:1.

## Required gates

```text
MATH-CHECK OK
A. properties on the real modules
  all properties hold
B. mutation battery
  20/20 mutations caught
VALIDATE OK
RTP OK
```

Final RTP simulation, 20000 rounds per pick count:

```text
picks  1  measured 94.280%  exact 96.500%  z=-1.89 OK
picks  2  measured 94.430%  exact 96.500%  z=-2.50 OK
picks  3  measured 97.640%  exact 96.550%  z=1.10 OK
picks  4  measured 95.100%  exact 96.280%  z=-1.23 OK
picks  5  measured 97.060%  exact 96.170%  z=0.62 OK
picks  6  measured 96.920%  exact 96.470%  z=0.37 OK
picks  7  measured 95.860%  exact 96.430%  z=-0.47 OK
picks  8  measured 96.950%  exact 96.330%  z=0.44 OK
picks  9  measured 95.460%  exact 96.380%  z=-0.77 OK
picks 10  measured 97.440%  exact 96.320%  z=1.21 OK
RTP OK
```

`node _shot.mjs 5334 output/shots-final3`:

```text
desktop {"ovRest":0,"ovPicked":0,"overflowX":0,"overflowSettled":0,"cellH":82,"minBtn":"44.0","settleSignal":"settled:0"}
pixel7 {"ovRest":0,"ovPicked":0,"overflowX":0,"overflowSettled":0,"cellH":62.7,"minBtn":"44.0","settleSignal":"settled:0"}
iphone14pro {"ovRest":0,"ovPicked":0,"overflowX":0,"overflowSettled":0,"cellH":59.1,"minBtn":"44.0","settleSignal":"settled:0"}
iphone14pro-small {"ovRest":0,"ovPicked":0,"overflowX":0,"overflowSettled":0,"cellH":59.2,"minBtn":"44.0","settleSignal":"settled:0"}
pixel7-small {"ovRest":0,"ovPicked":0,"overflowX":0,"overflowSettled":0,"cellH":62.7,"minBtn":"44.0","settleSignal":"settled:0"}
shots → output/shots-final3
```

V1-V23: 23/23 pass. Key values: V1 220 ms, V4 42 ms, V9 447.1 ms, V10 280 ms, V14 87.5 ms, V15 [270.9, 337.7, 404.7] within strict ±16 ms, V19 998.5 ms, V23 58.68 fps headless at 4x CPU.

Additional Phase 1 probe:

```text
tenHit.wallMs = 5445 PASS
playHitVsLanding.maxAbsMs = 0.20 PASS
raftFaceMaxWillChange = 2 PASS
liveFxMax = 3 PASS
boatBoundsInsidePct = 100 PASS
phone.topBandMeanL = 40.29 PASS
```

## Money SHA-256 before and after

```text
js/math.js       c5cf993d593e1716a7c4a453360221e8e8b4084c59ce280151fd43a06706d700
js/round.js      faca2e52ce5458f3d96785087ba3dacf5bd464efaa4df8d264c4148f01bd8f2d
framework/fair.js 7dfba4b2eff87c2df0450a14ba15072b6a4d37138d311345ce44b8e18f353ea2
```

The before and after values are identical.

## Cadence custom properties

`--press-ms`, `--cell-press-ms`, `--status-out-ms`, `--status-in-ms`, `--drawer-ms`, `--ladder-scroll-ms`, `--boat-pop-ms`, `--boat-unpick-ms`, `--boat-sink-ms`, `--boat-hit-ms`, `--impact-hit-stop-ms`, `--hit-transform-ms`, `--hit-boat-remove-ms`, `--hit-flash-ms`, `--hit-flash-delay-ms`, `--animation-fallback-ms`, `--chest-land-ms`, `--raft-dip-ms`, `--raft-dip-delay-ms`, `--chest-open-settle-ms`, `--coin-flight-ms`, `--glow-flight-ms`, `--win-hit-stop-ms`, `--win-stagger-ms`, `--win-chest-mid-ms`, `--win-chest-open-ms`, `--win-chest-total-ms`, `--win-coin-remove-ms`, `--win-glow-remove-ms`, `--win-reduced-glow-ms`, `--ball-step-ms`, `--settle-gap-ms`, `--shell-start-ms`, `--shell-flight-ms`, `--cannon-recoil-out-ms`, `--cannon-recoil-return-ms`, `--muzzle-delay-ms`, `--muzzle-lifetime-ms`, `--smoke-delay-ms`, `--smoke-lifetime-ms`, `--cannon-burst-lifetime-ms`, `--splash-lifetime-ms`, `--plate-in-ms`, `--plate-out-ms`, `--plate-dwell-ms`, `--toast-fade-ms`, `--toast-dwell-ms`, `--rank-progress-ms`, `--burst-ms`, `--shake-ms`, `--swell-period`, `--rock-period`.

## Independent verification

- Round 1: FAIL, 4 majors. Fixed numeral scaling, restored strict V3 and V15, and implemented a real impact pause.
- Round 2: FAIL, 2 majors. Replaced the anti-alias-sensitive numeral metric and added the written portrait luminance probe; lightened the scrim.
- Round 3: PASS, 0 blockers, 0 majors. Acceptance, regression, security and headless performance all PASS.

## Open caveats

- P11 remains unverified because it requires a real Pixel 7 presented-frame trace. Headless ceremony measured 58.68 fps at 4x CPU, but that is not a device trace.
- The RecalcStyle half of P5 is not measurable in this headless Chrome build; LayoutCount is 0.
- Before Phase 2 audio, update AUDIO-SPEC-D14 from the old 340 ms beat to the shipped 300 ms ball cadence (100 BPM if shots stay on eighth notes).
