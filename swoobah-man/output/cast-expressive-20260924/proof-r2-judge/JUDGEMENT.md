# PROOF ROUND 2: independent motion judgement (animotty, claude-opus-5-5, 2026-09-24)

**Verdict: NEEDS A ROUND, but a narrow one.** P2 (cyan) and P3 (stop, celebrate) are met, and the look-ahead in P1 is met.
The side walk alone still falls short of what the user asked for. It now leans into travel, but the two elements that
should carry it at 45 px, the trailing hood tip and the arm swing, do not show at game size. Both trace back to my own v3
spec (§6). Everything else can go to polish and engine integration.

Method: ffmpeg frames from `thief-main`/`cyan-main` 1× and 3× and `I-8-1x`, cropped on the timeline root per lane
(V1 | R2 | LIVE); strips I-8/9/15/16 read. Motion energy = changed pixels per frame in a root-tracked 1× box. Sheets here:
`sheet1-thief-side-walk-1x-cycle.png` (1× px ×3), `sheet2-thief-lookahead-celebrate-3x.png`, `sheet3-cyan-mouths-1x-3x.png`
(its LIVE row is offset: different anchor). Scratch frames deleted. Jev was asked AFTER my judgement, on my observations,
so it echoes me: NEEDS_A_ROUND 0.98 (conf 0.97), side travel reads 0.67, side head PROFILE_KEEP 0.76 (conf 0.52).

## 1. P1: thief side walk at 1×
- **Intent: partly.** It is no longer a sliding block. At 1× the hood top tips forward and the rear hem flares back, so
  he reads as leaning into travel (sheet1, R2 vs V1). Whole-body motion is up 4× (0.288 vs 0.070).
  - But the silhouette is still a closed bell and all the motion happens inside it. The live sheet still reads faster,
    because of one thing: its nightcap tail sticks out behind the head.
- **Head, torso and cloak together: yes.** They tilt as one mass with the right lags. Nothing fights anything else.
  - The stub "arm" swings, but it never leaves the cloak outline. At 1× it reads as a bump sliding over the cloak, not an
    arm swing. That misses the user's "clearly visible arm swing".
- **Even steps: yes, no limp.** Half-cycle energy 1.05 / 1.06, the top bobs within 1 px in both halves, and W1 ≠ W3
  (1.41 px) without a big/small step. The symmetric-lift fix (D4) was the right call.
- **Look-ahead: yes, visible and direct.** It is the best new thing in P1:
  - On the want frame (k142) the profile swaps to the 3/4 hood with one cyan eye toward the camera. At 1× that is an
    unmistakable head turn, held 150 ms, and then the front face lands on the turn cell (sheet2, top rows).
  - I-15: the front head turns L, re-aims R, or cancels on the input frame. The body is identical with the look-ahead off.
  - Nothing waits for it.
- **Does 6.1° instead of 9° matter? No.** At 45 px, 3° more lean is about 2 px at the hood top. It would also lift the rear
  hem further. Do not chase it.
- **Does the invisible hood tip matter? Yes.** A trailing mass that breaks the outline is what reads as speed at this
  size. A 0.9 px flick of a tip that stays inside the outline does nothing.
- **Smallest change with the biggest effect:** a larger hood-tip plate, held swept back at about −20°, sticking 3-4 px
  behind the hood at 1×. The flick amplitude can stay as it is. It is one art piece plus one key offset, with no timing
  change and no risk to the steps.

## 2. P2: cyan expression
- **Smile, grin and "o" at 1×: yes.**
  - Smile and "o" are clearly different at 1× (sheet3).
  - The taunt grin (k251-321) reads clearly bigger and gleeful.
  - The perk grin (k30-47) is only a little bigger than the smile at 1×, so the enthusiasm peak is weaker than in the
    taunt.
- **Stop: yes, alert and playful.** Round eyes and a held smile. The v1 heavy-lid "grumpy" read is gone. The taunt opens on
  the grin, not a sneer.
- **Flicker or talking: none.** 5 mouth changes in 6.9 s, shortest hold 100 ms. The one fast run (perk: smile → o 100 ms →
  grin 300 ms → smile) reads as a single gasp-then-grin beat, not speech. Keep it to that single place.

## 3. P3: stop settle and celebrate
- **Stop: it lands.** The body brakes on the release frame. Cloak and hood then follow through in a decaying settle:
  - front: 254 → 472 → 374 → 422 → 288 → 146 px changed, rest at +23 frames (383 ms);
  - side (I-8): the lean releases, the cloak overshoots once (323 px at +13 f), and it lands at about +23 f;
  - v1 went dead after about 250 ms with half the motion.
  - The stable rest is idle f0, with no pop into idle.
- **Celebrate: yes on all three counts.** Frame 0 is a squash-and-squint take (720 px changed on the event frame; v1: 0
  for 3 frames). The spin passes side → back (about 83 ms) → side. The one-sided smirk then holds from about k305 to k349,
  the longest beat in the clip. From a walk (I-9, I-16) it starts in the front view. Best "I got away with it" read yet.

## 4. v1 backlog
| # | Status | Note |
|---|---|---|
| 1 | Partly | The lean and the near/far asymmetry landed with no limp. The hood-tip trail is sub-pixel and the arm stays inside the outline (R2 items 1-2). |
| 2 | Partly | The 3/4 eye (3.0 px) shows only during the look-ahead. The profile face is still a 2 px sliver (R2 item 3). |
| 3 | Closed | Take on frame 0, back view 83 ms, grin held about 0.7-0.9 s, starts in the front view from a walk. |
| 4 | Closed | The want is a visible 3/4 head turn and control stays direct. |
| 5 | Closed | Held smile, grin and "o" with no chatter. The perk grin is a bit small (R2 item 4). |
| 6 | Closed | The stop is wide-eyed plus a smile, and the taunt opens on a grin. |
| 7 | Closed | A decaying cloak/hood settle into a stable rest, front and side. |
| 8 | Partly | 556 ms and (c) are adopted. The front idle's sly beat was not in round 2, and the user did not ask for it. |

## 5. Backlog for round 3 (side walk + one cyan tweak; the rest goes to polish)
| # | Item | Owner | Visible effect at 1× |
|---|---|---|---|
| 1 | **The hood tip becomes a trailing mass.** Use a larger tip plate that does not gap up to +10°, key it held swept back at about −20° so it sticks 3-4 px behind the hood at 1×, and keep the 2×/cycle flick on top. Spec it in px of silhouette, not degrees. | plateotty plate → animotty key offset → rigotty | The side silhouette reads as speed, as the live nightcap tail does |
| 2 | **The arm swing breaks the outline.** At W1 the near stub's tip clears the cloak's front edge by ≥ 2 px. At W3 it shows behind the rear edge or is hidden by the cloak. Use a longer stub plate if the keys cannot reach. | animotty spec → rigotty (plateotty if a plate is needed) | A visible arm pump each step, and the alternation shows |
| 3 | **Readable profile eye.** Open the side visor so the eye is ≥ 3 px at 1× while it still faces the direction of travel. | plateotty | A face and a heading on half of all travel, without weakening the 3/4 look-ahead |
| 4 | **Perk grin at taunt size.** Use the 1.06 scale (or the taunt grin plate) for the 300 ms perk grin. | rigotty | The enthusiasm peak reads at 1× |
| 5 | **Integration gates** (after round 3): engine deltas 7-9 in the running game, 60 fps with both rigs on mobile portrait, and reduced-motion. A baked proof cannot show these. | codotty → animotty re-review running | Control and performance are confirmed live |

Not items: the 6.1° lean and the rear hem at 2.8-4.25 px. At 1× the lifted rear hem reads as cloak trail, not as a float.

## 6. Where my v3 spec fell short
- **I specified the trailing hood tip in degrees (−24/−14) on a plate too small to read.** 0.9 px peak-to-peak was
  predictable. Trailing masses must be specced as silhouette px at 1×.
- **I keyed the stub ±28° without checking that it stays inside the cloak outline.** The angle was large, but the read was
  nil.
- **My 9° axis conflicted with my own ground diagnostic.** The +12° near-cloak throw lifts the rear hem. Rigotty resolved
  it correctly by not chasing it (D2).
- **I gave the perk grin the same size as the taunt's start (1.00).** At 1× only the taunt's 1.06 reads as a grin.

## 7. User question (v3 §7): recommend KEEP THE PROFILE outside the look-ahead
- **Contrast.** The look-ahead is the most readable event in P1 because it changes profile → 3/4. With the 3/4 head on all
  the time, side → D becomes 3/4 → front (still visible), but side → U gets no face change at all.
- **Intent.** A face cheated toward the camera during travel reads as looking at the player, not where he is going. That
  works against P1's "direction".
- **Art risk.** It would expose `hood-34-left`'s mirrored face light on half of all travel. **The face gap is better closed by backlog item 3,** a readable eye in the profile. Jev leans the same way (0.76, low
  confidence 0.52). This reverses the option my own spec floated.

Scope: the object judged is the baked proof, not a running build. So there is no 60 fps, reduced-motion or
aliveness-director read yet; that is backlog item 5. No-talking: the rig mouths are held shapes (§2). RG-C5: the
celebrate is one clip, identical every time.
