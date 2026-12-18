# STANDOFF — H3 Max intro trailer

# TIM-CUT (2026-09-08): Tim's own edit rebuilt with hit-stops, flash cuts, grade, fal score + SFX → `tim-cut/STANDOFF-tim-cut-A.mp4` (recommended) / `-B`. See `tim-cut/README.md`. Loose clips for cutting: `STANDOFF-cinematic-losse-clips/` (+ `versneld-1.25x/`).

# CINEMATIC (2026-09-07, after R3) — `STANDOFF-cinematic.mp4`, 79.5 s. Read this before the R3 block.

Tim after seeing R3: "de scenes niet heel vet ... hele andere intro cinematic ... hyper realistic elke scene",
then "more flashy 1 on 1 fighting scenes", then "epic intro, je hoeft niet per se het prompt te gebruiken, ga zelf
aan de gang met MiniMax". So this is NOT the Sentinel hype grammar. It is ten separately fired 6 s one-on-one fight
scenes, one per arena in ladder order, each on the realistic plates from `refs-real/`, then the STANDOFF logo
sting (2 s hold) and the Swoobz ident. 0.12 s black beat between scenes.

| # | arena | fight | pick |
|---|---|---|---|
| 01 | LANTERN JETTY | hero vs black knight, rain, hip throw into crates | c1-t1 |
| 02 | ASH GARDEN COURT | hero vs oni, club block, ash shockwave | c1-t1 |
| 03 | BAMBOO STREAM | hero vs black knight, mid-air parry, stream fight | c1-t2 |
| 04 | TORCHLIT PASS | hero vs lich, scythe sweep, ice cracks | c1-t1 |
| 05 | RIVERBANK FORD | hero vs oni in the storm, river slam, lightning | c1-t1 |
| 06 | HOLLOW BELL COURT | hero vs lich, chain pull, bell toll ring | c1-t1 |
| 07 | EMBER PAGODA | hero vs lion-serpent, cleaver through burning beam | c1-t1 |
| 08 | RED MIST BASIN | hero vs lion-serpent rematch, chained cleaver | c1-t2 |
| 09 | MOAT BRIDGE | boss appears in the gate, fan shockwave stops her | c1-t1 |
| 10 | SCARLET SANCTUM | the final duel, crash-zoom onto the igniting mask | c1-t1 |

All 20 takes passed the motion floor (mean 5.5-14.6, top cell <= 2.6 %); every take was usable, picks are the
take whose scripted beat reads clearest. No writing seen, strips blank, banners plain. Alternates in `clips-cine/`,
overview sheets `qa/cine-c1-overview-1.jpg` / `-2.jpg`, per-take dense sheets next to the clips.

Files: `prompts-cine.json` (prompt of record, census-clean), `prompts-cine-c1-as-fired.json` (what actually fired:
two "slow-motion" words still in it, tolerated because a fight film wants speed-ramps; measured harmless here),
`make_cine.py` (generates the sheet), `picks-cine/`, `clips-cine-c1.log`. Seed 5100 (t1 = 5101, t2 = 5102).
Cost about $7.20.

Re-fire one scene:
    python $S/gen_h3max.py --json trailer/prompts-cine.json --urls trailer/refs-real/fal-urls.json            --out trailer/clips-cine --only cine-07 --takes 2 --tag c2

Known limits: 768P native; audio is H3 Max foley per clip, no score; 79.5 s is long for a pre-roll, cut scenes
03/05/08 (the rematches) for a 60 s version. The three earlier films (r2 hype in `v2-render/`, R3 realistic hype
`STANDOFF-intro-A/B.mp4`) are untouched.

# R3 (2026-09-07) — THE REALISTIC CUT. Read this block first.

Tim on the r2 cut: the characters looked "AI sloppy"; he wants hyper-realistic / realistic fighters and arenas.
H3 Max reproduces its reference plates, so the fix was to make the PLATES real, not to reword the prompt:

- 6 fighter plates → `fal-ai/nano-banana-pro/edit` ("hyper-realistic live-action photograph of the same character,
  real actor / practical-effects creature, keep exactly pose, framing, colours, weapon, pure black background").
  4/6 clean first pass. Hero drifted to a waist crop with a new pose, the lion-serpent lost its green and grew a
  fire behind it: both fixed by naming FULL BODY, the exact stance and the colours to keep. Seedream v4 edit was
  tested on characters and REJECTED: it crops and replaced the final boss's oni mask with a human face.
- 10 arena plates → `fal-ai/bytedance/seedream/v4/edit` at 2560x1440. 9/10 clean; Red Mist Basin went grey until
  the blood-red mist was named. Composition stayed intact on every arena.
- New plates: `refs-real/` (same filenames; `_chars-compare.jpg` / `_scenes-compare.jpg` are before/after sheets;
  drifted first passes kept in `refs-real/v1-drift/`). Uploaded as `refs-real/fal-urls.json`.
- Prompt of record for re-fires is now **`prompts-r3.json`**: same cuts, style block re-written for live-action
  (real actors, real skin, real sets, anamorphic, filmic grade; "no CGI look, no video-game render look").
- Fired shot-1 and shot-2 only, 2 takes each, seed 3070 (r3-t1 = 3071, t2 = 3072). Text slams, logo sting and
  Swoobz ident are unchanged r1 picks. Cost about $2.40 video + about $1 of image edits.

Picks: montage A = `shot-1-r3-t1` (no throw smear; t2 loses Kurotachi to a purple smear at dense frames 26-27),
montage B = `shot-2-r3-t1` (fan-open reads biggest, boss mask closes frontal, strips blank). All four takes were
clean on writing, hats, arenas and cut list. Verdicts in `qa/verdicts.md` (r3 section).

Assembled the same way as r2: A 40.6 s ends on Swoobz, B 41.6 s ends on the STANDOFF logo; peaks −0.3 / −0.2 dB.
The r2 films are kept in `v2-render/`, the r2 montage picks in `picks/v2-render/`.

Honest read of the result: a clear step up. Arenas now read as photographed sets and the hero's face close-ups
read as a real person. H3 Max still lays a light CG sheen over the fighters in fast action and the boss mask stays
a glossy prop. If Tim wants further, the next lever is the video model, not the plates (a photoreal-first
image-to-video pass per cut, or Kling/Veo on the same plates), which is a different run-book.

Re-fire (realistic):
    python $S/gen_h3max.py --json trailer/prompts-r3.json --urls trailer/refs-real/fal-urls.json            --out trailer/clips --only shot-1,shot-2 --takes 2 --tag r4

Built 2026-09-04 with `/trailergame` (`~/.claude/skills/trailergame`), MiniMax **H3 Max** on fal.ai.
Tim's brief: *"voor de standoff game only, gebruik de coolste characters die fitting, en alle achtergronden van
streetfighter, en natuurlijk de final boss als final boss."*

## Deliverables

| file | what |
|---|---|
| `STANDOFF-intro-A.mp4` | **40.6 s**, the trailer. Order: montage A, montage B, text slams, STANDOFF logo, Swoobz ident. Ends on Swoobz. |
| `STANDOFF-intro-B.mp4` | **41.6 s**, same five clips, Swoobz ident FIRST, **ends on the STANDOFF logo** (held 2 s as an end card). Use this one where the game is the payoff. |
| `STANDOFF-intro-A-share.mp4` / `-B-share.mp4` | 14.7 MB H.264 copies with `+faststart`, for sending and for embedding. Visually transparent to the masters (mean PSNR 75 dB). The masters are 30.0 MB, which is over most chat upload caps by a hair. |
| `picks/` | The five chosen takes plus their sidecars (request_id, seed, expanded prompt). |
| `clips/` | All 16 generated takes with sidecars, per-take dense sheets and contact sheets. Nothing was thrown away. |
| `qa/verdicts.md` | Per-take PASS/FAIL with the frame index of every defect. |
| `qa/` (the rest) | ~134 MB of verification frames — the proof behind every finding and every refutation, named by what they show. Safe to delete once you trust the verdicts; nothing rebuilds from it. |
| `../STANDOFF-h3max-hype-prompts.md` | The human prompt sheet. |
| `prompts.json` / `prompts-r2.json` | Machine sheets. **`prompts-r2.json` is the prompt of record for re-fires.** |

25 fps CFR, 1344×768 native (768P), native H3 Max audio kept on every clip, peak −0.4 dB (A) and −0.2 dB (B),
no clipping, a 0.25 s black beat on every join that reaches digital silence on both sides.

## What is in it

Both montages are the CONQUEST ladder in player order, so all ten arenas and six fighters appear:

- **Montage A — THE LADDER**: hero's red eye ignites → LANTERN JETTY (she steps into the painted ring) → strike
  flash → ASH GARDEN COURT, the red oni swings the spiked club, she blocks it → BAMBOO STREAM, Lady Kurotachi
  lunges, she throws her into the water → TORCHLIT PASS, the lich sweeps the bone scythe → RIVERBANK FORD, she
  drives the katana down → close on her face, guard up.
- **Montage B — THE CITADEL**: HOLLOW BELL COURT, she strikes the bell → EMBER PAGODA, she vaults the burning
  beams → RED MIST BASIN, the lion-serpent hurls the chained cleaver, she deflects → MOAT BRIDGE, she sprints the
  span → SCARLET SANCTUM, **IR-48 HEX PAPER LORD** snaps the war-fan open, they square off, blades cross, and his
  glowing red oni mask fills the frame. Nobody appears after him.
- **Text slams**: STRIKE · THROW · BLOCK · TEN BOSSES · FIGHT, in the game's own Anton-style skewed cyan gradient.
- **Stings**: cyan blade-light slashes crack the black open, the wordmark slams in whole and holds.

Every arena on screen is the game's own shipped art. Every fighter is the game's own shipped plate.

## The picks, and why

| slot | take | why this one |
|---|---|---|
| montage A | `shot-1-r2-t3` | blank hat strips; all five arenas and all four fighters; the oni block lands with sparks on the blade and the ford geyser is the biggest of the three. **Decisive: it is the only take of the three whose bamboo throw stays on-model** — see the blocker below. |
| montage B | `shot-2-r2-t2` | blank strips; the boss's fan-open reads biggest, the square-off has the most space, and the closing mask push-in is the most frontal of the three. |
| text slams | `shot-3-r1-t1` | all five statements spelled exactly, first slam **on frame 0**, ends on a cyan crack rather than a white-out. |
| logo sting | `shot-4-r1-t2`, **trimmed** | wordmark lands larger than t1; no glyph before it. Trimmed to `logo-tight.mp4` (1.2 s hold) for intro A, `logo-end.mp4` (2.0 s hold) for intro B — see the stall finding below. |
| Swoobz ident | `shot-5-r1-t1` | longest clean hold on the exact wordmark, and only a 0.9 s static tail, so it needs no trim in either position. |

Alternates worth knowing: `shot-1-r2-t1` has the strongest docks entry but the broken throw; `shot-2-r2-t3` holds
the boss mask longest of all three but spends less time on the moat bridge. Superseded picks are kept in
`picks/v1/`.

## The one real defect, and the fix that measured 6/6

Round 1 failed **4/4 montage takes** on the same thing: **kanji on the hat paper strips** of the hero and the final
boss. The prompt already said "plain paper strips with no writing" — that is the patch that measured 3/3 clean on
YUREII — and here it measured **0/4**.

Why: on YUREII the writing was *hallucinated* from scenery, so banning the objects that carry writing fixed it.
Here the writing **is in the reference plate**: `eclipse-ofuda.webp` and `ir48-hex-paper-lord.webp` both ship ofuda
with real calligraphy on the brim. H3 Max reproduces the reference. No wording can remove it.

The fix was to **edit the reference at the source**, not to argue with the prompt:

```
alibaba/qwen-image-3/edit   "Remove all ink, characters and writing from the paper strips hanging from the hat
                             brim so they are plain blank cream paper strips. Keep everything else in image 1
                             pixel-identical."
```

Both plates came back on-model with blank cream strips (compare sheets: `refs/edit-fal-01-character-compare.jpg`,
`refs/edit-fal-09-extra-5-compare.jpg`). Originals kept as `refs/fal-01-character-r1-orig.jpg` and
`refs/fal-09-extra-5-r1-orig.jpg`; the edited files replaced the refs and were re-uploaded to fal.

Round-2 patches applied on top, all in `prompts-r2.json`:
1. strips described as "blank unprinted cream paper strips … no ink, no marks and no writing" — **6/6 clean**
2. the two hero face close-ups framed "below the hat brim so the paper strips stay out of frame", and the boss's
   final mask close-up framed with "the hat brim and horns cut off by the top edge" — belt and braces, and it also
   made both close-ups tighter and better
3. "calligraphy, ink marks" added to the glyph list, "The paper strips are blank." as the closing sentence

Measured across the six round-2 takes: **strips blank 6/6**, and no other writing anywhere in either montage.

## The final gate — what a second, adversarial pass found

After the film was cut, six independent lenses (spelling, on-model drift, glyphs, cut-list conformance, brand
safety, assembly integrity) re-inspected the delivered clips, every finding was put to two skeptics, and a
completeness critic went looking for what nobody had checked. Seven raw findings: **three survived, four were
refuted on the pixels**, and the critic added two more. Everything that survived is fixed in the current cut.

**1. BLOCKER, fixed by re-picking.** In the original montage-A take (`shot-1-r2-t1`) the hero **stopped being a
character for ten frames**: from frame 129 her kasa and face smear away and by 132-137 she is a limbless brown
mass with a boot hanging off it, thrown into the stream. It is the THROW beat — one of the three named mechanics —
so it is exactly the wrong half-second to lose her. It survived the dense-sheet pass because the sheet samples
every 4th frame and the surrounding tiles are on-model.
Checked all three round-2 takes at full res: t1 blobs for ~10 frames, t2 for ~6, and **t3 hides the whole throw
inside a pink whip-blur and never breaks the body**. Montage A is now t3. No re-fire, no cost.
*General rule: generated motion decays fastest at the end of an unconstrained arc. A throw should be written as an
arrival ("lands on her feet, readable"), not as an open-ended launch.*

**2. MAJOR, fixed by trimming.** The logo sting's wordmark lands at frame 62 and everything stops moving at frame
85 — leaving **3.0 s of a frozen frame** while the audio decays to −50 dB. In intro B, where the logo is the end
card, the film did not end, it stalled; in intro A the same block sat mid-film and made the Swoobz ident restart
the energy from nothing. The prompt of record contracts "holds dead still and sharp for the final second".
Trimmed to a 1.2 s hold for the mid-film position and 2.0 s for the end card, with a 0.3 s audio fade. Films are
now 40.6 s (A) and 41.6 s (B), and A's static tail is 0.88 s.

**3. MAJOR, documented not fixed — this one is Tim's call at scoring time.** Nobody had listened to the audio.
Measured: over the eight seconds of text slams the audio onset is **anti-correlated** with the picture at every
lag, so STRIKE / THROW / BLOCK / TEN BOSSES / FIGHT all land silently; the loudest moments fall on frames where
nothing changes. The critic proposed swapping to `shot-3-r1-t2`, which measures 72 dB of dynamic range against
t1's 7 dB — **so I checked, and that number is an artefact**: t2's range comes entirely from three silent frames
at its head, and after the first half second it is just as flat (−5 to −8 dB) as t1. The swap would have bought
nothing and cost the frame-0 head beat, so it was reverted. The real fix is the one the prompt sheet always
assumed: **keep the generated foley as a bed and lay score, hit-stops and the announcer over it in post.** The
five slam frames in intro A are 521, 579 and 615, plus the pairs at 550-554 and 612-613.

**4. MINOR, shipped as-is.** The crimson banners in the SCARLET SANCTUM carry faint tone-on-tone circular
roundels (montage B frames 168-224, clearest at 172 and 188). They are crest *forms* with no lettering and no
readable device, inherited from `refs/fal-04-scene-c.jpg`, which was not edited. Not a brand risk and invisible at
play speed. If shot 2 is ever re-fired, edit that plate the same way the two character plates were edited and the
fix rides along for free.

**Refuted, so you do not chase them:** the lion-serpent "losing his cleaver" (it renders in his fist at frames
56-61 and 67-70, and the "chain merging into his tail" is two objects crossing at different depths); the lich's
scythe "losing its blade"; the hero's ponytail "growing out of the hat crown"; heraldic crests on the moat
fortress; and the 25 fps assembly "duplicating every 25th frame" (that is 24→25 fps conforming, which is what the
assembler is for). Each was killed by opening the exact frames.

Also checked and clean: the share copies are visually transparent to the masters (mean PSNR 75 dB), every black
beat reaches digital silence on both sides with no clicks, the two montages carry genuinely different audio beds
(correlation −0.01, not one bed pasted twice), there is no clipping, and both films open on picture at frame 0.

## Re-firing

```bash
export FAL_KEY="$(powershell -NoProfile -Command "[Environment]::GetEnvironmentVariable('FAL_KEY','User')" | tr -d '\r\n')"
S=~/.claude/skills/trailergame/tools

python $S/gen_h3max.py --json trailer/prompts-r2.json --urls trailer/refs/fal-urls.json \
       --out trailer/clips --only shot-2 --takes 3 --tag r3        # re-fire one shot
python $S/qa_clips.py trailer/clips                                 # probe + motion meter + contact sheets
python $S/dense_sheet.py trailer/clips/shot-2-r3-t1.mp4             # the sheet you actually judge on
python $S/assemble_intro.py --out trailer/STANDOFF-intro-A.mp4 --gap 0.25 \
       trailer/picks/montage-a.mp4 trailer/picks/montage-b.mp4 trailer/picks/text.mp4 \
       trailer/picks/logo.mp4 trailer/picks/swoobz.mp4
```

`render-wordmark.mjs` regenerates the STANDOFF logo reference. The game has **no logo image file** — the title is
CSS gradient text (`.fr-logo`, Anton, skew −5°, `#bff7ff→#0b5f8f`) in `src/ui/fight.css`, so the reference is
rendered from that exact CSS in headless Chrome. If the title styling ever changes, re-render before re-firing the
sting.

## Known limits

- **768P native (1344×768).** Fine for social and for an in-page hero; do not blow it up to 4K without an upscale
  pass.
- **The audio is H3 Max's own generated foley**, kept per clip and never scored. Levels are consistent and there
  is no clipping, but the beds are flat: measured, none of the five text slams has an audio accent under it. Lay
  score, hit-stops and the announcer over the bed in post. See finding 3 in the gate section for the slam frames.
- **Nothing here is the game engine.** These are generated cinematics built from the game's shipped art. The
  fighting in them is not literal STANDOFF gameplay: there is no HP bar, no timer, no pick UI, deliberately.
- The three supporting fighters (Lady Kurotachi in the bamboo, the lich at the pass, the lion-serpent in the gorge)
  are shown in arenas that are **not** their own campaign nodes, because the montage follows the arena order, not
  the roster. If that matters for marketing copy, say "fighters and arenas from the conquest ladder", not "node 4".
- **kitsune-tanto is not in the trailer.** He is the one plate on disk with no wired fighter (session 34 ruling).

## One note for the next `/trailergame` run

`tools/discover_assets.py` found **none** of this game's real art. Its heuristic walks `input/` and QA scratch
folders and ranks by image size, so it proposed screenshots from `qa-phase21/` as characters and
`qa-boss/.../FINAL-idle-matte.png` as the logo. Everything that actually shipped lives in `public/assets/`
(`enemies/*.webp` cut-outs, `arenas/*.webp`) and is registered in `src/characters/` and `src/arenas/arenas.ts`.
The picks here were made by reading those registries and building contact sheets by hand
(`trailer/refs/candidates/_characters-sheet.jpg`, `_arenas-sheet.jpg`). For any game with a registry, read the
registry first and treat the discovery tool as a fallback.
