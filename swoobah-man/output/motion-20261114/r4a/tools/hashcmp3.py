# r4a logic matrix compare: after (CA) vs before (r4a pre copies), per-frame logic hash; must-fail control dt 16.667 vs 8
import json, os, sys
_src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'hashcmp.py'), encoding='utf-8').read()
exec(_src.split('rows = []')[0])   # ld, cmp only
rows = [('desktop', 'def', d) for d in ('16.667', '8', '33')] + [('desktop', 'env', d) for d in ('16.667', '8', '33')] + [('phone', 'def', '16.667'), ('phone', 'env', '16.667')]
bad = 0
for vp, env, dt in rows:
    a = ld(f'L-after-{vp}-{env}-{dt}')
    for other in ('before',):
        b = ld(f'L-{other}-{vp}-{env}-{dt}')
        if not (a and b): print(f'{vp} {env} dt {dt} after-vs-{other}: MISSING'); bad += 1; continue
        tot, same, fd, sl = cmp(a, b)
        ok = tot == same and sl
        bad += 0 if ok else 1
        print(f'{vp:8s} {env:4s} dt {dt:>7s} after-vs-{other:6s}: frames {tot:6d} identical {same:6d} {"EQUAL" if ok else "DIFF"} errs {len(a["errs"])}/{len(b["errs"])} firstdiff {fd if not ok else "-"}')
a = ld('L-after-desktop-def-16.667'); b = ld('L-after-desktop-def-8')
if a and b:
    tot, same, fd, sl = cmp(a, b)
    print(f'CONTROL (must differ) after dt16.667 vs after dt8: frames {tot} identical {same} -> {"DIFF (control OK)" if tot != same else "EQUAL (CONTROL FAILED)"}')
print('ALL-EQUAL' if bad == 0 else f'{bad} NOT EQUAL')
