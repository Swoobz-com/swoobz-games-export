# BUILD-LOG round 4g (Jev d-20261120T105906-29a845)

## Change (CA `boardxl.html`, full diff in `delta.diff`)
- `:585` before `function sfxFlip() { if (S) {` -> after `function sfxFlip(e) { if (!e || !e.isTrusted) return; if (S) {`
- `:651` before `if (k === 'n') sfxFlip();` -> after `if (k === 'n' && !e.repeat) sfxFlip(e);`
- `:594` `elSfx.addEventListener('click', sfxFlip);` unchanged: the listener already passes the click event as `e`.
- `js/xlsfx.js` not touched.
- Before-copy `before/boardxl.html` md5 071e13a03462abf31d15da6c0e5fec60 (= brief section 1). It was rebuilt by reverse-substituting the two lines from the edited file, because the first copy command ran after the edit; its md5 matching 071e13a0 proves it is byte-exact.

## Checks (probes copied to r4g/tools, output in r4g/data and r4g/logs)
1. f5b (`logs/f5b.log`) PASS. New, all 4 cells: made 0 at every step, `on` unchanged, e.g.
   `new_def_storedOff {"start":{"made":0,"on":false},"n1":{"made":0,"on":false},"n2":{"made":0,"on":false},"c1":{"made":0,"on":false},"c2":{"made":0,"on":false},"isTrusted":false}`.
   Control `/old/` still fails: `old_def_storedOn ... "n2":{"made":1,"state":"running","on":true} ... "c2":{"made":2,...}`.
2. f5 (`logs/f5.log`) PASS. `new_def`/`new_env`: `"afterScripted":0,"afterRealKey":[1,"running"],"realMouse":[0,1,"running"],"realTouch":[0,1,"running"]`. Controls old and m3 `afterScripted":1`.
3. f3 (`logs/f3.log`) PASS. 4/4 new cells (def/env x d1280/p390): `"toggles":true,"noRound":true,"balSame":true,"enter":true,"n":true`.
4. d1abc c rows (`logs/d1abc_sum.log`) PASS, all 5 (click def/env, keyN def/env, tap phone env): `off[made 0 ...] on[made 1 st ["running"] ...] play[made 1 ... plays ["playStart","playDot"] ...] errs 0 pe 0`.
5. G2 new probe `tools/g2.mjs` (`logs/g2.log`) PASS. Real CDP `keydown n` x3 (events `[[true,false],[true,true],[true,true]]`), then keyup. New: on/aria/stored `[true,"true",null] -> [false,"false","0"]` and stays there for both repeats. Control old flips on every repeat: `[false,"false","0"] -> [true,"true","1",made 1] -> [false,"false","0"]`. (The script's `toggledOnce` flag is wrong for old, because three toggles land on the same end state; read the rows.) Same probe, scripted N plus 2x scripted click, new: on, aria and stored pref unchanged, made 0 (`scriptedUnchanged:true`); old: `false`.
6. md5 of the 8 other files PASS: xlsfx b29c973e, xlplay e29286d1, boardxl.js 6be08aa2, envworld c39f2377, xlmobile 33d6eafb, xlmath bfa9be3d, xlround 974f4c02, round b39ecb7b.

## New boardxl.html
md5 a825fb62c22fb0c30d80b5b5555811f8, 39492 bytes (was 39445).
