# TRAP COMMANDER CUTSCENE PLAYBOOK — portable, self-contained

**Purpose:** everything needed to make a NEW cutscene with the EXACT same character, room,
lighting and physics as `TRAP-CASTLE-INTRO-v1.mp4`, on a machine that has none of the
original project. Paste this whole file into a fresh Claude session as the first message.

**Origin:** built 2026-07-22 (Tim + Claude) in `maze-runner/inputvideo/`. Source docs:
`CHARACTER-VIDEO-HANDOFF.md` (what exists) + `CINEMATIC-PLAN.md` (shot map + guardrails).
This file merges both and adds the verbatim prompts, so nothing else is required.

---

## 0. FILES YOU MUST BRING TO THE NEW LAPTOP

Copy the whole `inputvideo/` folder, or at minimum these. **Consistency lives in the
images, not in the words** — without them, the new cutscene will drift off-model.

| File | Role | Why it is non-optional |
|---|---|---|
| `character.png` | MASTER identity, green-screen, standing profile | The character ID. Every still must reference it. |
| `character1.png` | standing 3/4 | alt angle reference |
| `character2.png` | one-knee kneel | pose reference |
| `reference style.jpg` + `reference style1.jpg` | look reference | locks the hyperreal dark-trailer grade |
| `preview-03d-room-closed.png` | **THE ROOM, all doors closed** | the room-consistency anchor — every new interior still references this |
| `preview-05e-climax-all-open.png` | THE ROOM, all doors open | end-state of the room |
| `preview-08-mask-frontal-ending.png` | frontal mask | face/ignite reference |
| `preview-06b-title-gold.png` | gold title card | typography reference |
| `TRAP-CASTLE-INTRO-v1.mp4` | the existing cut | tone/pacing reference for the new one |
| `audio-stems/` | 6 biwa twangs + 11 clip stems | reuse instead of regenerating (free) |
| this file | the playbook | — |

Everything else (`clip-*.mp4`, other `preview-*.png`) is nice-to-have reference.

---

## 1. THE THREE LOCKS — never restate these loosely, copy them verbatim

### LOCK A — CHARACTER IDENTITY (verbatim, from `character creation markdown.xlsx`)

Paste this into any still prompt, with `character.png` attached as a reference image.
Swap only the **VARIANT** paragraph for a new pose/prop.

> PRIMARY DIRECTIVE — IMAGE REFERENCE LOCK: The uploaded full-body mecha and the uploaded
> bust portrait are the MASTER identity for this unit. Keep the EXACT same mecha:
> ivory/cream hard-surface samurai armor with red/vermillion lacquer accents and gold trim;
> tall cylindrical multi-tier talisman seal-crown hat with hanging ofuda strips and gold
> bands; fierce cream/white oni faceplate with gold horns, gold eyes, open fanged mouth;
> layered sode pauldrons; red back banners with gold crest; cream and red greaves and feet.
> ZERO redesign. ZERO new helm. ZERO color swap. Same character ID as the uploads —
> different pose and prop only.
>
> ART STYLE LOCK FIRST: Mortal Kombat fighting-game 2.5D character art — NRS-style
> sculpted 3D volume, painted hard-surface materials, premium fighter select model,
> dimensional depth like Mortal Kombat 11 / MK1 character renders; NOT flat 2D anime,
> NOT line-art cel, NOT photoreal, NOT model-kit photo, NOT chibi.
>
> CHROMA PLATE: pure solid green screen #00FF00 wall-to-wall, no gradient no floor.
> No foot shadow, no ground shadow, no contact shadow under boots. No black outline,
> no cel stroke. No green spill on subject. Neutral white studio light on subject only.
>
> COMPOSITION: Side-view to three-quarter stance face screen-RIGHT, full body head-to-toe,
> both feet fully visible, camera pulled back for footroom; not front-facing beauty shot,
> not looking at camera.
>
> SUBJECT: ALL MECHA adult combat frame only — hard-surface armored machine, NOT organic
> human skin/face under the mask.
>
> VARIANT — STANDING RECITAL: upright tall ceremonial musician stance, calm stillness.
> Actively playing a traditional Japanese Satsuma Biwa (large pear-shaped wooden body,
> short thick neck, four strings, frets, decorative pegs). Biwa held high across the chest;
> fretting hand on the neck; striking hand with a large flat wooden bachi plectrum
> mid-stroke. Biwa clearly readable at full body. No spear, no shakujo staff, no glowing
> chakram rings in hands — weapons absent. Weight balanced, both armored feet planted and
> visible.
>
> Clean compositing cutout: detailed mecha + Satsuma Biwa + bachi on pure #00FF00 only.
> Keep MK 2.5D volume. ORIGINAL identity from the uploaded Seal Crown Oni frame only.

> **NOTE — the CHROMA PLATE paragraph is only for cut-out character plates.**
> For an in-room cinematic still, DELETE the chroma-plate paragraph and replace it with
> LOCK B below. The cinematic character is lit by the room, not by a studio.

### LOCK B — THE ROOM (the single reason all 10 stills match)

Attach `preview-03d-room-closed.png` as a reference on every new interior still, and state:

> THE ROOM: one chamber — dark timber hatch-grid floor, walls and ceiling, every panel a
> trapdoor with an ofuda paper seal pasted across it; a round lattice moon-window on the
> back wall. Lighting: a cold blue-white moon shaft from the window, and warm red light
> from below through the open hatches — those two sources ONLY, no other light.
> Atmosphere: low fog, dust motes drifting in the moon shaft, film grain.
> The Trap Commander sits CROSS-LEGGED at the centre, biwa across his chest.

Hard-won detail: the model **refused a frontal seiza pose three times** — cross-legged was
accepted and is now the canon pose. Do not fight it again.

### LOCK C — THE LOOK

> Hyperrealistic dark game-trailer register (For Honor / Kingdom Come: Deliverance teaser).
> Deliberately DIVERGES from the game's MK-2.5D art style — only the character IDENTITY
> (armor, mask, hat, biwa) is shared. Cinematic 16:9, shallow-ish depth, film grain,
> cold moon + warm red from below ONLY.

---

## 2. GENERATION SETTINGS OF RECORD

| Stage | Model | Settings | Cost |
|---|---|---|---|
| Stills | `nano_banana_pro` | 2K, 16:9 | ~4–5 cr each |
| Clips | `seedance_2_0` std | 720p, 16:9, 4–8s, **native audio ON** | 36 cr / 8s |
| Clips (keeper tier) | `seedance_2_0` | 1080p | 72 cr / 8s |
| 4K native re-render | `seedance_2_0` | 4K | **176 cr / 8s — NOT viable** |
| Final detail pass | `upscale_video` (bytedance/topaz) | ONE pass on the LOCKED cut only | no cost preflight — check balance first |
| SFX / music stems | see §5 — **not** `generate_audio` | 480p / fast / 12s video | 18 cr |

Reference job/media ids from the original run (reuse instead of re-uploading if the same
Higgsfield account is used):

```
room (09c)      cf997783      standing char media  c5af227d
kneel char media ab5d540f     style media          fd3b3c74
03d room closed 1e137a90      05e climax all open  4b33150d
08 mask frontal 5631c7e0      06b gold title       997649a3
09d one door    33e23f74      01b biwa hands       20d532de
02c mask lookup 1dc415ee      07b seal peel        4eb0a99b
04b exterior (cropped, re-uploaded as media 20b5f652…)
declined_preset_id  24bae836-2c4a-48e0-89b6-49fcc0b21612   # kills the "IN THE DARK" preset nag
```

---

## 3. THE PROMPT LAWS — every one of these was paid for in credits

Bake ALL of these into every clip prompt. They are not style preferences; each exists
because a take was rejected without it.

1. **INSTANT slams must be described in FRAME language.** Write *"closed to fully-open in
   2–3 frames, like a mousetrap / gallows floor, no visible swing arc."* Without it
   Seedance eases the motion into a slow cinematic swing.
2. **CLEAN physics, always.** Doors drop DOWNWARD into the void on hinges.
   *"NOTHING flies up: no rocks, no debris, no explosion, no eruption."* Tim rejected
   eruptions twice; it is also the game's own no-bombs law. Dust rolls LOW and sideways;
   splinters and paper seals fall DOWN.
3. **Camera: locked tripod, OR one constant-velocity dolly. Never handheld jitter.**
   Impact jolt max ~2 frames. One camera speed per shot.
4. **Twangs must DIFFER in pitch** — low open string → rising mids → a full chord, highest
   and hardest. Never the same note twice. **Silence is structural**: a gap before each
   slam; total silence in the mask shot until a sub-thrum on the eye-ignite.
5. **Slam sound = dry heavy wooden thud + short hinge creak.** No rumble, no explosion.
6. **Micro-detail is required** or it reads as CGI: string vibration blur, paper flutter,
   dust motes in the moon shaft, fog churn, lacquer glints, film grain.
7. **Character:** cross-legged pose locked, **no talking / no lip movement ever**
   (cross-project law — dialogue lives in a typed text box, the body acts), mask cracks
   visible, head moves small and SNAPPY.
8. **"Last frame matches first frame" composition** (plus any newly opened doors). This is
   edit safety — it makes any two clips cuttable.
9. **Always attach the reference medias.** A batch fired with no refs burned 6 credits and
   produced off-model output.
10. **False "nsfw" flags fire on percussive wording** (whips, aggressive, violent).
    Sanitize the wording and retry ONCE — never re-roll the identical prompt, it bills again.

---

## 4. THE SHOT MAP THAT WORKED (copy the structure, change the beats)

~21s, 6 shots, one camera speed per shot, **cuts land on twangs**. Derived from a 9s
KCD-style reference that is only TWO shots — its power is restraint, smoothness, shortness.

| # | Time | Source still | Camera | Action | Twang |
|---|---|---|---|---|---|
| 1 | 0:00–0:03 | exterior | slow push-in, constant speed | storm fog crawls, red window flickers once | ONE muffled LOW twang from inside |
| 2 | 0:03–0:08 | room, one door | LOCKED tripod | stillness → he strikes once → ONE door slams DOWN clean, dust rolls low, seal flutters down, long ring-out | LOW, heavy open string |
| 3 | 0:08–0:12 | room, walls+ceiling | LOCKED | plucks quicken; two doors answer in rhythm; head snap on the 2nd | MID, rising — each a different pitch |
| 4 | 0:12–0:15 | climax, all open | LOCKED, 1-frame jolt | final CHORD → every remaining door slams at once, paper storm, red flare | HIGHEST, hardest, slightly distorted |
| 5 | 0:15–0:18 | frontal mask | very slow micro zoom-in | DEAD SILENCE, smoke, eyes ignite red on a sub-thrum | none — silence IS the beat |
| 6 | 0:18–0:21 | gold title | static, smoke drifts | gold title + hanko seal, fade to black | last twang's decay + faint heartbeat |

Optional stingers: biwa-hands macro between 2–3; seal-peel right before the first slam;
a camera DIVE through an open trapdoor into black as the transition into the title card.

---

## 5. AUDIO — the one trick that is not obvious

**Higgsfield `generate_audio` is SPEECH-ONLY.** It cannot make SFX or instrument stems.

The way to get them: generate a **480p / fast / 12s VIDEO** prompted as an *"instrument
recording"* (18 cr), then strip the audio:

```bash
ffmpeg -y -i twang-video.mp4 -vn -acodec pcm_s16le -ar 48000 biwa-twangs-pack.wav
# auto-split the pack into individual plucks on silence:
ffmpeg -i biwa-twangs-pack.wav -af silencedetect=noise=-40dB:d=0.25 -f null -
```

Every clip's own audio is a **free** extraction: `ffmpeg -i clip-07.mp4 -vn clip-07.wav`.

`audio-stems/` already contains `biwa-twang-1-low` … `6-high` plus all 11 clip stems —
**reuse them; do not pay to regenerate.**

---

## 6. THE CUT

`TRAP-CASTLE-INTRO-v1.mp4` = 19.7s, ffmpeg concat, **CRF 18, 24fps, 1280×720**,
assembled with `trim / setpts / afade / concat`. Trims used:

```
01(0.3-2.5) → 09(1.8-4.6) → 02(0.4-2.6) → 07(0.2-2.6) → 03(0-2.0)
→ 08(0.6-2.4) → 11(1.0-3.6) → 05(0-3.6 with fade)
```

Re-cutting is FREE (ffmpeg only). Generate clips generously long, then trim.

Delivery encode used in the game (`assets/intro.mp4`): 1080p H.264 + AAC, **faststart**,
~8.5MB from a 72MB 4K master, plus a `intro-poster.jpg`.

---

## 7. QA — check every clip frame-by-frame before accepting it

- No debris/rocks/explosion flying UP (the #1 reject).
- Slams are INSTANT (2–3 frames), not eased.
- Mouth never moves.
- Identity intact: hat tiers, ofuda strips, gold horns, red back banners, biwa readable.
- Only two light sources: cold moon shaft + warm red from below.
- Last frame ≈ first frame composition.
- Camera speed constant; no handheld drift.
- Twang pitch differs from the neighbouring shots.
- Any baked text is spelled correctly and not clipped.

---

## 8. FIRST MESSAGE TO PASTE ON THE NEW LAPTOP

> I'm making a new cutscene for TRAP CASTLE with the same character and room as an existing
> one. Read `CUTSCENE-PLAYBOOK.md` in full before generating anything — it contains the
> verbatim identity lock, the room lock, the settings of record and 10 prompt laws that
> were each paid for in credits. I'm attaching `character.png`, `preview-03d-room-closed.png`,
> `reference style.jpg` and `TRAP-CASTLE-INTRO-v1.mp4` as the consistency references.
> Plan the new shot map first and show it to me BEFORE spending any credits. Generate
> stills first, one at a time, and let me approve each before you move to clips.

---

## 9. HARD-WON GOTCHAS, one line each

- Consistency comes from **attached reference images + the room paragraph**, not from
  longer prose. A prompt with no refs will drift no matter how detailed it is.
- Approve a **motion-language test clip first** (the original run's `clip-A3`), then batch
  the rest. Three takes were burned finding the right slam language.
- Generate stills → approve → clips. Never clips first.
- Keep rejected takes on disk for A/B; the reason for each reject is worth more than the file.
- 4K native is not viable. One `upscale_video` pass on the LOCKED cut is the route.
- Crop letterbox bars off a still and RE-UPLOAD it before using it as a video reference
  (that is what happened to the exterior plate).
- Budget shape from the original run: ~46 cr stills + ~375 cr clips + 18 cr audio ≈ 440 cr
  for a 20s film including rejects.
