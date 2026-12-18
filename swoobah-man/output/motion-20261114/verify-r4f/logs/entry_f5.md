
### F5 PASS as specified (data/f5.json, logs/f5.log, tools/f5.mjs) + a MAJOR found next to it (data/f5b.json, logs/f5b.log, tools/f5b.mjs)
Real clock, 1280x720, both pages. Scripted batch from page script, all `isTrusted=false` (printed): keydown on window ('x'), keydown on body (Enter), pointerup on body, mousedown on body, touchend on body, pointerup on #go. AudioContext constructions counted with the Proxy from p2.js.
```
new_def  scripted made 0 | real key x -> made 1 running | real mouse click -> 0 -> 1 running | real touch tap (phone) -> 0 -> 1 running
new_env  same numbers
old_def  scripted made 1 (control: the before-files create a context from script events)
old_env  scripted made 1
m3_def   (new files with `!e.isTrusted || ` deleted from js/xlsfx.js:104, served by request interception) scripted made 1
m3_env   scripted made 1
```
Controls that fail: the before-files and the one-token mutation both build a context from the scripted batch; the new files do not. A real key press, a real mouse click and a real touch tap each create exactly one running context on the new files, so the gate is not simply closed.

**F5b MAJOR (not in the brief's four event types, but the brief's severity rule names "an AudioContext without a real gesture"):** two script paths still build an AudioContext because they reach `toggle()` -> `unlock()` without passing `gesture()`:
1. a script-dispatched `keydown` with key `n` (boardxl.html:651 `if (k === 'n') sfxFlip();`, no isTrusted check), and
2. a programmatic `document.getElementById('sfxbtn').click()` (boardxl.html:594 click listener -> sfxFlip, no isTrusted check).
Whenever such an event turns sound ON, `js/xlsfx.js:84` (`if (on) X.unlock()`) constructs the context. Raw (logs/f5b.log, `isTrusted:false` on the dispatched event):
```
new_def_storedOff  start made 0 | scripted keydown n  -> made 1 state running on true | again -> closed on false | .click() -> made 2 on true
new_def_storedOn   start made 0 | scripted keydown n  -> made 0 on false | again -> made 1 running on true | .click() -> made 1 closed | .click() -> made 2
new_env_*          same numbers;  old_def_* / old_env_*: identical to new (the path was never gated)
```
So the 4f repair (G4) closes the generic gesture handler only; it does not close the sound-switch path. Not caused by 4f (old = new on this probe), but 4f claims "no AudioContext without a real gesture" and this is the remaining way. In a real browser the autoplay policy would keep that context suspended (not audible) until a real gesture, in this headless run it read "running" at once, so I cannot show audible output; the construction itself is what the rule forbids. Fix direction (owner / maker decide): gate `sfxFlip` (or `toggle`'s `unlock()` call) on the triggering event's `isTrusted`.
