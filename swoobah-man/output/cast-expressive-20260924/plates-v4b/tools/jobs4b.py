"""plates-v4b: scratch copies of the proof-r3 EXPORT + render jobs (gateotty's instrument, copied as rv.mjs).
usage: python jobs4b.py <scratch> <images_variant_dir or 'old'> <tag>
  copies proof-r3/export/thief -> <scratch>/src/<tag>/ (md5 asserted), then overlays every PNG under <images_variant_dir> (relative paths kept).
  writes jobs: <tag>-ex (every p_ pose, bits+texels), <tag>-vis (rest texel visibility), <tag>-rest (the 3 rests + 3 idle f0, png only)."""
import json, sys, shutil, hashlib
from pathlib import Path
S = Path(sys.argv[1]); VAR = sys.argv[2]; TAG = sys.argv[3]
CAST = Path(__file__).resolve().parents[2]; P3 = CAST / 'proof-r3'
md5 = lambda p: hashlib.md5(Path(p).read_bytes()).hexdigest()
dst = S / 'src' / TAG
if dst.exists(): shutil.rmtree(dst)
shutil.copytree(P3 / 'export' / 'thief', dst)
for f in (P3 / 'export' / 'thief').rglob('*'):
    if f.is_file(): assert md5(f) == md5(dst / f.relative_to(P3 / 'export' / 'thief')), f
over = []
if VAR != 'old':
    for f in Path(VAR).rglob('*.png'):
        rel = f.relative_to(VAR); t = dst / 'images' / rel; assert t.exists(), t
        shutil.copyfile(f, t); over.append(str(rel))
PT = json.loads((P3 / 'build' / 'poses-thief.json').read_text()); REST = json.loads((P3 / 'build' / 'rest-pids.json').read_text())
doc = json.loads((dst / 'thief-proof.json').read_text()); tp = [n[2:] for n in doc['animations'] if n.startswith('p_')]
SK = {'F': 'front', 'S': 'side', 'B': 'back'}
CT = {'W': 140, 'H': 128, 'rx': 70, 'ry': 108}; UT = 12 * 45 / 55
restT = {SK[v]: p for v, p in REST['thief'].items()}
base = dict(rig='thief', json=str(dst / 'thief-proof.json'), images=str(dst / 'images'), unit=UT, SS=12, canvas=CT)
jobs = {
  f'{TAG}-ex': dict(base, out=str(S / 'r' / f'{TAG}-ex'), rest=restT, bits=True, poses=[{'pid': p, 'skin': PT[p]['skin']} for p in tp]),
  f'{TAG}-vis': dict(base, out=str(S / 'r' / f'{TAG}-vis'), rest={}, bits=False, vis=restT, poses=[]),
  f'{TAG}-rest': dict(base, out=str(S / 'r' / f'{TAG}-rest'), rest={}, bits=False,
                      poses=[{'pid': p, 'skin': SK[v], 'key': f'rest_{v}'} for v, p in REST['thief'].items()] +
                            [{'pid': p, 'skin': SK[v], 'key': f'idle0_{v}'} for v, p in REST['thief_idle_f0'].items()]),
}
# protected set for 'hidden at rest': the 3 rests + every idle-state frame the proof timeline plays (the everyday look)
TL = json.loads((P3 / 'build' / 'timeline.json').read_text()); idle = set()
for lane in TL.values():
    for fr in lane['panels'].values():
        for r in fr:
            if r['rig'] == 'thief' and str(r.get('state', '')).startswith('idle'): idle.add((SK[r['view']], r['pid']))
prot = sorted(set((SK[v], p) for v, p in REST['thief'].items()) | idle)
jobs[f'{TAG}-visidle'] = dict(base, out=str(S / 'r' / f'{TAG}-visidle'), rest={}, bits=False, vis=[list(x) for x in prot], poses=[])
jobs[f'{TAG}-idle'] = dict(base, out=str(S / 'r' / f'{TAG}-idle'), rest={}, bits=False, poses=[{'pid': p, 'skin': s, 'key': f'{s}_{p}'} for s, p in prot])
print('protected poses (rest + idle)', len(prot))
(S / 'jobs').mkdir(exist_ok=True)
for k, j in jobs.items(): (S / 'jobs' / f'{k}.json').write_text(json.dumps(j)); print(k, len(j['poses']))
print('overlaid', over)
