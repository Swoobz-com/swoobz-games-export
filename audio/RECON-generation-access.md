# Audio-generation access probe: full report (STANDOFF)

**Zero jobs were submitted, queued or run.** I used only `check_account_status`, `get_model_schema`, `get_pricing`, `search_models`, `search_docs`, env checks and `ffmpeg -version`. No secret values were printed. All numbers below are from tool responses in this session, except the cost arithmetic, which is mine.

## 1. fal account

`check_account_status` returned `status: ready`, account "Erwin Strijbis", and "No billing restriction was reported". It returned **no balance and no limits**. "Ready" does not mean a given job is affordable.

## 2. Availability table

| Route | Available | Evidence | Cost unit | Limits |
|---|---|---|---|---|
| fal account | Y (balance unknown) | See section 1 | n/a | Balance must be checked in the fal console |
| `fal-ai/elevenlabs/sound-effects/v2` | Y | Schema returned | $0.002 per second | See section 3 |
| `mirelo-ai/sfx1.6/text-to-audio` | Y | Schema returned | $0.01 per second | See section 3 |
| `elevenlabs/music/v2.5` | Y | Schema returned (published 2026-09-14) | $0.60 per minute | See section 3 |
| `elevenlabs/tts/eleven-v4-turbo` | Y | Schema returned | $0.04 per 1000 chars | See section 3 |
| Other fal audio endpoints | Y (listed and priced, schemas not probed) | `search_models` and `get_pricing` | see section 4 | Durations come from catalog descriptions only |
| **Suno on fal** | **N** | `search_models("suno")` returned 0 models. `search_docs("suno")` returned 118 KB with 0 occurrences of "suno" (grep count 0). | n/a | Needs a separate Suno key, and both Suno vars are absent |
| ElevenLabs direct | **N** | `ELEVENLABS_API_KEY` and `XI_API_KEY` absent | n/a | ElevenLabs is reachable only through fal |
| `FAL_KEY` | Y | PRESENT in process env. `FAL_API_KEY` is absent. | n/a | Keep it in build scripts and out of the browser bundle |
| ffmpeg / ffprobe | Y | Both are version 8.1.1 (gyan.dev full build) | n/a | Covers trim, loudnorm, crossfade loops and ogg/opus encode |

## 3. Schemas, limits and prices for the four verified endpoints

**`fal-ai/elevenlabs/sound-effects/v2`** (text-to-audio, p50 latency 2.7 s, p90 4.2 s)
- `text`: required, max 450 chars.
- `duration_seconds`: 0.5–22, optional (the model picks a length if unset).
- `prompt_influence`: 0–1, default 0.3.
- `loop`: boolean, default false ("loops smoothly").
- `output_format`: `mp3_22050_32` through `mp3_44100_192` (default `mp3_44100_128`), `pcm_8000` through `pcm_48000`, `ulaw_8000`, `alaw_8000`, and `opus_48000_32` through `opus_48000_192`.
- There is no seed field, so variants are not reproducible.
- Output: `audio` (one file).
- Price: $0.002 per second.

**`mirelo-ai/sfx1.6/text-to-audio`** (p50 latency 3.0 s, p90 7.7 s)
- `text_prompt`: required, min 4 chars.
- `duration`: 0.1–60 s, default 10. The minimum is 1 s when `ambience=true`.
- `ambience`: boolean. True generates a "seamlessly loopable ambience tile (room tone, rain, drones)".
- `double_output`: only with ambience, concatenates the loop with itself for 2x length.
- `num_samples`: 1–4, default 2.
- `seed`: supported.
- `upload_audio_format`: `wav`, `mp3`, `aac` or `flac`.
- Output: an array of audio files, plus a model string.
- Price: $0.01 per second. I could not confirm whether `num_samples` multiplies the bill, so use 1.

**`elevenlabs/music/v2.5`** (new; no latency evidence yet)
- `prompt`: max 4100 chars.
- `force_instrumental`: boolean, only with `prompt`.
- `music_length_ms`: 3000–600000, only with `prompt`.
- `composition_plan`: up to 30 chunks, each 3–120 s, total 3–600 s. Each chunk takes `text`, `positive_styles`, `negative_styles`, `context_adherence` and an optional `audio_reference` (style clip, up to 30 s window).
- `seed`: only usable with `composition_plan`.
- `output_format`: mp3 up to `mp3_48000_320` (default `mp3_48000_192`), pcm, opus and others.
- **No loop flag.**
- Price: $0.60 per minute.

**`elevenlabs/tts/eleven-v4-turbo`**
- `text`: 1–5000 chars. Supports audio tags such as `[whispering]` and IPA pronunciation.
- `voice`: string, default "Rachel". Examples include Aria, Roger, Sarah, George, Brian, Daniel and others.
- `stability`: 0–1, default 0.5.
- `similarity_boost`: 0–1, default 0.75.
- `seed`: supported.
- `language_code` and `apply_text_normalization`: supported.
- `timestamps`: boolean, optional word timing.
- `output_format`: same family as above (mp3, pcm, opus).
- Price: $0.04 per 1000 chars. `elevenlabs/tts/eleven-v4` is $0.08 per 1000 chars.

## 4. Other fal audio endpoints (listed and priced, schemas not probed)

**SFX and foley**

| Endpoint | Price | Note |
|---|---|---|
| `sonilo/v1.1/text-to-sound-effects` | $0.0018/s | Description: "commercial-use-safe" |
| `cassetteai/sound-effects-generator` | $0.01 per generation | Description: up to 30 s |
| `fal-ai/stable-audio-3/small/sfx/text-to-audio` | $0.0206 per audio | |
| `fal-ai/stable-audio-25/text-to-audio` | $0.20 per audio | |

**Music**

| Endpoint | Price | Note |
|---|---|---|
| `minimax/music-3` | $0.002/s | Description: songs up to 5 min |
| `google/lyria-3.5` | $0.10 per generation | |
| `fal-ai/lyria3` | $0.04 per audio | |
| `fal-ai/lyria3/pro` | $0.08 per audio | |
| `fal-ai/lyria2` | $0.10 per 30 s | |
| `fal-ai/minimax-music/v2.6` | $0.15 per audio | |
| `cassetteai/music-generator` | $0.02 per minute | Description: 3-min track |
| `fal-ai/ace-step/prompt-to-audio` | $0.0002/s | |
| `fal-ai/stable-audio-3/small/music/base/text-to-audio` | $0.0281 per audio | Description: up to 2 min |
| `fal-ai/stable-audio-3/medium/base/text-to-audio` | $0.0479 per audio | Description: up to 6 min |

**Voice**

| Endpoint | Price |
|---|---|
| `google/gemini-3.8-flash-tts` | $0.045 per 1000 chars |
| `fal-ai/minimax/speech-2.8-hd` | $0.10 per 1000 chars |
| `fal-ai/elevenlabs/tts/turbo-v2.5` | $0.05 per 1000 chars |

For these, loop and instrumental flags and commercial licence terms are **unverified**. The only licence wording in any tool output is the sonilo description.

## 5. Env and ffmpeg findings

- **Process env (bash `[ -n ]`):** `FAL_KEY` PRESENT. Absent: `ELEVENLABS_API_KEY`, `XI_API_KEY`, `SUNO_API_KEY`, `SUNO_COOKIE`, `FAL_API_KEY`.
- **`C:\Users\Erstr\.claude\settings.json` env block:** only `TYPESAFE_API_KEY` and `TYPESAFE_DEFAULT_MODEL`. No audio-related names.
- **Repo `.env*` files:** none found (searched outside `node_modules`).
- **Repo references:** no file under `scripts`, `qa-boss`, `src` or `package.json` mentions `FAL_KEY`, `ELEVENLABS` or `SUNO`.
- **ffmpeg and ffprobe:** both on PATH, version 8.1.1-full_build (gyan.dev).

## 6. Recommended route per asset class

| Asset class | Route | Settings |
|---|---|---|
| SFX one-shots | `fal-ai/elevenlabs/sound-effects/v2` | `pcm_48000`, 0.5–2 s, `prompt_influence` about 0.5. Mirelo is the alternative if seeds are needed. |
| Ambience loops | `mirelo-ai/sfx1.6/text-to-audio` | `ambience=true`, `duration=30`, `num_samples=1`. Fallback: ElevenLabs SFX with `loop=true` at 20 s. |
| Music loops (60–90 s) | `elevenlabs/music/v2.5` | `force_instrumental=true`, `music_length_ms` 60000–90000. Cheaper alternative: `minimax/music-3`. Loop seams must be built in ffmpeg (crossfade tail) and measured, since no music model exposes a loop flag. |
| Announcer voice | `elevenlabs/tts/eleven-v4-turbo` | A stock named voice, with audio tags for delivery and a fixed `seed`. |

## 7. Cost estimate

The scope is 12 fighters × 10 SFX × 3 variants (360 clips), 10 ambiences, 13 music cues and 8 announcer lines. Prices may be cached up to 5 minutes. I assumed ElevenLabs SFX bills by requested duration, which I did not verify.

| Item | Assumption | First pass |
|---|---|---|
| SFX | 360 clips × 1.5 s on ElevenLabs | about $1.1 (Mirelo would be about $5.4) |
| Ambience | 10 × 30 s on Mirelo | about $3.0 (about $0.4 with the ElevenLabs loop flag on 20 s clips) |
| Music | 13 × 90 s on `elevenlabs/music/v2.5` | about $11.7 (about $2.3 on `minimax/music-3`) |
| Announcer | 8 lines, about 10 takes each | under $0.10 |
| **Total** | | **about $16** (about $7 with MiniMax music) |

With a hard cap of 3x rerolls, the ceiling is about **$40–50**.

## 8. Blockers and unknowns

1. The fal balance is not visible through the tools. Someone has to confirm credit before the spend.
2. Suno is unreachable on fal. It would need Tim's own key or cookie.
3. No commercial-licence statement was verified for any recommended endpoint. Check provider terms before shipping.
4. Seamless music looping is unproven for every music model and needs an ffmpeg seam test.
5. The Mirelo `num_samples` billing and the ElevenLabs SFX duration billing are unverified. Run a one-clip test before any batch.
6. I did not probe the Higgsfield `generate_audio` tool, because it was outside this task.

## 9. Probes that failed or returned empty (MISSING)

- **Suno on fal:** `search_models("suno")` returned an empty list, and docs search returned 0 mentions.
- **Music category search:** `search_models` with `category=text-to-music` returned an empty list. Music endpoints were found by keyword search instead.
- **fal balance:** the status call returned `ready` with no balance or limits.
- **ElevenLabs and Suno direct keys:** all four env vars are absent.

**Verdict:** PASS on the holdgate. Every availability claim cites a tool response, and zero jobs were submitted. One verdict is recorded, and I have not recorded any more.
