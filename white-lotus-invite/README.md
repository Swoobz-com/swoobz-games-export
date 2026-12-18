# THE WHITE LOTUS — guild invitation video (2026-09-08)

Not game-related. Tim: "een uitnodiging video voor een guild called the white lotus, misschien een brief die opent
in een white lotus, mysterieus maar wel echt super vet."

Deliverables: `WHITE-LOTUS-invite-A.mp4` (recommended) / `-B.mp4` (alternative score), `-share` copies. 32.8 s,
1344x768 25 fps.

How it was made:
- key image `refs/key-1.jpg`: seedream v4 text-to-image, white lotus on black water, moon, mist, candle glow,
  ivory envelope with a white wax lotus seal (2 generated, key-1 picked).
- 3 shots, MiniMax H3 Max reference-to-video on the key image (`prompts.json`, 2 takes each, seed 7000):
  wl-1 arrival (10 s, pick t2: bud comes out of the mist and opens), wl-2 the seal (10 s, pick t1: envelope opens,
  letter rises, light plume), wl-3 the petal (6 s, pick t2: petal falls, everything fades to black).
- title card rendered locally (`title-card.mp4`, Cinzel + Cormorant Garamond Italic, "THE WHITE LOTUS" /
  "You are invited."), so spelling never depends on the model. Fonts in `fonts/`.
- assembled with 0.8 s dissolves, fade-to-black into the title, cool grade (`cut-visual.mp4`).
- score + SFX: Sonilo video-to-music (2 samples) and video-to-sound-effects on the finished cut; music-1 builds
  steadily into the title (A), music-2 has a hole at 10-13 s (B). Mix: foley bed -18 dB, loudnorm -16 LUFS.
Nobody has listened to the mix; the envelope was judged numerically. Cost about $3.
Re-fire a shot: `python ~/.claude/skills/trailergame/tools/gen_h3max.py --json prompts.json --urls refs/fal-urls.json --out clips --only wl-2 --takes 2 --tag t2`

## Story version (2026-09-08 evening) — `WHITE-LOTUS-story-*.mp4`
Tim: a fight scene, a delivery guy trying to deliver the invitation, a silhouette releasing ten letters in the shape
of a lotus, the letters flying to other continents to gather all members.
Courier key image `refs/courier-1.jpg` (seedream). Five story shots in `prompts-story.json` (H3 Max ref-to-video,
2 takes, seed 7100, `clips-story/`): st-1 rooftop run (pick t1), st-2 alley ambush (t2), st-3 delivery through the
door slot (t1), st-4 silhouette + ten letters rising and shooting out (t1; letters arranged in a grid rather than a
lotus shape), st-5 world montage (t1, first 2.4 s trimmed AND the neon-city cut at 1.2-1.9 s removed for sign glyphs; t2 REJECTED: neon signs). `assemble_story.py` rebuilds the cut.
Cut: run → ambush → delivery → the seal opens in the lotus (reused wl-2) → lotus of letters → world → title. 56.7 s.
`story-visual.mp4` = picture + native clip foley. `WHITE-LOTUS-story-nomusic.mp4` = that, normalized.
**BLOCKED: fal balance exhausted at the scoring step** ("User is locked. Reason: Exhausted balance"). After a top-up
run `python score_story.py` → generates 2 Sonilo scores + SFX on the cut, mixes A/B, makes share copies.
Note: the courier's face is visible in st-1/st-2 despite the hood instruction; the ten letters form a grid, not a lotus.
