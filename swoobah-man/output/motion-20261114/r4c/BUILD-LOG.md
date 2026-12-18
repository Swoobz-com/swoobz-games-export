# Round 4c build log (maker self-check, not a verdict)

Maker: codotty, Jev d-20261120T024719-d18bf4. Edits only in CA `C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man/`.
All paths below are relative to `OUT/r4c/` (`MAIN/output/motion-20261114/r4c/`). Logs are in `data/logs/`, gate logs in `gate-logs/`.
Worktree reference (read only): xlplay e0cc77e2, boardxl.html 112b9fc7, envworld cd03c123.

## T1: seam check on CA before any edit, stand-in off (real `P.cues()`)

Result: no seam break. Nothing in T1 required a change to xlplay, boardxl.js or xlmobile.

- All 12 cues fired over one cash round (seed 4242) and one bust round (seed 5). Every counter rise led to a play in the same frame: 86 + 701 rises, latency 0 frames, 0 unplayed, 0 multi-rises. `data/logs/t1_probe_b_env.log`, `data/logs/t1_probe_b_def.log`, `data/probe_b_t1_{env,def}_4242_5.json`.
- Lowest bet vs highest bet (1,000,000 vs 100,000,000): play log md5 cash c09d7e0b, bust 281a9d54, identical on both pages. The env and default pages gave the same md5s.
- Steps: every step played on a walk-contact frame (cash 9/9, bust 26/26). Max phase error 0.0081 of a cycle; one frame is 0.0336. `data/logs/t1_an_env.txt`, `data/logs/t1_an_def.txt`. Withdraw steps fall per walk cycle while the `withdraw` clip is drawn; the clip's own footfall was NOT checked (open).
- Fake = real (desktop, both scripts): plays equal before the reveal (A at 37, B at 61), steps at frames [0, 29] in both. Env page lanterns NOT dimmed (ratio 1.0): this was the T3 defect. `data/logs/t1_fakereal.log`, `data/fakereal_t1_desktop_{0,1}.json`.
- probe_a: 0 errors over 7 loads (desktop env/def, keyboard, phone 390x844 env/def, storage blocked, stored choice); 0 AudioContexts before a gesture. `data/logs/t1_probe_a.log`, `data/probe_a_t1.json`.

## T2: sound module injected after the art is in (`boardxl.html`, +393 B)

Change (`boardxl-html.r4c.diff`; pre copy `boardxl.pre-r4c.html` 375ba876):
- Removed the static `<script src="js/xlsfx.js">` tag (pre line 266).
- `boardxl.html:272`: `S` starts as `null`.
- `boardxl.html:575-582`: new `sfxLoad()`. It polls `P.__artReady().all` every 250 ms. Once that is true it appends the script. On load or error it sets `S`, hides the switch if `S` is null, and sets `aria-pressed`. It never calls `S.toggle()`.
- `boardxl.html:662`: `sfxLoad()` is called from the `B.load` callback.

Evidence:
- Pinned canvas dump, s41 method (`tools/dump.mjs`, `tools/dump16.sh`), 16 runs per arm. Arm 1: final CA. Arm 2: no-sound build (CA served with `OUT/r4b/boardxl.pre-r4b.html`). The settled paint (B, 300 ms after A) is 5adb374c in 16/16 runs in both arms. `data/dump.ndjson`, `data/logs/dump16.log`, `data/dump16_diffs.txt`.
- The first paint (A) flakes in BOTH arms. Final arm: 13 × 5adb, 2 × 4c96, 1 × 974b. No-sound arm: 11 × 5adb, 5 × 4c96. Every A difference is at most 18 px, |delta| 1, inside the box x 784-803, y 507-531. That box is the thief (screen 795, 536, `tools/where.mjs`), not the rope coil. Reading: the 1200 ms settle lands inside the r3c warm. So "byte-identical in 16/16" holds for the settled paint only. The first paint is identical in its flake pattern, not per run.
- Module failure, gesture before load, first gesture after load: 4 viewport/page combinations (`tools/probe_t2.mjs`, `data/logs/t2_probe.log`, `data/probe_t2.json`).
  - On a 404 or an aborted load the switch is hidden and no AudioContext is made.
  - With the script held back, gestures before load throw nothing and make no context. The first gesture after load makes 1 running context.
  - The script was requested 195-250 ms after art-in. errTotal 0.
- Final probe_a: errTotal 0 (`data/probe_a_final.json`, `data/logs/final_probe_a.log`).
- Bet invariance on the final CA, both pages: cash c09d7e0b and bust 281a9d54 IDENTICAL, the same md5s as T1. `data/logs/final_probe_b_{env,def}.log`, `data/probe_b_final_{env,def}_4242_5.json`.

## T3: env lanterns follow the warden dim (`js/envworld.js`, +173 B)

Change (`envworld.r4c.diff`; pre copy `envworld.pre-r4c.js` cd03c123), in `oldLanterns`:
- `envworld.js:1987`: `k = 1 - P.__imp()[1] * 0.6` while `P.__play().hunter` exists, else 1.
- The lantern draw multiplies its alpha by `k`. This is the same factor boardxl.js:1252 applies through `fx.dimLantern` (xlplay `WD_LANTERN` 0.6).
- No cache re-key. `__imp()` returns `[impPunch(), imp.d, cashFlare()]`; all three are pure reads (xlplay.js:8049, 7760, 7797).

Evidence (`tools/fakereal.mjs`):
- Desktop env page: lantern ratio 0.774297 / 0.484541 / 0.4 at frames 5 / 10 / 15. Default page: 0.774299 / 0.484542 / 0.4. First lantern difference fake vs real at 38/62, one frame after the reveal at 37/61. Plays equal before the reveal. `data/logs/final_fakereal.log`, `data/fakereal_final_desktop_{0,1}.json`.
- Phone, with FORCEPAINT=1 (two synthetic `l` keydowns force a synchronous paint, because on the phone `P.repaint` only schedules one):
  - Env page: 21 lanterns, ratio 0.774298 / 0.484542 / 0.399999, minimum 0.399999 before the reveal.
  - Default page: 0.774299 / 0.484542 / 0.399999.
  - First lantern difference at 38/62, after the reveal. Plays and steps equal before the reveal.
  - `data/logs/final_fp_phone_{1,0}.log`, `data/fakereal_final_fp_phone_{1,0}.json`.

## T4: silence after `caught` / `cashout` until the next `commit`

Measured first; no edit. 5 rounds (4242 cash, 5 bust, 6 bust, 11 cash, 23 bust), then 3,600 frames after the end, then PLAY. Result: 0 counter rises and 0 plays between the end and the next commit. The end frame plays only `playCatch` or `playCashout`. `tools/probe_t4.mjs`, `data/logs/t4_pre_env.log`, `data/t4_pre_env.json`. `xlsfx.r4c.diff` is empty (xlsfx.js unchanged, 40d1ba53, 6,000 B).

## T5: frame in which the AudioContext is made (10 loads per cell)

No fix. `tools/t5.mjs`.
- Desktop 1x: constructor 36.8-48.4 ms; the frame that holds it 45.1-56.9 ms vs a median of 17.5-17.8 ms. `data/t5_desktop.json`, `data/logs/t5_desktop.log`.
- Phone CPU 4x (390x844 dpr 2, env): constructor 36.9-52.5 ms; frame 55.8-77.1 ms. `data/t5_phone_env.json`, `data/logs/t5_phone_env.log`.

The context has to be made inside a gesture (autoplay policy), so moving the constructor only moves the cost. No fix of one or two lines can be proven, so none was made.

## T6: frame times, final CA (after) vs worktree (before), interleaved, 5 runs per cell

`tools/timing.sh`, `tools/hitch3.mjs`, summary `data/timing_summary.{txt,json}`, per-run logs `data/logs/hitch_*`.

| cell | ALL p99 after/before | ALL worst | ALL frames > 50 ms | acMade |
|---|---|---|---|---|
| phone 4x env, sound on | 22.04 / 28.64 | 176.9 / 142.5 | 63 / 56 | 1 / 0 |
| phone 4x env, sound off | 22.1 / 25.14 | 176.5 / 230.0 | 70 / 48 | 0 / 0 |
| desktop 1x env | 18.54 / 18.56 | 158.8 / 177.3 | 17 / 10 | 1 / 0 |
| desktop 1x default | 18.6 / 18.56 | 177.7 / 177.9 | 26 / 18 | 1 / 0 |

Per tag (p99, worst and > 50 ms for idle, run, celebrate, approach, withdraw and strike) is in `data/timing_summary.txt`.

On the phone, approach has more frames over 50 ms after than before: 5 vs 0 with sound on, 6 vs 1 with sound off. Per run that is exactly one spike at the start of the first approach (h.t 35-52 ms; `data/per_run_approach_withdraw.txt`). The JS parts of the frame are small (marks 2-6 ms, player draw 2-15 ms). Most of the 50-88 ms falls outside the measured JS.

Discriminator: the same phone cell, sound off, 3 runs each, `data/t6_discriminator.txt`:
- final CA: 1-2 spikes per run
- final CA with the pre-r4c envworld (no T3): 1 per run
- the full pre-r4c state (`boardxl.pre-r4c.html` + `envworld.pre-r4c.js`, i.e. round 4b): 1-2 per run

So the approach-start spike predates round 4c. It comes from the r4a/r4b deltas vs the worktree, not from T2 or T3. Its cause is not identified.

Errors: "errs 10/5" in the summary is favicon only. The after build requests `/favicon.ico` twice when sound is on: Chrome re-fetches it when the tab starts playing audio. `data/logs/t6_404.log`, `tools/_404.mjs`.

## Logic hashes and money files

- Final CA vs worktree, 8 seeds each. Every row is EQUAL:
  - desktop default and env at dt 16.667 / 8 / 33: 24,434 / 47,418 / 13,948 frames
  - phone default and env at dt 16.667: 24,442 frames
- Must-fail control (dt 16.667 vs dt 8): DIFF, so the control works.
- One page error per run in both builds: the favicon 404.
- `data/matrix_result.txt`, `data/logs/matrix.log`, `data/md5_at_matrix.txt`.
- Money files equal the worktree: xlmath bfa9be3d, xlround 974f4c02, round b39ecb7b.
- xlplay, boardxl.js and xlmobile were not edited this round.

## Gates on the final CA (`gate-logs/`, gate root `scratchpad/r4c/gate` with junctions to CA)

| gate | result | log |
|---|---|---|
| `_qa-ghost-trace --build=CA` | 6/6 GREEN (xlplay md5 6100a09f) | `gt.log` |
| `_qa-xl-play --core`, 10 runs | 54 passed, 0 failed in 10/10; 1c dE00 17.3, 17.2, 17.2, 17.2, 17.2, 17.2, 17.2, 17.4, 17.2, 17.3 | `xp-core.1..10.log`, `xp-core.SUMMARY.txt` |
| `_qa-hit-visible`, default page | 5/5, H2b 0.767 | `hv-def.log` |
| `_qa-hit-visible`, env page | 5/5, H2b 0.761 | `hv-env.log` |
| `_qa-lavabounce` | 0 failed, LB5 0.68 | `lb.log` |
| `_qa-warden-shadow` | RED on W1, W2, W4 only; W3 and W6 PASS; W5 INFO (unchanged) | `ws.log` |

No gate was edited. `_qa-player-art` was not run.

## Names, RG-C5, bytes

Greps: `tools/greps.py` → `data/names_rgc5_grep.txt`.
- New function `sfxLoad`: 0 hits in the pre page and 0 in all `js/*.js`; 4 occurrences in the final page.
- New locals `X` and `k` are function-scoped in `oldLanterns`. `X` had 0 declarations before.
- Added lines with `class=`, `id=` or `@keyframes`: 0.
- xlsfx.js: 12/12 play functions take zero parameters; 0 money or state words; the only game read is `P.cues()`; 0 clock reads.

Bytes (cap 700):

| file | before → after | delta |
|---|---|---|
| boardxl.html | 37,962 → 38,355 B | +393 |
| js/envworld.js | 190,565 → 190,738 B | +173 |
| js/xlsfx.js | 6,000 B | +0 |
| total | | +566 (134 B under cap) |

## Red, open or not done

1. T2: the first paint after the 1200 ms settle is not byte-identical per run, in either arm (thief box, at most 18 px at |delta| 1, r3c warm). Only the settled paint is 16/16 identical.
2. T5: not fixed. The 37-52 ms constructor lands in the gesture frame (45-57 ms on desktop, 56-77 ms on the phone at 4x).
3. T6: the phone approach-start spike (about 70 ms, once per load). Shown to predate r4c; cause unknown.
4. The withdraw clip's footfall vs `step` was not verified.
5. envworld calls `__imp()` (allocates a 3-element array) on every lantern paint while a warden exists. That includes the strike, withdraw and post-catch idle states, not only the approach. Cost unmeasured on its own; the desktop env cells show no change.
6. The factor 0.6 is duplicated in envworld.js; it is not read from xlplay `WD_LANTERN`.
7. A load that never reaches `__artReady().all` never loads the sound module. `sfxLoad` keeps polling every 250 ms.
8. If the module fails, the browser logs one 404 console error (the switch hides as intended).
9. probe_b and probe_t4 ran at fixed dt with real counters, not under real rAF.

## Final md5 (CA)

| file | md5 |
|---|---|
| js/xlplay.js | 6100a09fa539e82c8302f9be66145772 |
| js/boardxl.js | 2f0a01705225c173239ac3a15169f8f4 |
| js/xlsfx.js | 40d1ba5306d812a768483ffe0dff463f |
| boardxl.html | cf3b6bfa717f866bd1d030a26acfd6e7 |
| js/xlmobile.js | 33d6eafb595143712aff1d7abce27833 |
| js/envworld.js | e3e99431fd94a7db887fe43255e58a16 |

## Servers

My servers ran on 5491, 5492, 5493 and 5494 and are all stopped. Owner server 5470 (PID 29232) was not touched; it is still listening.
