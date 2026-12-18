# r4c: hitch3.mjs gets SFX=on|off (localStorage swoobah.sfx before load), an AudioContext construction count, and
# waits for the injected sound module on a build that has one; timing.sh gets the r4c queue.
s = open('hitch3.mjs', encoding='utf-8').read()
a = "await p.setViewport({ width: +w, height: +h,"
assert a in s
s = s.replace(a, """// r4c: SFX=on|off sets the stored sound choice before any page script; __acMade counts AudioContexts
if (process.env.SFX) await p.evaluateOnNewDocument((v) => { try { localStorage.setItem('swoobah.sfx', v === 'off' ? '0' : '1'); } catch (e) {} }, process.env.SFX);
await p.evaluateOnNewDocument(() => { window.__acMade = 0; const B0 = window.AudioContext; if (B0) window.AudioContext = class extends B0 { constructor(...x) { super(...x); window.__acMade++; } }; });
""" + a, 1)
b = "await p.evaluate(INSTALL);"
assert b in s
s = s.replace(b, "if (process.env.SFXWAIT === '1') await p.waitForFunction('window.SwoobahXLSfx', { timeout: 20000 });   // r4c: the injected module is in before the first PLAY\n" + b, 1)
c = "const res = { wd, label,"
assert c in s
s = s.replace(c, "const acMade = await p.evaluate(() => window.__acMade);\nconst res = { acMade, sfx: process.env.SFX || '', wd, label,", 1)
s = s.replace("console.log(label, BASE, 'cpu', cpu);", "console.log(label, BASE, 'cpu', cpu, 'acMade', acMade, 'sfx', process.env.SFX || '');", 1)
s = "// r4c copy: SFX=on|off, SFXWAIT=1, acMade in the result.\n" + s
open('hitch3.mjs', 'w', encoding='utf-8').write(s)

t = """#!/bin/bash
# r4c T6 timing queue (serial, quiet machine): after = final CA (5491) vs before = worktree build (5492, no sound module),
# interleaved per run. Cells: p4on / p4off = phone 390x844 CPU x4 ?env=new with the stored sound choice on / off
# (the before build has no sound either way); d1env / d1def = desktop 1600x900 1x, ?env=new / default page (sound on).
# 5 runs per cell per build. LITE probe (frame dt per tag); 3 rounds phone, 2 rounds desktop, as in r4a.
cd "$(dirname "$0")"; mkdir -p ../data/logs
export LITE=1
for n in 1 2 3 4 5; do
  for B in after:5491 before:5492; do NM=${B%%:*}; PT=${B##*:}; W=0; [ $NM = after ] && W=1
    SFX=on SFXWAIT=$W SEEDS=8,23,11 node hitch3.mjs ${NM}_p4on_$n 390 844 1 1 4 3 $PT 1 > ../data/logs/hitch_${NM}_p4on_$n.log 2>&1
    SFX=off SFXWAIT=$W SEEDS=8,23,11 node hitch3.mjs ${NM}_p4off_$n 390 844 1 1 4 3 $PT 1 > ../data/logs/hitch_${NM}_p4off_$n.log 2>&1
    SFX=on SFXWAIT=$W node hitch3.mjs ${NM}_d1env_$n 1600 900 1 0 1 2 $PT 1 > ../data/logs/hitch_${NM}_d1env_$n.log 2>&1
    SFX=on SFXWAIT=$W node hitch3.mjs ${NM}_d1def_$n 1600 900 1 0 1 2 $PT 0 > ../data/logs/hitch_${NM}_d1def_$n.log 2>&1
  done
  echo "run $n done"
done
echo TIMING-DONE
"""
open('timing.sh', 'w', encoding='utf-8', newline='\n').write(t)

u = open('timesum.py', encoding='utf-8').read()
u = u.replace("for cell in ('p4env', 'd1env', 'd1def'):", "for cell in ('p4on', 'p4off', 'd1env', 'd1def'):")
open('timesum.py', 'w', encoding='utf-8').write(u)
print('ok')
