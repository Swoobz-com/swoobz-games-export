# r4c: fakereal.mjs FORCEPAINT=1 -> after P.repaint, two synthetic 'l' keydowns make the page paint() synchronously
# (on the phone the follow camera keeps the loop live, so P.repaint only schedules a frame); the second paint restores
# the lava overlay and is the one whose lantern draws are kept.
s = open('fakereal.mjs', encoding='utf-8').read()
a = "  const keys = Object.keys(P.cues());"
assert a in s
s = s.replace(a, """  const FP = window.__forcePaint === true;
  const rep = () => { P.repaint(); if (FP) { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'l' })); lan = []; window.dispatchEvent(new KeyboardEvent('keydown', { key: 'l' })); } };
""" + a, 1)
s = s.replace("P.update(DT); lan = []; P.repaint(); S.poll(DT);\n    const base", "P.update(DT); lan = []; rep(); S.poll(DT);\n    const base", 1)
s = s.replace("frame = i; P.update(DT); lan = []; P.repaint(); S.poll(DT);", "frame = i; P.update(DT); lan = []; rep(); S.poll(DT);", 1)
b = "const res = await p.evaluate(async (DT) => {"
assert b in s
s = s.replace(b, "if (process.env.FORCEPAINT === '1') await p.evaluate(() => { window.__forcePaint = true; });\n" + b, 1)
assert s.count('rep();') == 2
open('fakereal.mjs', 'w', encoding='utf-8').write(s)
print('ok')
