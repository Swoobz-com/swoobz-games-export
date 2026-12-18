# AUDIO-SPEC-D14 — SWOOB KENO, the harbour sounds back

Spec only. No code, no files placed. Anchors of record: `BALL_STEP_MS` 340 · `BALL_DROP_MS` 320 (= the shell's flight) ·
hit beat 430 · sink 280 · `SETTLE_GAP_MS` 220 · ceremony hit-stop 80 + stagger 70 + 760 (MOTION-SPEC-CHEST §2-§4) ·
anti-LDW law `payout >= wager && payout > 0` (js/game.js:261). Levels are **peak dBFS** measured in an OfflineAudioContext;
beds are **LUFS-S**. Today's `VOL = 0.18` single square ≈ **-14.9 dBFS** — that is the ruler everything below hangs on.

## 0 · Delivery decision — SYNTH ONLY, zero audio files

Jev (`jev-1.13.0`, one call, 4 questions): delivery **`synth_only` p=1.00, confidence 1.00**; cannon boom synthesisable
`noul 0.81`; music loop synthesisable `noul 0.68`; riskiest element **`water_splash` p=0.55, confidence 0.42** (low → advisory
only, and it matches my own read that water and coin metal are the two hard auditions). Decision: **no `audio/` folder is
created.** Reasons: zero-build / `file://` survives, no fetch-decode-fail path, RG-C5 identity is provable by AudioParam
tracing (memory: wacker-mole 2026-08-18), total audio memory under 1 MB, zero network bytes.
**Contingency only** — if a cue fails its audition (probe P8), these three ship as files, nothing else:
`audio/splash.wav` 300 ms mono 48k, no loop, water-on-hull slap, 200 Hz-6 kHz · `audio/coins.wav` 620 ms mono 48k, no loop,
scattered small brass, no ring-out past 600 ms · `audio/gulls.wav` 12.0 s mono 22.05k, **seamless loop, zero-crossings at 0
and 12.0 s**, 2-4 distant calls, -34 LUFS-S. Anything else that fails gets re-synthesised, not sampled.

## 1 · Register

Warm tropical harbour at golden hour: **wood, wet rope, brass, canvas, shallow water**. Cartoon-3D weight — objects are heavy
and rounded, nothing thin, nothing digital, nothing dark. Restrained: the quiet expert on the quay, not a casino floor.
Reference register (aimed at, not copied): **Sea of Thieves** (Robin Beanland) for rope/capstan/powder and cannon wood;
**The Legend of Zelda: The Wind Waker** (Kondo/Nagata) for cartoon-3D ocean brightness and comic cannon weight;
**Monkey Island 2: LeChuck's Revenge** (Michael Land) for the calypso-marimba warmth of the bed. Banned outright: reel
"ka-ching", risers, casino ambience, orchestral build, any tension cue.

## 2 · Beds

### 2a · Ambient bed — 5 layers, never touched by game state
| layer | recipe | loop | level | gaps |
|---|---|---|---|---|
| water lap | seeded brown noise → BP 140-900 Hz, LFO gain 0.11 Hz | 11.0 s | -31 LUFS-S | continuous |
| rope creak | noise burst → BP 400-1200 Hz + 260 Hz sine, 380 ms | one-shot | -36 peak | every **9-23 s**, uniform |
| distant gulls | 2 FM sines 1.1-1.9 kHz, 2-3 call pair, 700 ms | one-shot | -34 peak | every **18-44 s**, uniform |
| campfire crackle | seeded noise grains 2-70 ms, HP 1.8 kHz | 7.0 s | -37 LUFS-S | continuous + grain jitter |
| wind in sails | pink noise → LP 700 Hz, 0.07 Hz swell | 17.0 s | -35 LUFS-S | continuous |

**Bed total -30 LUFS-S.** Loop lengths are mutually prime-ish (11/7/17 s) so the bed never audibly re-phases. Inter-event gaps
come from a **bed-only PRNG seeded at unlock from `Date.now()`** — never from the server seed, nonce, picks, drawn numbers,
balance or phase. The bed has **no game-state input at all**: it starts at `unlock()`, ducks (§4), stops only on mute/hide.

### 2b · Music loop
**88 BPM, 4/4, D Mixolydian.** An 8th note = **340.9 ms ≈ `BALL_STEP_MS` 340**, so cannon shots land on 8ths for free — the
draw clock is **never** slaved to the audio clock (do not sync them; the coincidence is the design). Bar = 2727 ms.
Loop = **A 8 bars + B 8 bars = 43.6 s**, B swaps the marimba figure only. Instrumentation: upright-bass sine (root/5th,
quarters), marimba pair (2-op FM sine, +12 cent detune), nylon pluck (triangle, 18 ms attack), brush shaker (noise, HP 4 kHz,
8ths, -12 dB under), concertina pad (2 detuned saws → LP 1.1 kHz, bars 5-8). Level **-23 LUFS-S**; under a draw it ducks to
**-29** (§4) and returns 400 ms after the last landing. No stinger, no key change, no tempo change — the music never learns
the outcome.

## 3 · Event SFX

One entry per hook. Every entry: **zero-parameter function, module-level const Hz/gain/ms, `Object.freeze(api)`.** Noise
layers read the **one seeded xorshift buffer** (const seed, one per ctx via WeakMap, always from offset 0).
**RG-C5 line, applies to every row without exception:** amplitude, envelope, layer count and length are identical regardless
of bet, ladder position, streak, session length, playcount, hit count and payout. The **only** permitted variation is a fixed
**±25 cent** uniform pitch jitter from the bed PRNG on the cues marked ‡ — never on a pitched musical cue, and never drawn
from anything the engine knows.

| # | hook (call site) | layers | ms | envelope | pitch | peak dBFS |
|---|---|---|---|---|---|---|
| 1 | boat pop (`ensurePickBoat`) | hollow wood knock 520 Hz tri + 8 ms noise click | 90 | 3 ms atk, exp decay | 520→780 slide | -20 ‡ |
| 2 | unpick (`dismissPickBoat`) | same knock, damped | 90 | 3 ms atk, exp | 520→345 slide | -22 ‡ |
| 3 | cannon fire (every drawn ball) | **recoil** 78 Hz sine 60 ms + carriage rattle; **boom** noise → LP 380 Hz + sine drop 44→28 Hz | 260 | 2 ms atk, 240 exp, 4 ms lin tail to 0 | fixed drop | **-10.5** ‡ |
| 4 | shell whistle (inside `dropBall`) | BP noise 900-2400 Hz + sine 1800→900 Hz | **280**: starts t0+40, **ends exactly at impact t0+320** | 40 ms atk, plateau, 60 ms out | fixed descent | -19 |
| 5 | splash — miss | noise → BP 200-6 kHz, 3 grains at 0/28/70 ms + 180 Hz gulp | 300 | 4 ms atk, exp | fixed | -15 ‡ |
| 6 | hit flash + chest land (`transformHitToChest`) | t0 thud 120 Hz; **t+100 flash tick** 3.1 kHz tri 40 ms; **t+240 chest weight** 96 Hz sine + rope creak | 430 (3 parts, one cue) | 2 ms atk, exp per part | fixed | -13 |
| 7 | chest lid open (per chest, `settleChests`) | brass latch 1.9 kHz 14 ms + hinge creak BP 500-1400 Hz | **130** | 6 ms atk, exp | fixed | -19 |
| 8 | coin burst (**once per round**, ceremony t0+180) | 12 fixed grains, 2.4-5 kHz FM sines, const scatter times | 620 | 2 ms atk/grain, 40 ms exp | fixed grain set | -16 |
| 9 | boat sink (**once per round**, miss-settle beat) | 300→140 Hz sine + bubble noise grains | 420 | 8 ms atk, exp | fixed | -18 |
| 10 | spent raft | **no cue** — it is the tail of #9 | — | — | — | — |
| 11 | no-win dim | **SILENT** | — | — | — | — |
| 12 | round start (PLAY commit) | rope-run creak + wood knock; music lifts A→B on the next bar | 180 | 5 ms atk, exp | fixed | -16 ‡ |
| 13 | settle — WIN only | harbour brass/marimba arpeggio D-F#-A-C#, existing `WIN_MS` 800 | 800 | fixed per note | **fixed, no jitter** | -12 |
| 14 | settle — loss / partial return | **SILENT** | — | — | — | — |
| 15 | wager tick (`stepWager`) | existing `playTick`, 1400 Hz tri | 40 | 1 ms atk | fixed | -24 |
| 16 | drawer open / close | wood slide, LP 1.6 kHz noise sweep | 120 / 100 | 10 ms atk | up / down | -26 |

**Why N chests never become mush:** the per-chest cue is **the lid only, 130 ms** — shorter than 2× the 70 ms stagger, so at
most two lids ever overlap and every instance plays complete and identical. [S11 note, 2026-09-30: this holds for the on-time
design timing. Since S11b/S11t9 the module (`audio-concept-s9/MODULE.md` §7.8/§7.9) chokes an older same-cue voice when two
onsets come closer than SPACING, but never before its per-cue floor (DRAWN 40 · HIT 120 · CHEST 150 · SINK 155 · HINGE 110 ms + a
12 ms fade), so same-cue voices can overlap and a burst can be up to +3.4 dB above one voice, inside the -1.0 dBTP budget
(worst all-max -1.86 dBTP in the module's own sim `headroom_sim_s11b.py`, case `turbo_stall_choke_B_max` = music B, all sliders max, `swoobz-archive/keno-s11b-audio/headroom-t9.txt` line 46 (MODULE.md §7.9 'Headroom' bullet); -2.13 dBTP in verotty's own model, s11-t9). The turbo 75 ms lid is never faded.] The two long, heavy elements are lifted to
**round level and fired exactly once** (#8 coins, #9 sink) however many chests open or boats sink. That is also the RG-C5
device: it removes the last place where hit count — which in keno *is* payout — could scale total loudness.
**Rows 11 and 14 are the anti-LDW law in audio:** a round where `payout < wager` (including `payout > 0`) ends in silence.
No neutral "round over" tone either — `framework/audio.js` deliberately exports no `playMiss`, and this spec adds none.

## 4 · Ducking / priority

Priority **cannon (#3-#6) > chest (#7, #8, #13) > music > ambient**. One `master` → `beds` / `cues` split; no
DynamicsCompressor anywhere on the master (it rides output down when cues overlap and destroys cue identity).

| trigger | target | amount | attack | release |
|---|---|---|---|---|
| cannon fire #3 | music | -6 dB | 25 ms | 400 ms after the draw's last landing |
| cannon fire #3 | ambient bed | -3 dB | 25 ms | 400 ms |
| win chime #13 | music | -4 dB | 30 ms | 500 ms |
| win chime #13 | ambient bed | -3 dB | 30 ms | 500 ms |
| coin burst #8 | music | -2 dB | 40 ms | 450 ms |

Duck depths are module consts applied **by event type, never by count**: ten cannon shots duck exactly as deep as one.

## 5 · Mute / UX

The existing drawer toggle (`index.html:40 #mute` → `A.setMuted`) must become **total**: ramp `master.gain` to 0 over 60 ms,
then suspend the bed schedulers after 200 ms — music and ambient included, not only one-shot cues. Unmute restores over 60 ms
and resumes the bed at an arbitrary loop offset (never at 0, so unmute is not itself a cue). State persists via `store` as today.
**Autoplay:** nothing sounds before a gesture. `A.unlock()` is already on the controls; add it once to the first
`pointerdown`/`keydown` on `document`, and start the beds only after `ctx.state === 'running'`. `visibilitychange → hidden`
suspends the context. **Reduced motion:** `prefers-reduced-motion: reduce` has **no audio equivalent and must not change one
sample** — it is a vestibular setting, not a loudness setting. Audio has exactly one control, the mute toggle. If an
audio-reduction preference is ever wanted it is a separate stored flag, never inferred from the motion query.

## 6 · Mobile (Pixel 7 = LITE profile)

Gate on the **device** — `matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency ?? 8) <= 6` — never on
state, score or outcome. LITE drops: ambient 5 layers → **3** (water lap, gulls, rope creak; campfire and sails cut), music 5
voices → **3** (bass, marimba, shaker), noise buffers rendered at **22.05 kHz mono** and pitched by `playbackRate` (the ctx
stays at the device rate, typically 48 k), concurrent cue voices capped at **12** — a cap nothing in this spec reaches.
Memory: one 4.0 s seeded brown buffer (353 KB) + one 2.0 s bright buffer (176 KB) + scheduler state ≈ **0.6 MB, hard ceiling
1 MB**, zero network bytes. Desktop keeps 5 + 5.

## 7 · Verification probes (verotty / rg-c5)

Method of record: **trace, do not diff PCM** — Chrome's OfflineAudioContext is not bit-reproducible once a node has multiple
inputs (~1 float32 ULP, -150 dBFS). Patch `AudioParam.prototype.{setValueAtTime, exponentialRampToValueAtTime,
linearRampToValueAtTime}` and `AudioScheduledSourceNode.prototype.{start, stop}`, record `(value, time)` in call order,
normalise by the first timestamp, diff the traces. `.slice()` every `getChannelData()` result immediately.

| # | probe | pass |
|---|---|---|
| P1 | every cue #1-#16 at wager **0.10 / 1.00 / max**: peak dBFS + length to -60 dBFS | identical within ±0.1 dB and ±2 ms; traces identical except the ‡ jitter line |
| P2 | #13 traced on win 1 vs win 50 of a session, and on a 1.5× vs a 50× payout | 100 % identical trace events |
| P3 | #7 + #8 across 1-, 5- and 10-hit winning rounds | per-lid trace identical; **exactly one** #8 and one #9 graph per round at any hit count |
| P4 | loss rounds (`payout < wager`, incl. `payout > 0`), last landing → `round.next()` | **zero** cues scheduled; peak = bed level ±0.5 dB |
| P5 | bed vs state: 200 driven rounds, log every bed event time | no bed event within ±40 ms of commit/landing/settle above chance; static grep finds no `picks\|drawn\|payout\|wager\|nonce\|streak\|balance` in the bed module |
| P6 | #4 whistle window | starts t0+40 ±8 ms, ends t0+320 ±8 ms (the landing frame) |
| P7 | published vs measured length, all cues | within 1 % (each cue tail-ramps to 0 over its last 4 ms) |
| P8 | audition gate (§0) | splash / coins / gulls judged in-register by ear; a fail promotes only that one cue to a file |
| P9 | static RG-C5 audit of the module **and every call site** (`grep -nE "A\.\w+\("`) | all exports and all calls zero-argument; every Hz/gain/ms a module `const`; `Object.freeze(api)`; no dormant `playMiss`-shaped export |
| P10 | mute | master at -inf within 60 ms, beds suspended by 200 ms, no hook audible |
| P11 | no-AudioContext degrade (both ctors `undefined`) | every public fn callable, zero throw, zero console noise |
| P12 | LITE profile on a 6-core coarse-pointer emulation | 3 ambient + 3 music voices, 22.05 k buffers, heap delta < 1 MB |
