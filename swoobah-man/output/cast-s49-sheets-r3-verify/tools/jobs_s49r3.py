"""gateotty s49 r3 verify: scratch COPIES (md5 asserted) of the r3 export (thief + cyan) and the r2 export, and render jobs for MY renderer
(render_s49r3.mjs = byte copy of my r3b/r3c render_r3bv.mjs, only the two relative paths made absolute).
  thief-new   every p_ pose of the r3 thief json that is NOT in the r2 json (the new actions + the D4 cell), bits, R9 COMP vis maps
              (rest + the 27 idle cells of the view, pids read from sheets.json idle records + partial rest), 140 x 128 game px, SS 12
  thief-d4r2  the r2 D4 pose (removed in r3) from the r2 json, same settings (control: the pre-fix cut edge must show)
  cyan-new    every p_ pose of the r3 cyan json not in the r2 json + the 3 rest poses, bits, vis = rest per view
Pose -> skin from sheets.json cells (every pose a playable cell or partial rest names). usage: python jobs_s49r3.py <scratch> <chunk>"""
import json, sys, shutil, hashlib
from pathlib import Path
S = Path(sys.argv[1]); CH = int(sys.argv[2]) if len(sys.argv) > 2 else 250
OUTP = Path(__file__).resolve().parents[2]
R3, R2 = OUTP / 'cast-s49-sheets-r3', OUTP / 'cast-s49-sheets-r2'
md5 = lambda p: hashlib.md5(Path(p).read_bytes()).hexdigest()
def cp(a, b):
    if b.exists(): shutil.rmtree(b)
    shutil.copytree(a, b)
    for f in a.rglob('*'):
        if f.is_file(): assert md5(f) == md5(b / f.relative_to(a)), f
src = S / 'src'
for fig in ('thief', 'cyan'):
    cp(R3 / 'export' / fig, src / f'{fig}3'); cp(R2 / 'export' / fig, src / f'{fig}2')
assert md5(src / 'thief3' / 'thief-proof.json') == 'bbf6cf1daa91a734d5e212f2cceecf69'
assert md5(src / 'cyan3' / 'cyan-proof.json') == '46dfe6e08627ff5e0a7655f995938e9e'
assert md5(src / 'thief2' / 'thief-proof.json') == 'e717e87e0c2b1d7299579f2c31c6d02a'
assert md5(src / 'cyan2' / 'cyan-proof.json') == '1c47967f6c21d63ee5b2ecae9e4ee253'
SJ = json.loads((R3 / 'sheets.json').read_text()); SJ2 = json.loads((R2 / 'sheets.json').read_text())
def skins(sj):
    out = {}
    for grp in ('figures', 'partial'):
        for fig, F in sj[grp].items():
            clips = F['clips'] if grp == 'figures' else F
            for clip, bys in clips.items():
                for sk, s in bys.items():
                    for c in s['s49']['cells']:
                        prev = out.setdefault(fig, {}).get(c['pid'])
                        assert prev in (None, sk), (fig, c['pid'], prev, sk)
                        out[fig][c['pid']] = sk
    return out
SK3, SK2 = skins(SJ), skins(SJ2)
def pids(j): return [n[2:] for n in json.loads(Path(j).read_text())['animations'] if n.startswith('p_')]
P3 = {f: pids(src / f'{f}3' / f'{f}-proof.json') for f in ('thief', 'cyan')}
P2 = {f: pids(src / f'{f}2' / f'{f}-proof.json') for f in ('thief', 'cyan')}
new = {f: [p for p in P3[f] if p not in set(P2[f])] for f in P3}
gone = {f: [p for p in P2[f] if p not in set(P3[f])] for f in P3}
unref = {f: [p for p in P3[f] if p not in SK3[f]] for f in P3}
print('new', {f: len(v) for f, v in new.items()}, 'gone', gone, 'json poses not in any sheet cell', {f: len(v) for f, v in unref.items()})
restT = {sk: SJ['partial']['thief']['rest'][sk]['s49']['cells'][0]['pid'] for sk in ('front', 'side', 'back')}
restC = {sk: SJ['partial']['cyan']['rest'][sk]['s49']['cells'][0]['pid'] for sk in ('front', 'side', 'back')}
idleT = {sk: [c['pid'] for c in SJ['figures']['thief']['clips']['idle'][sk]['s49']['cells']] for sk in ('front', 'side', 'back')}
visT = {sk: [restT[sk]] + idleT[sk] for sk in restT}
REF = json.loads((OUTP / 'cast-expressive-20260924' / 'proof-r3c' / 'build' / 'rest-pids.json').read_text())
chk = {'rest_thief_same_as_r3c': restT == {'front': REF['thief']['F'], 'side': REF['thief']['S'], 'back': REF['thief']['B']},
       'rest_cyan_same_as_r3c': restC == {'front': REF['cyan']['F'], 'side': REF['cyan']['S'], 'back': REF['cyan']['B']},
       'idle_thief_same_as_r3c': all(idleT[{'F': 'front', 'S': 'side', 'B': 'back'}[v]] == REF['thief_idle_all'][v] for v in 'FSB')}
print(chk)
CT = {'W': 140, 'H': 128, 'rx': 70, 'ry': 108}; UT = 12 * 45 / 55; UC = 12 * 0.5
base = dict(SS=12, canvas=CT, bits=True)
jobs = {}
tn = [{'pid': p, 'skin': SK3['thief'][p]} for p in new['thief']]
for i in range(0, len(tn), CH):
    jobs[f'thief-new-{i // CH}'] = dict(base, rig='thief', json=str(src / 'thief3' / 'thief-proof.json'), images=str(src / 'thief3' / 'images'), unit=UT,
                                        out=str(S / 'r' / 'thief-new'), vis=visT, poses=tn[i:i + CH])
jobs['thief-d4r2'] = dict(base, rig='thief', json=str(src / 'thief2' / 'thief-proof.json'), images=str(src / 'thief2' / 'images'), unit=UT,
                          out=str(S / 'r' / 'thief-d4r2'), vis={'front': visT['front']}, poses=[{'pid': p, 'skin': SK2['thief'][p]} for p in gone['thief']])
cn = [{'pid': p, 'skin': SK3['cyan'][p]} for p in new['cyan']] + [{'pid': p, 'skin': sk} for sk, p in restC.items()]
for i in range(0, len(cn), CH):
    jobs[f'cyan-new-{i // CH}'] = dict(base, rig='cyan', json=str(src / 'cyan3' / 'cyan-proof.json'), images=str(src / 'cyan3' / 'images'), unit=UC,
                                       out=str(S / 'r' / 'cyan-new'), vis={sk: [p] for sk, p in restC.items()}, poses=cn[i:i + CH])
(S / 'jobs').mkdir(exist_ok=True)
for k, j in jobs.items():
    (S / 'jobs' / f'{k}.json').write_text(json.dumps(j)); print(k, len(j['poses']))
json.dump({'new': new, 'gone': gone, 'unref': unref, 'SK3': SK3, 'restT': restT, 'restC': restC, 'idleT': idleT, 'checks': chk}, open(S / 'jobs' / 'index.json', 'w'))
