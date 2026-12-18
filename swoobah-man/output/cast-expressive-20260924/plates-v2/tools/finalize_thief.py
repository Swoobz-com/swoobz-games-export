"""Copy the repaired clay base and the graded candidates into plates-v2/thief/<set>/ and write each set's parts.json
(thief-parts/parts.json geometry; stub bboxes updated where the teardrop root grew the canvas; pivots unchanged)."""
import os, json, shutil, copy
from plib import TMP, V2, CE
from thief_grade import CANDS
SRC = json.load(open(os.path.join(CE, 'thief-parts', 'parts.json')))
sets = {'clay-repaired': os.path.join(TMP, 'thief_base')}
for n in CANDS: sets[n] = os.path.join(TMP, 'grades', n)
for name, src in sets.items():
    dst = os.path.join(V2, 'thief', name)
    if os.path.exists(dst): shutil.rmtree(dst)
    shutil.copytree(src, dst)
    rep = json.load(open(os.path.join(src, 'repair.json')))
    P = copy.deepcopy(SRC); P['made_by'] = 'plateotty 2026-09-24 plates-v2 (tools/thief_repair.py + tools/thief_grade.py)'
    P['set'] = name; P['grade'] = CANDS.get(name, 'none (the approved clay colours)')
    P['repairs'] = {v: {k: x for k, x in d.items() if k != '_bbox'} for v, d in rep.items()}
    for v, vd in P['views'].items():
        rx, ry = vd['root_plate_px']
        for p, d in vd['parts'].items():
            d['file'] = f'output/cast-expressive-20260924/plates-v2/thief/{name}/{v}/{p}.png'
            bb = rep[v]['_bbox'][p]
            if bb != d['bbox_plate_px']:
                d['bbox_plate_px'] = bb; d['x'] = round(bb[0] - rx, 1); d['y'] = round(ry - bb[1], 1); d['w'] = bb[2]; d['h'] = bb[3]
    json.dump(P, open(os.path.join(dst, 'parts.json'), 'w'), indent=1)
    os.remove(os.path.join(dst, 'repair.json'))
    print(name, sum(len(fs) for _, _, fs in os.walk(dst)), 'files')
