# SWOOBAH MAN — intro trailer (Mario Party register) · 2026-09-11

> **Round 2 (same day):** Tim asked for (a) a mini-explainer — after every title card a short gameplay demo that shows the statement literally — and (b) the title in the same chunky card font, reading **SWOOBIEMAN**. Both are in. See "Explainer round" below. fal locked the account (TOP_UP) right after the title card rendered, so the explainer's frame-synced music is pending; it ships with a PROVISIONAL looped bed.

Built with `/trailergame` (skill `~/.claude/skills/trailergame`, source stormforge) on Tim's brief: *"ipv flashy
scenes inbetween meer Mario Party trailer vibe met Mario Party style muziek, zorg dat het in de budget is."*

## Deliverables
| file | what |
|---|---|
| `SWOOBAH-MAN-intro-explainer-scored-PROVISIONAL.mp4` | **the mini-explainer** · montage → (card → demo) × 5 → SWOOBIEMAN title → Swoobz · 51.6 s · music = the B sample looped (provisional, see below) |
| `SWOOBAH-MAN-intro-explainer.mp4` | the explainer with foley only |
| `SWOOBAH-MAN-intro-A-scored.mp4` | **the short intro** · montage → party title pops → SWOOBIEMAN card → Swoobz ident · 31.1 s · Mario Party style score under the foley |
| `SWOOBAH-MAN-intro-B-scored.mp4` | variant · Swoobz ident before the SWOOBAH MAN card (ends on the game title) · 31.8 s |
| `SWOOBAH-MAN-intro-A.mp4` / `-B.mp4` | the same cuts with native foley only (no score) |
| `SWOOBAH-MAN-intro-*-music-N.m4a` + `*-music.json` | the sonilo music samples + envelope stats per sample |
| `../SWOOBAH-MAN-h3max-hype-prompts.md` | the human prompt sheet (register paragraph, four shots, rules) |
| `prompts.json` | **prompt of record for re-fires** |
| `picks/` | the four picked takes + sidecars (request id, seed, exact input) + the trimmed mid-film cards |
| `clips/` | every take fired (11 clips) with `.json` sidecars, `results-*.json`, `qa-report.json`, 24-frame sheets |
| `qa/` | dense sheets (every 3rd/4th frame), `verdicts.md`, `intro-A-2fps.jpg` |
| `refs/` | the fal references (`fal-0N-*.jpg`, `fal-urls.json`), `src/` the cleaned plates, `candidates/` discovery thumbs |
| `brief.md` · `manifest.json` | game brief + reference map · asset picks |
| `render-wordmark.mjs` | renders the CSS wordmark (Geist Mono, `.wordmark` from styles.css) on black at 1920×1080 — the game has no logo file |

## What was fired and what it cost
| shot | endpoint | takes | $/take | result |
|---|---|---|---|---|
| 1 board montage (Images 1–4) | minimax/h3-max/reference-to-video 10 s quality | 2 (+2 rejected free) | 0.60 | 2/2 on-model, all beats present |
| 2 party title pops | minimax/h3-max-turbo/text-to-video 8 s balanced | 3 | 0.08 | 2/3 spelled exactly (t3: "ROPA") |
| 3 SWOOBAH MAN sting | minimax/h3-max-turbo/image-to-video 6 s balanced | 3 | 0.06 | 3/3 card fixed, clean |
| 4 Swoobz ident | minimax/h3-max-turbo/image-to-video 6 s balanced | 3 | 0.06 | 3/3 card fixed, clean |
| music A + B | sonilo/v1.1/video-to-music, 2 samples each | 4 × ~31 s | 0.009/s | A = sample 1 (17.6 dB range, peak at 11 s), B = sample 2; mixed music −2.5 dB / foley −12 dB, peaks −1.0 / −1.5 dB |
Total ≈ **$1.80 video + ≈ $1.15 music ≈ $3** (fal list rates). No round 2 was needed.

## Picks (rule-clean over prettier; alternates noted)
| slot | pick | why | alternate |
|---|---|---|---|
| montage | `shot1-r1-t2` | follows the cut list closest: dot wave, thief drop + hop, dot close-up, four ghosts out of the ghost house, pink chase, **rope drop + victory pose with orbiting dots**, Warden with the cast, board relight, thief hero pose | `t1`: also on-model and complete, ends on the whole cast grouped on the board; Warden stands beside the thief instead of rising |
| text | `shot2-r1b-t1` | all five statements exact, chunkiest bounciest letters | `t2` exact but plainer letters |
| logo | `shot3-r1b-t2` (trimmed to 5.5 s as mid-film card) | strongest ember pulse behind the fixed card | `t1`, `t3` |
| swoobz | `shot4-r1b-t1` | single dot drops, splits into the ring, clean exit right, chain untouched | `t2`, `t3` |

## Measured on this run (new lessons, also in memory)
- **fal rejects a reference image outside aspect 0.4–2.5** (`image_aspect_ratio_error`, 422, billed 0): a 4-ghost strip at
  2048×499 killed both montage takes. Fix = 2×2 grid (2001×2016); `prep_refs.py` now pads any ref into 0.45–2.2.
- **turbo image-to-video on a locally built card = 6/6 fixed, letter-perfect stings at $0.06** when the prompt says "camera
  locked at its starting distance, the lettering filling the same pixels on every frame". The "flies away and back"
  behaviour from the Guild Trials run did not occur once. Both stings still over-hold ~1.7 s: trim mid-film cards to ~1.2 s hold.
- **Mario Party register on H3 Max works with the Sentinel STRUCTURE kept** (cut list, Image N, quoted statements, style
  block + tail) and every register adjective swapped: no strobe/crash-zoom words, cuts 0.6–1.0 s, squash/stretch +
  overshoot/settle + held poses with named secondary motion. Both montage takes read as a party board-game trailer.
- **Turbo text-to-video, balanced, chunky letters: 2/3 exact** — the miss was a vowel swap (ROPE→ROPA). Three cheap
  takes was the right sample size; two would have been a coin flip.
- Gold DOTS render as glossy gold spheres. They are the game's own pellets, not coins; the negative tail still says "no coins".

## Re-fire
```
export FAL_KEY="$(powershell -NoProfile -Command "[Environment]::GetEnvironmentVariable('FAL_KEY','User')" | tr -d '\r\n')"
cd ~/.claude/skills/trailergame
python tools/gen_h3max.py --json <game>/trailer/prompts.json --urls <game>/trailer/refs/fal-urls.json --out <game>/trailer/clips --takes 2 --tag r2 --only shot1 --seed 4242 --yes
python tools/score_music.py --video <cut>.mp4 --prompt "<Mario Party prompt from the sheet>" --samples 2
```

## Explainer round (2026-09-11, second brief)
Structure: montage (10 s) → PLACE A BET (card only — Tim removed the board demo after it, kept as `picks-explainer/demo1-REMOVED-by-tim.mp4`) → EAT THE DOTS → corridor run, dots vanish
one by one → THE METER CLIMBS → the same run with spark columns and a growing spotlight ring → GRAB THE ROPE → rope drops, thief
leaps and clings → BANK YOUR HAUL → rope drops, victory pose with fountaining dots (montage beat) → SWOOBIEMAN → Swoobz. Cards 1.8 s, demos
5.4–6 s, 0.12 s black beats.
| shot | endpoint | takes | result |
|---|---|---|---|
| 5 single title cards | turbo text-to-video 6 s balanced | 3 each | 14/15 exact (card1 t1 "PLACE BET"); picks = t2 of each |
| demo1 board / demo4 rope | reference-to-video 6 s quality | 2 each | picks t1 |
| demo5 hoist | reference-to-video 6 s quality | 2 | **REJECTED by Tim: reads as the thief hanging himself.** Replaced by the montage's rope-victory beat (1.75 s). A rewritten climbing version is staged in `prompts-explainer.json` for the next fire ($0.72 for 2 takes) |
| demo2 eat / demo3 meter | reference-to-video | 2 + 2 re-fired | r1 FAILED ("hops toward camera" collapses into a frontal close-up); r2 side-on corridor run = 4/4 dots vanish left→right; picks demo2 t1, demo3 t2 |
| SWOOBIEMAN title | turbo text-to-video 6 s balanced (card prompt + ring of dots + hold) | 3 | 3/3 exact in the card font; pick t2 |
Cost this round ≈ $6.0 video. Prompts of record: `prompts-explainer.json` (built by `make_explainer_prompts.py`); picks in `picks-explainer/`;
verdicts in `qa-explainer/verdicts.md`.

**Music pending (fal TOP_UP lock).** The explainer's sonilo request `01a0909f-8836-7da3-b5d4-2c1ce56320c5` completed server-side but
the result is locked until the account is topped up. After top-up:
```
python -c "import fal_client,urllib.request as u; r=fal_client.result('sonilo/v1.1/video-to-music','01a0909f-8836-7da3-b5d4-2c1ce56320c5'); [u.urlretrieve(a['url'],f'SWOOBAH-MAN-intro-explainer-music-{i+1}.m4a') for i,a in enumerate(r['audios'])]"
```
then write a `SWOOBAH-MAN-intro-explainer-music.json` with those two files and run `score_music.py --reuse` on the explainer cut.
Or simply re-run `score_music.py --video SWOOBAH-MAN-intro-explainer.mp4 --samples 2 --prompt "<sheet prompt>"` (~$1.10).
Note: fal's CDN upload refused the 40 MB cut even before the lock; score on a 480p proxy of the same cut if it recurs.

## Known limits
- 768P native (1344×768), upscale in post if a 1080p master is needed.
- The Warden in the montage stands with the cast rather than rising out of a dot (the prompt's beat); both takes did this.
- The gold dots read as gold balls; if Tim wants flatter pellets, say "small flat gold pellets" in the style block and re-fire shot 1.
- The name on the title card is now SWOOBIEMAN (Tim, 2026-09-11); the game folder, HUD wordmark and sheet still say SWOOBAH MAN — rename is Tim's call.
- Music is generated, unreviewed by ear (see `verify-or-hand-it-over` memory): the envelope is measured, the taste call is Tim's.

## CMO demo package (2026-09-11)
`C:/Users/Erstr/OneDrive/Bureaublad/SWOOBIEMAN-cmo-demo.zip` (154 MB): `game/` = the playable XL build with only the assets
boardxl.js actually loads (js, assets/{cast-s41, ghost-clips, ghosts-small, hunter, hunter-clips, hunter-loom, pellets, player,
player-clips, rope}, characterpacman route + plate, output/font, output/rope-preview/sign-plate.png, serve.mjs, START-DEMO.bat),
`trailer/` = the three scored cuts, `README-DEMO.txt`. Verified by serving the staged folder on :5199 and loading boardxl.html headless
(`trailer/_check-demo.mjs`): 140 resources, 0 missing after adding output/font, board renders. Needs Node.js on the CMO's machine.
