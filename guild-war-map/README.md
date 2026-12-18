# v2 — THE FAST CUT (2026-09-10, after Tim: "sneller en flashier, epic feeling"). Read this first.

`GUILD-WAR-MAP-v2-A.mp4` / `-v2-B.mp4` (+ `-share`), 21.5 s, 1920x1080 letterboxed 2.35:1, 25 fps, no voice.
Same plates and ambient clip as v1; everything else is `render2.py` (derived from render.py by `patch_v2.py`):
- banners drop every 1.4 s (2.6 / 4.0 / 5.4 / 6.8 / 8.2 / 9.6 s) in 0.36 s with a cubic ease, a red lock-on ring
  contracting on the island before each drop, then white flash (3 frames), 30 px camera shake, zoom punch,
  chromatic split, ember burst, ink splat and two big red rings;
- camera whips between islands at zoom 1.7; citadel quad-ring at 10.9 s; pull-back to the wide;
- six 0.36 s flash-cuts on the individual banners (13.2-15.36 s), hard cut to the card;
- card slams every 0.55 s (15.55 / 16.1 / 16.65 s) with flash + shake, the six guild names in a red row at 17.6 s
  with a full-frame ring, fade out at 21.5 s.
Sound: `score2.py` (Sonilo music x2 + SFX on the v2 picture, 140 BPM brief, instrumental) and `hits.py`, which
synthesises a sub-boom + noise burst + click on every slam time and remixes A/B. Measured after the remix: see the
table in `qa/v2-audio.txt`. Nobody has listened to it.
Re-render: `python render2.py --out GUILD-WAR-MAP-v2-visual.mp4` then `python score2.py` then `python hits.py`.

# GUILD WAR MAP — "Which guild will conquer the world?" (2026-09-10)

Tim: a video in the style of STANDOFF's conquest map (not the Swoobz dark-glass register), no voice, camera
flying cinematically over a map, war banners of six guilds slamming onto it, then "which guild will conquer
the world?". Budget: the $5 fal balance.

Deliverables (31.0 s, 1920x1080, 25 fps, instrumental score + SFX, no voice):
- `GUILD-WAR-MAP-A.mp4` — steadier score (every slam +2.5 to +5 dB over the bed).
- `GUILD-WAR-MAP-B.mp4` — punchier score (slam 1 +11 dB, slam 5 +7.6 dB; a quiet dip at 2 s). Same picture.
- `-share.mp4` copies (smaller). `GUILD-WAR-MAP-visual.mp4` = picture only.
Nobody has listened to either mix; the envelopes were judged numerically (peaks -1.4 / -0.5 dB, mean -15.8 / -14.2 dB).

## How it was made
1. **World plate** `plates/world-2.png` (2560x1440): seedream v4 edit with STANDOFF's `campaign-map.webp` as the
   reference — same sumi-e ink, same cloud border, six islands, red-glow citadel, NO text (seed 4201; world-1
   drew a scroll frame and was rejected).
2. **Ambient motion** `clips/world-amb-t2.mp4`: MiniMax H3 Max image-to-video (768P, 10 s, seed 5202,
   `prompts` in the sidecar json) with a locked-off camera — embers, mist, breathing citadel glow, seismograph
   rings, shimmering waves. Both takes clean and text-free; t2 picked (livelier waves + glowing warpaths).
   The camera is done in POST so the banners can be pinned to exact map coordinates.
3. **Banner plate** `plates/banner-alpha.png`: seedream v4 text-to-image, blank nobori on green, keyed locally
   (seed 4401). Guild names are rendered locally in Anton (STANDOFF's title face) with an ink bleed and a red
   hanko seal — spelling never depends on a model.
4. **Compositor** `render.py`: camera keys through the six islands (zoom 1.55) then a pull-back; each banner
   falls in 0.6 s with scale + rotation, slams with camera shake, an ink splat and two red rings; sway after
   landing; big triple ring from the citadel at 17.6 s; fade to the end card at 23 s; three line slams
   ("WHICH GUILD" / "WILL CONQUER" / "THE WORLD?") with red glow and rings; fade out at 31 s.
   Source loop: 9.5 s of the clip with a 1 s crossfade at the seam.
5. **Score + SFX** `score.py`: Sonilo video-to-music (2 samples, instrumental, no vocals) + video-to-sound-
   effects on the finished picture, mixed with loudnorm -15 LUFS, limiter 0.95.

Drop order and islands (clip coords in `render.py`): MOONCAT BETS (SW volcano) → ROBIN BOOKIES (centre) →
WHITE LOTUS (north) → NS BROOKLYN (east volcano) → MIKE CANT MISS (SE) → SUITED APES SOCIETY (citadel island).

## Re-run
- Picture: `python render.py --out GUILD-WAR-MAP-visual.mp4` (needs `frames-src/` = `ffmpeg -i clips/world-amb-t2.mp4 frames-src/f%04d.png`).
- Preview frames only: `python render.py --preview` → `qa/prev-*.jpg`.
- Score: `python score.py` (FAL_KEY user-scope; ~$0.5).
- Change a guild name / order / island: edit `GUILDS` in `render.py`.

## Cost
fal: 4 seedream images + 2 H3 Max i2v 10 s clips ($0.40) + Sonilo music (2 samples) + SFX — about $1.5 of the $5.

## Known limits
- Ambient source is 768P; at zoom 1.55 the map is upscaled ~2.2x (painterly, reads fine, not tack-sharp).
- In the final wide shot the banner names are ~80 px wide (readable in the per-island drops, small in the wide).
- Guild crests are not on disk, so banners carry names only (plus a plain red seal).
- No Swoobz ident at the end, by Tim's brief ("stijl van swoobz niet").
