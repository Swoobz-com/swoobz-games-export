# WI-10 billing probes (2026-10-05)

Two requests, charged to `buffer`, run through `gen.mjs probe` (reserve -> submit -> settle, full ledger records).

| Probe | Request | Response | Billing evidence | Result |
|---|---|---|---|---|
| `fal-ai/elevenlabs/sound-effects/v2` | `duration_seconds: 1`, `output_format: pcm_48000` | request `01a10ded-4ce0-7382-8dfb-1233801ada4d`; WAV, 48 kHz, **2 channels**, pcm_s16le, 1.000 s, 192044 bytes (content-type `audio/l16`) | `x-fal-billable-units: 1` | 1 billable unit for 1 s at the catalogue $0.002/unit: **$0.002, as listed**. Billing by requested vs generated seconds, and rounding for fractional seconds, are not separable from a 1 s probe (round 0 shows it). |
| `mirelo-ai/sfx1.6/text-to-audio` | `duration: 1`, `ambience: true`, `num_samples: 1`, `upload_audio_format: wav` | request `01a10ded-5f94-7d62-a886-2aff896fdf0d`; WAV, 44.1 kHz, **mono**, 1.022 s, 90190 bytes | `x-fal-billable-units: 2` | **2 units for a 1 s request = $0.02, twice the catalogue arithmetic ($0.01 x 1 s).** Consistent with `ceil(output seconds)` (1.022 -> 2) or a 2 s minimum; the 20 s ambience requests of round 0 distinguish them. The probe was first settled at the $0.01 estimate; `gen.mjs adjust` booked the missing $0.01. |

How cost is known: the key in use cannot read `GET /v1/models/billing-events` or `/v1/models/usage` (HTTP error type `authorization_error`, they need an ADMIN-scope key) or `/v1/account/billing`. The response header `x-fal-billable-units` is the per-request billing evidence; cost = units x the catalogue unit price from `get_pricing`. That is DERIVED, not an invoice line. Every ledger record states its `costBasis`. The fal dashboard remains the source of truth for the invoice.

Format facts learned (they fix the pipeline's `output_format` choices):
- ElevenLabs SFX `pcm_48000` comes back as a proper WAV (RIFF header), 48 kHz, stereo (so the SFX phase rule of spec C is live).
- Mirelo ambience returns mono at 44.1 kHz.

Corrections applied: `scripts/audio/lib/pricing.mjs` (reserve rules and header-based settle).

## Round 0 corrections (same day): what a billable unit is, per model

The probes (1 s requests) could not separate "requested" from "rounded up". Round 0 did, from `x-fal-billable-units` on the real responses:

| Model | Evidence | Rule | Cost consequence |
|---|---|---|---|
| `fal-ai/elevenlabs/sound-effects/v2` | 1.0 s -> 1 unit; 1.2 s -> 2; 2.2 s -> 3 (97 requests at 1, 92 at 2, 6 at 3) | unit = second, rounded UP per request | a 1.2 s clip costs $0.004, not $0.0024; keep requests at or under a whole second where the tail allows |
| `mirelo-ai/sfx1.6/text-to-audio` | 1 s request (1.022 s out) -> 2 units; 20 s request (20.016 s out) -> 21 units, 6 times | unit = second of OUTPUT, rounded up | a 20 s ambience costs $0.21 (the spec said $0.20) |
| `elevenlabs/music/v2.5` | 75 s request -> 2 units, 8 times | unit = MINUTE, rounded up (catalogue price is $0.60 per minute) | **a 75 s cue costs $1.20, not $0.75; a cue of 60 s or less costs $0.60.** The first settles used the seconds estimate ($6.00 for 8); eight `adjust` records booked the missing $3.60 |
| `elevenlabs/tts/eleven-v4-turbo` | 18 characters -> 0.018 units | unit = 1000 characters, fractional | matches the estimate |
| `minimax/music-3` | asked 75 s, got a 43.2 s file; header 43.2 | unit = second of output, fractional | actual $0.0864; the reserve settled at the $0.15 estimate (conservative, first settle wins) |

Formats: ElevenLabs TTS `pcm_48000` is headerless s16le mono (no WAV header); `post.mjs` wraps it losslessly. ElevenLabs music `mp3_48000_192` is CBR (every 75 s file is 1,800,621 bytes). Minimax returns a 44.1 kHz WAV.

Why this matters for the roster rollout: music at 60 s per request halves the music cost, and the loop cutter needs only first downbeat + body (<= 48 s) + about 4.4 s, so 60 s is enough.
