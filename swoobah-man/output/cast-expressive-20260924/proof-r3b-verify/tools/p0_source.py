# gateotty r3b P0-SOURCE: every EXPORT image md5 vs its accepted source (file-map.txt, last mapping wins: plates-v4b > v4 > v3 > v2);
# cyan: grin plates vs plates-v4b, every other cyan image byte-identical to proof-r3 export (calm smile / o unchanged, R2 of the ruling).
# Also: export == rigs byte identity; far arm (S_stub-R side) absent from images and json.
import hashlib, json, re
from pathlib import Path
CAST = Path(__file__).resolve().parents[2]
EX = CAST / 'proof-r3b' / 'export'; RG = CAST / 'proof-r3b' / 'rigs'; R3 = CAST / 'proof-r3' / 'export'
md5 = lambda p: hashlib.md5(p.read_bytes()).hexdigest()
last = {}
for line in (RG / 'thief' / 'file-map.txt').read_text().splitlines():
    m = re.match(r'(\S+) <- (\S+)', line)
    if m: last[m.group(1)] = m.group(2)
out = {'thief': [], 'cyan': [], 'export_eq_rigs': [], 'thief_vs_r3': []}
for f in sorted((EX / 'thief' / 'images').rglob('*.png')):
    rel = f.relative_to(EX / 'thief' / 'images').as_posix(); src = last.get(rel)
    if src is None or src.startswith('composite'):
        s = R3 / 'thief' / 'images' / rel; tag = 'proof-r3 export copy (P0-passed r3)'
    else:
        s = CAST / src; tag = src
    out['thief'].append({'file': rel, 'src': tag, 'exists': s.exists(), 'equal': s.exists() and md5(s) == md5(f)})
    o = R3 / 'thief' / 'images' / rel
    out['thief_vs_r3'].append({'file': rel, 'same_as_r3': o.exists() and md5(o) == md5(f)})
for f in sorted((EX / 'cyan' / 'images').glob('*.png')):
    if f.name.startswith('mouth-grin'):
        s = CAST / 'plates-v4b' / 'cyan' / 'images' / f.name; tag = 'plates-v4b (R2 grin plate)'
    else:
        s = R3 / 'cyan' / 'images' / f.name; tag = 'proof-r3 export (unchanged)'
    o = R3 / 'cyan' / 'images' / f.name
    out['cyan'].append({'file': f.name, 'src': tag, 'equal': s.exists() and md5(s) == md5(f), 'same_as_r3': o.exists() and md5(o) == md5(f)})
for f in sorted(EX.rglob('*')):
    if f.is_file() and f.name != 'MANIFEST.md':
        g = RG / f.relative_to(EX); out['export_eq_rigs'].append({'file': f.relative_to(EX).as_posix(), 'equal': g.exists() and md5(g) == md5(f)})
dt = (EX / 'thief' / 'thief-proof.json').read_text()
out['far_arm'] = {'side_stub_R_png_in_export': (EX / 'thief' / 'images' / 'side' / 'stub-R.png').exists(),
                  'text_S_stub-R_count': dt.count('"S_stub-R"'), 'text_side/stub-R_count': dt.count('side/stub-R')}
d = json.loads(dt)
out['far_arm']['slots'] = [s['name'] for s in d['slots'] if s['name'] == 'S_stub-R' or s.get('bone') == 'S_stub-R']
out['far_arm']['bone_present'] = any(b['name'] == 'S_stub-R' for b in d['bones'])
atts = []
for sk in d['skins']:
    for sl, a in sk.get('attachments', {}).items():
        for an, av in a.items():
            if 'stub-R' in an or 'stub-R' in str(av.get('path', '')): atts.append([sk['name'], sl, an])
out['far_arm']['stub_R_attachments_by_skin'] = atts
ch = set()
for an, a in d['animations'].items():
    for k in ('bones', 'slots'):
        if 'S_stub-R' in a.get(k, {}): ch.add((an, k))
out['far_arm']['S_stub-R_channels'] = len(ch)
json.dump(out, open(CAST / 'proof-r3b-verify' / 'data' / 'p0_source.json', 'w'), indent=1)
for k, v in out.items():
    if isinstance(v, list): print(k, len(v), 'equal', sum(r.get('equal', r.get('same_as_r3')) for r in v), [r for r in v if not r.get('equal', r.get('same_as_r3'))])
print(json.dumps(out['far_arm']))
