# Round 3b: HUD feel layer (boardxl.html only), 2026-11-19

Decision id d-20261119T151253-8af87c. Maker: game-feel-engineer (Opus 5.5). Self-check only; an independent verifier still has to re-run it.

- File: `C:/Users/Erstr/swoobz-work/scratch-hud/swoobah-man/boardxl.html` (isolated copy C)
- Before: 27,969 bytes, md5 486401e381ed40fe113b5cbfd25e686e (`boardxl.pre-r3b.html` here)
- After: **36,914 bytes (+8,945, cap 12,000), md5 44435f5b5b0629d3515a6f5ee70f31d7**. Diff: `boardxl.r3b.diff` (308 lines)
- `js/xlplay.js` in C is untouched (md5 9079abdeb1cb725b9f77b7b79a201d57). **Stub:** I did not write the two exports into the file. The probes add them at runtime (`lib.mjs` `STUB`: `hunterBusy = hunter && stage !== 'caught'`, `breathBusy = !!window.__breath`). Nothing needs to be thrown away.
- Skills applied: emil-design-eng (press scale 0.96, custom ease-out, transitions that retarget, hover only on fine pointers, reduced motion), apple-design (feedback on pointer-down, start from the value on screen, no lockout), apple-hig (44 px targets, focus ring), taste-skill (feedback on every control), ui-design + anti-ui-slop (kept the page's own palette and type, rendered and checked at both sizes), deslop (copy and this log). SLOT-FX-CLARITY § F pre-flight: see "Open points".

## Hunks (line numbers in the new file)
| Line | What | Why |
|---|---|---|
| 38 | `#stage` gets `position: relative` | the result pill is anchored to the board on desktop |
| 55-67 | `#banner` is now a centred pill at the foot of the board (15 px, 700 weight, .18em tracking with an optical padding fix, dark pill with hairline border); `.good` gold, `.bust` red, everything else neutral | the old result was a 13 px caption at the far right of the readout (audit item 7) |
| 72-102 | the press layer: `.dn` (set on pointer-down) scales to 0.96 in 90 ms and lights an `::after` overlay (white .16, cyan on PLAY and the pad); release springs back over 320 ms with `cubic-bezier(.3,1.6,.5,1)` (peaks at 1.004); hover `::after` .07 only under `(hover:hover) and (pointer:fine)`; `:active` (keys) only on fine pointers, because on touch Chrome holds `:active` for about 150 ms after the finger lifts; cyan `:focus-visible` ring; `.rb/.ov/.rl` styles for the number roll (`.rb` has `contain: layout paint`); reduced motion: no transform, opacity only | audit items 2 and 10, brief points 1, 2 and 4 |
| 141, 197 | `#helpbtn` 36 to 44 px wide; help sheet button min-height 44 | touch targets of at least 44 px |
| 168-171 | portrait pill centred with auto margins instead of `translateX(-50%)`, 14 px | frees `transform` for the entrance |
| 208 | `#banner` moved into `#stage`, with `role="status" aria-live="polite"` | placement on desktop; screen readers announce the result |
| 212-214, 224 | meter, worth, balance and amount wrapped in `<span class="rb">`; aria-labels on minus and plus | the overlay needs a box; the real span keeps its id and its text |
| 411-485 | `roll()`: puts the game's string into the real span at once, then an aria-hidden overlay rolls only the changed characters (160 ms, `cubic-bezier(.22,1,.36,1)`, ±60 % travel). Direction comes from a character compare, with no arithmetic. If a new string arrives mid-roll, each glyph starts from its position on screen (read from the animation's eased progress, no layout read). Strings of different lengths slide as a whole. `boxFx()`: meter pulse 1.05 over 180 ms on each step up; on a step down mid-round (a strike), a fixed flick (-4 px, opacity .45, 240 ms) with no colour change. Both also start from the value on screen. `busy()` reads the optional `P.hunterBusy` / `P.breathBusy` guarded | brief points 2, 4 and 5 |
| 487-532 | `renderHud()` only writes when something changed (dots, boards, rope, button, disabled); banner entrance `scale(1.15)` to 1 plus opacity over 160 ms, the same for every result (a plain fade under reduced motion); **gate**: while busy, the button is a disabled `PLAY` and plus/minus are disabled; a 50 ms timeout re-checks while a hold is on, so an idle page (no frame loop) lets go | brief points 3 and 5 |
| 538, 550 | `stepWager` and `go()` return while busy | SPACE calls go() without the button; it was a second path into the leak |
| 552-563 | capture-phase `pointerdown/up/cancel` and window blur toggle `.dn` | pointer-down feedback in the same frame on touch too |

## Evidence (all in this folder)
Probes: `lib.mjs` (fake rAF queue plus a paused animation clock, so CSS transitions and WAAPI move in exact 16.667 ms frames in lockstep with the game), `press.mjs`, `round.mjs`, `gate.mjs`, `fps.mjs`, `ana.py`, `cmp.py`. Raw frames: `frames/<run>/`. Data: `press_*.json`, `round_*.json`, `gate.json`, `fps_*.json`, `log_*.txt`.

**Press and release** (`strip_press_desktop_plus.png`, `strip_press_desktop_go.png`, `strip_press_phone_plus.png`, `strip_press_phone_go.png`)
- px changed in the first frame after pointer-down: desktop minus 955/2244, plus 955/2244, PLAY 1705/3432; phone (touch) minus 7388/14400, plus 7376, PLAY 20163/32160, ? 7376, pad up 16128/25600. Every control changes on frame 1.
- scale per frame: down .982 .969 .964 .961 .960; release .970 .979 .987 .993 .997 1.001 1.003 1.004 then settles at 1.000. Interrupt test (plus pressed again on frame 5 of the release): .993 then .974 .965 .961. It continues from where it is, with no jump.

**Numbers** (`strip_desktop_amount_plus.png`, `strip_desktop_meter_step_2.png`, `strip_phone_meter_step.png`)
- Amount 10.00 to 25.00: only "10" rolls, ".00" stays still; 9 intermediate frames, then at rest. Meter step: 9 intermediate frames. No number goes from old to new in one frame.
- String audit on every frame of every played round (meter, worth, balance, amount; the real span against the game's own `formatMultiplier`/`formatUnits`): desktop 10,840/10,840 (6,653 at rest), phone 37,012/37,012 (25,296 at rest), desktop env0 34,652/34,652, no-exports 7,312/7,312, reduced 25,524/25,524. 0 mismatches.

**Strike step-back** (`strip_desktop_meter_strike.png`, `strip_phone_meter_strike.png`): 1.220x to 1.098x, the digits drop downwards and the figure flicks left and dims; 12 intermediate frames; colour unchanged.

**Banner** (`strip_desktop_banner_win.png`, `strip_desktop_banner_loss.png`, `strip_phone_banner_win.png`, `strip_phone_banner_loss.png`): CASHED OUT (gold) and THE BUSTER GOT YOU (red) get the identical 160 ms entrance.

**Integrity** (`strip_desktop_go_real_approach.png` vs `strip_desktop_go_fake_approach.png`, `frames/phone/approach_*`)
- With the exports: frames with an enabled button or NEW ROUND while the warden walks: desktop 0 over 7 approaches, phone 0 over 16, reduced 0 over 7. NEW ROUND lights on the frame the catch lands (stage `caught`, banner printed).
- Button pixels real vs fake up to the reveal: desktop 39/39 frames identical (max diff 0, script A); phone 63/63 identical (script B). The first different frame is 3 frames after the reveal, when the catch lands.
- Without the exports (`round_desktop_nostub.json`): plays, 0 console errors, and the leak is still there (42 frames). This page cannot close it alone; it needs `P.hunterBusy()`.
- `gate.json`: `breathBusy` on gives a disabled PLAY; SPACE while busy starts nothing (phase stays bet-entry); `breathBusy` off re-enables within 150 ms without a repaint call; keyboard focus shows a 2 px cyan ring.

**Reduced motion** (`round_phone_rm.json`): 0 console errors, 0 overlay frames (no rolls), press stays as opacity.

**Pages**: `?env=new` and the default page both play with 0 console errors (`round_desktop.json`, `round_desktop_env0.json`), desktop 1600x900 and phone 390x844@2.

**fps** (real time, headless Chrome, which ran vsync-capped at about 56 fps on this host; mean fps in the run phase; `fps_*.json`)
| Config | pre | post |
|---|---|---|
| desktop 1x, pair 1 | 56.4 | 56.4 |
| desktop 1x, pair 2 | 56.4 | 56.3 |
| phone CPU 4x, before `contain` | 55.9 / 55.4 | 55.7 / 54.2 |
| phone CPU 4x, final build | 55.2 / 55.3 | 55.6 / 55.0 |
p50 17.6 ms and p95 18.1-18.2 ms in every run. The final build is level with the original within noise (mean 55.25 pre vs 55.3 post). Another agent was running headless Chrome at the same time. These are not device numbers.

## Open points
1. The gate's meaning depends on the other maker's `hunterBusy()`. It must return false once the catch has landed (stage `caught`). If it returns true while `play.hunter` is non-null, NEW ROUND never lights after a catch, because the hunter is only cleared by a new round (xlplay.js:7770).
2. Literal reading of the criterion "no NEW ROUND in any frame where a warden is on screen": after a catch the warden stays drawn on the thief until the next bet, so NEW ROUND is enabled with a static warden on screen. I read the criterion as "until the reveal".
3. SLOT-FX-CLARITY A1 ("banners never move") is about reel banners in slots; the brief asked for the 1.15 to 1 entrance here, and I followed the brief. Flagging it in case Tim reads A1 as covering result banners too.
4. NOBODY HERE (shown for fake and real alike before the reveal) used to be red and is now neutral. CASHED OUT/CAP is gold, the catch red.
5. The banner has no exit animation: it disappears on the click that starts the next round.
6. The meter pulse fires on every dot (about 7 a second while eating). It is subtle (1.05) and the same every step, but Tim has not seen it moving.
7. Not measured: a real phone, Safari/iOS (`:is()`, individual WAAPI keyframes and `contain` are all supported from iOS 15).
