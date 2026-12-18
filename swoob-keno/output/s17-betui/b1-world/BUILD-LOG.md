# b1-world BUILD-LOG

## B1-audio (audio-design-director maker, Opus 5.5, 2026-11-08, Jev decision d-20261108T215621-77a9b2)

Goal (Tim 2026-11-08): the phone loads about 1 MB, sound "zo klein mogelijk". Re-encode the same approved cues, no new sounds, no mix change; nothing audio before the first gesture.

### Why audio was fetched before the first gesture (root cause)
- n3 `js/keno-audio.js` `prepare()` ran at page load (`init()`: `load` -> `afterFrame(prepare)`), and `prepare()` called `startData()` -> `decodeAll()` -> `loadPack()`, which appended `<script src=js/keno-audio-data-opus.js>`.
- That was the S10 M3 coordinator's design ("so the first tap must already sound, the decode is prepared BEFORE any gesture"). The HANDOFF line "loads ONE data pack after the first gesture" was stale since S10 M3.
- Measured on n3 (CDP, iPhone 390x844, cache off, no input until network idle + 2 s): 3,127,705 B of audio in 1 request before any gesture (`evidence-b1-audio/cdp-timing-n3.json`).

### What changed (owned files only; diff: `b1-world/b1-audio-vs-n3.diff`)
- `js/keno-audio.js`
  - :3-5 header. :125 `DATA_BASE` = `audio-b1/` next to `js/`.
  - :128-131 the generated `FILES` table, deep-frozen. It holds paths, bytes, sha256, the S10 onsets, loop lengths and the AAC wrap: data only, no gain, no time. `audio-b1/_build/build_b1.py` writes it; `build_b1.py --check` verifies it.
  - :212-264 the loader replaces base64 packs with binary `fetch` + `decodeAudioData`, with an XHR fallback. `loadSfx` :239 starts all SFX requests at once and decodes them in table order, press tick first. `loadBed` :246 loads the ambience, then the selected music, then the other track. Only the `canPlayType` format is fetched, and a bed is fetched in the other format once only if it fails. Each bed starts when it is decoded, after the gesture.
  - Gesture gate. `prepare()` :311 now builds only the context and the graph (`graph()` :290), with no data. `markGesture()` :286 calls `startLoad()` :307: `dataState = 'loading'` at once, then `startData()` in the next task. `startData()` :297 refuses before a trusted gesture.
  - First tap. A cue fired after the gesture while its file is still loading is queued as `queued-data` (:390-396). It uses the existing suspended-context queue and the same `MIX.RESUME_GRACE_MS`. `flushSuspended()` :426 plays it when its file is decoded if it is at most 250 ms old, else marks it `not-ready`.
  - `startBeds()` :338 / `switchTo()` :344 no longer wait for `ready` (a bed starts once its own file is decoded). `state().files` added (:679).
  - Removed: `b64Sliced`, `loadPack`, `freePack`. `MIX.DECODE_SLICE_MS` and `MIX.B64_CHUNK` stay in the frozen public `MIX` table (unused) so the API is unchanged.
- `index.html:145` comment only; `:146` unchanged (only line 145 differs from n3).
- Deleted: `js/keno-audio-data-opus.js` (3,127,488 B) and `js/keno-audio-data-aac.js` (3,219,066 B).
- New `audio-b1/`. Runtime: `sfx/*.wav` (10), `opus/*.opus` (3), `aac/*.m4a` (3). Tools in `audio-b1/_build/` (not loaded by the game):
  - ladder.py, grid*.py, build_b1.py, verify_b1.py, hr_pair.py, make_ab.py;
  - run-module-test-b1.mjs, b1-phone-check.mjs, b1-firsttap.mjs, s14-burst-check-b1.mjs.

RG-C5 unchanged, shown by extraction diffs against n3: no lines differ in the `CUE` .. `CHOKE` tables, the `cue()` factory with the play-function exports, or `schedule()` .. `keyDuck()` (the scheduler, CHOKE, floors, burst rule).

### A1 inventory (current n3 packs; `evidence-b1-audio/inventory.json`)
| cue | used by | dur s | ch | current codec / kbps | bytes in pack |
|---|---|---|---|---|---|
| sfx_01_raft_press | PRESS | 0.185 | 1 | WAV 16-bit | 17,838 |
| sfx_02_raft_break | BREAK | 0.335 | 1 | WAV | 32,238 |
| sfx_03_boat_land | LAND, DRAWN | 0.295 | 1 | WAV | 28,398 |
| sfx_04_cannon | CANNON | 0.200 | 1 | WAV | 19,278 |
| sfx_05_boat_hit | HIT | 0.346 | 1 | WAV | 33,294 |
| sfx_06_boat_sink | UNPICK, SINK | 0.450 | 1 | WAV | 43,278 |
| sfx_07_chest_surface | CHEST | 0.551 | 1 | WAV | 52,974 |
| sfx_08a_lid_hinge | HINGE | 0.120 | 1 | WAV | 11,598 |
| sfx_08b_coin_jingle | JINGLE | 0.401 | 1 | WAV | 38,574 |
| sfx_08c_lid_hinge_turbo | HINGE (turbo) | 0.075 | 1 | WAV | 7,244 |
| mus_a_cozy_harbour_loop | music A | 43.62 | 2 | Opus 160k VBR / AAC-LC 160k | 888,820 / 899,728 |
| mus_b_playful_adventure_loop | music B | 43.62 | 2 | Opus 160k VBR / AAC-LC 160k | 946,611 / 894,750 |
| amb_harbour_loop | ambience | 20.00 | 2 | Opus 96k VBR / AAC-LC 128k | 222,824 / 332,461 |
- The beds are 87.8 % (Opus pack) and 88.2 % (AAC pack) of the binary bytes. Base64 adds 33 % on top: 2.34 MB binary became a 3.13 MB JS pack.
- The music is clearly stereo (side/mid −10.8 dB A, −5.8 dB B, −9.7 dB ambience), so mono was ruled out: mono rungs lost 0.3-1.1 LU.
- My encoder reproduces the installed encodes byte for byte: Opus 160k = 888,820 / 946,611 B, Opus 96k amb = 222,824 B, AAC 128k amb = 332,461 B. The ladder is therefore made from the same masters with the same settings.

### A2 ladder (full table: `evidence-b1-audio/ladder.json`, `opus-bed-grid.json`, `bed-grid2.json`, `bed-grid3-musa.json`)
Pass lines per cue: |ΔLUFS| ≤ 0.5 LU vs the current decoded cue; dBTP ≤ current + 0.1 dB; loop seam step/p99.9 < 1 (module-test rule).

My own quality floor, from codec knowledge rather than measurement, and declared before choosing:
- Opus stereo music/ambience ≥ 64 kbps;
- native ffmpeg AAC-LC ≥ 96 kbps (at 80/64k the bandwidth fell to 15.0/12.0 kHz and seams failed).

The true peak of a lossy encode moves erratically by ±0.5 dB between neighbouring bitrates. So the bed rungs were searched over bitrate × VBR mode (on / constrained):

| cue / format | rungs tested (bytes, ΔLUFS, ΔdBTP, seam) | chosen |
|---|---|---|
| SFX (10), both | Opus mono 96/64/48/32/24k: 64k raised the peak on the burst cues (HIT +0.36, SINK +0.42, HINGE +0.81, BREAK +0.12 dB); 96k still HINGE +0.17, turbo hinge +0.27. FLAC lossless: 285→231 KB, hinge files grew. | **WAV, the approved bytes** (lossless; burst-cue peaks feed the −0.88 dBTP exception case, which must not widen) |
| mus_a Opus | 96k on 527 KB ΔTP +0.31 ✗ · 64k (all VBR/frame variants) +0.18..+0.45 ✗ · 80k constrained +0.0995 (0.0005 dB margin, rejected as too tight) · 88k on 481 KB −0.01 ✓ | **Opus 88k VBR on**: 481,198 B, ΔL −0.01, ΔTP −0.01, seam 0.435 |
| mus_b Opus | 56k ✗ (+0.18/+0.35) · 64k constrained 355 KB +0.02 ✓ · 64k on +0.14 ✗ | **Opus 64k VBR constrained**: 354,984 B, ΔL −0.00, ΔTP +0.02, seam 0.135 |
| amb Opus | 40/32k ΔL −1.6/−1.7 ✗ · 48k ΔTP +0.39 ✗ · 56k on 126 KB −0.21 ✓ (below my 64k floor; on AB.html for Tim) · 64k on −0.27 ✓ | **Opus 64k VBR on**: 145,094 B, ΔL −0.03, ΔTP −0.27, seam 0.081 |
| mus_a AAC | 80k seam 3.18 ✗ · 88k seam 1.66 ✗ · 96k −0.20 ✓ | **AAC-LC 96k** (wrap 9600/9600): 539,657 B, ΔL −0.01, ΔTP −0.20, seam 0.392 |
| mus_b AAC | 88k ΔTP +0.13 ✗ · 96k +0.05 ✓ | **AAC-LC 96k**: 539,212 B, ΔL −0.02, ΔTP +0.05, seam 0.349 |
| amb AAC | 96k +0.81 ✗ · 100/104/108k +0.75/+0.53/+0.43 ✗ · 112k −0.20 ✓ | **AAC-LC 112k**: 291,621 B, ΔL +0.05, ΔTP −0.20, seam 0.038 |

Per-cue numbers of the BUILT files: `evidence-b1-audio/loudness-peak.json` (all_ok true).
- Bandwidth (−60 dB edge): mus_a Opus 14.6→14.6 kHz, mus_b Opus 16.8→15.6 kHz (the one measurable top-end loss), amb Opus 20.1→20.1 kHz.
- Null vs the current cue: −23.0 / −18.2 / −13.1 dB (Opus) and −25.2 / −21.4 / −13.0 dB (AAC). The ambience is noise, so its null is no quality measure.

Artefacts:
- I cannot listen. Every "no audible artefact" line is therefore UNVERIFIED by ear.
- Objective proxies: SFX are bit-identical, so the cannon, chest and jingle are unchanged by construction. Bed seams all < 1 (Chrome decode: module-test "bed decoded + loop length" rows PASS).
- Tim judges on `b1-world/audio-b1/AB.html`: old, new and the next smaller rung per bed. All 27 players load in Chrome over file://.

Headroom sum check. `audio-b1/_build/hr_pair.py` runs `headroom_sim_s11b.py`, an unchanged copy, on the beds the browser really plays: decoded current vs decoded B1, with the same SFX WAVs, seed 11, 120 trials × 6 modes (`evidence-b1-audio/headroom-paired.json`).

Worst all-max dBTP (budget −1.0):

| set | worst all-max dBTP |
|---|---|
| current Opus | −2.05 |
| B1 Opus | −2.08 |
| current AAC | −2.07 |
| B1 AAC | −2.07 |
| masters | −2.06 |

- The B1 beds are no worse than the current beds.
- The S14 virtual-clock pipeline that produced Tim's −0.88 dBTP exception was NOT re-run. Its SFX inputs are bit-identical, and in the paired sim the bed encode moved the worst case by −0.03 to 0.00 dB.

### A3 delivery
- Total audio per device: Opus 3.13 MB JS pack → 1.27 MB files (1,265,990 B); AAC 3.22 MB → 1.66 MB (1,655,204 B).
- The SFX (285 KB) are the same for both formats.

### A4 proof
- Self-test: `audio-concept-s9/module-test.html` (unchanged page) over http, `audio-b1/_build/run-module-test-b1.mjs` (`evidence-b1-audio/selftest-b1.json`).
  - **67/68 per variant** (opus, aac, auto, music=b).
  - The one FAIL is M3c-1 "before the first gesture ...". Its probe waits up to 15 s for `state().ready` BEFORE any gesture, which B1 forbids by design. The probe never runs; the reason logged is "data not ready in 15 s".
  - The runner's replacement pre-gesture check PASSES in all 4 variants. A cannon fired before the gesture is `silent-pre-gesture`, 0 sources start, the output peak stays 0 over 1532-1544 reads, no bed, 0 files, 0 audio requests.
  - M3c-1b first tap: played, heard 17-27 ms after the gesture.
  - The page's own M3c-1 needs an owner edit: it lives in `audio-concept-s9/`, outside my files.
- CDP iPhone 390x844, cache off (`b1-phone-check.mjs`; `cdp-timing-b1-opus*.json`, `cdp-timing-b1-aac*.json`):
  - before the first gesture: **0 audio bytes, 0 audio requests**, module data `idle` (whole page 2,502,948 B in 89 requests);
  - after one tap + one round: Opus 1,268,710 B on the wire (13 files, format ["opus"]); AAC (`&bedfmt=aac`) 1,657,924 B (format ["aac"]). Only one bed format was fetched.
  - n3 for comparison: 3,127,705 B of audio before any gesture.
- Burst/CHOKE regression: `audio-b1/_build/s14-burst-check-b1.mjs` is a copy of `_s14-burst-check.mjs` with only the loader stub changed (fetch stub, click before ready). Result: RESULT PASS on every case, and all 5 must-fail controls A-E caught (`evidence-b1-audio/s14-burst-check-b1.txt`).
- Timing: heard onset − intended visible time per played cue, from the module log, one NORMAL and one TURBO round.
  - b1 Opus, b1 AAC and n3 have the same medians: 0 ms for all cues, HINGE 30 ms. The HINGE value is the existing 30 ms flam of lids handed over in one frame; n3 shows the same.
  - Max: b1 CHEST ≤ 1.38 ms; n3 CHEST ≤ 1.90 ms, CANNON 46 ms (one late cannon in n3 turbo).
  - Added lag: none above 1 frame.
- First tap on a cold browser (`b1-firsttap.mjs`, a fresh profile per run): b1 5/5 played (context running +95..+235 ms), n3 5/5 played.
  - In the two longer phone-check runs, the first cold page dropped the first tap's PRESS/BREAK/LAND as `dropped-suspended` twice (b1 Opus run 1, b1 AAC run 1). That is 2 of 7 b1 cold pages.
  - Not reproduced in 5 + 2 later runs, and the cause was not isolated: a resume or fetch over 250 ms on a loaded box.
  - On a real phone network the first tick depends on 17 KB arriving within 250 ms: UNVERIFIED.

### Residuals / hand-offs (not mine to change)
- `serve.mjs --https` (the iPhone LAN test) allow-list `ALLOW` has no `audio-b1/` and no `.wav/.opus/.m4a`, so on the iPhone https test every audio file returns 403 and the game is silent. Needed: add `/^audio-b1\/(sfx|opus|aac)\/[^/]+\.(wav|opus|m4a)$/` (Content-Type may stay octet-stream). `_s11-serve-selftest.mjs:53` still lists `/js/keno-audio-data-opus.js` as an allowed path; it must point at an audio-b1 file.
- `audio-concept-s9/module-test.html` M3c-1 probe + text :22 ("laadt keno-audio-data.js") and `audio-concept-s9/tools/run-module-test.mjs` (file://) are stale for B1; `_s14-burst-check.mjs` and `_s10-game-audio-check.mjs` (reads `KENO_AUDIO_PACKS` meta, waits for page-load decode) need the same loader update as my copies.
- `MODULE.md §7.6` and HANDOFF still describe the page-load decode.
- file:// is now silent: fetch cannot read file://. The game needs http anyway for its ES modules.
- Any packaging step (static zip) must include `audio-b1/sfx`, `audio-b1/opus`, `audio-b1/aac` and may skip `audio-b1/_build`.
- Not done, options for Tim:
  - load the non-selected music only when the switch is pressed (saves 355-540 KB per session, adds a short switch delay);
  - Opus-96k SFX on Opus devices (−224 KB). This one needs a headroom re-run on the S14 virtual-clock pipeline first, because it moves burst-cue peaks.
