"""plates-v4b: cyan scratch copy of the proof-r3 EXPORT (md5 asserted) + optional image overlay; jobs for rv.mjs.
usage: python cyanjobs.py <scratch> <overlay dir or 'old'> <tag> [pid:skin:key[:hideRe] ...]   (no pids -> every p_ pose, png + atts only)"""
import json, sys, shutil, hashlib
from pathlib import Path
S = Path(sys.argv[1]); VAR = sys.argv[2]; TAG = sys.argv[3]
CAST = Path(__file__).resolve().parents[2]; P3 = CAST / 'proof-r3'
md5 = lambda p: hashlib.md5(Path(p).read_bytes()).hexdigest()
dst = S / 'src' / TAG
if dst.exists(): shutil.rmtree(dst)
shutil.copytree(P3 / 'export' / 'cyan', dst)
for f in (P3 / 'export' / 'cyan').rglob('*'):
    if f.is_file(): assert md5(f) == md5(dst / f.relative_to(P3 / 'export' / 'cyan')), f
if VAR != 'old':
    for f in Path(VAR).glob('*.png'): assert (dst / 'images' / f.name).exists(); shutil.copyfile(f, dst / 'images' / f.name)
PC = json.loads((P3 / 'build' / 'poses-cyan.json').read_text())
doc = json.loads((dst / 'cyan-proof.json').read_text())
if len(sys.argv) > 4: poses = [dict(zip(('pid', 'skin', 'key', 'hideRe'), a.split(':'))) for a in sys.argv[4:]]
else: poses = [{'pid': n[2:], 'skin': PC.get(n[2:], {}).get('skin', 'front')} for n in doc['animations'] if n.startswith('p_')]
PCAND = json.loads((P3 / 'build' / 'production-candidates.json').read_text())
j = dict(rig='cyan', json=str(dst / 'cyan-proof.json'), images=str(dst / 'images'), unit=12 * PCAND['cyan_px_per_rig'], SS=12,
         canvas={'W': 140, 'H': 128, 'rx': 70, 'ry': 108}, out=str(S / 'r' / f'{TAG}'), rest={}, bits=False, poses=poses)
(S / 'jobs').mkdir(exist_ok=True); (S / 'jobs' / f'{TAG}.json').write_text(json.dumps(j)); print(TAG, len(poses))
