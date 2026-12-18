# -*- coding: utf-8 -*-
"""S49 r4 RESUME: one table of every gate row the r4 run wrote (selfcheck = sheet cells, v5 + v5.1 rows, lane rows, the verifier's own
instruments), with class / PASS / a short value, + bytes per figure. -> build/hard-table.json and build/hard-table.md (pasted in BAKE-LOG).
  python output/cast-s49-sheets-r4/tools/s49_hardtable.py
"""
import sys, json
from pathlib import Path
sys.dont_write_bytecode = True
import s49_lib as L

B = L.OUT / 'build'


def short(v, n=150):
    s = json.dumps(v, default=str)
    return s if len(s) <= n else s[:n - 3] + '...'


def main():
    rows = []
    sc = L.jr(B / 'selfcheck.json')
    for r in sc['hard']:
        rows.append(('selfcheck (sheets)', r['id'], 'HARD' if not r['id'].startswith('D-') else 'REF', r.get('PASS'), short(r.get('value')), str(r.get('bound'))))
    for src, f in (('v5 rows', 'v5-gates.json'), ('v5.1 rows', 'v51-gates.json')):
        d = L.jr(B / f)['rows']
        for k, r in d.items():
            rows.append((src, k, r.get('class'), r.get('PASS'), short(r.get('value')), str(r.get('bound'))))
    lv = L.jr(B / 'lanes-v5.json')['gates']
    for k, r in lv.items():
        rows.append(('lanes (proof stage)', k, r.get('class'), r.get('PASS'), short(r.get('value')), str(r.get('bound'))))
    vs = L.jr(B / 'verifier' / 'verifier-summary.json') if (B / 'verifier' / 'verifier-summary.json').exists() else None
    ver = {}
    if vs:
        sg = vs['sheet_gates_summary']
        for fig, s in sg.items():
            if not isinstance(s, dict):
                continue
            ver[f'{fig} sheet islands a64 / a128'] = [s.get('islands64'), s.get('islands128')]
            ver[f'{fig} sheet hole128 max'] = s.get('hole128_max')
            ver[f'{fig} sheet size_bad / empty'] = [s.get('size_bad'), s.get('empty_cells')]
        rs = vs['raw_summary']['thief']
        ver['thief raw G5-1 island defects'] = rs['G5-1_island_defects']
        ver['thief raw X1 hole max'] = rs['X1_hole_max']
        ver['thief raw X4 ground max'] = rs['X4_ground_max']
        ver['thief raw X5 clip'] = rs['X5_clip']
        ver['thief raw G5-3 defects k5'] = rs['G5-3_defects_k5']
        ver['thief raw X6'] = rs['X6_visor_outside_clip']
        ver['thief raw X10 A7 fail'] = rs['X10_A7_fail']
        ver['thief raw X8 tip P max'] = rs['X8_tip_P_max']
        ver['x1_pocket'] = vs['x1_pocket'].get('summary', vs['x1_pocket']) if isinstance(vs['x1_pocket'], dict) else vs['x1_pocket']
    by = sc.get('bytes')
    out = {'rows': [dict(zip(('source', 'row', 'class', 'PASS', 'value', 'bound'), r)) for r in rows], 'verifier_instruments': ver, 'bytes': by,
           'sheets_json_md5': L.md5(L.OUT / 'sheets.json')}
    L.jw(B / 'hard-table.json', out)
    md = ['| source | row | class | PASS | value | bound |', '|---|---|---|---|---|---|']
    for r in rows:
        v = str(r[4]).replace('|', '/')
        md.append(f'| {r[0]} | {r[1]} | {r[2]} | {"PASS" if r[3] is True else ("**FAIL**" if r[3] is False else "-")} | `{v}` | {str(r[5]).replace("|", "/")} |')
    (B / 'hard-table.md').write_text('\n'.join(md) + '\n', encoding='utf-8')
    fails = [(r[0], r[1], r[2]) for r in rows if r[3] is False]
    print('rows', len(rows), 'FAIL', fails)
    print('verifier', short(ver, 2500))
    print('bytes', short(by, 800))


if __name__ == '__main__':
    main()
