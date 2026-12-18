"""gateotty s49 r4: v5.1 contact rows on MY raw renders (per-slot coverage bits = the slot's own texel alpha after clipping, i.e. an isolation
reading, SS 12 hi-res px per game px; RAW r4 json, stock pose()).
 depth    max over stub a>=128 px inside F_hood a>=128 of the EDT of the F_hood mask (distance to its outline), game px   (H-13 f6-f10 both stubs,
          B-3 break B front f7-f22 stub-L; B-3 reach f3 = stub-L x hood px count)
 outside  stub a>=128 px outside F_hood a>=128, game px^2 (H-13: >= 10)
 band     thief-band render (images copy: front stub plates keep alpha only on plate rows 3-20): band a>=64 x F_hood a>=64 hi-res px, and the
          clearance (min distance band px -> hood px, game px)   (H-15 hit f5-f12 both stubs, B-9 break B front f4-f25 stub-L)
 B-3c     visor glow top (F_visor a>=64, top row) minus mitt top (F_stub-L a>=128 top row), game px, break B front f12-f22 (>= 2)
 r3       the same numbers on the r3 control render where the record position existed
usage: iso_rows.py <scratch> <out json>"""
import json, sys
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi
sys.path.insert(0, str(Path(__file__).parent)); from vlib import RD
S = Path(sys.argv[1]); OUTP = Path(__file__).resolve().parents[2]; SS = 12
SJ = {r: json.loads((OUTP / f'cast-s49-sheets-{r}' / 'sheets.json').read_text(encoding='utf-8'))['figures']['thief']['clips'] for r in ('r3', 'r4')}
cells = lambda r, cl: [c['pid'] for c in SJ[r][cl]['front']['s49']['cells']]
D4, D3, DB = RD(S / 'r' / 'thief-new'), RD(S / 'r' / 'thief-r3ctl'), RD(S / 'r' / 'thief-band')
print('slots', D4.slots)
def m(D, key):
    b128, b64, top, fl = D.bits(key)
    return {'hood': D.m(b128, ['F_hood']), 'hood64': D.m(b64, ['F_hood']), 'L': D.m(b128, ['F_stub-L']), 'R': D.m(b128, ['F_stub-R']),
            'visor64': D.m(b64, ['F_visor']), 'L64': D.m(b64, ['F_stub-L']), 'R64': D.m(b64, ['F_stub-R'])}
def contact(D, key):
    M = m(D, key); edt = ndi.distance_transform_edt(M['hood']); o = {}
    for s in 'LR':
        st = M[s]; ins = st & M['hood']
        o[s] = {'depth_gpx': round(float(edt[ins].max()) / SS, 3) if ins.any() else 0.0, 'inside_px': int(ins.sum()),
                'outside_gpx2': round(float((st & ~M['hood']).sum()) / SS ** 2, 2)}
    rows_v = np.nonzero(M['visor64'].any(1))[0]; rows_l = np.nonzero(M['L'].any(1))[0]
    o['B3c_gpx'] = round(float(rows_v.min() - rows_l.min()) / SS, 3) if len(rows_v) and len(rows_l) else None
    o['mitt_top_game'] = round(float(D.RY - rows_l.min()) / SS, 3) if len(rows_l) else None
    o['visor_top_game'] = round(float(D.RY - rows_v.min()) / SS, 3) if len(rows_v) else None
    return o
def band(key):
    b128, b64, top, fl = DB.bits(key); hood = DB.m(b64, ['F_hood']); o = {}
    dist = ndi.distance_transform_edt(~hood)
    for s in 'LR':
        bd = DB.m(b64, [f'F_stub-{s}'])
        o[s] = {'band_px': int(bd.sum()), 'overlap_hires_px': int((bd & hood).sum()), 'clearance_gpx': round(float(dist[bd].min()) / SS, 3) if bd.any() else None}
    return o
res = {'hit': {}, 'idle_break_b': {}}
for cl in ('hit', 'idle_break_b'):
    p4, p3 = cells('r4', cl), cells('r3', cl)
    for n in range(30):
        e = {'r4': contact(D4, p4[n]), 'band': band(p4[n])}
        if p3[n] in D3.rec: e['r3'] = contact(D3, p3[n])
        res[cl][n] = e
H = res['hit']; B = res['idle_break_b']
summ = {
 'H-13 depth f6-f10 [R, L] (>= 1.0)': {n: [H[n]['r4']['R']['depth_gpx'], H[n]['r4']['L']['depth_gpx']] for n in range(6, 11)},
 'H-13 outside f6-f10 [R, L] (>= 10 gpx2)': {n: [H[n]['r4']['R']['outside_gpx2'], H[n]['r4']['L']['outside_gpx2']] for n in range(6, 11)},
 'H-15 band overlap hit f5-f12 [R, L] (0)': {n: [H[n]['band']['R']['overlap_hires_px'], H[n]['band']['L']['overlap_hires_px']] for n in range(5, 13)},
 'H-15 clearance [R, L] gpx': {n: [H[n]['band']['R']['clearance_gpx'], H[n]['band']['L']['clearance_gpx']] for n in range(5, 13)},
 'B-3 depth bB f7-f22 L (>= 1.0)': {n: B[n]['r4']['L']['depth_gpx'] for n in range(7, 23)},
 'B-3 reach f3 stub-L x hood px': B[3]['r4']['L']['inside_px'],
 'B-9 band overlap bB f4-f25 L (0)': {n: B[n]['band']['L']['overlap_hires_px'] for n in range(4, 26)},
 'B-9 clearance gpx': {n: B[n]['band']['L']['clearance_gpx'] for n in range(4, 26)},
 'B-3c f12-f22 gpx (>= 2)': {n: B[n]['r4']['B3c_gpx'] for n in range(12, 23)},
 'B-3c r3 f12-f22': {n: B[n].get('r3', {}).get('B3c_gpx') for n in range(12, 23)},
 'hit depth r3 f5-f12 [R, L]': {n: [H[n]['r3']['R']['depth_gpx'], H[n]['r3']['L']['depth_gpx']] for n in range(5, 13) if 'r3' in H[n]},
 'hit f11-f12 r4 [R, L] depth / inside px': {n: [[H[n]['r4'][s]['depth_gpx'], H[n]['r4'][s]['inside_px']] for s in 'RL'] for n in (11, 12, 13)},
}
res['summary'] = summ
Path(sys.argv[2]).write_text(json.dumps(res, indent=1))
for k, v in summ.items(): print(k, v)
