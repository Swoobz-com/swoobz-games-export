# SWOOB KENO S9 · AUDIO CONCEPT · build plan (prep, $0)

> **AUDIO CONCEPT.** A plan for a listening test. It is not shipping audio and not the game's audio system.
> `preview-s8/`, the game (`js/`, `framework/`) and every money file stay untouched. Timings come from CUES.md.
> Generation waits for Tim's budget answer (PROMPTS.md).

## As built (2026-09-25): where the build deviates from this plan (details in CUES.md, PROMPTS.md, COMPARE.md)

- The engine is shared at `web/s9audio.js` (not `preview-audio/audio.js`). The listening page is `index.html` in this folder (not `listen/`).
- **Anchors.** HIT and DRAWN are pre-scheduled from the `shot` event at L = start + 320, with +10 ms for the landing-timer
  frame lag, so output latency is covered. Lids anchor on the lid animation's own `startTime + delay`, because draw.js `at`
  runs one frame ahead of the real start. UNPICK anchors at the class change. `anchor()` accepts up to +1000 ms, because
  the tenth lid starts about 710 ms ahead.
- **Clock map** = `getOutputTimestamp()` (heard time). A cue is dropped only when its *event* is more than 40 ms stale.
  Output latency never causes a drop.
- **Loops.** B needed a −1.68 dB linear drift correction. The ambience keeps the model's own `loop:true` seam, because
  the baked 400 ms versions measured worse.
- **Onsets.** A fourth "attack" mode (5 ms RMS within 9 dB of the loudest 5 ms) replaced the −40 dB rule for transient
  cues. The raw takes carry 20-75 ms soft lead-ins that would have made every sync late.
- **Voice limits.** QUICK plays 2 + 2 + 1, not 4 + 4 + 1: MAX 2 binds before the spacing. HINGE spacing is 60, not 70
  (70 against a 70 ms stagger dropped a lid).
- **Master trim** −1 dB: all sliders at max measured −0.6 dBFS peak before the trim.
- **The preview copy** is the r12 snapshot of 11:54 (sha256 in `tools/`). preview-s8 has since moved to r13 elsewhere.

## 0 · Folder layout (created at build time; today only the three .md files exist)

```
audio-concept-s9/
  CUES.md  PROMPTS.md  PLAN.md
  raw/            untouched generations + fal response .json + README.md ("AUDIO CONCEPT, raw, do not edit")
  edit/           trimmed / looped WAV masters + one .json per file (onset, trim, loop points, metrics)
  web/            audio-data.js (base64, file:// safe) built from edit/ by tools/build-audio-data.py
  tools/          onset.py · loop.py · build-audio-data.py · sync-probe.mjs · mix-render.mjs
  listen/         index.html: listening page (play buttons, 3 bus sliders, seam player, sync pad)
  preview-audio/  COPY of preview-s8 + audio.js + cues.js (the judging build)
  ab/             A-vs-B comparison: two captured runs of the same gameplay + their event logs
  art -> ..\art   directory junction (see §3.1), read-only use
```

## 1 · RG-C5 shape of the audio module (`preview-audio/audio.js`)

- ONE frozen table `CUE`, with the file, `GAIN`, `MAX_VOICES`, `MIN_SPACING_MS`, `OFFSET_MS` and `OFFSET_RM_MS`
  (`null` = silent in RM) for each cue id in CUES.md. All values are module-level consts inside `Object.freeze`.
- Public API: **zero-parameter** `playPress()`, `playRaftBreak()`, `playBoatLand()`, `playUnpick()`, `playCannon()`,
  `playDrawnSplash()`, `playBoatHit()`, `playBoatSink()`, `playChestSurface()`, `playLidHinge()`, `playCoinJingle()`,
  plus `duckDraw()` and `releaseDraw()`. There is no `playWin` and no `playMiss`, because a loss is silent.
- **Timing is the only thing that enters from outside, and it cannot carry amplitude.** Before a `play*()` call, the hook
  layer calls `A.anchor(t0)` once, where t0 is a timeline timestamp in the `performance.now()` domain. `anchor` accepts only
  a finite number within [now − 100 ms, now + 250 ms] and throws otherwise. The next `play*()` consumes it and clears it.
  No `play*()` has a gain, length, count or value argument. Hit count, payout, streak and round number are never read.
  Flag for `swoobz-rg-c5-qa`: `anchor(t0)` is the one parameter, and it is time only. The audit should confirm that
  every caller passes an animation or event timestamp.
- The per-hit group (C05 +0, C07 +110 / RM +60, C06 +150 / RM silent) is identical for every hit.
  C08b fires **once per round**, whatever the number of chests. The draw duck has one depth for 1 shot or 10.

## 2 · Web Audio graph

```
source ─► cueGain(const) ─► sfxBus.user ────────────────────────────────┐
music src ─► musicBus.user ─► musicDuckDraw ─► musicDuckKey ────────────┼─► master ─► destination
amb src   ─► ambBus.user   ─► ambDuckDraw ──────────────────────────────┘
```

- **Three buses (GainNode each)** for music, amb and sfx. Each has a user volume (slider 0..1, gain = slider², so the
  slider feels even) and its own mute. `master` carries the global mute. **No DynamicsCompressor.** Following
  AUDIO-SPEC-D14 §4, a compressor rides cue levels down when cues overlap and breaks cue identity. Gain staging instead:
  SFX files are normalised to −3 dBFS peak, music loops to −18 LUFS integrated and the ambience to −24 LUFS (ffmpeg
  `loudnorm`, two-pass). Starting cue gains: C04 0.80 · C05 0.75 · C02/C03/C07 0.55 · C08b 0.50 · C08a 0.45 · C06 0.40 ·
  C01 0.35 · P-UNPICK/P-DRAWN 0.30. Micro-interactions sit below state transitions. The worst case is checked in
  `mix-render.mjs` (§6): master peak ≤ −1 dBFS with every slider at maximum.
- **Ducking**, two GainNodes in series so no bookkeeping is needed. Depth depends on the event type, never on a count:
  - `musicDuckDraw` / `ambDuckDraw`: −4 dB / −2 dB. `commit` → `setTargetAtTime(dB, t, 0.04)` (about 120 ms to 95 %).
    `rearm` → `setTargetAtTime(1, t, 0.25)` (about 750 ms back). One sustained duck per draw, so the music does not
    pump every 340 ms.
  - `musicDuckKey`: an extra −2 dB on C05 and C08a. `cancelScheduledValues(t)`, then `setTargetAtTime(dB, t, 0.005)`,
    hold 150 ms, then `setTargetAtTime(1, t + 0.15, 0.12)`. Ten hits duck exactly as deep as one.
- **Voice limiting.** Each cue keeps `{lastStart, active[]}`. A trigger at audio time T is **dropped, never moved**, when
  `T − lastStart < MIN_SPACING_MS` or `active.length ≥ MAX_VOICES`. Moving it would break the sync. There is also a
  global SFX cap of 8. Values from CUES.md:
  C01 1/40 · C02 2/90 · C03 2/90 · P-UNPICK 1/120 · C04 1/150 · P-DRAWN 1/150 · C05 2/150 · C06 1/150 · C07 2/150 ·
  C08a 2/70 · C08b once per round. Effect: a QUICK of 10 new picks plays 4 cracks and 4 splashes (ranks 0, 3, 6, 9) plus
  1 unpick, and a CLEAR of any size plays 1 unpick. Drops are decided by time alone, so a given gameplay always drops the
  same voices.
- **Timeline → audio clock.** `tAudio = ctx.currentTime + (t0 + OFFSET/rate − performance.now()) / 1000 − LAT`.
  `LAT` is a const, 0 by default. `ctx.baseLatency` and `ctx.outputLatency` are logged, and LAT is only changed after a
  real-device test. A cue whose `tAudio` is already more than 40 ms in the past is dropped, because a late sound is worse
  than none. Up to 40 ms late, it plays at once and is logged as late.
- **Unlock.** Nothing exists before a gesture. In a capture-phase `pointerdown` / `touchend` / `keydown` listener on
  `document`, the code calls `new AudioContext({ latencyHint: 'interactive' })` and `ctx.resume()`, then decodes the assets
  (async). Beds start when `ctx.state === 'running'` and decoding is done. The first tap's C01 may be missed; that is
  accepted and logged.
- **Persistence.** One key, `swoobKeno.s9.audioConcept.v1`, holds
  `{ v:1, master:{muted}, music:{vol,muted,track:'A'|'B'}, amb:{vol,muted}, sfx:{vol,muted} }`. `getItem`, `setItem` and
  `JSON.parse` are each wrapped in try/catch; on any failure the defaults apply and nothing throws. This matters because
  file:// storage throws in some browsers, and Chrome shares one file:// origin across all local pages.
- **Pause.** `visibilitychange` → hidden (and `pagehide`): stop every tracked one-shot source, ramp master to 0 over 30 ms,
  and `ctx.suspend()` after 40 ms. Visible: `ctx.resume()`, ramp master back over 250 ms, and let the beds continue.
  Missed cues are never replayed. This matches draw.js, which re-anchors the queue after a hidden tab (draw.js:275).
- **file:// constraint.** The preview promises "no modules, no fetch" (preview.js:2). Audio therefore ships the way
  `water-mask.js` does, as a data script. `web/audio-data.js` sets `window.S9_AUDIO = { id: base64 }`, and the module
  runs atob → ArrayBuffer → `decodeAudioData`. SFX are WAV 48 kHz mono s16, which decodes exactly with no priming.
  Music and ambience are Ogg Opus 160 / 96 kbps: Opus pre-skip is honoured by Chrome and Firefox, so the loop stays
  gapless. After decoding, the page checks that `buffer.length` equals the edit master's sample count ±1 and warns if
  not. Safari/iOS Opus decoding is **untested**, so there is a WAV fallback flag. Size is about 3 MB of JS in total.

## 3 · Preview copy and hooks, with no timing change

### 3.1 Copy
`robocopy preview-s8 audio-concept-s9\preview-audio /E /XD _frames* /XF *.pre-* keno-s8-motions.html _pack_standalone.py`.
Every path that leaves the folder goes to `../art/…` (grep: preview.js, draw.js, rig.js, ambient.js, preview.css). From
`audio-concept-s9/preview-audio/`, `../art` resolves to `audio-concept-s9/art`. So a directory junction is created:
`mklink /J audio-concept-s9\art ..\art` (no admin needed), and the copy does not need a single path edited.
A probe checks that no image fails to load. The fallback is `<base href="../../preview-s8/">` in the copy's index.html,
but that would run preview-s8's live JS, so it is second choice.
**Proof of no change:** `tools/copy-manifest.json` holds the sha256 of every copied file next to preview-s8's.
`preview.js`, `draw.js`, `rig.js`, `ambient.js`, `perf.js`, `preview.css` and `vendor/*` must be byte-identical.
The only diff allowed is `index.html`: three `<script>` tags after `perf.js` (`../web/audio-data.js`, `audio.js`, `cues.js`),
a sound panel (3 sliders, 3 mutes, an A/B switch) and an "AUDIO CONCEPT" label. preview-s8's own sha256 is recorded before
and after the build and must match.

### 3.2 Hooks (cues.js), using only public surfaces the preview already has
| cue | surface | anchor t0 |
|---|---|---|
| C01 | `pointerdown` (plus `click` with `detail === 0` for the keyboard) listener on `window`, bubble phase. It runs after the cell's own listener (preview.js:396-402) and compares the cell's `aria-pressed` before (captured in the capture phase) and after. Only a change sounds, which rules out a full card, a locked board and the flow | now |
| C02, C03 | `MutationObserver` on `#board` (subtree, `attributeFilter:['class']`, `attributeOldValue`). `picked` added **and** the cell's `.brk .strip` has an Animation with `_tag === 'brk'` that is pending or running = a real pick beat (startPick, preview.js:342-349). `placeBoat` (:363), the RUSTIG conversion (:797) and an RM pick (:324) have no brk animation and stay silent | `document.timeline.currentTime − brk.currentTime / rate`, which is exact including the QUICK `late` (preview.js:305, :338) |
| P-UNPICK | same observer: `picked` removed and `.bB .bdrop` has an Animation with `_tag === 'sink'` (unpick, preview.js:359). A cancelled pending pick (:353) never had the class, so it is silent by construction. A batch of N removals in one callback (CLEAR, :374) goes through the voice limit and plays 1 voice | same formula on `sink` |
| C04 | wrap `window.S8rig.fire(gun, fireAt)` (rig.js:219, the object is not frozen). The wrapper schedules at `fireAt` and then calls the original. draw.js calls it 60 ms early (draw.js:273-277) and also calls it in RM, where the rig returns (rig.js:222), so the R2 policy can decide there. If the rig is not ready (`gun` null), the fallback is the `shot` event with `data.start` (draw.js:285) | `fireAt` |
| C05, C07, C06 | the `hit` event (draw.js:107 normal, :197 RM, `data.rm`), through a chained `window.__s8Event` (draw.js:52). Any earlier `__s8Event` is kept and called. Probes of the copy must chain the same way | now (the hit animations start in this task). `land.landing` is logged next to it |
| P-DRAWN | the `drawn` event (draw.js:150, :201) | now |
| C08a, C08b | the `lid` event (draw.js:229) fires at the settle anchor, ≥ 80 ms before `data.at`. C08a at `data.at + (data.rm ? 0 : 30)`. C08b at `data.at + 180` for the first `lid` after each `commit` only | `data.at` |
| draw duck | `commit` (draw.js:256) → `duckDraw()`; `rearm` (:306) → `releaseDraw()` | now |

Nothing here writes to the preview, awaits it or delays it. Timings stay what the code sets.
Every hook appends `{cue, t0, tAudio, played|dropped(reason), rm, rate}` to `window.__s9AudioLog`, the input for the sync probe.

### 3.3 Listening page (`listen/index.html`)
A play button per file (raw and edit side by side), the three bus sliders and mutes (shared state key with the preview copy),
a **seam player** (loop end − 4 s → seam → + 4 s, three times, plus the whole loop three times), and a **sync pad** that
flashes a square at the audio-clock time of each SFX onset. The page says AUDIO CONCEPT in the title and header.

### 3.4 A vs B under the same gameplay (`ab/`)
PLAY FLOW is run twice in the copy with only the music track changed. Its draw is the fixed demo list (seed 43,
CUES.md §4), so the gameplay is the same. The QUICK step at the end of the flow uses `Math.random` (preview.js:378); the
comparison wrapper seeds `Math.random` (mulberry32, const seed) before PLAY and logs it. That is a harness setting for the
comparison only, with no preview code changed. Output: two captured WAVs (§6), two event logs, and `ab/index.html`
playing them side by side with the same screen recording.

## 4 · Loop-point check (music and ambience)

Tools: ffmpeg decodes to 48 kHz f32 raw, and numpy/scipy do the analysis. soundfile and librosa are not installed.
1. **Tempo.** Spectral-flux onset envelope with a 10 ms hop, autocorrelation over 60-140 BPM. The expected value is 88 ± 2.
   If the model drifted, loop lengths come from the measured tempo, not from 88.
2. **Grid.** The downbeat phase is the one that maximises summed flux on bar lines. Loop start `s` is the first downbeat
   ≥ 1 bar in, which skips a soft first beat. Loop end `e = s + 16 bars` in samples. The last ~3 s of the generation are
   never inside the loop, because the model tends to end or fade there.
3. **Zero crossings.** Refine `s` and `e` within ±3 ms to points where both channels cross zero with the same slope sign
   (minimise |L| + |R| + slope mismatch).
4. **Bake the crossfade.** `out = x[s:e]`; the first F samples become `x[s:s+F]·√r + x[e:e+F]·√(1−r)` (equal power), which
   uses the bar after `e`. **F = 30 ms for music, 400 ms for ambience.** For the ambience generated with `loop:true`,
   run step 5 on the raw file first and bake only if it fails.
5. **Seam metrics** on the wrapped loop, pass bars in brackets:
   - click: max |Δx| within ±5 ms of the seam [≤ 2 × the loop's 99.9th percentile of |Δx|];
   - level: RMS 200 ms before vs after [≤ 1.5 dB];
   - colour: spectral centroid before vs after [≤ 15 %];
   - rhythm: the onset-grid interval across the seam equals the bar length [± 10 ms];
   - even energy, "no trailer build-up": short-term loudness over 3 s windows across the loop [range ≤ 4 LU], and no
     single 3 s window more than 3 LU above the loop mean.
   Everything goes into `edit/<id>.json`. A fail blocks the file.
6. **Audible check** on the seam player, three passes. The verdict ("seam heard / not heard", with the time) is written into
   `edit/<id>.json`. **I cannot do this step. It needs ears, so Tim does it.** Vocals, stray cannons, water or coins in
   the music can only be heard, not measured.

## 5 · SFX onset measurement and trimming

1. Decode to 48 kHz f32 mono (a downmix if stereo). The noise floor is the median 1 ms RMS of the quietest 50 ms.
2. **Onset** = the first sample where the 1 ms RMS exceeds `max(floor + 20 dB, peak − 40 dB)`. From there, walk back to the
   previous zero crossing (≤ 3 ms).
3. Trim to that point minus 1 ms of pre-roll, with a 1 ms linear fade over the pre-roll only, never over the transient.
   So file time 0 is the onset, and the cue's `OFFSET_MS` from CUES.md lands on the visual event with no extra
   correction.
4. **Tail** = the last sample where the 10 ms RMS exceeds peak − 60 dB, with a 15-30 ms fade ending there.
   C04 has a hard bar: ≤ −40 dBFS by 320 ms, because the next shot comes at 340.
5. **Second events** come from 5 ms RMS peak-picking with 30 ms minimum distance: the C05 break (target +90 ± 20 ms), the
   C07 loudest point (+130 ± 40 ms), and the C08 split point (the quietest 10 ms between hinge and jingle; 08a ≤ 120 ms).
   If an event is out of tolerance, re-edit inside the file with a splice at zero crossings and a 5 ms crossfade. That is
   an edit; raw stays untouched. If it is still out, that item becomes a manual-retake candidate (PROMPTS.md §3).
6. Normalise to −3 dBFS peak. Write `edit/<id>.wav` and a `.json` with the raw onset, trim points, peak, length, second
   events and channel count.
7. Audible check: the listening page's sync pad, then the cue in context in the preview copy. Again, that takes ears.

## 6 · What can and cannot be tested here

**Can be tested in this session (headless Chrome through puppeteer-core, like the existing `_s9-*.mjs` probes):**
- **Sync by timestamps.** `sync-probe.mjs` patches `AudioScheduledSourceNode.prototype.start(when)` and maps `when` back to
  the performance-time domain. It then compares each cue with its visual anchor: the `brk`/`sink` animation `startTime` +
  offset, `fireAt` plus the rig's first drawn frame (from a hooked rAF timestamp), and the `hit`/`drawn`/`lid` event times
  + offsets. Pass: every played cue lies within −15 / +30 ms of the first visible frame of its event. It runs the worked
  flow (CUES.md §4) plus a manual pick/unpick, QUICK and CLEAR, each in normal mode, RUSTIG, and at rate 0.25.
- **Structure.** Voice counts under QUICK and CLEAR (4 + 4 + 1 and 1), exactly one C08b per round at 1 and at 3 hits,
  per-cue gain traces identical (the AudioParam trace method of AUDIO-SPEC-D14 §7, not a PCM diff), the draw duck
  identical for 1 vs 10 hits, zero sources before the first gesture, mute kept after a reload, sources stopped and the
  context suspended on a hidden tab (CDP lifecycle emulation), and zero throws with the AudioContext constructors removed.
- **Mix.** `mix-render.mjs` renders the logged schedule in an OfflineAudioContext and reports master peak, overlap map
  and per-bus loudness. `MediaStreamAudioDestinationNode` + `MediaRecorder` capture the real mix to WAV for Tim.
  I can capture it, but I cannot judge it.
- **Files.** Every loop metric (§4) and onset metric (§5), plus the PCM self-check (PROMPTS.md §3).
- **No change.** sha256 of preview-s8 before and after, and byte identity of the copied JS (§3.1).

**Cannot be tested here:**
- How any of it sounds: register, warmth, "pleasant on repetition", whether the seam is audible, whether a hit reads as
  material and not as a celebration. There are no speakers and no ears in this box.
- Real output latency. Bluetooth adds 150-300 ms, and phone speakers vary. The display latency of a real screen is
  unknown too. Sync is therefore proven only as scheduled time against animation time, not as heard sound against
  seen frame.
- iOS/Safari: the unlock gesture, Opus decoding, the silent switch.
- Phone-speaker loudness and the low end of the cannon.

**Real devices tested: none.** Every report from the build states "sync measured by event-log timestamps against animation
timestamps, headless Chrome, no device, not listened to".

## 7 · Build order (after Tim's yes)

1. Generate the 11 items as one pass (PROMPTS.md). Raw goes to `raw/`, and each real charge goes into the spend log.
2. Run onset, trim and loop in `tools/`, with metrics in `edit/*.json`. Items that fail get a manual retake **only after**
   Tim hears the take and agrees.
3. `web/audio-data.js`, then `listen/`, then the `preview-audio/` copy with its hooks, then the sync, structure and mix
   probes.
4. `ab/` capture.
5. Hand-off: `swoobz-rg-c5-qa` (the anchor-only parameter, once-per-round C08b, count-free duck), `verotty` (a sync probe
   re-run on its own instrument), and Tim (listening: A vs B, seams, the 8 SFX in context, decisions R1-R3 and C7/C9 of
   CUES.md §5). The kraken stays parked.
