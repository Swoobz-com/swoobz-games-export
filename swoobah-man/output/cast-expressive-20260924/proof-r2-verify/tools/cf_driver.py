"""gateotty proof-r2 verify: MY counterfactual runs (event on vs off; look-ahead on vs off).

The motion logic under test is the maker's simulator (a path-only copy in scratch, byte-identical outputs proven: timeline, poses,
both rig jsons). The counterfactual design, the frame lists and the diff are mine:
  input       k_in = None
  release     lane extended 3 cells past the end (the player keeps holding)
  cashout@end lane extended 3 cells, cash-out moved to the new end
  cashout@k   cel_at = None
  want (each corner j, not only the first)  lane made straight through corner j (virtual cells), LA on in both runs
  turn (each corner j)                      the same straight lane, LA OFF in both runs: the first BODY change must be the turn-cell frame
  want change / cancel (I-15)               the wants list without that entry
  LA identity                               la=False vs la=True on every thief run (10 runs)
Writes <scratch>/cf/runs.json (per run: frames with pid/skin/flip/pos/body_sig/wf/events/s) and an extended rig json per rig that holds
every pose of every run (the shipped p_ animations are asserted byte-equal inside it).
usage: python cf_driver.py <scratch gv_r2 dir>
"""
import json, sys, copy, hashlib
from pathlib import Path
W = Path(sys.argv[1])
sys.path.insert(0, str(W / 'proof' / 'tools'))
import script_r2 as S   # noqa: E402  (path-only copy)

GEOM = S.GEOM
SHIP = Path(__file__).resolve().parents[2] / 'proof-r2'


def straight_through(wp, j, n=4):
    """waypoints that go straight through corner waypoint j (1-based corner = waypoint index j) instead of turning."""
    (c0, r0), (c1, r1) = wp[j - 1], wp[j]
    dc, dr = (c1 > c0) - (c1 < c0), (r1 > r0) - (r1 < r0)
    return list(wp[:j]) + [(c1 + dc * n, r1 + dr * n)]


def extend(wp, n=3):
    return S.extend(wp, n)


def pack(fr):
    return [{'k': r['k'], 'pid': r['pid'], 'view': r['view'], 'flip': r['flip'], 'pos': list(r['pos']), 's': r['s'],
             'wf': r.get('wf'), 'body_sig': r.get('body_sig'), 'events': r['events'], 'state': r['state'], 'mouth': r.get('mouth'),
             'clip': r.get('clip')} for r in fr]


RUNS = {}
THIEF = {
    'thief-main': (dict(wp=[(52, 9), (42, 9), (42, 15)], n=len(S.TL_V1['thief-main']['panels']['B']), cpc=4.0, k_in=68), dict(stop_mode='c', cel_at=284)),
    'I-4': (dict(wp=[(48, 9), (42, 9), (42, 12)], n=104, cpc=4.0, k_in=6), dict(stop_mode='a')),
    'I-5': (dict(wp=[(18, 6), (13, 6), (13, 7), (9, 7)], n=104, cpc=4.0, k_in=6), dict(stop_mode='a')),
    'I-6': (dict(wp=[(46, 9), (42, 9), (42, 10)], n=88, cpc=4.0, k_in=6), dict(stop_mode='a')),
    'I-7': (dict(wp=[(52, 9), (51, 9)], n=60, cpc=4.0, k_in=12), dict(stop_mode='a')),
    'I-8': (dict(wp=[(52, 9), (47, 9)], n=88, cpc=4.0, k_in=6), dict(stop_mode='c')),
    'I-9': (dict(wp=[(52, 9), (47, 9)], n=110, cpc=4.0, k_in=6), dict(end='cashout')),
    'I-15 want L -> R': (dict(wp=[(24, 1), (24, 6), (27, 6)], n=100, cpc=4.0, k_in=5), dict(stop_mode='a', wants=[(39, 'L', 5), (43, 'R', 5)])),
    'I-15 want L -> cancelled': (dict(wp=[(24, 1), (24, 9)], n=100, cpc=4.0, k_in=5), dict(stop_mode='a', wants=[(39, 'L', 5), (43, None, 5)])),
    'I-16': (dict(wp=[(24, 10), (24, 5)], n=110, cpc=4.0, k_in=6), dict(end='cashout')),
}


def tsim(a, kw, **over):
    a = dict(a); kw = dict(kw)
    for k, v in over.items():
        if k in a: a[k] = v
        else: kw[k] = v
    virtual = kw.pop('virtual', False)
    return S.thief_sim(a['wp'], a['n'], a['cpc'], k_in=a['k_in'], virtual=virtual, **kw)


events = []   # (clip, event, detail, k, cf run name, compare 'full'|'body')
for clip, (a, kw) in THIEF.items():
    act = tsim(a, kw)
    RUNS[f'{clip}|act'] = pack(act)
    RUNS[f'{clip}|la_off'] = pack(tsim(a, kw, la=False))
    for r in act:
        for e in r['events']:
            k = r['k']
            if e[0] == 'input':
                nm = f'{clip}|cf_input'; RUNS[nm] = pack(tsim(a, kw, k_in=None)); events.append((clip, 'input', e[1], k, nm, 'full'))
            elif e[0] == 'release':
                nm = f'{clip}|cf_release'; RUNS[nm] = pack(tsim(a, kw, wp=extend(a['wp']), virtual=True)); events.append((clip, 'release', e[1], k, nm, 'full'))
            elif e[0] == 'cashout':
                if kw.get('cel_at') == k:
                    nm = f'{clip}|cf_cashout'; RUNS[nm] = pack(tsim(a, kw, cel_at=None))
                else:
                    nm = f'{clip}|cf_cashout'; RUNS[nm] = pack(tsim(a, kw, wp=extend(a['wp']), virtual=True))
                events.append((clip, 'cashout', e[1], k, nm, 'full'))
            elif e[0] in ('want', 'want-cancel') and kw.get('wants') is not None:
                kw3 = dict(kw); kw3['wants'] = [w for w in kw['wants'] if w[0] != k]
                nm = f'{clip}|cf_{e[0]}@{k}'; RUNS[nm] = pack(S.thief_sim(a['wp'], a['n'], a['cpc'], k_in=a['k_in'], **kw3))
                events.append((clip, 'want change' if (e[0] == 'want' and k != kw['wants'][0][0]) else e[0], e[1], k, nm, 'full'))
    # corners: want (auto) + turn, EVERY corner j (straight through corner j)
    lane = S.Lane(a['wp'])
    wp_idx = [i for i in range(1, len(a['wp']) - 1)]
    for j in wp_idx:
        cf_wp = straight_through(a['wp'], j)
        nm = f'{clip}|cf_straight@{j}'; RUNS[nm] = pack(tsim(a, kw, wp=cf_wp, virtual=True))
        nm2 = f'{clip}|cf_straight@{j}|la_off'; RUNS[nm2] = pack(tsim(a, kw, wp=cf_wp, virtual=True, la=False))
        # which act frames carry this corner's want / turn
        ci = lane.corners[j - 1]
        wk = [r['k'] for r in act for e in r['events'] if e[0] == 'want' and kw.get('wants') is None and abs((r['s']) - ci) <= 1.0001 + S.T_SPEED / S.FPS]
        tk = [r['k'] for r in act if any(e[0] == 'turn' for e in r['events']) and abs(r['s'] - ci) < S.T_SPEED / S.FPS + 1e-6]
        if wk: events.append((clip, 'want', f'corner{j}', wk[0], nm, 'full'))
        if tk: events.append((clip, 'turn', f'corner{j}', tk[0], nm2, 'full_laoff'))
# cyan: input + release (+ taunt) counterfactuals (the hard input law names the thief; cyan is reported as info)
CYAN = {
    'cyan-main': (dict(wp=[(36, 14), (42, 14), (42, 23)], n=len(S.TL_V1['cyan-main']['panels']['A']), k_in=102), dict(pre='perk', taunt_at=9.0, turn_mode='c')),
    'I-12': (dict(wp=[(39, 14), (42, 14), (42, 16)], n=80, k_in=8), dict(pre=None, stop_at=3.0)),
    'I-13': (dict(wp=[(42, 14), (42, 18)], n=100, k_in=8), dict(pre=None)),
    'I-14': (dict(wp=[(39, 14), (42, 14), (42, 17)], n=110, k_in=6), dict(pre=None, taunt_at=1.5)),
}
for clip, (a, kw) in CYAN.items():
    act = S.cyan_sim(a['wp'], a['n'], k_in=a['k_in'], **kw)
    RUNS[f'{clip}|act'] = pack(act)
    RUNS[f'{clip}|cf_input'] = pack(S.cyan_sim(a['wp'], a['n'], k_in=None, **kw))
    kw2 = dict(kw)
    if kw2.get('stop_at') is not None:
        kw2['stop_at'] = None
        RUNS[f'{clip}|cf_release'] = pack(S.cyan_sim(a['wp'], a['n'], k_in=a['k_in'], **kw2))
    else:
        RUNS[f'{clip}|cf_release'] = pack(S.cyan_sim(extend(a['wp']), a['n'], k_in=a['k_in'], virtual=True, **kw2))
    for r in act:
        for e in r['events']:
            if e[0] == 'input': events.append((clip, 'input', e[1], r['k'], f'{clip}|cf_input', 'full'))
            if e[0] == 'release': events.append((clip, 'release', e[1], r['k'], f'{clip}|cf_release', 'full'))

REST = {'thief': {v: S.STORE.add('thief', S.SKIN[v], {}) for v in 'FSB'}, 'cyan': {v: S.STORE.add('cyan', S.SKIN[v], {}) for v in 'FSB'}}
# the shipped timeline's R2 panels must be my act runs (same pids, same pos)
TLS = json.loads((SHIP / 'build' / 'timeline.json').read_text())
chk = {}
for name, panel in [('thief-main', 'R2'), ('I-4', 'R2 (a)'), ('I-5', 'R2 (a)'), ('I-6', 'R2 (a)'), ('I-7', 'R2 (a)'), ('I-8', 'R2 (c)'), ('I-9', 'R2'),
                    ('I-15', 'R2 want L -> R'), ('I-15', 'R2 want L -> cancelled'), ('I-16', 'R2'), ('cyan-main', 'R2'), ('I-12', 'R2'), ('I-13', 'R2'), ('I-14', 'R2')]:
    key = name if name != 'I-15' else f'I-15 {panel[3:]}'
    mine = RUNS[f'{key}|act']; theirs = TLS[name]['panels'][panel]
    chk[f'{name}/{panel}'] = len(mine) == len(theirs) and all(m['pid'] == t['pid'] and m['pos'] == list(t['pos']) for m, t in zip(mine, theirs))
out = W / 'cf'; out.mkdir(exist_ok=True)
(out / 'runs.json').write_text(json.dumps(RUNS))
(out / 'events.json').write_text(json.dumps(events, indent=0))
(out / 'rest.json').write_text(json.dumps(REST)); (out / 'act_equals_shipped.json').write_text(json.dumps(chk, indent=1))
print('act == shipped timeline panels:', all(chk.values()), [k for k, v in chk.items() if not v])
# extended rig json with every pose of every run; the shipped animations must be byte-equal inside it
S.PROOF = W / 'proof'; S.BUILD = W / 'proof' / 'build'
S.write_rigs()
for rig in ('thief', 'cyan'):
    ext = json.loads((W / 'proof' / 'rigs' / rig / f'{rig}-proof.json').read_text())
    shp = json.loads((SHIP / 'rigs' / rig / f'{rig}-proof.json').read_text())
    same = all(ext['animations'].get(k) == v for k, v in shp['animations'].items())
    extra = len(ext['animations']) - len(shp['animations'])
    other = {k: v for k, v in ext.items() if k != 'animations'} == {k: v for k, v in shp.items() if k != 'animations'}
    (W / 'proof' / 'rigs' / rig / f'{rig}-ext.json').write_text(json.dumps(ext))
    print(rig, 'shipped animations byte-equal inside ext:', same, '| structure equal:', other, '| extra cf poses:', extra)
    poses = json.loads((W / 'proof' / 'build' / f'poses-{rig}.json').read_text())
    (out / f'poses-{rig}-ext.json').write_text(json.dumps(poses))
print('runs', len(RUNS), 'events', len(events))
