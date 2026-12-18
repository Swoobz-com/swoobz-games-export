import json, os, sys
_src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'hashcmp.py'), encoding='utf-8').read()
exec(_src.split('for vp, env, dt in')[0])
rows = [('desktop', 'def', d) for d in ('16.667', '8', '33')] + [('desktop', 'env', d) for d in ('16.667', '8', '33')] + [('phone', 'def', '16.667'), ('phone', 'env', '16.667')]
bad = 0; tot_all = 0
for vp, env, dt in rows:
    a = ld('L-after-%s-%s-%s' % (vp, env, dt))
    for other in ('pre', 'before'):
        b = ld('L-%s-%s-%s-%s' % (other, vp, env, dt))
        if not (a and b):
            print(vp, env, 'dt', dt, 'after-vs-' + other, 'MISSING'); bad += 1; continue
        tot, same, fd, sl = cmp(a, b); tot_all += tot
        ok = (tot == same and sl)
        bad += 0 if ok else 1
        print('%-8s %-4s dt %7s after-vs-%-6s: seeds %d frames %6d identical %6d roundlens-same %s %s errs %d/%d nonlocal %s' % (vp, env, dt, other, len(a['hashes']), tot, same, sl, 'EQUAL' if ok else 'DIFF', len(a['errs']), len(b['errs']), a['netReqNotLocal']))
a = ld('L-after-desktop-def-16.667'); b = ld('L-after-desktop-def-8')
if a and b:
    tot, same, fd, sl = cmp(a, b)
    print('CONTROL1 (must differ) after dt16.667 vs after dt8: frames', tot, 'identical', same, '->', 'DIFF (control OK)' if tot != same else 'EQUAL (CONTROL FAILED)')
a = ld('L-after-desktop-env-16.667'); b = ld('L-before-desktop-def-16.667')
if a and b:
    tot, same, fd, sl = cmp(a, b)
    print('CONTROL2 (must differ) after env page vs before default page dt16.667: frames', tot, 'identical', same, '->', 'DIFF (control OK)' if tot != same else 'EQUAL (CONTROL FAILED)')
print('total frames compared (after vs pre + after vs before):', tot_all)
print('ALL-EQUAL' if bad == 0 else '%d NOT EQUAL' % bad)
