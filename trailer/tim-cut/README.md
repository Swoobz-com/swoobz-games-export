# tim-cut — Tim's 0908 cut, rebuilt with rhythm, effects, score and SFX (2026-09-08)

Source: Tim's own edit `0908.mp4` (41 s, 3778x2160, from `video2/`). He said the pieces did not flow, I was free
to re-arrange, and it needed proper music via fal at cinematic level.

What was built (`build_cut.py` → `cut-visual.mp4`, 35.3 s, 1344x768 25 fps):
- same content and order as Tim's cut: Swoobz slam → ten fights in ladder order → logo end card
- every fight trimmed AROUND its impact (impact frame found automatically as the biggest per-frame brightness
  jump = the clash flash), impact at ~62 % of the window, windows shrinking 3.0 → 1.8 s so the tempo climbs,
  boss-appears 3.2 s, the final duel full length
- hit-stop on every impact: 3 frozen frames + white flash, then the clip continues
- white flash transitions between fights (0.16 s), black dips around the two idents (0.30 s)
- grade: crushed blacks, teal shadows / warm highlights, +8 % saturation, vignette, light sharpen
- source clips at 1.25x (Tim's pace)

Audio (fal, both under $1):
- `sonilo/v1.1/video-to-music` on the finished cut, two samples, prompt = dark hybrid taiko trailer score.
  Envelope measured: music-1 is full through the fights, dips before the boss reveal, peaks on the logo, cold tail
  (→ intro A). music-2 is flatter with a late rise (→ intro B).
- `sonilo/v1.1/video-to-sound-effects` on the same cut (katana clashes, whooshes, sub hits, bell, fan snap, slam).
- Mix: clip foley −15 dB high-passed as bed, music −2 dB, SFX +2 dB, fade-out, loudnorm −14 LUFS, limiter.

Deliverables: `STANDOFF-tim-cut-A.mp4` (recommended) and `-B.mp4`, plus `-share` copies. `cut-plan.json` has
every window and impact time. Nobody has LISTENED to the mix yet; the envelope was judged numerically.
Re-run: `python build_cut.py` then the mix command in the session log (or ask).

## Round 2 (2026-09-08): Tim's 0908 as the base — `STANDOFF-0908-A/B.mp4`
Tim: "gebruik de scenes die ik in de 0908 heb toegevoegd, alle scenes, en verwijder die op 0:23-0:24".
`build_from_0908.py` works directly on his render: every scene kept in HIS order, 23.53-24.73 s dropped (the wide
bamboo reset between two clashes), 9 hit-stops (0.10 s freeze + white flash) on the strongest impact flashes,
scaled 1920x1080 25 fps, same grade. 41.0 s. Score + SFX regenerated on this cut (Sonilo, `audio2/`).
Envelope: music-2 builds through the fights and peaks late (→ **B, recommended**); music-1 is front-loaded (→ A).
`cut2-visual.mp4` = picture only with his foley. `cut2-plan.json` = impact times and pieces.
The earlier rebuild from source clips (`STANDOFF-tim-cut-A/B`) is superseded but kept.
