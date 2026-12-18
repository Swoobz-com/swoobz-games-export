"""gateotty proof-r3b verify: scratch COPIES (md5 asserted) + render jobs. The renderer never reads the originals.
  thief-ex    every p_ pose of the EXPORT thief json (282), bits, canvas 140 x 128 game px (maker 100 x 96), SS 12, unit 12*45/55,
              visibility maps = rest + all 27 idle frames per view (R9), two readings (TOP / COMP)
  thief-ctl   lift-zeroed control copy (keyed lift subtracted, cloak rotations / 0.85^m per ground-raw.json), every pose, ground only
  thief-visor every side pose, all slots but S_visor / S_visor-clip hidden (E3 eye layer, ruling R6)
  cyan-ex     every p_ pose of the EXPORT cyan json (197), bits, unit 12 * cyan_px_per_rig
  cyan-hi     cyan F/S/B rest at 24 px per rig unit (H_rest)
usage: python jobs_r3b.py <scratch>"""
import json, sys, shutil, hashlib, re
from pathlib import Path
S = Path(sys.argv[1]); CAST = Path(__file__).resolve().parents[2]; P = CAST / 'proof-r3b'
md5 = lambda p: hashlib.md5(Path(p).read_bytes()).hexdigest()
src = S / 'src'
for a, b in ((P / 'export' / 'thief', src / 'thief'), (P / 'export' / 'cyan', src / 'cyan')):
    if b.exists(): shutil.rmtree(b)
    shutil.copytree(a, b)
    for f in a.rglob('*'):
        if f.is_file(): assert md5(f) == md5(b / f.relative_to(a)), f
assert md5(src / 'thief' / 'thief-proof.json') == '83aee9ebdee29dd29ea70f74bf7dfe45'
assert md5(src / 'cyan' / 'cyan-proof.json') == '59a8409b4edd5381ed200c85be523181'
TL = json.loads((P / 'build' / 'timeline.json').read_text())
REST = json.loads((P / 'build' / 'rest-pids.json').read_text())
PT = json.loads((P / 'build' / 'poses-thief.json').read_text()); PC = json.loads((P / 'build' / 'poses-cyan.json').read_text())
GR = json.loads((P / 'build' / 'ground-raw.json').read_text())
dt = json.loads((src / 'thief' / 'thief-proof.json').read_text()); dc = json.loads((src / 'cyan' / 'cyan-proof.json').read_text())
tp = [n[2:] for n in dt['animations'] if n.startswith('p_')]; cp = [n[2:] for n in dc['animations'] if n.startswith('p_')]
SK = {'F': 'front', 'S': 'side', 'B': 'back'}
skin_t = {p: PT[p]['skin'] for p in tp}
for lane in TL.values():
    for fr in lane['panels'].values():
        for r in fr:
            if r['rig'] == 'thief': assert skin_t[r['pid']] == SK[r['view']], r
skin_c = {p: PC[p]['skin'] for p in cp}
for lane in TL.values():
    for fr in lane['panels'].values():
        for r in fr:
            if r['rig'] == 'cyan': assert skin_c[r['pid']] == SK[r['view']], r
CT = {'W': 140, 'H': 128, 'rx': 70, 'ry': 108}
UT = 12 * 45 / 55
PCAND = json.loads((P / 'build' / 'production-candidates.json').read_text()); UC = 12 * PCAND['cyan_px_per_rig']
visT = {SK[v]: [REST['thief'][v]] + REST['thief_idle_all'][v] for v in 'FSB'}
for v, l in visT.items():
    assert all(skin_t[p] == v for p in l), v
jobs = {}
jobs['thief-ex'] = dict(rig='thief', json=str(src / 'thief' / 'thief-proof.json'), images=str(src / 'thief' / 'images'), unit=UT, SS=12, canvas=CT,
                        out=str(S / 'r' / 'thief-ex'), vis=visT, bits=True, poses=[{'pid': p, 'skin': skin_t[p]} for p in tp])
ctl = json.loads(json.dumps(dt)); body = {'front': 'F_body', 'side': 'S_body', 'back': 'B_body'}; nchg = 0; ncl = 0
for p in tp:
    g = GR[p]; an = ctl['animations']['p_' + p]['bones']
    lift_rig = g['keyed_lift_game_px'] * 55 / 45
    if lift_rig:
        b = an[body[g['skin']]]; b['translate'][0]['y'] = round(b['translate'][0].get('y', 0) - lift_rig, 6); nchg += 1
    if g.get('m'):
        ncl += 1
        for bn, bv in an.items():
            if re.match(r'^[FSB]_cloak(-(R|L))?(-hem)?$', bn) and 'rotate' in bv:
                bv['rotate'][0]['value'] = bv['rotate'][0]['value'] / (0.85 ** g['m'])
(src / 'thief' / 'thief-ctl-liftzero.json').write_text(json.dumps(ctl))
print('control: lift keys zeroed', nchg, '; cloak scale undone', ncl)
jobs['thief-ctl'] = dict(jobs['thief-ex'], json=str(src / 'thief' / 'thief-ctl-liftzero.json'), out=str(S / 'r' / 'thief-ctl'), bits=False, vis={})
jobs['thief-visor'] = dict(jobs['thief-ex'], out=str(S / 'r' / 'thief-visor'), bits=False, vis={},
                           poses=[{'pid': p, 'skin': 'side', 'hideRe': r'^(?!S_visor).*'} for p in tp if skin_t[p] == 'side'])
visC = {SK[v]: [p] for v, p in REST['cyan'].items()}
jobs['cyan-ex'] = dict(rig='cyan', json=str(src / 'cyan' / 'cyan-proof.json'), images=str(src / 'cyan' / 'images'), unit=UC, SS=12, canvas=CT,
                       out=str(S / 'r' / 'cyan-ex'), vis=visC, bits=True, poses=[{'pid': p, 'skin': skin_c[p]} for p in cp])
jobs['cyan-hi'] = dict(jobs['cyan-ex'], unit=24.0, SS=48, canvas={'W': 70, 'H': 64, 'rx': 35, 'ry': 54}, out=str(S / 'r' / 'cyan-hi'), bits=False, vis={},
                       poses=[{'pid': p, 'skin': SK[v], 'key': f'rest_{v}'} for v, p in REST['cyan'].items()])
(S / 'jobs').mkdir(exist_ok=True)
for k, j in jobs.items():
    (S / 'jobs' / f'{k}.json').write_text(json.dumps(j)); print(k, len(j['poses']))
json.dump({'skin_t': skin_t, 'skin_c': skin_c}, open(S / 'jobs' / 'skins.json', 'w'))
