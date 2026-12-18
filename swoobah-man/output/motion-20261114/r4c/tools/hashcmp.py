# verify-r2 logic-hash comparison across builds: after (W 9079abde) vs before (round 1 43f25df5) vs pre (pre-round-1 bbf3eed0)
import json, os, sys
SP = 'C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad/r4c/vdata'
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
for vp, env, dt in [('desktop', 'def', '16.667'), ('desktop', 'env', '16.667'), ('desktop', 'def', '8'), ('desktop', 'env', '8'), ('desktop', 'def', '33'), ('desktop', 'env', '33'), ('phone', 'def', '16.667')]:
    a = ld(f'L-after-{vp}-{env}-{dt}')
    for other in ('before', 'pre'):
        b = ld(f'L-{other}-{vp}-{env}-{dt}')
        if not (a and b): print(f'{vp:8s} {env:4s} dt {dt:>7s} after vs {other:6s}: NOT RUN / incomplete'); continue
        tot, same, fd, sl = cmp(a, b)
        print(f'{vp:8s} {env:4s} dt {dt:>7s} after vs {other:6s}: seeds {len(a["hashes"])} frames {tot:6d} identical {same:6d} ({"EQUAL" if tot == same and sl else "DIFF"}) same-round-lengths {sl} firstdiff {fd if tot != same else "-"} pageerrs {len(a["errs"])}/{len(b["errs"])} nonlocal {a["netReqNotLocal"]}')
c = ld('C-after2-desktop-def-16.667'); a = ld('L-after-desktop-def-16.667')
if c and a: t, s, fd, sl = cmp(a, c); print('CONTROL after-vs-after dt16.667 def:', t, s, 'EQUAL' if t == s else 'DIFF', fd)
x = ld('L-after-desktop-def-16.7')
if x and a: t, s, fd, sl = cmp(x, a, seeds={'2', '8', '20'}); print('MUST-FAIL control: after dt 16.7 vs after dt 16.667 (seeds 2,8,20): frames', t, 'identical', s)
