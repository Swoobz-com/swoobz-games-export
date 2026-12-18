"""gateotty s49 r3 verify: lineage r1 -> r2 -> r3 from the files themselves.
(1) sheets.json record diff: for every (figure, clip, skin) of r1 / r2, is the r3 record equal (every field incl. s49 cells), and if not, which
    fields differ; records added / removed.
(2) sheet PNG cell diff: every r1 / r2 cell vs the r3 cell of the SAME pid (anywhere in r3), decoded RGBA, max |d| and differing px; cells whose
    pid is gone are listed (the D4 cell).
(3) the r2 -> r3 json: every r2 p_ animation text-equal in r3 (json.dumps sort_keys), non-animation top-level keys equal, images md5 equal.
usage: python lineage.py <output dir> <out json>"""
import json, sys, hashlib
from pathlib import Path
import numpy as np
from PIL import Image
O = Path(sys.argv[1]); OUT = Path(sys.argv[2])
RR = {'r1': O / 'cast-s49-sheets', 'r2': O / 'cast-s49-sheets-r2', 'r3': O / 'cast-s49-sheets-r3'}
SJ = {k: json.loads((v / 'sheets.json').read_text()) for k, v in RR.items()}
md5 = lambda p: hashlib.md5(Path(p).read_bytes()).hexdigest()
def recs(sj):
    out = {}
    for fig, F in sj['figures'].items():
        for clip, bys in F['clips'].items():
            for sk, s in bys.items(): out[(fig, clip, sk)] = s
    return out
REC = {k: recs(v) for k, v in SJ.items()}
res = {'record_diff': {}, 'cell_diff': {}, 'json': {}}
imc = {}
def img(tag, f):
    k = (tag, f)
    if k not in imc: imc[k] = np.asarray(Image.open(RR[tag] / f).convert('RGBA')).astype(int)
    return imc[k]
r3cells = {}
for (fig, clip, sk), s in REC['r3'].items():
    for i, c in enumerate(s['s49']['cells']):
        pass  # cell position = sheet column (keys n/wf/ff/j are record-specific labels)
        r3cells.setdefault((fig, c['pid']), (s['file'], i, s['cell']))
for old in ('r1', 'r2'):
    rd = {'same': 0, 'differ': [], 'removed': [], 'added_in_r3': []}
    for key, s in REC[old].items():
        if key not in REC['r3']: rd['removed'].append('/'.join(key)); continue
        t = REC['r3'][key]
        if json.dumps(s, sort_keys=True) == json.dumps(t, sort_keys=True): rd['same'] += 1
        else:
            fl = sorted(k for k in set(s) | set(t) if json.dumps(s.get(k), sort_keys=True) != json.dumps(t.get(k), sort_keys=True))
            det = {}
            if 's49' in fl:
                sc, tc = s['s49'].get('cells', []), t['s49'].get('cells', [])
                det['cells_changed'] = [[i, a['pid'], b['pid']] for i, (a, b) in enumerate(zip(sc, tc)) if a != b]
                det['s49_keys_changed'] = sorted(k for k in set(s['s49']) | set(t['s49']) if json.dumps(s['s49'].get(k), sort_keys=True) != json.dumps(t['s49'].get(k), sort_keys=True))
            rd['differ'].append({'rec': '/'.join(key), 'fields': fl, **det})
    rd['added_in_r3'] = ['/'.join(k) for k in REC['r3'] if k not in REC[old]]
    res['record_diff'][f'{old}->r3'] = rd
    cd = {'cells': 0, 'identical': 0, 'differ': [], 'pid_gone': []}
    for (fig, clip, sk), s in REC[old].items():
        a = img(old, s['file']); cw, ch = s['cell']
        for i, c in enumerate(s['s49']['cells']):
            c = dict(c, n=i); cd['cells'] += 1
            loc = r3cells.get((fig, c['pid']))
            if loc is None: cd['pid_gone'].append([fig, clip, sk, c['n'], c['pid']]); continue
            f3, n3, cell3 = loc
            if cell3 != s['cell']: cd['differ'].append([fig, clip, sk, c['n'], 'cell size', cell3]); continue
            b = img('r3', f3)
            x = a[:, c['n'] * cw:(c['n'] + 1) * cw]; y = b[:, n3 * cw:(n3 + 1) * cw]
            d = np.abs(x - y).max()
            if d == 0: cd['identical'] += 1
            else: cd['differ'].append([fig, clip, sk, c['n'], int(d), int((np.abs(x - y).max(-1) > 0).sum())])
    res['cell_diff'][f'{old}->r3'] = cd
    # whole-file identity for same-named sheet files
    same, diff = [], []
    for (fig, clip, sk), s in REC[old].items():
        f = RR[old] / s['file']; g = RR['r3'] / s['file']
        if g.exists(): (same if md5(f) == md5(g) else diff).append(s['file'])
    res['cell_diff'][f'{old}->r3']['file_md5_same'] = len(same); res['cell_diff'][f'{old}->r3']['file_md5_differ'] = diff
# (3) json r2 -> r3
for fig in ('thief', 'cyan'):
    j2 = json.loads((RR['r2'] / 'export' / fig / f'{fig}-proof.json').read_text()); j3 = json.loads((RR['r3'] / 'export' / fig / f'{fig}-proof.json').read_text())
    a2, a3 = j2['animations'], j3['animations']
    eq = [n for n in a2 if n in a3 and json.dumps(a2[n], sort_keys=True) == json.dumps(a3[n], sort_keys=True)]
    ne = [n for n in a2 if n in a3 and n not in eq]; rm = [n for n in a2 if n not in a3]; ad = [n for n in a3 if n not in a2]
    top = {k: json.dumps(j2.get(k), sort_keys=True) == json.dumps(j3.get(k), sort_keys=True) for k in set(j2) | set(j3) if k != 'animations'}
    i2, i3 = RR['r2'] / 'export' / fig / 'images', RR['r3'] / 'export' / fig / 'images'
    ims = sorted(str(p.relative_to(i2)) for p in i2.rglob('*.png')); ims3 = sorted(str(p.relative_to(i3)) for p in i3.rglob('*.png'))
    imd = [p for p in ims if p in ims3 and md5(i2 / p) != md5(i3 / p)]
    order_kept = [n for n in a3 if n in a2] == [n for n in a2 if n in a3]
    res['json'][fig] = {'r2_anims': len(a2), 'r3_anims': len(a3), 'equal': len(eq), 'changed': ne, 'removed': rm, 'added': len(ad),
                        'added_non_p': [n for n in ad if not n.startswith('p_')], 'top_level_equal': top, 'order_kept': order_kept,
                        'images_r2': len(ims), 'images_r3': len(ims3), 'images_differ': imd, 'images_only_r3': [p for p in ims3 if p not in ims]}
OUT.write_text(json.dumps(res, indent=1))
for k, v in res['record_diff'].items(): print(k, 'same', v['same'], 'differ', v['differ'][:6], 'removed', v['removed'], 'added', len(v['added_in_r3']))
for k, v in res['cell_diff'].items(): print(k, {kk: (vv if not isinstance(vv, list) else (len(vv), vv[:8])) for kk, vv in v.items()})
for k, v in res['json'].items(): print(k, v)
