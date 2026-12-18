"""Cyan gate roll-up -> plates-v2/gates-cyan.json + contact sheets (needs the TMP renders from cyan_job.py + rig_render.mjs)."""
import os, json, math, numpy as np
from scipy import ndimage as ndi
from PIL import Image
from plib import *
from cyan_gates import eye_row
from hemcut import hem_metrics
import cyan_plates as CP
D = lambda n: os.path.join(TMP, n)
spec = json.load(open(os.path.join(V2, 'cyan', 'cyan-plates-v2.json')))
out = {}
# 1. openness: lid sweep and every key pose, old vs new (gateotty c4 formula)
for w in ('old', 'new'):
    out[f'lid_sweep_{w}'] = {k: eye_row(Render(D(f'c_{w}_lid'), k)) for k in json.load(open(os.path.join(D(f'c_{w}_lid'), 'log.json')))['poses']}
    rows = {k: eye_row(Render(D(f'c_{w}_all'), k)) for k in json.load(open(os.path.join(D(f'c_{w}_all'), 'log.json')))['poses'] if not k.endswith('__B')}
    out[f'poses_{w}'] = rows
    out[f'summary_{w}'] = dict(open_min=min(r['openness'] for r in rows.values()), open_max=max(r['openness'] for r in rows.values()),
                               pupil_out_max=max(r['pupil_out'] for r in rows.values()), eye_out_dome_max=max(r['eye_out_dome'] for r in rows.values()),
                               reads={c: sum(1 for r in rows.values() if (('OPEN' if (r['hw'] >= 0.55 and r['openness'] >= 0.70) else ('SLEEPY' if (r['hw'] < 0.40 or r['openness'] < 0.50) else 'HALF')) == c)) for c in ('OPEN', 'HALF', 'SLEEPY')})
# 2. analytic pupil containment margin (rig units; 1 rig = 0.5 game px) at every keyed pupil position
P = json.load(open(D('pupil_pts.json'))); th = np.linspace(0, 2 * np.pi, 180, endpoint=False)
def margin(pts, a, b, cx, cy, r):
    worst = 1e9
    for x, y in pts:
        X = x + r * np.cos(th) - cx; Y = y + r * np.sin(th) - cy; v = np.sqrt((X / a) ** 2 + (Y / b) ** 2)
        worst = min(worst, float(((1 - v) * min(a, b)).min()))
    return worst
F = [(x, y) for x, y, _ in P['F']]; S = [(x + 2.5, y) for x, y, _ in P['S']]
out['pupil_margin_rig_units'] = dict(front=round(margin(F, CP.A_W, CP.B_W, 0, CP.CY, CP.R_P), 3), side=round(margin(S, CP.A_W * CP.SIDE_SX, CP.B_W, 3.5 - 3.5 + 0, CP.CY, CP.R_P), 3),
                                     note='side: white centred on the eye attachment (x 3.5), pupil attachment x 6.0 -> pupil centre = key + 2.5 relative to the white; white x-scaled by SIDE_SX')
# 3. rest exactness outside the eye region (the skirt + clips + lid bone move change nothing else)
ex = {}
for v in 'FSB':
    o = Render(D('c_old_all'), f'setup__{v}'); n = Render(D('c_new_all'), f'setup__{v}')
    ed = ndi.binary_dilation(n.slots('^(eye|pupil|eyelid)') | o.slots('^(eye|pupil|eyelid)'), iterations=6)
    ao, an = o.rgba[..., 3] >= 128, n.rgba[..., 3] >= 128
    ex[v] = dict(iou_alpha128_outside=round(float((ao & an & ~ed).sum() / max(1, ((ao | an) & ~ed).sum())), 6), rgba_maxdiff_outside=float(np.abs(o.rgba - n.rgba).max(-1)[~ed].max()),
                 iou_alpha128_all=round(float((ao & an).sum() / max(1, (ao | an).sum())), 5), eye_region_game_px2=round(float(ed.sum()) / 144, 1))
out['rest_exactness'] = ex
# 4. hem: flat-run and lowest point, old vs new, lifts 0..7 and the verdict poses
hem = {}
for w in ('old', 'new'):
    for k in json.load(open(os.path.join(D(f'c_{w}_lift'), 'log.json')))['poses']: hem.setdefault(k, {})[w] = hem_metrics(Render(D(f'c_{w}_lift'), k))
    for k in ('start.T2__F', 'stop.B2__B', 'float.F2__F', 'float.F2__S', 'taunt.U1__F', 'setup__F'): hem.setdefault(k, {})[w] = hem_metrics(Render(D(f'c_{w}_all'), k))
out['hem'] = hem; out['skirt'] = spec['skirt']
json.dump(out, open(os.path.join(V2, 'gates-cyan.json'), 'w'), indent=1, default=float)
print(json.dumps({k: out[k] for k in ('summary_old', 'summary_new', 'pupil_margin_rig_units', 'rest_exactness')}, indent=0, default=float))
print({k: {w: (v[w]['flat_run_px'], v[w]['lowest_y']) for w in v} for k, v in hem.items()})
# contact sheets
def face(d, k, box=(49, 24, 18)):
    r = Render(d, k); bg = np.zeros_like(r.rgba); bg[...] = [97, 44, 65, 255]; c = over(bg, r.rgba)[..., :3]
    return c[int(r.RY - box[0] * r.SS):int(r.RY - box[1] * r.SS), int(r.RX - box[2] * r.SS):int(r.RX + box[2] * r.SS)]
rows = [[face(D('c_old_all'), 'setup__F'), face(D('c_old_all'), 's46idle.f0__F'), face(D('c_new_all'), 'setup__F'), face(D('c_new_all'), 's46idle.f0__F'), face(D('c_new_all'), 'perk.P2__F'), face(D('c_new_all'), 'scan.SC2a__F')],
        [face(D('c_new_lid'), f'lid{s}__F') for s in (0, 0.2, 0.4, 0.6, 0.8, 1.0)],
        [face(D('c_new_all'), k) for k in ('setup__S', 'perk.P2__S', 'taunt.U2__S', 'float.F0__F', 'stop.B1__F', 'idle.C1__F')]]
im = np.concatenate([np.concatenate(r, 1) for r in rows], 0)[::2, ::2]
Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)).save(os.path.join(V2, 'cyan', 'contact-eyes.png'))
def hemc(d, k):
    r = Render(d, k); bg = np.zeros_like(r.rgba); bg[...] = [97, 44, 65, 255]; c = over(bg, r.rgba)[..., :3]
    return c[int(r.RY - 20 * r.SS):int(r.RY + 1 * r.SS), int(r.RX - 23 * r.SS):int(r.RX + 23 * r.SS)]
rows = [np.concatenate([hemc(D(f'c_old_{s}'), k), hemc(D(f'c_new_{s}'), k)], 1) for s, k in (('lift', 'lift3__F'), ('lift', 'lift5__F'), ('lift', 'lift7__F'), ('all', 'start.T2__F'), ('all', 'stop.B2__B'))]
im = np.concatenate(rows, 0)[::2, ::2]; Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)).save(os.path.join(V2, 'cyan', 'contact-hem-skirt.png'))
