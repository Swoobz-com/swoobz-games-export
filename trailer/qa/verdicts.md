# STANDOFF trailer — per-take verdicts

Judged on dense sheets (every 4th frame, index burnt in; the index is the sheet tile number, so tile N ≈ frame 4N).
Motion floor (frame mean ≥ 0.6, top-1 cell ≤ 6 %): every take of both rounds clears it by a wide margin.

## Round 1 (2026-09-04, prompts.json, 10 takes)

| take | verdict | defect (tile) |
|---|---|---|
| shot-1-r1-t1 | FAIL | kanji on the hero's hat paper strips, tiles 0-4 (opening eye close-up) and 55-57 (closing close-up). Every arena present, all four fighters on-model, all beats land. |
| shot-1-r1-t2 | FAIL | kanji on the hero's strips, tiles 0-4 and 57-60. Nice extra: the black-armoured woman cut on a black void (30-34). |
| shot-2-r1-t1 | FAIL | kanji on the BOSS's hat strips in the final mask close-up, tiles 58-60 (confirmed at full res, frame 236/242). Otherwise the best montage of the run: bell, pagoda, cleaver deflect, bridge sprint, fan snap, square-off, strike flash, boss fills frame. |
| shot-2-r1-t2 | FAIL | kanji on the boss's strips tiles 43-48 and 58-60; ALSO a dead opening: tiles 0-7 are a near-static wide of the bell court (head beat did not fire). |
| shot-3-r1-t1 | PASS | STRIKE / THROW / BLOCK / TEN BOSSES / FIGHT all spelled exactly, Anton-like skewed cyan gradient, first slam on frame 0, clean cyan-crack ending. **PICK.** |
| shot-3-r1-t2 | PASS | all five spelled exactly; ends in a white-out (tile 47) which is a worse join into the sting. Alternate. |
| shot-4-r1-t1 | PASS | three blade slashes, no glyph before the wordmark, STANDOFF exact, held from tile 20. Wordmark reads small. Alternate. |
| shot-4-r1-t2 | PASS | slashes + ember burst, no glyph before the wordmark, STANDOFF exact and LARGER, held from tile 19. **PICK.** |
| shot-5-r1-t1 | PASS | no glyph before the wordmark, Swoobz wordmark exact (white letters, orange link), longest hold (tiles 24-39). **PICK.** |
| shot-5-r1-t2 | PASS | exact, held from tile 29 (shorter hold). Alternate. |

Root cause of the four montage FAILs: the two reference plates (eclipse-ofuda, ir48-hex-paper-lord) CARRY the
ofuda writing on their hat strips, so "plain paper strips with no writing" in the prompt measured **0/4 clean**:
the model reproduces the reference. Prompt-only scenery bans fix HALLUCINATED writing (YUREII 3/3); they do
not remove writing that is IN the reference.

## Round 2 patch (prompts-r2.json, shot-1 + shot-2 only, 3 takes each)

1. The two references were EDITED at the source (alibaba/qwen-image-3/edit, "remove all ink from the paper
   strips, keep everything else identical"): both came back on-model with blank cream strips. Originals kept as
   `refs/fal-0N-*-r1-orig.jpg`; the edited files replaced `fal-01-character.jpg` / `fal-09-extra-5.jpg` and
   were re-uploaded.
2. Strips described as "blank unprinted cream paper strips … no ink, no marks and no writing".
3. The two hero face close-ups (shot-1 open + close) are framed "below the hat brim so the paper strips stay
   out of frame"; the boss's final mask close-up has "the hat brim and horns cut off by the top edge of the
   frame so no paper strips are visible at all".
4. "calligraphy, ink marks" added to the glyph list and "The paper strips are blank." as the last sentence.

Round-2 results are appended below once judged.

## Round 2 (prompts-r2.json, edited reference plates, 6 takes)

| take | verdict | notes |
|---|---|---|
| shot-1-r2-t1 | **PASS — PICK (montage A)** | strips blank (frames 4/224/236 pulled at full res). Eye ignites on frame 0. All five arenas: docks ring entry, ash court oni block with hit-stop, bamboo Kurotachi exchange, torchlit pass lich scythe, river ford katana drive. Cast cap held. |
| shot-1-r2-t2 | PASS | strips blank. Slightly softer docks entry, one near-static tile at the ford. Alternate. |
| shot-1-r2-t3 | PASS | strips blank. Best lich beat of the three (full torch flare), weakest docks entry. Alternate. |
| shot-2-r2-t1 | PASS | strips blank. Bell, pagoda, gorge cleaver, bridge, fan, duel, mask all present; the fan-open reads slightly small. Alternate. |
| shot-2-r2-t2 | **PASS — PICK (montage B)** | strips blank (frames 232/242 at full res). Biggest fan-open, cleanest square-off spacing, most frontal closing mask push-in. Boss is last on screen. |
| shot-2-r2-t3 | PASS | strips blank. Longest mask hold of the three, less time on the moat bridge. Alternate. |

**Measured: strips blank 6/6.** The defect was in the reference plate, not the prompt — see README.md.

## Final adversarial gate (2026-09-04, after assembly)

Six lenses re-inspected the DELIVERED clips, every finding faced two skeptics, and a completeness critic looked for
what nobody had checked. 7 raw findings: 3 survived, 4 refuted on the pixels; the critic added 2 more.

| # | severity | finding | outcome |
|---|---|---|---|
| 1 | **blocker** | montage A (`shot-1-r2-t1`) frames 129-140: the hero degenerates into a limbless brown mass during the bamboo THROW | **FIXED** — re-picked to `shot-1-r2-t3`, the only take whose throw stays on-model (hidden in a whip-blur). t1 blobs ~10 frames, t2 ~6, t3 zero. |
| 2 | major | logo sting holds a frozen frame for 3.0 s with the audio decayed to -50 dB; contract says one second | **FIXED** — trimmed to 1.2 s hold mid-film (`logo-tight.mp4`) and 2.0 s as end card (`logo-end.mp4`), 0.3 s audio fade. |
| 3 | major | none of the five text slams has an audio accent; onset is anti-correlated with picture at every lag | **DOCUMENTED, not swapped.** The proposed alternate take's "72 dB dynamic range" was re-measured and is an artefact of 3 silent head frames; after 0.5 s it is as flat as the pick (-5 to -8 dB vs -2 to -4 dB). Swapping would have cost the frame-0 head beat for nothing. Fix belongs in scoring. |
| 4 | minor | faint tone-on-tone circular roundels on the sanctum banners (montage B f168-224) | **SHIPPED** — crest form, no lettering, no readable device, inherited from an unedited arena plate. Rides the next re-fire if there is one. |

**Refuted** (each killed by opening the exact frames): the lion-serpent losing his cleaver (it renders in his fist
at f56-61 and f67-70; the "chain merging into his tail" is two objects crossing at different depths) · the lich's
scythe losing its blade · the hero's ponytail rooted in the hat crown · heraldic crests on the moat fortress · the
assembly "duplicating every 25th frame" (that is 24 to 25 fps conforming, which is the assembler's job).

**Checked clean:** share copies transparent to the masters (mean PSNR 75 dB, worst frame 39 dB) · every black beat
reaches digital silence both sides, no clicks · montage A and B carry genuinely different audio beds (corr -0.01) ·
no clipping · both films open on picture at frame 0 · all five statements spelled exactly · both wordmarks
reproduced letter for letter with nothing carrying writing before them.

**The lesson worth keeping:** the dense-sheet pass (every 4th frame) missed a ten-frame identity collapse because
the tiles either side of it were on-model. A defect shorter than half a second needs the full-rate frames, and the
place to look is the END of every unconstrained motion arc, because that is where generated motion decays.


## r3 (realistic plates, 2026-09-07) — dense sheets every 4th frame
| take | verdict | notes |
|---|---|---|
| shot-1-r3-t1 | PASS, **pick** | eye ignite 0-4, docks 5-12, oni block 14-28, Kurotachi 29-42 (throw hidden in cyan whip 40-42, body intact), lich 43-49, ford 50-56, face close 57-60. Strips blank. No writing. |
| shot-1-r3-t2 | PASS (alternate) | Kurotachi throw decays to a purple smear at 26-27 (same defect class as r2-t1). Rest clean. |
| shot-2-r3-t1 | PASS, **pick** | bell 0-7, pagoda vault 8-15, lion cleaver + deflect 21-34, moat sprint 35-43, fan-open 44-51, square-off/clash 52-56, mask close 57-60. Strips blank. Banners plain. |
| shot-2-r3-t2 | PASS (alternate) | Longer sanctum square-off 35-52, smaller fan-open. Clean. |
