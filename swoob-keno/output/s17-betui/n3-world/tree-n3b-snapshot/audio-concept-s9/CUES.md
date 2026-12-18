# SWOOB KENO S9 · AUDIO CONCEPT · cue sheet (built 2026-09-25)

> **AUDIO CONCEPT.** Built and measured headless. **Not listened to by anyone; no real device tested.**
> Engine: `web/s9audio.js` (frozen `CUE` table, zero-param `play*()`). Hooks: `preview-audio/cues.js`. Probe: `tools/sync-probe.mjs`,
> with results in `tools/sync-probe.result.json`.
> The timings come from preview-s8 as it stood at 11:54 on 2026-09-25 (r12). That snapshot is `preview-audio/` (sha256 in `tools/`).
> preview-s8 moved to r13 at 13:28-13:30 through another agent. The r13 changes touch the RM glow layers, the HL2 peak and
> `RM_REARM_TAIL` 25 (was `REARM_TAIL` 32). **None of them moves a sync point below**; only the RM draw-duck release shifts, by 7 ms.

> **Cannon = candidate C (installed 2026-09-25).** Tim chose C **by ear** ("C klinkt het beste"). That verdict overrides the measured phone-speaker concern: C loses 5.45 dB on the 300 Hz high-pass proxy and has only 6.8 % of its energy at 150-600 Hz.
> `edit/sfx_04_cannon.wav` is now C (same file name, **zero code change**, `CUE.CANNON` GAIN 0.80 unchanged). The previous cannon is at `edit/_archive/sfx_04_cannon_prev.*`.
> The file is 200 ms, onset at file 0 on `fireAt` = muzzle flash, the same in RUSTIG. Level: +2 dB into a look-ahead peak limiter at −0.3 dBFS (max 1.3 dB of gain reduction, applied over 12 ms), giving −21.93 LUFS-M in the file and a −2.24 dBFS peak on the sfx bus at max slider.
> **Loudness is 6.99 dB below the previous cannon** in the game mix (−23.87 vs −16.88 LUFS-M at the CUE gain). A match was not reachable transparently: +8 dB would need 7.5 dB of limiting and would still land 4.4 dB short, because C is sub-heavy.
> Re-measured sync (preview-audio, final): normal −14.6 … −1.5 ms (median −8.2) against the first muzzle frame; RUSTIG 0 ms against `start`; 10/10 played in both.
> **Open item for Tim (not done):** the impact is masked by the next boom at +340 in every variant. With C at its installed level the margin is about +2.1 dB (1-6 kHz) / −2.2 dB (full band), derived from `cannon/edit/measurements.json` +6.99 dB. The RG-C5-safe option is a fixed impact boost (the `CUE.HIT` const).

## 0 · Reading the sheet

- **t0** = the animation's real timeline start: the kit animation's `startTime` for picks, `fireAt` for the cannon, landing
  `L = start + 320` for impacts, and the lid animation's `startTime + delay` for the lids. Offsets are at rate 1 and are
  divided by `S8.rate()` in slow motion (the samples themselves are not slowed).
- **Frame math:** `steps(N)` over D ms shows frame k from `k·D/N`. Raft 240/8 (preview.js:19, :269), wreck 150/5 from +60
  (draw.js:14, :94), splash 200/6 from +140 (preview.js:20, :274), lid slots 30 ms (draw.js:17, :218).
- **Spine** (`vendor/rig-data.js:3`): `fire` is 320 ms with its `shot` event at 0.06 s = `fireAt`; the muzzle flash_0 shows from `fireAt`.
- **Buses:** music · amb · sfx, then master (−1 dB trim). Duck: commit → rearm, music −4 dB and ambience −2 dB; plus a key duck
  of music −2 dB for 150 ms on HIT and HINGE. Depth depends on the event type, never on a count.
- **Rulings in force.** Tim: RUSTIG reduces motion, not sound. The orchestrator: cannon tail ends before +340; voice limit
  90 ms / plan caps; CLEAR = 1 sound; **no win fanfare in this concept**, because the preview has no game-confirmed win
  (`SETTLE_WIN` is TEMPORARY, draw.js:45) and the fanfare comes with integration; jingle once per round; unpick and drawn
  reuse sounds at $0.

## 1 · Beds

| cue | file (edit/ → web/) | behaviour | bus |
|---|---|---|---|
| M-A | `mus_a_cozy_harbour_loop.wav` → Ogg Opus 160k | starts after the first gesture, loops freely, not synced | music |
| M-B | `mus_b_playful_adventure_loop.wav` → Ogg Opus 160k | A/B switch = 400 ms equal-power crossfade at the same loop phase | music |
| AMB | `amb_harbour_loop.wav` → Ogg Opus 96k | loops, independent of the music (it works with music muted) | amb |

The flag and the crab (ambient.js) have no sound. Reduced motion changes nothing in the beds.

## 2 · Cue table (final)

The cue names are the `CUE` keys in `web/s9audio.js`. "Anchor" is the hook in `preview-audio/cues.js`.

| cue | file (edit/) | event | normal: sync point | RUSTIG (RM) | anchor | bus · gain | voices / spacing |
|---|---|---|---|---|---|---|---|
| **PRESS** C01 | `sfx_01_raft_press.wav` | a tap that changes a tile | **tap + 0** (pointerdown, preview.js:396-399). Silent on a full card (:370), a locked board or during the flow (:397) | **tap + 0** (the only pick sound in RM) | `aria-pressed` before vs after the cell's listener | sfx · 0.35 | 1 / 40 |
| **BREAK** C02 | `sfx_02_raft_break.wav` | pick: the raft breaks | **+90**: raft strip frame 3 (preview.js:19, :269) | silent (the RM pick is an instant swap, preview.js:324) | `picked` class + the `brk` animation `startTime` | sfx · 0.55 | 2 / 90 |
| **LAND** C03 | `sfx_03_boat_land.wav` | pick: the boat touches the water | **+140**: CONTACT / SPLASH_AT (preview.js:20, :258, :274) | silent | same | sfx · 0.55 | 2 / 90 |
| **UNPICK** (reuse) | `sfx_06_boat_sink.wav` | unpick / CLEAR: the boat goes under | **+0**: the sink runs 0-110 (preview.js:26, :283) | silent (the tap still ticks) | `picked` removed + the `sink` animation → anchored now | sfx · 0.30 | 1 / 120 → **CLEAR = 1** |
| **CANNON** C04 | `sfx_04_cannon.wav` (= candidate C, Tim's pick; previous in `_archive/`) | every drawn number | **`fireAt`** = muzzle flash_0 (rig.js:223-225, draw.js:273-277). C is 200 ms long, so it is silent well before the landing at +320 and the next boom at +340 | **same `start`** (Tim: the boom tells a shot was fired; the rig is static, rig.js:222) | wrapper on `S8rig.fire` (60 ms look-ahead) | sfx · 0.80 | 1 / 150 |
| **DRAWN** (reuse) | `sfx_03_boat_land.wav` | a drawn number the player did not pick | **L + 10**. L = start + 320 (draw.js:13, :282); +10 = the impact is drawn on the first frame after the landing timer (draw.js:286-289) | **L + 10** (the RM glow starts at L, draw.js:186) | pre-scheduled at the `shot` event, `S8.isPicked` (picks locked, draw.js:250) | sfx · 0.30 | 1 / 150 |
| **HIT** C05 | `sfx_05_boat_hit.wav` | a drawn number the player picked: contact | **L + 10** contact. The break sits in the file 80 ms after the contact (spliced, target wreck frame 1 = L+90, draw.js:94) | **L + 10** (glow start) | pre-scheduled at `shot` | sfx · 0.75 | 2 / 150 |
| **CHEST** C07 | `sfx_07_chest_surface.wav` | the chest rises | **L + 110** (CHEST_AT draw.js:14, :98-100). The loudest point is 127 ms into the file (≈ L+240, the overshoot) | **L + 60** (the RM swap, SWAP_AT draw.js:27, :193) | the `hit` event → the hit animations' `startTime` | sfx · 0.55 | 2 / 150 |
| **SINK** C06 | `sfx_06_boat_sink.wav` | the wreck goes under | **L + 150**: wreck frame 3 (draw.js:94) | silent (RM fades, no sinking, draw.js:192) | same as CHEST | sfx · 0.40 | 1 / 150 |
| **HINGE** C08a | `sfx_08a_lid_hinge.wav` | win ceremony, each chest | **lid start + 30**: first frame change f0 → f1 (draw.js:210, :218; ladder preview.js:489-493). ≤ 120 ms, so it fits ladder step D | **lid start + 0** (the cross-fade, draw.js:211-215) | the `lid` event → the lid animation `startTime + delay` | sfx · 0.45 | 2 / **60** |
| **JINGLE** C08b | `sfx_08b_coin_jingle.wav` | coins, **once per round** | **first lid start + 180** (COINS_AT draw.js:17, :225-227) | **first lid start + 0** (Tim) | same as HINGE; the engine plays only the first per round | sfx · 0.50 | 1 per round |

Explicitly silent: RESET (draw.js:334 "no splash, no cue"), the ring fade-out, a no-win settle, a picked tile that was not
drawn, the shell flight, `placeBoat`, the RUSTIG conversion of pending picks, hover, idle motion, the flag, the crab. There is
no fanfare and no loss sound.
**QUICK** (10 new picks at 30 ms stagger): measured **2 cracks + 2 splashes + 1 unpick**. MAX 2 voices binds before the 90 ms
spacing, because the files are 290-335 ms long. The prep's "4 + 4" forgot the file length. The limits are unchanged, per the ruling.

## 3 · SFX onsets (tools/edit_sfx.py, splice05.py)

Onset rule: **attack** mode = the first 5 ms RMS (1 ms hop) within 9 dB of the loudest 5 ms; a softer lead-in before it is
cut with a 5 ms fade. **onset** mode = the first 1 ms RMS above max(floor + 20 dB, peak − 40 dB), with 1 ms of pre-roll.
**peak130** = a swell anchored 130 ms before its loudest point. Every start is walked back to a zero crossing (≤ 3 ms).
Files are mono, 48 kHz, s16, peak −3 dBFS. The onset sits at file 5 ms (attack) or 1 ms (other modes), and the engine starts
each file that much early.

| cue file | raw take | onset in raw (ms) | first audible, −40 rule (ms) | mode | edited length | second event inside the file |
|---|---|---|---|---|---|---|
| sfx_01_raft_press | take1 | **105.9** | 90.0 | attack | 185 ms | — |
| sfx_02_raft_break | take1 | **55.7** | 34.0 | attack | 335 ms | splinters +31 / +130 ms |
| sfx_03_boat_land | take1 | **22.8** | 0.0 | attack | 295 ms | — |
| sfx_04_cannon (C) | cannon_c take1 | **0.0** | 0.0 | onset | 200 ms (HP 40, limiter 1.3 dB) | recoil tok at about 33 / 50 ms |
| sfx_05_boat_hit | take1 | **69.3** | 0.0 | attack | 346 ms after the splice (+31 ms) | break **80 ms** after the contact (was 61) |
| sfx_06_boat_sink | take1 | **0.0** | 0.0 | onset | 450 ms | loudest +133 ms |
| sfx_07_chest_surface | take1 | **823.5** | 600.0 | peak130 | 551 ms | loudest +127 ms |
| sfx_08a_lid_hinge | lid take1 | **0.0** | 0.0 | onset | 120 ms | knock +86 ms |
| sfx_08b_coin_jingle | lid take1 | **549.5** | 549.5 | onset | 401 ms | loudest +200 ms |

## 4 · Measured sync (headless Chrome 1920×1080, `tools/sync-probe.result.json`, final run)

offset = audio onset − the first rAF frame on which the event is visible in its animation (frame-sampled `getComputedTiming`
in the page). Negative = audio leads. "Heard" uses `AudioContext.getOutputTimestamp()`, so it includes the context's output
latency (40 ms here, a headless fake device). The target was −15 to +30 ms.

| cue | normal: n · min … max (ms) | RUSTIG: n · min … max (ms) |
|---|---|---|
| BREAK | 6 · −10.3 … −5.0 | silent (by rule) |
| LAND | 6 · −10.3 … −5.1 | silent |
| CANNON C (vs the first frame ≥ fireAt) | 10 · −14.6 … −1.5 (median −8.2) | 10 · 0 … 0 vs `start` (no visual in RM) |
| DRAWN | 7 · −11.4 … +1.9 | 7 · −14.8 … +8.6 |
| HIT | 3 · −7.9 … +1.8 | 3 · −14.7 … −1.8 |
| CHEST | 3 · −6.8 … −6.5 | 3 · −6.3 … +0.6 |
| SINK | 3 · −16.6 … −0.1 | silent |
| HINGE | 3 · −12.1 … −5.9 | 3 · −16.0 … −9.8 |
| JINGLE | 1 · −12.0 (1 per round) | 1 · −16.0 (1 per round) |
| UNPICK (offset 0) | 3 · **+37.9 … +47.5** | silent |
| PRESS vs the tap event (offset 0) | 6 · **+52.4 … +64.4** | same path |
| slow motion 0.25× (BREAK / LAND / UNPICK) | −6.7 / −6.8 / +42.5 | — |

The offset-0 cues (PRESS, UNPICK) are late by the output latency plus the handler delay, because they cannot be scheduled
before the tap that causes them. The render-clock values (without output latency) are +0.4 ms for UNPICK and −9 to −14 ms for
the rest, also in the result file. Three frame-grid readings (SINK −16.6, HINGE RM −16.0, JINGLE RM −16.0) sit 1 ms outside
−15. They are one frame of rAF quantisation: the event lands exactly on a frame boundary.

Structure checks, all PASS: no AudioContext before the first gesture; a hidden tab stops one-shots and suspends the context,
and showing it resumes; mute survives a reload; with no AudioContext at all, zero page errors; `CUE` is frozen; all 11
`play*` have `length === 0`; CLEAR of 10 = 1 UNPICK; 1 JINGLE per round in both modes; 3 HIT for the 3-hit demo round.

## 5 · Worked timeline (PLAY FLOW demo draw, 40 board, ms from commit)

Shots at 60 + 340k (k = 0…9). L = start + 320. The hits are k = 1 (tile 14, L 720), k = 5 (38, L 2080) and k = 9 (33, L 3440).
HIT plays at L+10, CHEST at L+110, SINK at L+150. The settle anchor is 3970. Lids start at 4050 / 4120 / 4190, plus the real
animation start lag. HINGE plays at start+30, JINGLE once at the first lid + 180. The cannon file ends at start + 300, so a hit
at +330 (L+10) is always clear of the previous boom, and the next boom follows at +340.

## 6 · Conflicts: status

C1 (a hit 20 ms before the next boom) is solved: the boom file ends at +300. C2 (QUICK density): the voice limit gives 2+2+1.
C3/C4 (RM anchors versus the old D14 "no change in RM" rule): Tim ruled, and the RM anchors are live. C5 (two water cues):
SINK sits 4 dB under CHEST as a fixed group. C6 (jingle): once per round. C7 (no win gate): no fanfare. C8 (the lid ladder):
the hinge is ≤ 120 ms. C9: the reuse cues are live. C10 (slow motion): only onsets scale. C11 (stale D14 numbers): not used.
