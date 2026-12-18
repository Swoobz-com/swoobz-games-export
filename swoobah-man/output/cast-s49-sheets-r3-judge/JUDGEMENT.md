# S49 r3 NEW ACTIONS: independent motion judgement (aliveness-director, claude-opus-5-5, 2026-09-27)

**Verdict: NEEDS A NARROW ROUND.** Cyan's strike and spook are ready. The thief's break A and walking hit are ready. Two thief gestures read as something other than what the spec says (break B, the standing hit), and one transition pops in plain sight (release during a walking hit). None of this needs new art. The fixes are key edits plus one engine decision.

Scope and method:
- I did not write the spec or build the rig. This is a read, run and report pass only.
- I extracted every frame of the 16 `proof/*-1x.mp4` clips (60 fps, true game px) into %TEMP%, enlarged them NEAREST only, and deleted them afterwards.
- Measurements are per-frame pixel diffs (max-channel > 24), a hood-top and visor-glow tracker, and cyan silhouette bounds.
- The two known maker fails (the front raised-arm root rim and the arm-root gap in hit f3-f10) are being fixed in parallel. I did not count them again.
- QUIET-BOX-CONFIRMED.txt was absent at the start and at write time.
- The perf gate is UNVERIFIED: this is a baked proof, not the running game. I claim no rubric total.

Evidence (all 1x pixels, enlarged):
- `sheet1-thief-breaks-1x.png`: front A, front B (x4 and x8), side A/B.
- `sheet2-hit-strike-1x.png`: PR-2 composed vs thief-only, shake-off, the PR-3b walking-exit visor, the I-18 release.
- `sheet3-spook-caught-1x.png`: side spook (tracked on cyan), front spook pop, PR-5 caught composed.

## Per action

| action | verdict | evidence |
|---|---|---|
| idle-break A | **MET** | Front: peek right k81-96, the head crosses the centre k102-105, peek left with a squint k108-126, catch k129, idle k141. That is "anyone watching?" at 1x. Entry and exit are idle-identical. A second A is 0 px different from the first (from its 7th frame on), so it is identical every time. Side A is only a hood tilt and back A is nearly invisible. Both stay in character, so this is acceptable. |
| idle-break B | **PARTLY** | The hiding reads: the visor sinks 3 px and dims about 45 % (k172-199), one squint (k187-190), the hood top drops 2 px and springs back 3 px (k201-210). But at the front the mitt stops **beside** the hood at shoulder height (k163-199, x8 sheet). It never reaches the brim, so at 1x it reads as a raised hand or wave, not a tug. B-3 was not measured. Side B reads well: the stub reaches across the visor (k396-436). |
| hit, standing | **PARTLY** | The flinch reads under the striker: both stubs stick out on each side of cyan k19-27 (H-4), then the slit visor and the duck, then a visible shake-off and side-eye k45-85, and a clean exit. Never smug. But H1 puts the arms flung OUT at shoulder height with the palms up (face card H1). That is not "both hands fly to the hood", and it is close to a hands-up or shrug shape (H-5 celebrate IoU 0.831 against a 0.85 limit). It is also **dead still for 300 ms** (k27-k44: 0 px change), and that stretch is exactly the part that shows once cyan leaves. |
| hit, walking | **MET** (minor note) | The step never stops (PR-3a/3b). The slit visor and a head toss ride every stride. At the exit (k85) the visor jumps from a dim slit to full bright eyes in one frame. The spec allows this, and it reads as "eyes open, over it", but it is the one visible snap in the walk. |
| cyan strike | **MET** | Gather with the eyes up k17-18 (h 37, w 44), leap k19-20 (hem +5 px), "o" while the hem comes back down onto the thief k21-26 (the wedge, subtle), hop-off with the calm smile k27-36. That is "tag!", not a gloat, and there is no grin. The float hand-off is within 1 px (S-3 0.82). |
| cyan spook | **MET** (front); side pop hidden | Front: smile, then "o" + stretch k39-44, then a grin with teeth from k45, pupils up, bounce, and it lands into the float with no pop. That reads as delight. The mouth changes three times, each one swap, so no talking. Side (PR-4a-side): the pop k33-45 happens **behind the thief**, because the engine draws the player over idle ghosts. Only the grin and bounce show, from k48. |
| caught | **PARTLY, KEEP** | Through the warden you see the hands-up freeze for about 50 ms (k18-20), then only the slit visor k27-30 and one mitt beside the warden's head, k27-89 (about 3-4 px at 1x). It is thin, but without the clip the thief's idle **smile** would peek out in the same gap during a bust. |

Occlusion (striker over thief): handled. The reaction reads through what sticks out, and the shake-off carries the visible beat. The white flash is hidden, as the spec predicted.
Flicker and talking: none. Each record has one visor dip (thief) or single mouth swaps (cyan).
RG-C5: repeated breaks are pixel-identical. The selector is structural (maker gate X13).
Regression vs r3c: none. `build/identity.json` PASS: every r2 pose is byte-identical except the declared D4 cell (hood x -1.0 to -0.8, invisible at 1x). Idle, walk and float in the lanes look unchanged.

## Decisions asked
- **caught: KEEP**, provided the parallel root-rim paint also clears its 3 X3 cells (n2/n4/n7). If the memory budget refuses it (it is first in the spec's cut order), fall back to holding a slit-visor idle cell rather than the smiling idle.
- **D1 (spook suppressed during the thief's hit): KEEP.** In PR-4b the LIVE lane grins next to a thief that was just hit, which reads as laughing at a loss (RG-C1). V5 shows the plain float there, with nothing lost.

## Ranked backlog (narrow round, $0, no new art)
1. **animotty then rigotty: standing hit f5-f10.** Use the dead 300 ms hold to carry the mitts from ±20 px onto the hood sides (about r ±115 to ±140, clutching at eye height). Keep f0-f4 as they are, because the out-flung stubs are what reads under the striker. At 1x: when cyan hops off, the thief is seen clutching its hood ("ow, hey!") instead of a hands-up shrug, and the hold is no longer frozen. Re-check H-5 (the IoU should drop) and H-12 under the same root-rim paint.
2. **animotty then rigotty: front break B, B2 f7-f22.** Move the stub-L tip up and in so it sits on the brim above the visor and overlaps the hood outline by at least 1 px (measure B-3). The hood's 2 px drop then reads as pulled by the hand. At 1x: a tug down over the eyes, not a wave.
3. **codotty + animotty: I-18 release during a walking hit.** The side-profile thief snaps to the front arms-out view in one frame, with the striker already gone (k40). Pick one: (a) on release, play the ordinary stop in the travel view and carry the hit only as the slit visor until 1250 ms; or (b) add side `hit` cells (+30). At 1x: no view pop when the player lets go.
4. **animotty: walking exit visor (low).** Raise the `move_hit` visor from h 0.35 to about 0.55 on the front, or split the reopen over 2 wf, so the k85 open is a blink rather than a flash. At 1x: a softer exit. Optional.

## Only in the running game
- Perf gate G1 at 60 fps with both rigs plus the new 16.1 + 9.0 MiB, under a strike and a spook, not just at idle: UNVERIFIED.
- How often the side spook sits behind the thief in real Manhattan-1 passes, and whether that hides the delight too often. This is a draw-order law, not art.
- Real-DPR filtering of the 1-2 px slit visor and the teeth strip, and reduced motion (breaks and spook off, hit and strike kept).

Jev (jev-1.13.0, one call on MY observations, so it echoes me; `jev-request.json` / `jev-answer.json`): verdict NEEDS_A_NARROW_ROUND 0.87 (READY 0.00, NEEDS_REWORK 0.13), confidence 0.80; judgement_needed (noul) 0.62.
