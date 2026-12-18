
### F4 PASS (data/f4.json, data/f4b.json, logs/f4.log, logs/f4b.log, tools/f4.mjs, f4b.mjs, p3.js)
Virtual clock (vc.js), seeded round (seed 19), real PLAY click as the first gesture, every oscillator/buffer-source `start()` logged with the frame and the context state, every `S.play*` logged. Frame = 16.667 ms virtual. Variants: new (CA), old (before-files), m1 (CA with `live()` cut to `ctx.state === 'running'`, grace removed), m2 (CA with `live()` = true, gate removed); m1 and m2 are served by request interception, nothing on disk changed.

**S1, the context suspended from the test (real `ctx.suspend()` awaited, page visible) while cues rise, then `ctx.resume()`:**
```
new def d1280: first gesture plays [playStart,playDot,playDot] made 1 running | suspended 120 frames, cue rises 15, plays 0, voice starts logged while suspended 0
               resume frame plays 0 starts 0, next frame 0 | after resume rises 11 plays 11, per-frame mismatch 0, max plays in one frame 1
new env d1280, new env p390: identical numbers
old def d1280: suspended rises 15, plays 15, voice starts while suspended 17 (they sound at resume); max plays in one frame 2   <- control fails
old env d1280, old env p390: same (15 / 17)
```
So with the new files nothing is started or scheduled while suspended, after resume only cues that rise from then on play (11 rises, 11 plays, same frame), no burst (0 voices in the resume frame, 0 in the next).

**S2, the grace band** (state model p3.js: the page READS `suspended` until 600 ms after the resume request, the real context keeps running so voices are countable; pinned `suspended` and no gesture first, then one real key press `x`). Rises are listed as `k:plays` with k = frames after the gesture (x 16.667 ms):
```
new def d1280  no-gesture rises 3 plays 0 | 2:1 10:1 19:0 27:0 35:0 44:1 52:1 60:1 69:1 77:1  bad 0
old def d1280  no-gesture plays 4          | 2:1 10:1 19:1! 27:1! 35:1! 44:1 ...          bad 3 (cues later than 250 ms on a suspended context play)
m1  def d1280  no-gesture plays 0          | 2:0! 10:0! 19:0 27:0 35:0 44:1 ...           bad 2 (a cue within 250 ms is dropped)
m2  def d1280  no-gesture plays 4          | 19:1! 27:1! 35:1!                            bad 3
new env p390: same table as new def; old and m1 env p390: same failures
```
Boundary sweep (gesture later by 4, 5, 8, 9 frames, new, def d1280, data/f4b.json): `k=14` (233.3 ms) plays, `k=15` (250.005 ms) does not, `k=35` (583 ms, still reads suspended) does not, `k=36` (600 ms, reads running) plays; zero bad in all four, and m1 fails the same rows that are within 250 ms (6:0!, 5:0! 14:0!, 2:0! 11:0!). Rule as implemented: `live()` is true while the context runs or within WAKE_MS (250 ms) of a creation, `resume()` request or visibility resume (js/xlsfx.js:34-37).

**S3, the first gesture is the PLAY click** and the context reads `suspended` for 100 ms after creation (model D = 100): new, def d1280 and env p390: first plays `[frame 30 playStart, 38 playDot, 46 playDot, 54 playDot]`, 3 voices started at frame 30 while the state read `suspended`. m1 (grace removed): first play is `playDot` at frame 38, `playStart` lost -> the check fails on the mutation. (old and m2 also play it; they have no gate, so they are not the control for this line.)
With the context running at creation (S1, the usual headless case) `playStart` is the first play in all variants.

Limits: the "suspended" state in S2 and S3 is a model of what the page reads (headless Chrome never leaves a context suspended after a gesture), S1 is a real suspend. The 250 ms grace is a boundary I verified in virtual time; on a real device where resume takes longer than 250 ms the first cues drop by design (INFO 3). Nobody can hear the output.
