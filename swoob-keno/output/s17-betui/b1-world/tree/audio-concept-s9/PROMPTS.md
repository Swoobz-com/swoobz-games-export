# SWOOB KENO S9 · AUDIO CONCEPT · prompts, parameters, costs

> **AUDIO CONCEPT.** Generated 2026-09-25 under a **$2.50 cap** that Tim approved, as relayed by the orchestrator.
> **Spent: $1.272** across 15 billed calls (12 in round 1, 3 cannon candidates in round 2, §6). No automatic retries; one retake, with a named defect.
> The executed source of truth is `tools/gen.py`, which holds the payloads verbatim. Every call's request id and billed units
> are in `raw/ledger.json`, and a per-file `.json` sits next to each raw file.

## 1 · Models and billing, as observed

| endpoint | used for | fal price (`GET /v1/models/pricing`) | **billing seen in the response header `x-fal-billable-units`** |
|---|---|---|---|
| `elevenlabs/music/v2.5` | music A and B | $0.60 per minute | **per started minute**: 49 s → 1 unit → **$0.60** (not $0.49 pro rata) |
| `fal-ai/elevenlabs/sound-effects/v2` | ambience + 8 SFX | $0.002 per second | **per started second**: 0.5 s → 1, 1.2 s → 2, 1.5 s → 2, 20 s → 20 |

- The account-balance and usage endpoints (`/v1/account/billing`, `/v1/models/usage`, `/v1/models/billing-events`) return
  "This API key is not permitted", because the key is not an admin key. So billing was read from `x-fal-billable-units` on
  each result, which is the unit count fal bills, times the listed unit price. I could not see the balance itself.
- **Re-plan after the first music call** (the orchestrator's rule): music costs $0.60 per track, so a full pass is
  $1.264. That left $1.236 for retakes, enough for at most **2** music retakes. `gen.py` refuses any call whose
  worst-case cost would pass the cap, refuses a second take without a `--retake-reason`, and refuses a third take.
- **Output-format quirk:** `pcm_48000` came back as a **RIFF/WAV, 48 kHz, 16-bit, stereo** file (content-type
  `audio/L16; rate=48000; channels=2`), not as raw mono PCM. The files were renamed from `.pcm` to `.wav` with their bytes untouched.

## 2 · Music (2)

Parameters for both: `music_length_ms: 49000`, `force_instrumental: true`, `output_format: "mp3_48000_192"` (the endpoint default),
prompt mode (no composition_plan), no seed (seeds are only accepted with a composition_plan).
Why 49 s: a 16-bar loop at 88 BPM lasts 43.64 s, and cutting it needs material before the loop start and a bar after the loop end.

**M-A "Cozy harbour", take 1** (kept):
> Instrumental background loop for a cozy cartoon pirate harbour game. 88 BPM, 4/4, D major with a light Mixolydian colour. Warm, relaxed and friendly, with the same even energy from the first bar to the last. Plucked nylon acoustic guitar and pizzicato strings carry a small, memorable two-bar melody, and each phrase is answered by a rest. A soft marimba lightly doubles the melody. A warm, round upright bass plays roots and fifths. A sparse clarinet plays a short answering phrase now and then. Light hand percussion (shaker, soft cajon, small wood block) keeps a gentle pulse. Mixed dry and close, small room, mellow top end, sitting comfortably under game sound effects. Starts straight in the groove with no intro and has no outro or fade-out, so it can be cut into a seamless loop. No vocals, no choir, no humming, no build-up, no drops, no drum fills into new sections, no crescendo, no sudden accents, no cymbal crashes, no brass fanfare, no sea-shanty singing. No sound effects: no cannons, no water, no waves, no seagulls, no coins.

**M-B "Playful pirate adventure", take 1** (kept):
> Instrumental background loop for a playful, friendly cartoon pirate adventure game. 88 BPM, 4/4, D major. Light and cheerful, with even energy throughout. The same small acoustic sound world as a cozy harbour, with a bit more rhythmic motion: pizzicato strings and plucked nylon guitar play a bouncy eighth-note ostinato, a soft marimba adds a light syncopated counter-line, a warm upright bass walks gently, and light hand percussion (shaker, softly tapped tambourine, wood block) keeps it moving. A subtle solo violin carries a short, singable melody with rests between phrases, and a clarinet answers once in a while. Mixed dry and close, mellow and never loud, sitting under game sound effects. Starts straight in the groove with no intro and has no outro or fade-out, so it loops seamlessly. No vocals, no choir, no build-up, no epic or trailer style, no crescendo, no big drums, no cymbal crashes, no brass fanfare, no sudden peaks. No sound effects: no cannons, no water, no waves, no seagulls, no coins.

No music retake. Both takes measure 88.0 BPM with a loudness range of 2.0 LU (flat, no build-up). A ends with a stop at
about 47 s, which lies outside the loop. B drifts about +1.7 dB over the loop and its seam approach is +2.5 dB (COMPARE.md);
that is a phrase-level question for the ear, not a measured click. **One B retake ($0.60) stays in reserve** if Tim hears the seam.

## 3 · Ambience (1)

`text` (kept, take 1), `duration_seconds: 20`, `prompt_influence: 0.45`, `loop: true`, `output_format: "pcm_48000"`:
> Seamless looping ambience of a calm, sunny tropical harbour, heard close to the water: soft, gentle water lapping against floating wooden rafts and a wooden pier, small slow wavelets, a quiet creak of wooden planks and rope now and then, and once in a while a soft flap of loose sailcloth in a light breeze. Even and steady, warm and close. No music, no voices, no birds, no seagulls, no animals, no bells, no engines, no thunder, no big waves.

## 4 · SFX (8, plus 1 retake)

Every SFX: `loop: false`, `output_format: "pcm_48000"` (it arrived as a 48 kHz stereo WAV).

| id | take kept | duration_seconds | prompt_influence | text |
|---|---|---|---|---|
| sfx_01_raft_press | 1 | 0.5 | 0.70 | A single soft, warm wooden tick: a fingertip pressing on a small raft of thick round logs. A short, dull, hollow knock with a tiny rope squeak. Close, dry, gentle, cartoon style, very short, no reverb, silence after. |
| sfx_02_raft_break | 1 | 1.0 | 0.65 | A small wooden raft of round logs breaking apart: one short, crisp wood crack followed by a few tiny splinters and logs knocking apart. Light and toy-like, warm cartoon style, close and dry, no water, short natural tail, silence after. |
| sfx_03_boat_land | 1 | 1.0 | 0.65 | A small wooden toy boat dropping into calm, shallow water: one compact splash with a bit of weight, a soft round plop and a short spray settling. Close, cartoon style, no big waves, no music, silence after. |
| sfx_04_cannon | **2** | 1.0 | 0.75 | A small cartoon pirate cannon firing once: one short, deep, round low thump with a fast attack and a very fast decay, gone within a third of a second, followed by a tiny wooden-carriage recoil click. Warm and soft, pleasant on repetition. Strong low end, no hiss, no roar, no sustained blast, no rumble tail, no metallic ring, no explosion, no echo, no whistle. Dry and close, silence after. |
| sfx_05_boat_hit | 1 | 1.0 | 0.65 | A cannonball hitting a small wooden toy boat: a clear, solid wood contact knock, followed right away by a short crunch of planks breaking. Cartoon style, warm and punchy but not harsh. No explosion, no fire, no metal, no water, short tail, silence after. |
| sfx_06_boat_sink | 1 | 1.5 | 0.60 | A small broken wooden boat sinking into calm water: a short, gentle water swirl and a handful of small bubbles gurgling up. Soft and close, cartoon style, no splash impact, no music, fading out naturally within a second. |
| sfx_07_chest_surface | 1 | 2.0 | 0.60 | A wooden treasure chest rising up out of calm water: water running and dripping off a wooden box, a soft rising pour that peaks quickly and trickles away, a faint wet wood creak. Close, cartoon style. No splash impact, no bubbles, no coins, no music. |
| sfx_08_lid_open | 1 | 1.5 | 0.65 | A small wooden treasure chest lid opening: a short, subtle brass hinge creak, then a tiny, soft jingle of a few gold coins settling. Light and warm. Not a slot machine, not a cash register, no bells, no fanfare, no chime. Dry and close, short tail, silence after. |

**The one retake, sfx_04_cannon take 2.** The defect in take 1 was measured, not guessed:
- 0 % of its energy lies below 200 Hz (the prompt asked for a low thump);
- the body stays within −6 dB of peak until 350 ms, longer than the 340 ms shot cadence;
- the file starts mid-sound (the first sample is at 0.58 full scale).

Take 2 falls to −6 dB after 55 ms, which fixes the envelope. Its low end is still only 1 % below 200 Hz. That looks like a
model limit, and I did not spend a third call on it (see the weak points in COMPARE.md). Take 1 stays in `raw/`.

## 5 · Spend log (from `raw/ledger.json`; billed = units × unit price)

| UTC | id | take | endpoint | payload sha256/16 | request id | units | billed |
|---|---|---|---|---|---|---|---|
| 11:03:49 | mus_a | 1 | elevenlabs/music/v2.5 | 6dfbb753f39f6eb1 | 01a0d83c-31ac-7110-8f64-af7a2866132e | 1 min | $0.600 |
| 11:04:18 | mus_b | 1 | elevenlabs/music/v2.5 | 17f1f6a29baf5c79 | 01a0d83c-a10e-7113-b841-49978c3d71b2 | 1 min | $0.600 |
| 11:04:30 | amb | 1 | fal-ai/elevenlabs/sound-effects/v2 | bcae78bba8542b39 | 01a0d83c-d23a-79a1-b83b-9b45bc7b40ad | 20 s | $0.040 |
| 11:04:36 | sfx_01_raft_press | 1 | sound-effects/v2 | 9a24aa8668d97a67 | 01a0d83d-0420-7723-9733-3f3aea1c6562 | 1 s | $0.002 |
| 11:04:42 | sfx_02_raft_break | 1 | sound-effects/v2 | 4be9e6c34acb82c0 | 01a0d83d-1a88-7322-8f2b-9cb29ccb4016 | 1 s | $0.002 |
| 11:04:48 | sfx_03_boat_land | 1 | sound-effects/v2 | b487c893fb4e1a78 | 01a0d83d-3129-7d91-84a0-3d37eed54585 | 1 s | $0.002 |
| 11:04:54 | sfx_04_cannon | 1 | sound-effects/v2 | b32ca0ac683d094d | 01a0d83d-47b7-71c2-ac89-0e3634f3e04e | 2 s | $0.004 |
| 11:04:59 | sfx_05_boat_hit | 1 | sound-effects/v2 | a06490ce173f005c | 01a0d83d-5daa-7671-bdeb-cdd1d3a3b2af | 1 s | $0.002 |
| 11:05:05 | sfx_06_boat_sink | 1 | sound-effects/v2 | 236de28cbc7f7406 | 01a0d83d-735f-7c43-9411-5189c3e6ee13 | 2 s | $0.004 |
| 11:05:11 | sfx_07_chest_surface | 1 | sound-effects/v2 | f469932d4d2a2766 | 01a0d83d-8a38-7e31-8a3a-97b730be4d76 | 2 s | $0.004 |
| 11:05:20 | sfx_08_lid_open | 1 | sound-effects/v2 | e98645c626fddece | 01a0d83d-a0c6-71f2-acea-929678138115 | 2 s | $0.004 |
| 11:07:31 | sfx_04_cannon | **2** (retake) | sound-effects/v2 | 9c7ae65b9b5cefe4 | 01a0d83f-b080-7c91-b2f9-918d0f7aecc0 | 1 s | $0.002 |
| | | | | | | **total** | **$1.266** of $2.50 |

Before generation the plan estimated $1.04 pro rata. The difference is per-minute music billing ($0.60 instead of $0.49
per track) and per-second rounding on the SFX.

## 6 · Cannon round 2 (Tim, 2026-09-25): 3 candidates, one generation each, no retakes

Endpoint `fal-ai/elevenlabs/sound-effects/v2`: `duration_seconds: 0.5` (the model minimum), `prompt_influence: 0.6`, `loop: false`, `output_format: "pcm_48000"`. The raws are in `cannon/raw/`, the edits in `cannon/edit/`, and the demos in `cannon/demos/`.

**Forced deviation from "use verbatim":** Tim's base prompt is 643 characters, and the endpoint rejects any `text` over **450** (`422 string_too_long`). Six rejected submissions were billed **0 units** (the `x-fal-billable-units: 0` header; request ids are in `raw/ledger.json`). I condensed the base to 408 characters and kept every element: punch, low-mid pressure thump, powder puff, wooden carriage knock, muted metal clunk, fast decay, weight, close/centered/dry, pleasant when repeated fast, and the full exclusion list. Only the accent sentence varies between candidates. `gen.py` now refuses any text over 450 before submitting.

Tim's base (for the record):
> Single isolated stylized pirate ship cannon shot for a polished, playful game. Immediate rounded punch, a short warm low-mid pressure thump, a compact puff of gunpowder, followed by a subtle wooden carriage knock and a tiny muted metal recoil clunk. Full-bodied and tactile, with a clean, fast decay. Charming miniature naval cannon with convincing weight. Close perspective, centered sound, minimal outdoor reflections. Comfortable and satisfying when repeated in a rapid sequence. No music, voices, ocean ambience, projectile whistle, target impact, debris, ringing metal, sharp rifle crack, huge cinematic explosion or long rumbling reverb.

Sent base:
> Isolated stylized pirate cannon shot, playful game. Immediate rounded punch, short warm low-mid pressure thump, compact powder puff, then subtle wooden carriage knock and tiny muted metal clunk. Tactile, full-bodied, fast clean decay. Small cannon, real weight. Close, centered, dry. Pleasant repeated fast. No music, voices, ocean, whistle, impact, debris, ringing metal, rifle crack, big explosion, reverb.

| candidate | accent (appended to the sent base) | chars | request id | units | billed |
|---|---|---|---|---|---|
| A | Accent: round, warm pressure-wave focus. | 449 | 01a0d874-0123-7b40-8e84-96aef4a41b5d | 1 | $0.002 |
| B | Accent: dry, sturdy, clear wooden recoil. | 450 | 01a0d874-15c6-7023-bfa6-3a37ab41bfba | 1 | $0.002 |
| C | Accent: brighter, clear on phone speaker. | 450 | 01a0d874-2abd-7943-8e60-978a97134a53 | 1 | $0.002 |

Round 2 cost: **$0.006**. The six rejected submissions cost $0. The audio total is now **$1.272 of $2.50**.


**Winner: C, chosen by Tim by ear on 2026-09-25** ("C klinkt het beste"). It overrides the measured phone-speaker concern (C: −5.45 dB on the 300 Hz high-pass proxy, 6.8 % at 150-600 Hz). C is installed as `edit/sfx_04_cannon.wav`; the previous cannon (round-1 take 2) is archived at `edit/_archive/sfx_04_cannon_prev.*`. No fal calls for the install.
