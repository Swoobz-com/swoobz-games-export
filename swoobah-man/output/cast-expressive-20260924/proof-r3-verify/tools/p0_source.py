# gateotty r3 P0-SOURCE: every EXPORT image md5 vs its accepted source (file-map.txt, last mapping wins; plates-v4 > v3 > v2);
# back/cloak composite + cyan images vs the R2 rig copies that passed P0 in round 2. Also export == rigs byte-identity.
import hashlib, json, re
from pathlib import Path
CAST = Path(__file__).resolve().parents[2]
EX = CAST / 'proof-r3' / 'export'; RG = CAST / 'proof-r3' / 'rigs'; R2 = CAST / 'proof-r2' / 'rigs'
md5 = lambda p: hashlib.md5(p.read_bytes()).hexdigest()
last = {}
for line in (RG / 'thief' / 'file-map.txt').read_text().splitlines():
    m = re.match(r'(\S+) <- (\S+)', line)
    if m: last[m.group(1)] = m.group(2)
out = {'thief': [], 'cyan': [], 'export_eq_rigs': []}
for f in sorted((EX / 'thief' / 'images').rglob('*.png')):
    rel = f.relative_to(EX / 'thief' / 'images').as_posix(); src = last.get(rel)
    if src is None or src.startswith('composite'):
        s = R2 / 'thief' / 'images' / rel; tag = 'R2 rig copy (P0-passed r2)'
    else:
        s = CAST / src; tag = src
    out['thief'].append({'file': rel, 'src': tag, 'exists': s.exists(), 'equal': s.exists() and md5(s) == md5(f)})
for f in sorted((EX / 'cyan' / 'images').glob('*.png')):
    s = R2 / 'cyan' / 'images' / f.name
    out['cyan'].append({'file': f.name, 'src': 'proof-r2/rigs/cyan/images (P0-passed r2)', 'equal': s.exists() and md5(s) == md5(f)})
for f in sorted(EX.rglob('*')):
    if f.is_file() and f.name != 'MANIFEST.md':
        g = RG / f.relative_to(EX); out['export_eq_rigs'].append({'file': f.relative_to(EX).as_posix(), 'equal': g.exists() and md5(g) == md5(f)})
json.dump(out, open(CAST / 'proof-r3-verify' / 'data' / 'p0_source.json', 'w'), indent=1)
for k, v in out.items(): print(k, len(v), 'equal', sum(r['equal'] for r in v), [r for r in v if not r['equal']])
