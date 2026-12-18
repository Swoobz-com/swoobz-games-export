"""gateotty proof-r3 verify: MY counterfactual runs (event on vs off; look-ahead on vs off), on a path-only copy of the maker's simulator
(script_r3.py; its build outputs reproduce proof-r3/build byte-identically, see data/sim_reproduction.json).
Counterfactual designs (mine, as proof-r2-verify):
  input      k_in = None                      release    lane extended 3 cells (the player keeps holding)
  cashout    walking: lane extended + stop at the new end; standing: cel_at = None
  want (auto, every corner j)   lane straight through corner j (virtual cells), LA ON in both runs  -> expected first change = k_LA (or k_turn if blocked)
  turn (every corner j)         the same straight lane with the LA OFF in both runs                -> expected first change = the turn frame
  want / change / cancel (I-15) the wants list without that entry
  LA identity                   LA-off run of every lane (body-only pixels compared later)
  LA 9-frame control            thief-main with LA_MAX_LEAD = 9 (must be caught by my pixel lead count)
Then: the store is written with write_rigs.py (path-only copy) into an EXT doc; every shipped export animation must be byte-equal inside it.
usage: python cf_driver_r3.py <scratch>"""
import json, sys, copy, hashlib, pickle
from pathlib import Path
W = Path(sys.argv[1]); SIM = W / 'sim'
sys.path.insert(0, str(SIM / 'proof' / 'tools'))
import script_r3 as S   # noqa: E402  (path-only copy)
CAST = Path(__file__).resolve().parents[2]; SHIP = CAST / 'proof-r3'
S.TMP = SIM / 'tmp'
S.main()                                   # fills STORE exactly as the maker's build (asserted byte-identical outputs separately)
TLS = json.loads((SHIP / 'build' / 'timeline.json').read_text())
cel_k = [r['k'] for r in TLS['thief-main']['panels']['R3'] if any(e[0] == 'cashout' for e in r['events'])][0]
THIEF = {
    'thief-main': (dict(wp=[(52, 9), (42, 9), (42, 15)], n=394, cpc=4.0, k_in=68), dict(stop_mode='c', cel_at=cel_k), ('thief-main', 'R3')),
    'I-4': (dict(wp=[(48, 9), (42, 9), (42, 12)], n=104, cpc=4.0, k_in=6), dict(stop_mode='a'), ('I-4', 'R3 (a)')),
    'I-5': (dict(wp=[(18, 6), (13, 6), (13, 7), (9, 7)], n=104, cpc=4.0, k_in=6), dict(stop_mode='a'), ('I-5', 'R3 (a)')),
    'I-6': (dict(wp=[(46, 9), (42, 9), (42, 10)], n=88, cpc=4.0, k_in=6), dict(stop_mode='a'), ('I-6', 'R3 (a)')),
    'I-7': (dict(wp=[(52, 9), (51, 9)], n=60, cpc=4.0, k_in=12), dict(stop_mode='a'), ('I-7', 'R3 (a)')),
    'I-8': (dict(wp=[(52, 9), (47, 9)], n=88, cpc=4.0, k_in=6), dict(stop_mode='c'), ('I-8', 'R3 (c)')),
    'I-9': (dict(wp=[(52, 9), (47, 9)], n=110, cpc=4.0, k_in=6), dict(end='cashout'), ('I-9', 'R3 cash-out')),
    'I-15 want L -> R': (dict(wp=[(24, 1), (24, 6), (27, 6)], n=100, cpc=4.0, k_in=5), dict(stop_mode='a', wants=[(39, 'L', 5), (43, 'R', 5)]), ('I-15', 'R3 want L -> R')),
    'I-15 want L -> cancelled': (dict(wp=[(24, 1), (24, 9)], n=100, cpc=4.0, k_in=5), dict(stop_mode='a', wants=[(39, 'L', 5), (43, None, 5)]), ('I-15', 'R3 want L -> cancelled')),
    'I-16': (dict(wp=[(24, 10), (24, 5)], n=110, cpc=4.0, k_in=6), dict(end='cashout'), ('I-16', 'R3 cash-out U')),
}


def pack(fr):
    return [{'k': r['k'], 'pid': r['pid'], 'view': r['view'], 'flip': r['flip'], 'pos': list(r['pos']), 's': r['s'], 'wf': r.get('wf'),
             'events': r['events'], 'state': r['state'], 'marks': r.get('marks', []), 'want': r.get('want')} for r in fr]


def tsim(a, kw, **over):
    a = dict(a); kw = dict(kw)
    for k, v in over.items():
        if k in a: a[k] = v
        else: kw[k] = v
    return S.run(a['wp'], a['n'], a['cpc'], k_in=a['k_in'], **kw)[0]


def straight_through(wp, j, n=4):
    (c0, r0), (c1, r1) = wp[j - 1], wp[j]
    dc, dr = (c1 > c0) - (c1 < c0), (r1 > r0) - (r1 < r0)
    return list(wp[:j]) + [(c1 + dc * n, r1 + dr * n)]


RUNS, events, chk = {}, [], {}
for clip, (a, kw, ship) in THIEF.items():
    act = tsim(a, kw); RUNS[f'{clip}|act'] = pack(act)
    RUNS[f'{clip}|la_off'] = pack(tsim(a, kw, la=False))
    theirs = TLS[ship[0]]['panels'][ship[1]]
    chk[clip] = len(act) == len(theirs) and all(m['pid'] == t['pid'] and list(m['pos']) == list(t['pos']) for m, t in zip(act, theirs))
    for r in act:
        k = r['k']
        for e in r['events']:
            if e[0] == 'input':
                nm = f'{clip}|cf_input'; RUNS[nm] = pack(tsim(a, kw, k_in=None)); events.append((clip, 'input', e[1], k, nm, 'act'))
            elif e[0] == 'release':
                nm = f'{clip}|cf_release'; RUNS[nm] = pack(tsim(a, kw, wp=S.extend(a['wp']), virtual=True)); events.append((clip, 'release', e[1], k, nm, 'act'))
            elif e[0] == 'cashout':
                nm = f'{clip}|cf_cashout'
                if kw.get('cel_at') == k:
                    RUNS[nm] = pack(tsim(a, kw, cel_at=None))
                else:
                    kw2 = {x: y for x, y in kw.items() if x != 'end'}
                    RUNS[nm] = pack(tsim(a, kw2, wp=S.extend(a['wp']), virtual=True, end='stop'))
                events.append((clip, 'cashout', e[1], k, nm, 'act'))
            elif e[0] in ('want', 'want-cancel') and kw.get('wants') is not None:
                kw3 = dict(kw); kw3['wants'] = [w for w in kw['wants'] if w[0] != k]
                nm = f'{clip}|cf_{e[0]}@{k}'; RUNS[nm] = pack(tsim(a, kw3))
                events.append((clip, 'want change' if (e[0] == 'want' and k != kw['wants'][0][0]) else e[0], e[1], k, nm, 'act'))
    if kw.get('wants') is None:
        lane = S.Lane(a['wp'])
        for j in range(1, len(a['wp']) - 1):
            cf_wp = straight_through(a['wp'], j)
            nm = f'{clip}|cf_straight@{j}'; RUNS[nm] = pack(tsim(a, kw, wp=cf_wp, virtual=True))
            nm2 = f'{clip}|cf_straight@{j}|la_off'; RUNS[nm2] = pack(tsim(a, kw, wp=cf_wp, virtual=True, la=False))
            ci = lane.corners[j - 1]
            wk = [r['k'] for r in act for e in r['events'] if e[0] == 'want' and r['want'] and r['want'][1] == ci]
            tk = [r['k'] for r in act for e in r['events'] if e[0] == 'turn' and abs(r['s'] - ci) < S.T_SPEED / S.FPS + 1e-6]
            if wk: events.append((clip, 'want', f'corner{j}', wk[0], nm, 'act'))
            if tk: events.append((clip, 'turn', f'corner{j}', tk[0], nm2, 'la_off'))
    else:   # I-15: the turn at the junction with the LA off in both runs (L -> R lane only has a corner)
        if len(a['wp']) > 2:
            cf_wp = straight_through(a['wp'], 1)
            nm2 = f'{clip}|cf_straight@1|la_off'; RUNS[nm2] = pack(tsim(a, kw, wp=cf_wp, virtual=True, la=False))
            tk = [r['k'] for r in act for e in r['events'] if e[0] == 'turn']
            if tk: events.append((clip, 'turn', 'corner1', tk[0], nm2, 'la_off'))
# LA 9-frame control (must be flagged by my pixel lead count)
S.LA_MAX_LEAD = 9
a, kw, _ = THIEF['thief-main']; RUNS['thief-main|ctl_lead9'] = pack(tsim(a, kw))
S.LA_MAX_LEAD = 8
out = W / 'cf'; out.mkdir(exist_ok=True)
(out / 'runs.json').write_text(json.dumps(RUNS)); (out / 'events.json').write_text(json.dumps(events, indent=0))
(CAST / 'proof-r3-verify' / 'data' / 'cf_act_equals_shipped.json').write_text(json.dumps(chk, indent=1))
print('act == shipped R3 panels:', all(chk.values()), [k for k, v in chk.items() if not v])
# ---- EXT doc via the maker's write_rigs (path-only copy), ground tables = the shipped ones
with open(S.TMP / 'store.pkl', 'wb') as f:
    pickle.dump({'poses': S.STORE.poses, 'gen': S.STORE.gen, 'twin': S.STORE.twin, 'illustration': json.loads((SIM / 'proof' / 'build' / 'illustration-poses.json').read_text())}, f)
import write_rigs as WR   # noqa: E402
WR.write(str(S.TMP))
for rig in ('thief', 'cyan'):
    ext = json.loads((SIM / 'proof' / 'rigs' / rig / f'{rig}-proof.json').read_text())
    shp = json.loads((SHIP / 'export' / rig / f'{rig}-proof.json').read_text())
    same = all(ext['animations'].get(k) == v for k, v in shp['animations'].items())
    other = {k: v for k, v in ext.items() if k != 'animations'} == {k: v for k, v in shp.items() if k != 'animations'}
    print(rig, 'export animations equal inside EXT:', same, '| structure equal:', other, '| extra cf poses:', len(ext['animations']) - len(shp['animations']))
    json.dump({'same_anims': same, 'same_structure': other, 'extra': len(ext['animations']) - len(shp['animations'])},
              open(CAST / 'proof-r3-verify' / 'data' / f'ext_doc_{rig}.json', 'w'))
json.dump({p: r['skin'] for p, r in S.STORE.poses['thief'].items()}, open(out / 'skins-thief.json', 'w'))
print('runs', len(RUNS), 'events', len(events))
