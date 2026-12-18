"""gateotty s49 r4 delta verify: r3 -> r4 lineage from the files (read only).
 L1 sheets.json: every r3 record vs the r4 record (all fields; which fields differ; which cells change pid); records added / removed; top-level keys
 L2 cells at the SAME record position: r3 cell vs r4 cell decoded RGBA -> identical / pid-same-pixels-differ (plate-only) / pid-changed
 L3 whole-file md5 per sheet PNG
 L4 export json: r3 p_ animations text-equal in r4, removed, added; non-animation keys; images md5; r4 minus added == r3 minus removed (bytes of a
    canonical dump); cyan json md5
 L5 partial records the same way
usage: python lineage4.py <output dir> <out json>"""
import json, sys, hashlib
from pathlib import Path
import numpy as np
from PIL import Image
O = Path(sys.argv[1]); OUT = Path(sys.argv[2])
RR = {'r3': O / 'cast-s49-sheets-r3', 'r4': O / 'cast-s49-sheets-r4'}
SJ = {k: json.loads((v / 'sheets.json').read_text(encoding='utf-8')) for k, v in RR.items()}
md5 = lambda p: hashlib.md5(Path(p).read_bytes()).hexdigest()
def recs(sj):
    out = {}
    for fig, F in sj['figures'].items():
        for clip, bys in F['clips'].items():
            for sk, s in bys.items(): out[('fig', fig, clip, sk)] = s
    for fig, F in sj['partial'].items():
        for clip, bys in F.items():
            for sk, s in bys.items(): out[('partial', fig, clip, sk)] = s
    return out
REC = {k: recs(v) for k, v in SJ.items()}
res = {'L1': {'same': [], 'differ': [], 'removed': [], 'added': []}, 'L2': {}, 'L3': {}, 'L4': {}}
top = {k: json.dumps(SJ['r3'].get(k), sort_keys=True) == json.dumps(SJ['r4'].get(k), sort_keys=True) for k in set(SJ['r3']) | set(SJ['r4'])}
res['L1']['top_level_equal'] = top
if not top.get('s49', True):
    a, b = SJ['r3']['s49'], SJ['r4']['s49']; res['L1']['s49_keys_differ'] = sorted(k for k in set(a) | set(b) if json.dumps(a.get(k), sort_keys=True) != json.dumps(b.get(k), sort_keys=True))
for fig in SJ['r3']['figures']:
    a, b = SJ['r3']['figures'][fig], SJ['r4']['figures'][fig]
    res['L1'][f'figure_keys_differ_{fig}'] = sorted(k for k in set(a) | set(b) if k != 'clips' and json.dumps(a.get(k), sort_keys=True) != json.dumps(b.get(k), sort_keys=True))
for key, s in REC['r3'].items():
    name = '/'.join(key[1:]) + (' (partial)' if key[0] == 'partial' else '')
    if key not in REC['r4']: res['L1']['removed'].append(name); continue
    t = REC['r4'][key]
    if json.dumps(s, sort_keys=True) == json.dumps(t, sort_keys=True): res['L1']['same'].append(name)
    else:
        fl = sorted(k for k in set(s) | set(t) if json.dumps(s.get(k), sort_keys=True) != json.dumps(t.get(k), sort_keys=True))
        d = {'rec': name, 'fields': fl}
        sc, tc = s['s49']['cells'], t['s49']['cells']
        d['cells_pid_changed'] = [i for i, (x, y) in enumerate(zip(sc, tc)) if x['pid'] != y['pid']]
        d['s49_keys'] = sorted(k for k in set(s['s49']) | set(t['s49']) if json.dumps(s['s49'].get(k), sort_keys=True) != json.dumps(t['s49'].get(k), sort_keys=True))
        if 'drive' in d['s49_keys']: d['drive'] = [s['s49'].get('drive'), t['s49'].get('drive')]
        res['L1']['differ'].append(d)
res['L1']['added'] = ['/'.join(k[1:]) for k in REC['r4'] if k not in REC['r3']]
cnt = {'identical': 0, 'pid_same_pixels_differ': [], 'pid_changed': [], 'size_changed': []}
for key, s in REC['r3'].items():
    if key not in REC['r4']: continue
    t = REC['r4'][key]; name = '/'.join(key[1:])
    a = np.asarray(Image.open(RR['r3'] / s['file']).convert('RGBA')).astype(int); b = np.asarray(Image.open(RR['r4'] / t['file']).convert('RGBA')).astype(int)
    res['L3'][name] = md5(RR['r3'] / s['file']) == md5(RR['r4'] / t['file'])
    if s['cell'] != t['cell'] or a.shape != b.shape: cnt['size_changed'].append(name); continue
    cw = s['cell'][0]
    for i, (x, y) in enumerate(zip(s['s49']['cells'], t['s49']['cells'])):
        ca, cb = a[:, i * cw:(i + 1) * cw], b[:, i * cw:(i + 1) * cw]; dm = int(np.abs(ca - cb).max()); npx = int((np.abs(ca - cb).max(-1) > 0).sum())
        if x['pid'] != y['pid']: cnt['pid_changed'].append([name, i, x['pid'], y['pid'], dm, npx])
        elif dm: cnt['pid_same_pixels_differ'].append([name, i, x['pid'], dm, npx])
        else: cnt['identical'] += 1
res['L2'] = cnt
res['L3_summary'] = {'same_md5': sum(res['L3'].values()), 'differ': [k for k, v in res['L3'].items() if not v]}
for fig in ('thief', 'cyan'):
    j3 = json.loads((RR['r3'] / 'export' / fig / f'{fig}-proof.json').read_text(encoding='utf-8')); j4 = json.loads((RR['r4'] / 'export' / fig / f'{fig}-proof.json').read_text(encoding='utf-8'))
    a3, a4 = j3['animations'], j4['animations']
    eq = [n for n in a3 if n in a4 and json.dumps(a3[n], sort_keys=True) == json.dumps(a4[n], sort_keys=True)]
    ne = [n for n in a3 if n in a4 and n not in eq]; rm = [n for n in a3 if n not in a4]; ad = [n for n in a4 if n not in a3]
    topk = {k: json.dumps(j3.get(k), sort_keys=True) == json.dumps(j4.get(k), sort_keys=True) for k in set(j3) | set(j4) if k != 'animations'}
    i3, i4 = RR['r3'] / 'export' / fig / 'images', RR['r4'] / 'export' / fig / 'images'
    im3 = sorted(str(p.relative_to(i3)) for p in i3.rglob('*.png')); im4 = sorted(str(p.relative_to(i4)) for p in i4.rglob('*.png'))
    imd = [p for p in im3 if p in im4 and md5(i3 / p) != md5(i4 / p)]
    # r4 minus added == r3 minus removed
    k3 = dict(j3); k3['animations'] = {n: v for n, v in a3.items() if n not in rm}
    k4 = dict(j4); k4['animations'] = {n: v for n, v in a4.items() if n not in ad}
    order_kept = [n for n in a4 if n in a3] == [n for n in a3 if n in a4]
    res['L4'][fig] = {'md5_r3': md5(RR['r3'] / 'export' / fig / f'{fig}-proof.json'), 'md5_r4': md5(RR['r4'] / 'export' / fig / f'{fig}-proof.json'),
                      'r3_anims': len(a3), 'r4_anims': len(a4), 'equal': len(eq), 'changed_same_name': ne, 'removed': len(rm), 'added': len(ad),
                      'added_non_p': [n for n in ad if not n.startswith('p_')], 'top_level_equal': topk, 'order_kept': order_kept,
                      'minus_equal': json.dumps(k3, sort_keys=True) == json.dumps(k4, sort_keys=True),
                      'images_r3': len(im3), 'images_r4': len(im4), 'images_differ': imd, 'images_only_r4': [p for p in im4 if p not in im3],
                      'removed_list': [n[2:] for n in rm], 'added_list': [n[2:] for n in ad]}
OUT.write_text(json.dumps(res, indent=1))
print('L1 same', len(res['L1']['same']), 'differ', [(d['rec'], d['fields'], d['s49_keys'], len(d['cells_pid_changed'])) for d in res['L1']['differ']])
print('L1 removed', res['L1']['removed'], 'added', res['L1']['added'], 'top', res['L1']['top_level_equal'], res['L1'].get('s49_keys_differ'))
print('L1 fig keys', {k: v for k, v in res['L1'].items() if k.startswith('figure_keys')})
print('L2 identical', cnt['identical'], 'pid_same_pixels_differ', len(cnt['pid_same_pixels_differ']), 'pid_changed', len(cnt['pid_changed']), 'size', cnt['size_changed'])
import collections
print('  pid_same_px_differ by rec', collections.Counter(x[0] for x in cnt['pid_same_pixels_differ']))
print('  pid_changed by rec', collections.Counter(x[0] for x in cnt['pid_changed']))
print('L3', res['L3_summary'])
for f, v in res['L4'].items(): print(f, {k: vv for k, vv in v.items() if k not in ('removed_list', 'added_list')})
