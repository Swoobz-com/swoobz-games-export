# logic equality: per-frame hash of the full logic state (stamps rebased to round start), before vs after, plus after-vs-after control
import json, sys, os
SP = 'C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad/vdata2'
def ld(t):
    p = os.path.join(SP, t + '.summary.json')
    return json.load(open(p)) if os.path.exists(p) else None
def cmp(a, b):
    tot = same = 0; fd = {}
    for s in a['hashes']:
        ha, hb = a['hashes'][s], b['hashes'].get(s)
        tot += len(ha)
        if hb is None: fd[s] = 'missing'; continue
        if ha == hb: same += len(ha)
        else:
            n = min(len(ha), len(hb)); i = next((j for j in range(n) if ha[j] != hb[j]), n); fd[s] = i; same += i
    ra = {r['seed']: (r['frames'], r['settledAt']) for r in a['rounds']}; rb = {r['seed']: (r['frames'], r['settledAt']) for r in b['rounds']}
    return tot, same, fd, ra == rb
rows = []
for vp in ('desktop', 'phone'):
    for env in ('def', 'env'):
        for dt in ('8', '16.667', '33'):
            a = ld(f'L-after-{vp}-{env}-{dt}'); b = ld(f'L-before-{vp}-{env}-{dt}')
            if not (a and b): continue
            tot, same, fd, sl = cmp(a, b)
            print(f'{vp:8s} {env:4s} dt {dt:>7s}: seeds {len(a["hashes"])} frames {tot:6d} identical {same:6d} ({"EQUAL" if tot == same and sl else "DIFF"}) same-round-lengths {sl} firstdiff {fd if tot != same else "-"} pageerrs after {len(a["errs"])} before {len(b["errs"])} nonlocal {a["netReqNotLocal"]}')
c = ld('C-after2-desktop-def-16.667'); a = ld('L-after-desktop-def-16.667')
if c and a:
    tot, same, fd, sl = cmp(a, c); print('CONTROL after-vs-after dt16.667 def:', tot, same, 'EQUAL' if tot == same else 'DIFF', fd)
