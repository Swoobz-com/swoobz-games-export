
### F7 PASS (logs/f7.log, data/d4/*.json.gz, tools/f7.sh, d4.mjs and cmp4.mjs copied from verify-r4d)
Argument from the diff: which inputs the new code reads. boardxl.html: the viewport width (CSS media query on `body.is-portrait`, which comes from the layout predicate, not from the round), and in the key handler only `e.key` and `e.target === elSfx` (boardxl.html:644-645). js/xlsfx.js: `ctx.state`, `performance.now()`, `document.hidden`, `e.isTrusted`, `e.type`, `e.key`, `e.target`, and the existing `P.cues()` at :89. A grep of js/xlsfx.js for `SwoobahXLPlay|hunter|fake|balance|stake|wager|P.` finds only :89 (`P.cues()`), the comment at :2 and the test seam comment at :98. js/xlplay.js is comment only (F1). `woke` is set only by a gesture, a context creation or a visibility change, never by the warden. So nothing the delta reads can differ between a fake and a real warden approach; the cue counters stay the only game input and part D (D4) showed them equal up to the reveal.
Re-run of the forced pair (same seed 19, same script A, same 12 dots eaten, a real PLAY click as first gesture; the only difference is the fake flag), one pair per page, real mouse input, virtual clock, frozen CSS transitions, DOM + title + computed style + cue counters + audio counters + phase + play log compared row by row up to the reveal row:
```
def FA vs RA : reveal 37, 37 rows compared, fake true/false, playsPre 16/16, firstDiff {} EQUAL
env FA vs RA : reveal 37, 37 rows compared, fake true/false, playsPre 16/16, firstDiff {} EQUAL
def FA sfx vs RA sfx (SOUND clicked during the approach): reveal 37, playsPre 15/15 EQUAL
env FA sfx vs RA sfx: reveal 37, playsPre 15/15 EQUAL
same-run controls (fake vs fake, 151 rows): def EQUAL, env EQUAL
must-fail (fake vs fake with the title changed at row 12): def DIFF at row 13 (dom, title), env DIFF at row 13
```
The thief position is not a channel (known tell in BASE, js/xlplay.js:4839, part D). Not re-run: natural-seed pairs (part D showed their same-run control fails), other viewports.
