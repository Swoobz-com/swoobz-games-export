# CHARACTER VIDEO HANDOFF — Trap Commander intro cinematic (inputvideo/)

Session 2026-07-22 (night). Tim + Claude built the FULL hyperrealistic intro cinematic
pipeline for TRAP CASTLE's first commander: locked stills → 11 audio-embedded clips →
a 19.7s assembled rough cut → a biwa sample kit. Read this before touching anything
in this folder. Companion doc: `CINEMATIC-PLAN.md` (shot map, guardrails, audio spec,
per-version production states — read it SECOND).

## 1. What this is
An intro cinematic for the TRAP CASTLE reskin of maze-runner (see ../HANDOFF.md +
../RESKIN-PLAN.md for the game). Style: hyperrealistic dark game-trailer (For Honor /
KCD teaser register) — deliberately DIVERGES from the game's MK-2.5D character art
style; identity (armor/mask/hat/biwa) stays locked to Tim's supplied character.
The film's concept ("The Last Note"): the Trap Commander plays his biwa; every twang
opens a trap door; the plucks accelerate until ALL doors slam open; eyes ignite; title.

## 2. Inputs Tim supplied (this folder)
- `character.png` / `character1.png` / `character2.png` — MASTER identity (green-screen
  MK-2.5D renders: ivory/vermillion oni-mask samurai mecha with Satsuma biwa; char2 =
  one-knee kneel).
- `reference style.jpg` / `reference style1.jpg` — hyperreal dark-trailer look refs.
- `Recording 2026-07-22 004143r.mp4` — 9s pacing reference (KCD-style: TWO shots only,
  constant slow dolly, near-motionless subject, one hard cut, held blood-red text).
- `character creation markdown.xlsx` — actually a TEXT file: the original character
  generation prompt (identity lock wording lives here — reuse for any new stills).

## 3. Locked still set (all 2K 16:9, nano_banana_pro, room-consistent)
preview-01b biwa hands macro · preview-02c mask look-up (right-facing, kanji correct)
· preview-03d room ALL CLOSED · preview-04b castle exterior (letterbox bars CROPPED;
uploaded as media 20b5f652…) · preview-05e climax ALL OPEN · preview-06b GOLD title
(Tim rejected blood-drip lettering) · preview-07b seal-peel macro · preview-08 frontal
mask ending · preview-09c room-of-traps (walls+ceiling doors) · preview-09d one door.
THE ROOM: one chamber — dark timber hatch-grid floor/walls/ceiling, every panel with
an ofuda paper seal, round lattice moon-window on the back wall, cold moon shaft +
warm red from below ONLY. Character pose: CROSS-LEGGED (Tim accepted after model
refused frontal seiza 3x; it's consistent everywhere visible). Key reference job ids:
room=cf997783 · kneel char media=ab5d540f · standing char media=c5af227d ·
style media=fd3b3c74 · 03d=1e137a90 · 05e=4b33150d · 08=5631c7e0 · 06b=997649a3 ·
09d=33e23f74 · 01b=20d532de · 02c=1dc415ee · 07b=4eb0a99b.

## 4. Clip library (11 shots, seedance_2_0 std 720p 16:9, ALL with native audio)
clip-01 exterior push (4s) · clip-02 first twangs = A4 instant slams (8s) · clip-03
climax all doors (5s) · clip-04 mask frontal eyes ignite (5s) · clip-05 title card (4s)
· clip-06 seal-peel insert (4s) · clip-07 accelerando 3 twangs → floor/wall/ceiling
doors (5s) · clip-08 mask look-up flare (5s) · clip-09 room-wide NO-twang head-rise
eyes dark→red (5s) · clip-10 hands macro single twang (4s) · clip-11 seal tears →
camera DIVES through trapdoor to black (5s; Tim's designed transition into title).
Old takes kept for A/B: clip-A (too slow) / clip-A2 (REJECTED: explosion debris) /
clip-A3 (clean but slow slams) / clip-A4 (approved language, = clip-02).

## 5. THE CUT
`TRAP-CASTLE-INTRO-v1.mp4` — 19.7s, ffmpeg concat (CRF18, 24fps, 1280x720):
01(0.3-2.5) → 09(1.8-4.6) → 02(0.4-2.6) → 07(0.2-2.6) → 03(0-2.0) → 08(0.6-2.4) →
11(1.0-3.6) → 05(0-3.6 w/ fade). Awaiting Tim's review notes. The assembly command
pattern (trim/setpts/afade/concat) is reproducible — re-run with new trims on request.

## 6. Audio kit (`audio-stems/`)
- `biwa-twangs-pack.wav` + `biwa-twang-1-low…6-high.wav` — 6 isolated rising-pitch
  plucks, generated as a 480p/fast/12s "instrument recording" VIDEO (18 cr) and
  stripped (+auto-split on silencedetect). Higgsfield's generate_audio is SPEECH-ONLY
  — video-with-audio + `-vn` strip is THE way to get SFX/music stems.
- `clip-01…11.wav` — every clip's full audio stem (48kHz), free ffmpeg extraction.

## 7. Prompt laws that made it work (bake into every future clip)
- INSTANT slams: describe in FRAME language ("closed to fully-open in 2-3 frames, like
  a mousetrap / gallows floor, no visible swing arc") — else Seedance eases the motion.
- CLEAN physics ALWAYS: doors drop DOWNWARD, "NOTHING flies up: no rocks, no debris,
  no explosion" (Tim rejected eruptions twice; also the game's no-bombs law).
- Camera: locked tripod OR one constant-velocity dolly; impact jolt ≤2 frames.
- Twangs must DIFFER in pitch (low → rising → chord); silence is structural.
- "last frame matches first frame" = edit safety; declined_preset_id
  24bae836-2c4a-48e0-89b6-49fcc0b21612 kills the recurring "IN THE DARK" preset nag.
- False "nsfw" flags happen on percussive wording (whips/aggressive) — sanitize and
  retry once, never re-roll verbatim.

## 8. Credits ledger (plan ultra; started ~778)
Stills ≈ 46 (incl. 6 wasted on a no-refs batch — ALWAYS attach medias) · clips ≈ 375
(incl. rejected takes + 1 nsfw-flagged bill) · twang pack 18. Balance at handoff:
~339. 4K pricing checked: seedance 4K re-render = 176cr/8s clip (NOT viable);
1080p = 72cr/8s; upscale_video (bytedance/topaz) has NO cost preflight but is the
recommended single-pass route on the FINAL edit only.

## 9. Open items (in order)
1. Tim reviews TRAP-CASTLE-INTRO-v1.mp4 (pacing/trims) + listens to the twang pack
   (pitch rise unverifiable from waveforms).
2. Re-cut to notes (free, ffmpeg).
3. ONE 4K upscale pass on the locked cut (or 110cr native-4K re-render of a single
   hero shot, e.g. the mask ignite).
4. Optional unmade material: text interstitials ("EVERY FLOOR LIES" beats like the
   recording's YOU card), falling-POV inside the shaft, exterior at other times.
5. Wire the cinematic into the game's intro flow (js/intro.js, mr_seen_intro3 flag
   family) — NOT started; that's a game-session task, read ../HANDOFF.md first.
