# Round 4b: sound (js/xlsfx.js + switch in boardxl.html), 2026-11-20

Decision id d-20261120T003122-4bf784. Maker: audio-design-director (Opus 5.5). This is a self-check. An independent verifier still has to re-run it. **Nobody in this pipeline can hear. Whether it sounds good is the owner's call, and this log does not claim it.**

- Copy CB: `C:/Users/Erstr/swoobz-work/scratch-r4b/swoobah-man/`. Files touched there: `js/xlsfx.js` (new) and `boardxl.html`. `js/xlplay.js` e0cc77e2, `js/boardxl.js` 21fb8580 and `js/xlmobile.js` 33d6eafb are unchanged (md5 checked after the work).
- `js/xlsfx.js`: **6,000 B (cap 6,000), md5 40d1ba5306d812a768483ffe0dff463f**. Copies: `xlsfx.js` and `audition/xlsfx.js` here (same md5).
- `boardxl.html`: 36,919 B to **37,962 B (+1,043, cap 1,200), md5 375ba8769737dd3498fd4d13e5b59a41**. Before: `boardxl.pre-r4b.html` (112b9fc7). Diff: `boardxl-html.r4b.diff` (71 lines).
- Skills applied to the switch: emil-design-eng (a toggle used often gets no animation of its own and keeps the page's existing press feedback), apple-hig (44 px on the phone; the label stays constant and `aria-pressed` carries the state), ui-design and taste-skill (the HUD's own button, palette and type; off uses the HUD's label grey #6c6880), anti-ui-slop (rendered and inspected both states at 1600x900, 390x844 and 375x667), deslop on this log.

## The palette, and why
The cave has four materials: brass lanterns, hemp rope, wet stone and lava. Every cue is built from two primitives, an oscillator (sine or triangle) or seeded white noise through one filter, and each comes from one of those materials. Nothing uses a square wave or a bright sawtooth, and nothing sits above about 2.6 kHz except the faint bell partial. Everything is short, between 32 and 300 ms, with a single 684 ms bloom on the cash-out. Peaks sit between -12 and -30 dBFS, so the board stays quiet. Only one cue (the cash-out) has a chord, and it plays the same chord every time. The catch does not end in a tail: it cuts every sound still playing, holds its own impact for 260 ms, cuts that too, and leaves silence. No cue reacts to the money. The dot tick is the most frequent sound. It is a 50 ms sine falling from about 780 to 560 Hz at -25 dBFS, and four pitches within ±3 % (less than a semitone) cycle in a fixed order so 8 per second does not land on one identical pitch. All sounds are original syntheses. None imitates another game.

## Per cue (module constants; row = [type, Hz from, Hz to, vol, attack ms, length ms, delay ms, Q])
| cue (counter, fn) | rows | measured (MEASURE.md) |
|---|---|---|
| round start (`commit`, playStart) | bandpass noise 1800 to 900, .04, 45 ms, Q 1.2; triangle 220 to 209, .11, 300 ms; sine 330 to 327, .055, 280 ms at +60 ms | 252 ms, peak -19.6 |
| dot (`dot`, playDot) | one sine row, round-robin over 780/804/768/792 Hz, each to 0.72x, .055, 50 ms | 32 ms, -25.5; 8/s x 5 s: RMS -42.6 |
| power pellet (`power`, playPower) | triangle 110 to 165, .11, 380 ms, 30 ms attack; bandpass noise 300 to 900, .08, Q 2 | 268 ms, -19.8 |
| rope drop (`rope`, playRopeDrop) | bandpass noise 2600 to 700, .06, 220 ms; at +220 ms triangle 165 to 120, .13, 120 ms, plus lowpass noise 1200 to 400, .05, 60 ms | 299 ms, -18.4 |
| rope live (`ropeLive`, playRopeLive) | sine 587, .09, 380 ms; sine 1620, .025, 220 ms | 253 ms, -19.1 |
| cash-out (`cashout`, playCashout) | bandpass noise 600 to 2000, .045, 220 ms; at +60 ms triangle 147, .07, 700 ms; sines 294/440/587 at +60/+85/+110 ms, .09/.07/.05, 820/780/740 ms | 684 ms (cap 900), -14.9 |
| ghost strike (`strike`, playStrike) | triangle 150 to 70, .13, 160 ms; lowpass noise 1600 to 400, .12, 60 ms | 109 ms, -19.0 |
| warden step (`step`, playStep) | round-robin of 2: triangle 96 to 66 or 88 to 60, .09, 110 ms; bandpass noise 700 to 380 or 620 to 340, .08, 60 ms, Q 1.2 | 73 ms, -20.7 |
| warden search (`search`, playSearch) | triangle 123 to 117, .06, 300 ms, 30 ms attack; bandpass noise 700 to 500, .035, Q 6 | 200 ms, -24.3 |
| lunge (`lunge`, playLunge) | bandpass noise 1400 to 350, .14, 150 ms; sine 160 to 90, .05, 140 ms | 97 ms, -22.6 |
| catch (`caught`, playCatch) | cuts the bus (6 ms ramp), then sine 68 to 40, .16; lowpass noise 2200 to 300, .14, 110 ms; triangle 140 to 70, .09; its own bus is cut at CATCH_HOLD 260 ms; the bus after it starts clean | 208 ms, -12.2 |
| withdraw (`withdraw`, playWithdraw) | lowpass noise 700 to 250, .05, 320 ms, 60 ms attack; sine 147 to 131, .025 | 199 ms, -30.1 |

Master: one WaveShaper ceiling, linear up to KNEE .3 and a tanh knee that can never pass CEIL .49 (-6.2 dBFS). There is no master gain node. MAX_DT 250 ms, CUT_MS 6, noise is 2 s from a fixed seed (22222, Park-Miller) and starts at one of 7 fixed offsets.

## How it works
- `poll(dt)` runs once per frame in the page's `tick`, after `paint()`. It reads `P.cues()` once and walks the 12 counters (catch first). For each counter that rose it plays one cue, however much the counter rose. If the catch rose, every other counter is synced without playing on that frame. Nothing plays when `P.cues` is missing, when sound is off, before a context exists, while `document.hidden` is true, or when `dt > 250`. In each of those cases the counters are still synced, so no backlog plays later. The first poll only takes the baseline (`last` starts at Infinity).
- Mutable state: `ctx, top, bus, out, noise, on` and three round-robin indexes (`rd, rs, rn`). Nothing reads stake, win, meter, worth, balance, streak, session, phase, banner or any clock (`rgc5_grep.txt`: 12 of 12 play fns take zero parameters; the only money word in the file is in the header comment; the only read of the game is `P.cues`).
- The context is created in `unlock()`, which listens on window capture for `pointerup`, `mousedown`, `touchend` and `keydown` (activation events), and only while sound is on and the page is visible. `visibilitychange` suspends and resumes it. `toggle()` stores `swoobah.sfx` as '1' or '0' in a try block.

## boardxl.html changes (line numbers in the new file)
| line | change |
|---|---|
| 71-73 | CSS: `#sfxbtn[aria-pressed=false]` dim (#6c6880) + line-through; `body.is-portrait #sfxbtn` fixed at left 12 px, bottom 10 px, z 8, padding 0 6px (the pad's free bottom-left corner) |
| 231 | `<button id="sfxbtn" type="button" aria-pressed="true">SOUND</button>` after `#helpbtn` in `.bet` |
| 236 | legend gains `<kbd>N</kbd> sound` |
| 266 | `<script src="js/xlsfx.js"></script>` after xlmobile.js |
| 273 | `var S = window.SwoobahXLSfx;` |
| 370-371 | `if (S) S.poll(dt);` after `paint()` in `tick` |
| 573-578 | `elSfx`, `sfxFlip()`, initial `aria-pressed`, `hidden` if the module is missing, click listener |
| 633 | `if (k === 'n') sfxFlip();` (N was free: no other key handler in the page or in js/*.js) |

New names: id `sfxbtn`, global `SwoobahXLSfx`, storage key `swoobah.sfx`, IIFE locals `S`, `elSfx`, `sfxFlip`. There is no new class and no new keyframe. `names_grep.txt` shows 0 hits for each name in the pre-r4b page and in boardxl/xlplay/xlmobile/envworld/boardxl-map/xlmath/xlround/xlnet. The single `var S` hit is in another module's own scope, not in this IIFE.

## Probes (server: `node serve.mjs 5483` in CB; Chrome headless with `--autoplay-policy=user-gesture-required`)
The probes feed the page a **test-only stand-in** for `P.cues()` (`lib.mjs` `CUE_STANDIN`), derived from `P.__play()` after each `P.update`. It is not shipped. When the real `P.cues()` from round 4a arrives, it replaces the stand-in. The cue timing then has to be checked again against the real counters, because the stand-in's `step` (one every 248 ms of warden walk) is my approximation, not the drawn footfall.

- **(a) gesture and console** `probe_a.mjs` → `probe_a.json`: AudioContexts made before any gesture: **0 in all 7 page loads** (desktop env/default, phone env/default, key, storage blocked, remembered), after 2.5 s idle. After the gesture: 1, state `running`. Console errors 0 and warnings 0 everywhere. Storage blocked (the getter throws): page loads, switch flips to `aria-pressed=false`. Remembered: off, reload, canvas click: 0 contexts, `aria-pressed=false`; N: on, '1' stored, 1 context running.
- **(b) bet invariance** `probe_b.mjs` → `probe_b_4242_5.json`, `probe_b_4242_6.json`: seeded crypto, the same bot, lowest (1,000,000) vs highest (100,000,000) preset. The full log of cues, node types, every automation value and every start/stop time relative to `currentTime` (context suspended after the gesture so time stands still) is **byte-identical**: cash round 1,032 frames, 89 cues, 1,021 entries, md5 c24f0f6b…; catch round seed 5, 8,116 frames, 709 cues (all 12 kinds, incl. 2 search, 8 power, 12 strike), 7,030 entries, md5 e8888ddabf…; catch round seed 6, 1,212 frames, 114 cues, md5 5697f3a2…
- **(c) rise to node start**: every rise played in the same frame as the rise: **0 frames** for 89 + 709 + 114 rises, 0 unplayed. The first node of every cue starts at +0 s. This is scheduling only. Device output latency (baseLatency + outputLatency) comes on top and was not measured here.
- **poll rules** `probe_sync.mjs` → `probe_sync.json`: P.cues missing: no throw, 0 plays. dot +3 in one frame: 1 play. `poll(300)`: 0 plays, and the next `poll(16)` also 0 (no backlog). `poll(250)`: plays (the rule is > 250). Hidden: context `suspended`, 0 plays. Visible: `running`, 0 plays from the hidden period. Off: 0 plays. On again: 0 backlog. A catch frame with dot, step and withdraw rises: only `playCatch`. Every cue once: all 12. Allocation: 200,000 polls without a rise grew the heap by 6,460 B (0.03 B per poll). One allocation per poll would be at least 3.2 MB.
- **switch layout** `probe_layout.mjs` → `probe_layout.json`, `shot_{desktop,phone,phone375x667}_sound_{on,off}.png`: every existing control (minus, plus, PLAY, ?, 4 pad keys, canvas, readouts) has an **identical box** before and after at 1600x900, 390x844 and 375x667. The only thing that moved is the desktop legend text (x 277.5 to 356.1), which is not a control. Switch: desktop 70.6 x 27.5 (the same height as the other desktop buttons), phone 65.5 x **44** at (12, 790), no overlap with any control.
- **audition** `probe_audition.mjs` → `probe_audition.json`: from file://, 15 buttons each start nodes (1 to 18 starts), switch off gives 0 starts, 0 errors, copy md5 40d1ba53…
- **(d) frame times** `fps.mjs` → `fps/*.json`, `log_fps.txt`, `log_fps_susp.txt`; 5 alternating runs each, 2 rounds, `run` phase:

| config | sound off fps (5 runs) | sound on fps (5 runs) | mean off / on | frames > 50 ms off / on |
|---|---|---|---|---|
| desktop 1600x900 1x | 56.8 56.5 56.6 56.8 56.6 | 56.3 56.0 56.7 56.7 56.7 | 56.66 / 56.48 | 2 / 7 |
| phone 390x844@2 CPU 4x | 32.3 55.0 53.4 52.4 55.6 | 29.8 52.9 51.2 52.0 54.4 | 49.74 / 48.06 | 281 / 364 |
| phone 4x, on but context held suspended (3 runs) | | 55.8 54.9 54.7 | 55.13 | 32 |

## RED and not done
1. **(d) is not met on phone 4x.** Sound on is 0.4 to 2.5 fps lower in all 5 pairs, with more frames over 50 ms. The cost does not come from the poll or from building nodes. With every node still built and scheduled but the context held suspended, the same runs read 54.7 to 55.8 fps, level with or above sound off. The cost is the running audio render thread competing for CPU on this host, which renders the canvas in software while CDP throttles the main thread. On a real phone that thread runs on its own core, so this is not a device number. Options for the orchestrator (not built): `latencyHint: 'playback'` (fewer callbacks, more output latency) or suspend the context after the last tail.
2. Desktop: the first two sound-on runs each had a 282 and a 214 ms frame. The other three did not, and a later run measured the AudioContext constructor at 37 to 44 ms. I suspect a cold audio device on the first `new AudioContext()`, which lands on the frame of the first gesture (often PLAY). I did not prove it.
3. **A static `<script>` was added on the default URL.** `js/xlplay.js:1835-1842` records that a static script tag once shifted the rope-coil pixels (delta 1, 2 of 8 s38 runs). The brief asked for one script tag, and I did not re-run that byte-identity gate. The integration check should run it.
4. The low cues (power, strike, step, search, catch) keep 1.7 to 4.2 % of their power above 250 Hz. On a phone speaker they will be much quieter than on headphones.
5. The `step` cue fires off my stand-in (one per 248 ms of warden walk), not off the drawn footfall. Re-check it against the real `P.cues()`.
6. If the first gesture is Escape, Chrome may create a suspended context and log a warning. Not tested.
7. Clicking SOUND to turn it off creates the context on that click's pointerup, then suspends it at once. Harmless, but it is a context.
8. Not measured: a real phone, Safari/iOS, device output latency.

## Files here
`xlsfx.js`, `boardxl.pre-r4b.html`, `boardxl-html.r4b.diff`, `wav/` (17 files), `MEASURE.md`, `measure.py`, `render.mjs`, `render.json`, `audition/index.html` + `audition/xlsfx.js` (built by `mkaud.py`), `lib.mjs`, `probe_a.mjs`, `probe_b.mjs`, `probe_sync.mjs`, `probe_layout.mjs`, `probe_audition.mjs`, `fps.mjs`, `seedscan.mjs`, `runall.sh`, `names_grep.txt`, `rgc5_grep.txt`, JSON and log outputs, screenshots.
