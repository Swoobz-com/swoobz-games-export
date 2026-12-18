"""gateotty proof-r3 verify: scratch copies + render jobs.
Copies (never the originals are read by the renderer): export/thief, export/cyan, proof-r2/rigs/thief -> <scratch>/src/...; md5 asserted equal.
Jobs:
  thief-ex   every p_ pose of the EXPORT thief json, bits, canvas 140 x 128 game px (maker 100 x 96), SS 12, unit 12*45/55
  thief-ctl  lift-zeroed control doc (my copy: each pose's keyed body lift subtracted, cloak rotations / 0.85^m, per ground-raw.json),
             every pose, no bits (ground only)
  thief-body every LA pose + its LA-off twin with the head slots hidden (body identity)
  thief-r2   every R2 thief pose used in an R2 lane panel, RAW (no post-pass), bits  (L1 / L2 'new vs R2' regression reference)
  cyan-ex    every p_ pose of the EXPORT cyan json, bits, unit 12 * 0.5 (production-candidates cyan_px_per_rig)
  cyan-hi    the cyan F/S/B rest at 24 px per rig unit (SS 48) for H_rest
usage: python jobs.py <scratch>"""
import json, sys, shutil, hashlib, re
from pathlib import Path
S = Path(sys.argv[1]); CAST = Path(__file__).resolve().parents[2]; P3 = CAST / 'proof-r3'; P2 = CAST / 'proof-r2'
md5 = lambda p: hashlib.md5(Path(p).read_bytes()).hexdigest()
src = S / 'src'
for a, b in ((P3 / 'export' / 'thief', src / 'thief'), (P3 / 'export' / 'cyan', src / 'cyan'), (P2 / 'rigs' / 'thief', src / 'thief_r2')):
    if b.exists(): shutil.rmtree(b)
    shutil.copytree(a, b)
    for f in a.rglob('*'):
        if f.is_file(): assert md5(f) == md5(b / f.relative_to(a)), f
TL = json.loads((P3 / 'build' / 'timeline.json').read_text())
REST = json.loads((P3 / 'build' / 'rest-pids.json').read_text())
PT = json.loads((P3 / 'build' / 'poses-thief.json').read_text()); PC = json.loads((P3 / 'build' / 'poses-cyan.json').read_text())
GR = json.loads((P3 / 'build' / 'ground-raw.json').read_text())
dt = json.loads((src / 'thief' / 'thief-proof.json').read_text()); dc = json.loads((src / 'cyan' / 'cyan-proof.json').read_text())
tp = [n[2:] for n in dt['animations'] if n.startswith('p_')]; cp = [n[2:] for n in dc['animations'] if n.startswith('p_')]
SK = {'F': 'front', 'S': 'side', 'B': 'back'}
# skin of each thief pose: from the timeline view where shown, else poses-thief.json; the two must agree
skin_t = {p: PT[p]['skin'] for p in tp}
for lane in TL.values():
    for fr in lane['panels'].values():
        for r in fr:
            if r['rig'] == 'thief': assert skin_t[r['pid']] == SK[r['view']], r
skin_c = {}
for p in cp:
    skin_c[p] = PC[p]['skin'] if p in PC else None
for lane in TL.values():
    for fr in lane['panels'].values():
        for r in fr:
            if r['rig'] == 'cyan': skin_c[r['pid']] = SK[r['view']]
for v, p in REST['cyan'].items(): skin_c[p] = SK[v]
assert all(skin_c.values()), [p for p, s in skin_c.items() if not s]
CT = {'W': 140, 'H': 128, 'rx': 70, 'ry': 108}; CC = {'W': 140, 'H': 128, 'rx': 70, 'ry': 108}
UT = 12 * 45 / 55
PCAND = json.loads((P3 / 'build' / 'production-candidates.json').read_text()); UC = 12 * PCAND['cyan_px_per_rig']
restT = {SK[v]: p for v, p in REST['thief'].items()}; restC = {SK[v]: p for v, p in REST['cyan'].items()}
jobs = {}
jobs['thief-ex'] = dict(rig='thief', json=str(src / 'thief' / 'thief-proof.json'), images=str(src / 'thief' / 'images'), unit=UT, SS=12, canvas=CT,
                        out=str(S / 'r' / 'thief-ex'), rest=restT, bits=True, poses=[{'pid': p, 'skin': skin_t[p]} for p in tp])
# ---- control doc: lift keys zeroed (my copy)
ctl = json.loads(json.dumps(dt)); body = {'front': 'F_body', 'side': 'S_body', 'back': 'B_body'}; nchg = 0
for p in tp:
    g = GR[p]; an = ctl['animations']['p_' + p]['bones']
    lift_rig = g['keyed_lift_game_px'] * 55 / 45
    if lift_rig:
        b = an[body[g['skin']]]; b['translate'][0]['y'] = round(b['translate'][0]['y'] - lift_rig, 6); nchg += 1
    if g.get('m'):
        for bn, bv in an.items():
            if re.match(r'^[FSB]_cloak-(R|L)(-hem)?$', bn) and 'rotate' in bv:
                bv['rotate'][0]['value'] = bv['rotate'][0]['value'] / (0.85 ** g['m'])
(src / 'thief' / 'thief-ctl-liftzero.json').write_text(json.dumps(ctl))
print('control: poses with a lift key zeroed', nchg, '; with cloak scale undone', sum(1 for p in tp if GR[p].get('m')))
jobs['thief-ctl'] = dict(jobs['thief-ex'], json=str(src / 'thief' / 'thief-ctl-liftzero.json'), out=str(S / 'r' / 'thief-ctl'), bits=False, rest={})
# ---- body-only pairs (LA frames and the same frame of the LA-OFF counterfactual come later from cf runs); here: every pose, head hidden
HEAD = r'^[FSB]_(hood|hood-tip|visor|visor-clip)$'
jobs['thief-body'] = dict(jobs['thief-ex'], out=str(S / 'r' / 'thief-body'), bits=False, rest={},
                          poses=[{'pid': p, 'skin': skin_t[p], 'hideRe': HEAD} for p in tp])
# ---- R2 raw
r2p = {}
for lane in TL.values():
    for k, fr in lane['panels'].items():
        for r in fr:
            if r['rig'] == 'thief_r2': r2p[r['pid']] = SK[r['view']]
d2 = json.loads((src / 'thief_r2' / 'thief-proof.json').read_text())
R2REST = json.loads((P2 / 'build' / 'rest-pids.json').read_text()) if (P2 / 'build' / 'rest-pids.json').exists() else None
restR2 = {SK[v]: p for v, p in R2REST['thief'].items()} if R2REST else {}
missing = [p for p in r2p if 'p_' + p not in d2['animations']]
print('R2 thief poses', len(r2p), 'missing in R2 json', len(missing), 'R2 rest', restR2)
jobs['thief-r2'] = dict(jobs['thief-ex'], json=str(src / 'thief_r2' / 'thief-proof.json'), images=str(src / 'thief_r2' / 'images'),
                        out=str(S / 'r' / 'thief-r2'), rest=restR2, poses=[{'pid': p, 'skin': s} for p, s in r2p.items() if p not in missing])
jobs['cyan-ex'] = dict(rig='cyan', json=str(src / 'cyan' / 'cyan-proof.json'), images=str(src / 'cyan' / 'images'), unit=UC, SS=12, canvas=CC,
                       out=str(S / 'r' / 'cyan-ex'), rest=restC, bits=True, poses=[{'pid': p, 'skin': skin_c[p]} for p in cp])
jobs['cyan-hi'] = dict(jobs['cyan-ex'], unit=24.0, SS=48, canvas={'W': 70, 'H': 64, 'rx': 35, 'ry': 54}, out=str(S / 'r' / 'cyan-hi'), bits=False, rest={},
                       poses=[{'pid': p, 'skin': SK[v], 'key': f'rest_{v}'} for v, p in REST['cyan'].items()])
(S / 'jobs').mkdir(exist_ok=True)
for k, j in jobs.items():
    (S / 'jobs' / f'{k}.json').write_text(json.dumps(j)); print(k, len(j['poses']))
json.dump({'skin_t': skin_t, 'skin_c': skin_c, 'r2p': r2p}, open(S / 'jobs' / 'skins.json', 'w'))
