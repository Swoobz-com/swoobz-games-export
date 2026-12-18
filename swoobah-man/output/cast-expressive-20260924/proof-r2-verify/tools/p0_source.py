# gateotty P0-SOURCE: every rig image md5 vs its accepted source (file-map.txt for the thief; plates-v3 > plates-v2 > poseboards S46 copy for cyan)
import hashlib, json, re
from pathlib import Path
CAST = Path(__file__).resolve().parents[2]
R2 = CAST / 'proof-r2' / 'rigs'
md5 = lambda p: hashlib.md5(p.read_bytes()).hexdigest()
out = {'thief': [], 'cyan': []}
for line in (R2 / 'thief' / 'file-map.txt').read_text().splitlines():
    m = re.match(r'(\S+) <- (\S+)', line)
    if not m: continue
    dst, src = m.groups(); d = R2 / 'thief' / 'images' / dst
    if src.startswith('composite'): continue
    s = CAST / src
    if not s.exists(): s = CAST / 'plates-v2' / 'thief' / src.split('plates-v2/thief/')[-1] if 'plates-v2' in src else s
    out['thief'].append({'rig': dst, 'src': src, 'exists': s.exists(), 'equal': s.exists() and md5(s) == md5(d)})
# the last mapping wins (side/cloak-L listed twice): keep only the last row per rig file
last = {}
for r in out['thief']: last[r['rig']] = r
out['thief'] = list(last.values())
for f in sorted((R2 / 'cyan' / 'images').glob('*.png')):
    for base in (CAST / 'plates-v3' / 'cyan' / 'images', CAST / 'plates-v2' / 'cyan' / 'images', CAST / 'poseboards' / 'cyan' / 'images'):
        s = base / f.name
        if s.exists():
            out['cyan'].append({'rig': f.name, 'src': str(s.relative_to(CAST)), 'equal': md5(s) == md5(f)}); break
    else:
        out['cyan'].append({'rig': f.name, 'src': None, 'equal': False})
json.dump(out, open(CAST / 'proof-r2-verify' / 'data' / 'p0_source.json', 'w'), indent=1)
for k, v in out.items():
    print(k, len(v), 'equal', sum(r['equal'] for r in v), [r for r in v if not r['equal']])
