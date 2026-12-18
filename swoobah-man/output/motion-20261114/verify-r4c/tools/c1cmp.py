import json, sys, os, re
# c1cmp.py <variant>: per-frame logic hashes, after (CA) vs before (BASE), per cell; outcome counts; control files if present
V = sys.argv[1]
D = 'C:/Users/Erstr/swoobz-work/m4/verify-r4c/data/c1' + V
def load(b, vp, pg):
    p = f'{D}/K-{b}-{vp}-{pg}.summary.json'
    return json.load(open(p)) if os.path.exists(p) else None
tot_f = tot_i = 0
catch = cash = other = 0
for vp in ('desktop', 'phone'):
    for pg in ('def', 'env'):
        a, b = load('after', vp, pg), load('before', vp, pg)
        if not a or not b:
            print(vp, pg, 'MISSING'); continue
        fr = idn = 0; first = None; rl_same = True
        for s in a['hashes']:
            ha, hb = a['hashes'][s], b['hashes'].get(s, [])
            if len(ha) != len(hb): rl_same = False
            n = min(len(ha), len(hb)); fr += n
            for i in range(n):
                if ha[i] == hb[i]: idn += 1
                elif first is None: first = (s, i)
        oc = {}
        for r in a['rounds']:
            o = (r.get('oc') or '')
            k = 'cashout' if '"won":true' in o else 'catch' if '"won":false' in o else 'none'
            oc[r['seed']] = (k, r['frames'], r.get('capped'), o[:60])
        ob = {r['seed']: (r.get('oc') or '')[:60] for r in b['rounds']}
        same_oc = all(ob.get(r['seed']) == (r.get('oc') or '')[:60] for r in a['rounds'])
        c = sum(1 for v in oc.values() if v[0] == 'catch'); w = sum(1 for v in oc.values() if v[0] == 'cashout'); o = sum(1 for v in oc.values() if v[0] == 'none')
        catch += c; cash += w; other += o; tot_f += fr; tot_i += idn
        print(f'{vp:8} {pg:4} seeds {len(a["hashes"])} frames {fr} identical {idn} {"EQUAL" if fr == idn and rl_same else "DIFF"} same-lengths {rl_same} first-diff {first} | outcomes same CA/BASE {same_oc} catch {c} cashout {w} none {o} | errs A {a["errs"]} B {b["errs"]} libA {a["libErrs"]} nonlocal {a["netReqNotLocal"]}')
        for sd, v in oc.items(): print('    seed', sd, v)
print('TOTAL frames', tot_f, 'identical', tot_i, '| rounds: catch', catch, 'cashout', cash, 'not ended/other', other)
