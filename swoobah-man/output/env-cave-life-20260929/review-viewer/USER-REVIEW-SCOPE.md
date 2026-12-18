# User review scope (2026-09-29)

The user's latest request for this review/display task:

- Model (LATEST authority): the user's latest message is "laat jev zelf bepalen watt het beste is kwa model". Jev now picks the model per task; this is not permanent and not an Opus mandate. It replaces the earlier "Opus 5.5 only" lock for this review task. For this run Jev chose keep_running_opus (p 1, confidence 0.99), so this run continued unchanged on Opus 5.5 without a restart or a mid-run model switch. Evidence: `../jev-model-authority-update-request.json` and `../jev-model-authority-update-response.json`. No broad fleet or model config edits.
- Reference: the exact frozen candidate (`validation-5s/video/desktop-full.mp4`) and the first 5 s of the approved baseline (`env-motion-20260929/video-r3/desktop-full.mp4`) are kept unchanged. Hashes are in `REFERENCE.json`.
- Display: full board (1568x846 native) at normal 1x speed.
- No new render, no 24 s version, no game change, no artwork, motion or candidate change.
- Steam: the original steam quantity and look remain the reference. Less visible steam is NOT an improvement.
- Technical findings stay in three separate groups: what the baseline already has, what the new effects add, and how both were measured with the same method.
- The status remains NOT A PASS (`../validation-5s/verify/VERDICT.md`).
