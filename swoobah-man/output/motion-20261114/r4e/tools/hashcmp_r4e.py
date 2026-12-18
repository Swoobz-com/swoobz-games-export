# r4e logic-hash comparison (from r4c/tools/hashcmp.py): after (new CA, 5491) vs before (BASE, 5492), plus the must-fail control
import json, os
SP = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/motion-20261114/r4e/data/vdata'
def ld(t):
    p = os.path.join(SP, t + '.summary.json')
    return json.load(open(p)) if os.path.exists(p) else None
def cmp(a, b, seeds=None):
    tot = same = 0; fd = {}
    for s in a['hashes']:
        if seeds and s not in seeds: continue
        ha, hb = a['hashes'][s], b['hashes'].get(s)
        tot += len(ha)
        if hb is None: fd[s] = 'missing'; continue
        if ha == hb: same += len(ha)
        else:
            n = min(len(ha), len(hb)); i = next((j for j in range(n) if ha[j] != hb[j]), n); fd[s] = i; same += i
    ra = {r['seed']: (r['frames'], r['settledAt']) for r in a['rounds'] if not seeds or str(r['seed']) in seeds}
    rb = {r['seed']: (r['frames'], r['settledAt']) for r in b['rounds'] if not seeds or str(r['seed']) in seeds}
    return tot, same, fd, ra == rb
for vp, env in [('desktop', 'def'), ('desktop', 'env'), ('phone', 'def'), ('phone', 'env')]:
    a = ld(f'L-after-{vp}-{env}-16.667'); b = ld(f'L-before-{vp}-{env}-16.667')
    if not (a and b): print(f'{vp:8s} {env:4s} dt 16.667 newCA vs BASE: NOT RUN'); continue
    tot, same, fd, sl = cmp(a, b)
    print(f'{vp:8s} {env:4s} dt 16.667 newCA vs BASE: seeds {len(a["hashes"])} frames {tot:6d} identical {same:6d} ({"EQUAL" if tot == same and sl else "DIFF"}) same-round-lengths {sl} firstdiff {fd if tot != same else "-"} pageerrs {a["errs"]} / {b["errs"]} nonlocal {a["netReqNotLocal"]}')
x = ld('L-after-desktop-def-16.7'); a = ld('L-after-desktop-def-16.667')
if x and a:
    t, s, fd, sl = cmp(x, a, seeds={'2', '8', '20'})
    print('MUST-FAIL control newCA dt 16.7 vs newCA dt 16.667 (seeds 2,8,20): frames', t, 'identical', s, 'DIFF (control works)' if t != s else 'EQUAL (CONTROL BROKEN)', 'firstdiff', fd)
