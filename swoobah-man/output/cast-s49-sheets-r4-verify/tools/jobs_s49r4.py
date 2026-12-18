"""gateotty s49 r4 delta verify: scratch COPIES (md5 asserted) of the r4 export (thief) and the r3 export (thief), and render jobs for MY renderer
(render_s49r3.mjs, byte copy of my r3 one, md5 048c15b1). Written fresh for r4 (not the maker's patched copy of jobs_s49r3.py).
  thief-rest   the 3 rest poses of the r4 json (rest attachments for the 'swapped' tag), vis = rest + idle of the view
  thief-new    every pose of the 7 records r4 changed (hit F, idle_break_b F, move_in_from_b F, caught F, move_hit F / S) + every r4 pose not in r3,
               r4 json + r4 images (plates-v5 stub-L); bits; vis = rest + the 27 idle cells of the view
  thief-r3ctl  every pose of the same 7 records in the r3 sheets, r3 json + r3 images (old stub-L): my r3 baseline on the same instrument
  thief-band   the hit F + idle_break_b F poses of r4 on an IMAGES COPY where front/stub-L and front/stub-R keep alpha only on plate rows 3-20 (the
               root band, v5.1 H-15 / B-9); bits only are used (b64 of F_stub-* = band texels at alpha >= 64)
usage: python jobs_s49r4.py <scratch> <chunk>"""
import json, sys, shutil, hashlib
from pathlib import Path
import numpy as np
from PIL import Image
S = Path(sys.argv[1]); CH = int(sys.argv[2]) if len(sys.argv) > 2 else 150
OUTP = Path(__file__).resolve().parents[2]
R4, R3 = OUTP / 'cast-s49-sheets-r4', OUTP / 'cast-s49-sheets-r3'
md5 = lambda p: hashlib.md5(Path(p).read_bytes()).hexdigest()
def cp(a, b):
    if b.exists(): shutil.rmtree(b)
    shutil.copytree(a, b)
    for f in a.rglob('*'):
        if f.is_file(): assert md5(f) == md5(b / f.relative_to(a)), f
src = S / 'src'
cp(R4 / 'export' / 'thief', src / 'thief4'); cp(R3 / 'export' / 'thief', src / 'thief3')
assert md5(src / 'thief4' / 'thief-proof.json') == '9ef0e69ea79579a497f72e610e82cb20'
assert md5(src / 'thief3' / 'thief-proof.json') == 'bbf6cf1daa91a734d5e212f2cceecf69'
assert md5(src / 'thief4' / 'images' / 'front' / 'stub-L.png') == 'af60394d80afb2a883434eb8f4329912'
# band images copy
cp(src / 'thief4' / 'images', src / 'thief4band')
for f in ('stub-L', 'stub-R'):
    p = src / 'thief4band' / 'front' / f'{f}.png'; a = np.asarray(Image.open(p).convert('RGBA')).copy()
    keep = np.zeros(a.shape[0], bool); keep[3:21] = True; a[~keep, :, 3] = 0; Image.fromarray(a).save(p)
SJ4 = json.loads((R4 / 'sheets.json').read_text(encoding='utf-8')); SJ3 = json.loads((R3 / 'sheets.json').read_text(encoding='utf-8'))
def skins(sj):
    out = {}
    for grp in ('figures', 'partial'):
        for fig, F in sj[grp].items():
            clips = F['clips'] if grp == 'figures' else F
            for clip, bys in clips.items():
                for sk, s in bys.items():
                    for c in s['s49']['cells']:
                        prev = out.setdefault(fig, {}).get(c['pid']); assert prev in (None, sk), (fig, c['pid'], prev, sk); out[fig][c['pid']] = sk
    return out
SK4, SK3 = skins(SJ4)['thief'], skins(SJ3)['thief']
pids = lambda j: [n[2:] for n in json.loads(Path(j).read_text(encoding='utf-8'))['animations'] if n.startswith('p_')]
P4, P3 = pids(src / 'thief4' / 'thief-proof.json'), pids(src / 'thief3' / 'thief-proof.json')
RECS = [('hit', 'front'), ('idle_break_b', 'front'), ('move_in_from_b', 'front'), ('caught', 'front'), ('move_hit', 'front'), ('move_hit', 'side')]
recp = lambda sj: [c['pid'] for cl, sk in RECS for c in sj['figures']['thief']['clips'][cl][sk]['s49']['cells']]
new4 = sorted(set(recp(SJ4)) | (set(P4) - set(P3)))
ctl3 = sorted(set(recp(SJ3)))
restT = {sk: SJ4['partial']['thief']['rest'][sk]['s49']['cells'][0]['pid'] for sk in ('front', 'side', 'back')}
restT3 = {sk: SJ3['partial']['thief']['rest'][sk]['s49']['cells'][0]['pid'] for sk in ('front', 'side', 'back')}
idle4 = {sk: [c['pid'] for c in SJ4['figures']['thief']['clips']['idle'][sk]['s49']['cells']] for sk in ('front', 'side', 'back')}
idle3 = {sk: [c['pid'] for c in SJ3['figures']['thief']['clips']['idle'][sk]['s49']['cells']] for sk in ('front', 'side', 'back')}
assert restT == restT3 and idle4 == idle3
vis = {sk: [restT[sk]] + idle4[sk] for sk in restT}
band = sorted({c['pid'] for cl in ('hit', 'idle_break_b') for c in SJ4['figures']['thief']['clips'][cl]['front']['s49']['cells']})
CT = {'W': 140, 'H': 128, 'rx': 70, 'ry': 108}; UT = 12 * 45 / 55
base = dict(SS=12, canvas=CT, bits=True)
jobs = {}
jobs['thief-rest'] = dict(base, rig='thief', json=str(src / 'thief4' / 'thief-proof.json'), images=str(src / 'thief4' / 'images'), unit=UT,
                          out=str(S / 'r' / 'thief-rest'), vis=vis, poses=[{'pid': p, 'skin': sk} for sk, p in restT.items()])
L = [{'pid': p, 'skin': SK4[p]} for p in new4]
for i in range(0, len(L), CH):
    jobs[f'thief-new-{i // CH}'] = dict(base, rig='thief', json=str(src / 'thief4' / 'thief-proof.json'), images=str(src / 'thief4' / 'images'), unit=UT,
                                        out=str(S / 'r' / 'thief-new'), vis=vis, poses=L[i:i + CH])
L = [{'pid': p, 'skin': SK3[p]} for p in ctl3]
for i in range(0, len(L), CH):
    jobs[f'thief-r3ctl-{i // CH}'] = dict(base, rig='thief', json=str(src / 'thief3' / 'thief-proof.json'), images=str(src / 'thief3' / 'images'), unit=UT,
                                          out=str(S / 'r' / 'thief-r3ctl'), vis=vis, poses=L[i:i + CH])
jobs['thief-band'] = dict(base, rig='thief', json=str(src / 'thief4' / 'thief-proof.json'), images=str(src / 'thief4band'), unit=UT,
                          out=str(S / 'r' / 'thief-band'), vis={'front': vis['front']}, poses=[{'pid': p, 'skin': 'front'} for p in band])
(S / 'jobs').mkdir(exist_ok=True)
for k, j in jobs.items():
    (S / 'jobs' / f'{k}.json').write_text(json.dumps(j)); print(k, len(j['poses']))
json.dump({'new': {'thief': new4}, 'ctl3': ctl3, 'restT': restT, 'restC': {}, 'idleT': idle4, 'SK4': SK4, 'SK3': SK3, 'band': band,
           'r4_not_in_r3': sorted(set(P4) - set(P3)), 'r3_not_in_r4': sorted(set(P3) - set(P4))}, open(S / 'jobs' / 'index.json', 'w'))
