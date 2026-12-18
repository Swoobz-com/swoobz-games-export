"""gateotty s49 r4 delta verify: internal consistency of the r4 folder after an interrupted + resumed build (read only).
 C1 sheets.json s49.export_md5 == the md5 of the export json files on disk
 C2 every record file exists, PNG size == frames * cell_w x cell_h; every cell pid is a p_ animation of that figure's export json
 C3 orphans: PNGs under thief/ cyan/ partial/ that no record names; export p_ animations that no cell names
 C4 mtimes: every sheet PNG and sheets.json is newer than the final export json (else it may come from the interrupted run)
 C5 NEW-ACTIONS-PROOF.html: every src/href exists; every proof/*.mp4 newer than the export json
 C6 proof/gv/l2-run-new-<pid12>-<n>.png: pid prefix present in the r4 thief json; mtime
 C7 which export md5 each build/*.json and build/verifier/*.json names (stale = the interrupted 923886c7 / 7441701c)
usage: python consistency.py <r4 dir> <out json>"""
import json, sys, hashlib, re, os
from pathlib import Path
from PIL import Image
R = Path(sys.argv[1]); OUT = Path(sys.argv[2])
md5 = lambda p: hashlib.md5(Path(p).read_bytes()).hexdigest()
SJ = json.loads((R / 'sheets.json').read_text(encoding='utf-8'))
EX = {f: R / 'export' / f / f'{f}-proof.json' for f in ('thief', 'cyan')}
res = {}
res['C1'] = {f: {'sheets.json': SJ['s49']['export_md5'][f], 'disk': md5(EX[f])} for f in EX}
res['C1_ok'] = all(v['sheets.json'] == v['disk'] for v in res['C1'].values())
anims = {f: set(n[2:] for n in json.loads(EX[f].read_text(encoding='utf-8'))['animations'] if n.startswith('p_')) for f in EX}
t_ex = max(os.path.getmtime(EX[f]) for f in EX if f == 'thief')
bad, named_files, used = [], set(), {f: set() for f in EX}
old_png = []
def rec_iter():
    for fig, F in SJ['figures'].items():
        for clip, bys in F['clips'].items():
            for sk, s in bys.items(): yield fig, clip, sk, s
    for fig, F in SJ['partial'].items():
        for clip, bys in F.items():
            for sk, s in bys.items(): yield fig, clip, sk, s
n_rec = 0
for fig, clip, sk, s in rec_iter():
    n_rec += 1
    p = R / s['file']; named_files.add(p.resolve())
    if not p.exists(): bad.append([fig, clip, sk, 'missing file']); continue
    W, H = Image.open(p).size; cells = s['s49']['cells']
    if (W, H) != (s['frames'] * s['cell'][0], s['cell'][1]): bad.append([fig, clip, sk, 'size', [W, H], s['frames'], s['cell']])
    if len(cells) != s['frames']: bad.append([fig, clip, sk, 'cells != frames', len(cells), s['frames']])
    for c in cells:
        used[fig].add(c['pid'])
        if c['pid'] not in anims[fig]: bad.append([fig, clip, sk, 'pid not in export', c['pid']])
    if os.path.getmtime(p) < t_ex: old_png.append([s['file'], round(t_ex - os.path.getmtime(p))])
res['C2'] = {'records': n_rec, 'problems': bad}
disk = [p.resolve() for d in ('thief', 'cyan', 'partial') for p in (R / d).rglob('*.png')]
res['C3'] = {'pngs_on_disk': len(disk), 'orphan_pngs': [str(p) for p in disk if p not in named_files],
             'export_anims_not_in_any_cell': {f: sorted(anims[f] - used[f]) for f in EX}}
res['C4'] = {'export_thief_mtime': t_ex, 'sheet_pngs_older_than_export': old_png,
             'sheets.json_newer': os.path.getmtime(R / 'sheets.json') >= t_ex}
html = (R / 'NEW-ACTIONS-PROOF.html').read_text(encoding='utf-8')
refs = sorted(set(re.findall(r'(?:src|href)="([^"#:]+)"', html)))
res['C5'] = {'refs': len(refs), 'missing': [r for r in refs if not (R / r).exists()],
             'older_than_export': [r for r in refs if (R / r).exists() and os.path.getmtime(R / r) < t_ex],
             'mp4_older_than_export': [p.name for p in (R / 'proof').glob('*.mp4') if os.path.getmtime(p) < t_ex],
             'proof_files_not_referenced': [p.name for p in (R / 'proof').glob('*') if p.is_file() and not any(p.name in r for r in refs)]}
gv = []
for p in sorted((R / 'proof' / 'gv').glob('*.png')):
    m = re.match(r'l2-run-new-([0-9a-f]{12})-(\d+)\.png', p.name)
    if not m: gv.append([p.name, 'unparsed']); continue
    hit = [a for a in anims['thief'] if a.startswith(m.group(1))]
    if not hit or os.path.getmtime(p) < t_ex: gv.append([p.name, 'pid in r4 json' if hit else 'PID NOT IN r4 JSON', 'older than export' if os.path.getmtime(p) < t_ex else 'newer'])
res['C6'] = {'gv_files': len(list((R / 'proof' / 'gv').glob('*.png'))), 'suspect': gv}
names = {}
for p in sorted(list((R / 'build').glob('*.json')) + list((R / 'build' / 'verifier').glob('*.json'))):
    t = p.read_text(encoding='utf-8', errors='replace')
    names[str(p.relative_to(R))] = {k: (k in t) for k in ('9ef0e69e', '923886c7', '1fba4bfc', '7441701c')}
res['C7'] = {k: v for k, v in names.items() if v['923886c7'] or v['7441701c']}
res['C7_final_named'] = [k for k, v in names.items() if v['9ef0e69e'] or v['1fba4bfc']]
man = (R / 'export' / 'MANIFEST.md').read_text(encoding='utf-8')
res['C8_manifest'] = {h: (h in man) for h in ('9ef0e69e', '923886c7', 'af60394d', '46dfe6e0')}
OUT.write_text(json.dumps(res, indent=1))
print(json.dumps(res, indent=1)[:6000])
