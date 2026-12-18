import io

p = 'output/perf-s45-20260913/optimization/REVISIT-BOUND.md'
s = io.open(p, encoding='utf-8', newline='').read()

anchor = "**One warning about the raw files.**"
assert s.count(anchor) == 1
note = """Re-read in **round 11 (2026-09-15)** against `verify-r10/VERDICT.md` finding 8, which is the third
round this note has sat OUTSIDE the deliverable: it was untracked and therefore not in
`full-vs-head-r10.diff`, so that diff did not reconstruct the working tree. It is in
`diff/full-vs-head-r11.diff` this round (`git add -N`, nothing committed), and that is the fix to
finding 8. Nothing in the substance below changed — round 11 did not touch the resident touch
(`TOUCH_PER_CADENCE`, `TOUCH_MAX_PER_PAINT`, `TOUCH_CADENCE_MS`, `TOUCH_REVISIT_MS`, `touchResident`
and its window cursor are byte-identical in `diff/task-only-r11.diff`) — but every `js/xlplay.js`
line reference below was **stale again**, because round 10 and round 11 both added lines above them.
They are re-read off the round-11 tree, `js/xlplay.js` md5 `eaabec481f08fa5dd58f853121325ef9`, and
they will move again on the next patch; treat them as of that md5. The old numbers are unchanged and
still come from the runs named in each sentence.

ONE round-11 measurement belongs here, because it is the same class of claim this note exists to
police. §2 says the decode LRU could not be made to evict inside any 15 s window anyone has measured,
and that the touch's BENEFIT has never been shown. Round 11 measured a different population aging in
the same tree and it is not slow at all: with exact-width display records (round 10's design) the
DISPLAY cache churns continuously on an idle board — `builtEver` climbs about **7 records a second**
at 1x with no round running (`proof-r11/netidle-new.log`: 63 → 262 over 27.6 s), because a walking
figure crosses more integer widths than the per-sheet cap holds. That is a cost finding about the
display cache, not about the touch, and it is stated here only so the two aging stories are not
confused: the DECODE LRU is the one that could not be made to evict; the DISPLAY LRU evicts all day.

**One warning about the raw files.**"""
s = s.replace(anchor, note)

for old, new in [
    ('`js/xlplay.js:4056-4073`, over the constant at `:4074`', '`js/xlplay.js:4443-4460`, over the constant at `:4461`'),
    ('the docblock at `js/xlplay.js:4056-4073`, over the constant at\n`:4074`', 'the docblock at `js/xlplay.js:4443-4460`, over the constant at\n`:4461`'),
    ('`js/xlplay.js:4056-4073` now says the same thing', '`js/xlplay.js:4443-4460` now says the same thing'),
    ('`js/xlplay.js:4116-4117` sizes `batch`', '`js/xlplay.js:4503-4504` sizes `batch`'),
    ('`js/xlplay.js:4055` `TOUCH_PER_CADENCE` 3 → 4, and `:4124` the window count', '`js/xlplay.js:4442` `TOUCH_PER_CADENCE` 3 → 4, and `:4511` the window count'),
    ('`js/xlplay.js:4136` the window advances on a CURSOR', '`js/xlplay.js:4523` the window advances on a CURSOR'),
    ('md5 `7a121a8ef1437e04c408b7e9e49d510a`) — they move on every patch', 'md5 `7a121a8ef1437e04c408b7e9e49d510a` at the time) — they move on every patch'),
]:
    if old in s:
        s = s.replace(old, new)
    else:
        print('NOT FOUND (skipped):', old[:60])

io.open(p, 'w', encoding='utf-8', newline='').write(s)
print('REVISIT-BOUND updated')
