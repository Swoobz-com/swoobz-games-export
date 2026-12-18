# Round 4d build log (maker self-check, not a verdict)

Maker: codotty, Jev d-20261120T052512-8a90e5. I edited only in CA `C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man/`.
Paths below are relative to `OUT/r4d/`. Old CA copies are in `before/`, the diff is in `delta.diff`, harnesses are in `tools/`, and raw output is in `data/` and `gate-logs/`.
CA md5 at start matched the brief: xlplay 6100a09f, boardxl.js 2f0a0170, xlsfx 40d1ba53, envworld e3e99431, boardxl.html cf3b6bfa, xlmobile 33d6eafb.

## Changes per finding (CA line numbers after the edit)

- **F2** `js/xlsfx.js`
  - `toggle()` (:77-81). Before: off called `ctx.suspend()`. After: off closes the context and drops every reference (`ctx = top = bus = out = noise = null; c.close()`). The next on runs `unlock()` inside its own gesture and builds a new context.
  - Unlock listeners (:96-102). Before: `X.unlock` on pointerup, mousedown, touchend and keydown (capture). After: a `gesture(e)` wrapper that skips the SOUND switch itself (key `n`/`N`, or any target inside `#sfxbtn`) and otherwise calls `X.unlock()`.
  - Result: a first gesture that turns sound off never builds a context. Any later off closes the context.
- **F5** `boardxl.html`
  - :233 (was :231) `#sfxbtn` now has `hidden` in the markup.
  - :73-74 new rule `#sfxbtn[hidden] { display: inline-block; visibility: hidden; }`. The box keeps its space, so nothing moves when the button shows. While hidden it gets no clicks or focus and is not in the accessibility tree.
  - The existing `sfxLoad` onload/onerror (`elSfx.hidden = !S`) is unchanged. The button shows only when the module has loaded.
  - No restyle and no entrance animation. emil-design-eng says a control used often, by key or tap, gets no animation. The other UI skills (taste-skill, ui-design, anti-ui-slop, apple-design, apple-hig, deslop) were applied as behaviour rules only: no dead control, no layout shift. I did not read them in full.
- **F4**
  - `js/xlplay.js:8052-8054` adds an export next to `cues`: `lanternDim: function () { return play.hunter && fx.dimLantern || 0; }`. It differs from the brief's example by the `play.hunter &&` guard. Why: a commit (PLAY) clears the warden before the next update refreshes `imp.d`, so `fx.dimLantern` alone stays stale for that one paint. In the restart run below, that paint had impD 1. The unguarded form would give factor 0.4 where the r4c envworld gives 1.
  - `js/envworld.js:1987` changes from `k = X && X.__imp && X.__play().hunter ? 1 - X.__imp()[1] * 0.6 : 1` to `k = X && X.lanternDim ? 1 - X.lanternDim() : 1`. envworld now has no `__imp`, no `__play` and no 0.6 copy: grep finds no 0.6 in the lantern-dim code. The only 0.6x hit in the file is the 0.62 breath MIX comment at :1926, which was there before.
- **F3** comments only, in `js/xlplay.js`:
  - :7747-7751, the block header: "cn: 8 of the 12 counters rise here in impAfterUpdate; commit, rope, power and dot rise inline where the logic does that thing (the round's 'commit' and 'rope-drop' events, the power and dot eats in consumeHere). Write-only: no logic reads cn."
  - :4892, the `impAfterUpdate()` call comment, gains "(4 cues rise inline, see cn)".
  - The raises at 4188, 4217, 4755 and 4790 were not moved. grep `\bcn\b` finds only writes, the `cueN` getter and the `cn[st] !== undefined` key test inside impAfterUpdate.
- **F6** comments only:
  - `js/xlsfx.js:94` `__ctx`: "test seam for the QA harnesses (r4 fakereal probe); the game never calls it".
  - `js/boardxl.js:1311` `__punchAlways`: "test seam for the QA harnesses (vrun 'punch', integrity probe); the game never calls it".

## Files, md5, bytes (`tools/mkdiff.sh`)

| file | old md5 → new md5 | bytes |
|---|---|---|
| boardxl.html | cf3b6bfa… → 259fc7d4e6b0503e1e1706982d1fe85a | 38,355 → 38,523 (+168) |
| js/xlsfx.js | 40d1ba53… → 6dcfebededf03afb45ce8868479acaca | 6,000 → 6,511 (+511) |
| js/xlplay.js | 6100a09f… → 07caeeb067238cb3fddce23dffc71532 | 557,233 → 557,783 (+550) |
| js/envworld.js | e3e99431… → c39f237799575176a8ce299643eda1c9 | 190,738 → 190,711 (−27) |
| js/boardxl.js | 2f0a0170… → c9406c710f2939601966baa5a54c8a62 | 92,372 → 92,483 (+111) |
| total | | +1,313 B |

- Money files are unchanged in CA: xlmath bfa9be3d, xlround 974f4c02, round b39ecb7b. xlmobile 33d6eafb is unchanged.
- BASE is untouched: e0cc77e2, 21fb8580, 33d6eafb, cd03c123, 112b9fc7 (`tools/final.sh`).
- Added lines with Math.random, Date.now, performance.now, setTimeout or setInterval: 0.
- Weight (`tools/weight.mjs`, CDP encodedDataLength, one cold load of `?env=new`, `data/weight.txt`):
  - new CA 10,431,128 B in 403 requests, 54,632 B under the 10,485,760 cap.
  - BASE 10,416,009 B in 402 requests. That matches the earlier maker figure, so the method agrees with r4c, not with the verifier's body-only count.

## Checks

1. **Logic hashes, CA-new vs BASE: PASS** (`tools/matrix.sh`, `tools/hashcmp.py`, `data/matrix_result.txt`)
   - Setup: 8 seeds (2, 8, 20, 23, 34, 40, 39, 11), dt 16.667. Server 5491 = new CA, 5492 = BASE.
   ```
   desktop  def  dt 16.667 newCA vs BASE: seeds 8 frames  24434 identical  24434 (EQUAL) same-round-lengths True
   desktop  env  dt 16.667 newCA vs BASE: seeds 8 frames  24434 identical  24434 (EQUAL) same-round-lengths True
   phone    def  dt 16.667 newCA vs BASE: seeds 8 frames  24442 identical  24442 (EQUAL) same-round-lengths True
   phone    env  dt 16.667 newCA vs BASE: seeds 8 frames  24442 identical  24442 (EQUAL) same-round-lengths True
   MUST-FAIL control newCA dt 16.7 vs newCA dt 16.667 (seeds 2,8,20): frames 8422 identical 0 DIFF (control works)
   ```
   - Page errors: one favicon 404 per run, in both builds. Non-local requests: none.
2. **Gates: PASS, with the known red** (`tools/gates.sh`, `gate-logs/SUMMARY.txt`)
   - Gate root: r4c/gate, page refreshed to 259fc7d4. Served xlplay is 07caeeb0.
   ```
   gt      6/6  GREEN  ·  TESTED BUILD: ...scratch-r4a\swoobah-man\js\xlplay.js  md5 07caeeb067238cb3fddce23dffc71532
   hv-def  VERDICT  5 of 5 passed · GREEN
   hv-env  VERDICT  5 of 5 passed · GREEN
   lb      5 assertions · 0 failed · GREEN
   ws      FAIL W1, W2, W4 · 5 assertions · 3 failed · RED · 1 INFO line (owner ruling pending, as in r4c)
   xp-core.1/2/3   54 passed · 0 failed (37.6 s, 42.6 s, 38.7 s)
   ```
   - No gate was edited. `_qa-player-art` was not run.
3. **F2: PASS** (`tools/probe_sfx.mjs f2`, `data/probe_f2_5491.json`)
   - Setup: real puppeteer input; localStorage cleared per case; AudioContext constructor counted.
   - A, first gesture = click on SOUND, sound on to off: made 0, then click on gives made 1 `running`, then PLAY plays `playStart`. Both pages.
   - B, first gesture = key N: made 0 after off; N again gives 1 `running` and `playStart`. Both pages.
   - C, first gesture elsewhere with sound on: made 1 `running`, PLAY plays `playStart`. Both pages.
   - D, stored off: a gesture elsewhere gives made 0; on gives `running`; off again gives state `closed`. Both pages.
   - E, phone 390x844 env, tap on SOUND: made 0; tap on gives `running`.
   - Control on old CA (`data/probe_f2_5492.json`): A, B and E give made 1 `suspended` after off. The probe catches the old fault.
4. **F5: PASS** (`tools/probe_sfx.mjs f5|block`, `data/probe_f5_5491.json`, `data/probe_block_5492.json`)
   - At DOMContentLoaded (my stand-in for first paint): `hidden` true, visibility `hidden`, in all 4 cells (390x844 and 1280x720, both pages).
   - After the module loads: visibility `visible`, 70.6x27.5 px on desktop and 65.5x44 px on the phone.
   - Layout: 17 HUD boxes compared with the button shown vs hidden vs shown again. Moved: 0 in all 4 cells.
   - Control on old CA (`data/probe_f5_5492.json`): visible at first paint, and on desktop `.bet .legend` moved from x 356.11 to 277.52 when hidden.
   - With `js/xlsfx.js` answering 404: after 3 s and a click the button is still hidden, visibility `hidden`, made 0. The only console errors are the 404 on `js/xlsfx.js` and the favicon 404.
5. **F4: PASS** (`tools/probe_f4.mjs`, `tools/f4cmp.py`, `data/f4cmp.txt`, `data/f4cmp_control.txt`)
   - Setup: env page, desktop and phone (phone forces a paint per frame). Runs: fake A, real A, fake B, real B (160 frames each) and real A with PLAY 5 frames after the catch (88 frames).
   - The lantern factor matches between the r4c formula on old CA and the same formula on new CA in 160/160 frames per run (88/88 for the restart run).
   - Inside new CA, the r4c formula equals `1 - lanternDim()` in 160/160 frames per run (88/88).
   - Drawn lantern alphas: 21 per frame, 3,360 per run. Normalised per lantern by the run's frame 0, the max difference old vs new is 2.22e-16, and no frame is above 1e-12. The normalising is needed because each page load has its own breath phase, which my frozen paint clock does not cover.
   - Same-build control (new vs new2): same numbers.
   - Discrimination: fake vs real differ first at frame 38 (reveal 37) and 62 (reveal 61), in factor and in drawn alpha. Nothing differs earlier. The comparator on old real A vs new fake A also shows its first difference at 38.
   - Restart: "frame before PLAY st=caught impD=1 k=0.4; paint after commit, before update: st="" impD=1 kOld=1 kNew=1".
6. **Console clean through a full round: PASS for the pages, one phone cell without a round end** (`tools/probe_console.mjs`, `data/console_*.json`)
   - Setup: real rAF, sound on, then click, N, N, PLAY and a walk.
   - Default page, desktop: caught, settled after 44 s.
   - Default page, phone: caught, settled after 25 s.
   - Env page, desktop: CASHED OUT, settled after 26 s.
   - Every run: consoleTotal 2, both `favicon.ico` 404s. No pageerror, no warning, no other error.
   - Env page, phone: no round ending in 303 s (walk only, phase `game`). It was console-clean as well.
   - Earlier attempts that ended a round with a forced Buster are not counted.

## Open or unsure

- The F5 "first paint" state is read at DOMContentLoaded, not from a captured paint.
- When `js/xlsfx.js` fails, the button keeps an invisible 70 px slot in the bet row. That is the price of no layout shift; the owner may prefer otherwise.
- Off now closes the context, so turning sound on again rebuilds it (about 37-52 ms constructor in r4c T5) inside that gesture. Before, it resumed a suspended one.
- The default page (`boardxl.js:1252`) still reads `fx.dimLantern` with no warden guard. On the one paint between PLAY and the next update it can show the stale dim. This predates r4d, was not in scope and was not changed.
- The env phone round end and frame times were not measured (shared PC, no frame-time numbers published). Nobody listened to the sound.
- A pageerror in my first F2 run came from my own harness, a DOMContentLoaded listener in a frame without `#sfxbtn`. I fixed the probe and it did not recur.

## Servers

- Mine: 5491 (PID 43696, new CA) and 5492 (PIDs 30832 BASE, 42452 old CA, 28816 404 mode, 47868 BASE).
- All were killed by PID after a command-line check. Only 5470 (PID 29232, not mine) is still listening.
