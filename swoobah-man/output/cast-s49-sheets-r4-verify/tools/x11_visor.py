"""gateotty s49 r3: X11 / A-4 / B-5 / H-10 / H-11 / H-3 / A-3 / B-2 from the json channels per sheet cell: visor scale y (h) sequence, dips
(a local minimum followed by a rise of >= 0.1, grouped), F_hood rotate extremes in hit, F_body scale y minimum (recoil) frame, head attachment
per cell in break A front, stub draw order vs cloak per cell (drawOrder offsets present). usage: x11_visor.py <r3 dir> <out>"""
import json, sys
from pathlib import Path
R = Path(sys.argv[1]); J = json.loads((R / 'export' / 'thief' / 'thief-proof.json').read_text()); A = J['animations']
SJ = json.loads((R / 'sheets.json').read_text())['figures']['thief']['clips']
def ch(p, b, c, f, d=0.0):
    x = A['p_' + p]['bones'].get(b, {}).get(c); return x[0].get(f, d) if x else d
def att(p):
    a = A['p_' + p].get('attachments') or A['p_' + p].get('slots') or {}; return a
out = {}
for clip, sks in (('idle_break_a', ('front', 'side')), ('idle_break_b', ('front', 'side')), ('hit', ('front',)), ('caught', ('front',))):
    for sk in sks:
        P = [c['pid'] for c in SJ[clip][sk]['s49']['cells']]; V = 'F_visor' if sk == 'front' else 'S_visor'
        h = [round(ch(p, V, 'scale', 'y', 1.0), 3) for p in P]
        dips = []; i = 1
        while i < len(h) - 1:
            if h[i] < h[i - 1] - 1e-6:
                j = i
                while j + 1 < len(h) and h[j + 1] <= h[j] + 1e-6: j += 1
                k = j
                while k + 1 < len(h) and h[k + 1] > h[k] + 1e-6: k += 1
                if h[k] - h[j] >= 0.1: dips.append([i - 1, j, k, h[i - 1], h[j], h[k]])
                i = k + 1
            else: i += 1
        e = {'visor_h': h, 'dips_[start,min,reopen,...]': dips}
        if clip == 'hit':
            r = [round(ch(p, 'F_hood', 'rotate', 'value'), 2) for p in P]; e['hood_rot'] = r
            ext = [i for i in range(1, len(r) - 1) if (r[i] > r[i - 1] and r[i] >= r[i + 1]) or (r[i] < r[i - 1] and r[i] <= r[i + 1])]
            e['hood_rot_extremes_f'] = ext; e['same_side_spacing_ms'] = [round((ext[i + 2] - ext[i]) * 1000 / 24, 1) for i in range(len(ext) - 2)]
            sy = [ch(p, 'F_body', 'scale', 'y', 1.0) for p in P]; e['body_sy_min_f'] = sy.index(min(sy)); e['body_sy'] = [round(x, 3) for x in sy]
        e['drawOrder_cells'] = [i for i, p in enumerate(P) if A['p_' + p].get('drawOrder')]
        e['anim_keys'] = sorted({k for p in P for k in A['p_' + p]})
        out[f'{clip}/{sk}'] = e
Path(sys.argv[2]).write_text(json.dumps(out, indent=1))
for k, v in out.items(): print(k, 'h', v['visor_h'], '\n   dips', v['dips_[start,min,reopen,...]'], 'drawOrder cells', v['drawOrder_cells'], v['anim_keys'], {x: v[x] for x in ('hood_rot_extremes_f', 'same_side_spacing_ms', 'body_sy_min_f') if x in v})
