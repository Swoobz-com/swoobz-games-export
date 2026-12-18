"""plates-v4b gates -> gates.json. usage: python gates.py <scratch>
Plate gates (every changed plate): size unchanged; alpha>=1 / >=16 / >=64 component counts; fringe = a 3-texel ring outside the alpha>=128 core,
composited over WHITE and over BLACK: mean L* shift of the ring vs the bare background (a dark halo darkens white, a light one lifts black),
plus the alpha mass beyond 1.5 texels of the core. Export gates (all 241 thief export poses, gateotty's thief_metrics.py copied verbatim, rv.mjs
renderer copy): islands a64/a128/a16, straight cut runs per slot, holes, ground, tip, arms, eye - before vs after. Protected-set identity:
rest F/S/B + every idle-state frame of the proof timeline (37 poses), premultiplied max |d|, px count, alpha IoU at 16/64/128, split into
erosion-only / clean-only / all. Cyan: grin alpha identical to v3, smile/o/rest renders byte-identical, grin contrast at 1x (grin_metric.py)."""
import sys, json, hashlib
from pathlib import Path
from collections import Counter
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
sys.path.insert(0, str(Path(__file__).parent))
from boardlib import srgb_to_L

SC = Path(sys.argv[1]); H = Path(__file__).resolve().parents[1]; CAST = H.parent
SRC_T = CAST / 'proof-r3' / 'export' / 'thief' / 'images'; SRC_C = CAST / 'proof-r3' / 'export' / 'cyan' / 'images'
S8 = np.ones((3, 3), bool)
VIEW = {'F': 'front', 'S': 'side', 'B': 'back'}


def md5(p):
    return hashlib.md5(Path(p).read_bytes()).hexdigest()


def comps(A, t):
    return int(ndi.label(A >= t, structure=S8)[1])


def fringe(a):
    A = a[..., 3].astype(float); core = A >= 128
    lab, n = ndi.label(core, structure=S8)
    if n > 1:
        sz = ndi.sum(core, lab, range(1, n + 1)); core = lab == int(np.argmax(sz)) + 1
    d = ndi.distance_transform_edt(~core); ring = (d > 0) & (d <= 3)
    out = {}
    for name, bg in (('white', 255.), ('black', 0.)):
        al = A[..., None] / 255; c = a[..., :3] * al + bg * (1 - al)
        out[f'ring_dL_over_{name}'] = round(float((srgb_to_L(c[ring]) - srgb_to_L(np.full(3, bg))).mean()), 3)
    out['alpha_mass_beyond_1p5'] = int(A[d > 1.5].sum()); out['texels_a16_beyond_1p5'] = int(((A >= 16) & (d > 1.5)).sum())
    return out


G = {'agent': 'plateotty (claude-opus-5-5)', 'date': '2026-09-25', 'fal_spend_usd': 0.0, 'sources_md5': {}, 'plates': {}}
for f in sorted((H / 'thief' / 'images').rglob('*.png')):
    rel = f.relative_to(H / 'thief' / 'images').as_posix(); o = SRC_T / rel
    a0 = np.asarray(Image.open(o).convert('RGBA')); a1 = np.asarray(Image.open(f).convert('RGBA'))
    G['sources_md5']['thief/' + rel] = md5(o)
    r = {'file': f'thief/images/{rel}', 'md5': md5(f), 'size_before': list(a0.shape[1::-1]), 'size_after': list(a1.shape[1::-1]),
         'size_unchanged': a0.shape == a1.shape, 'rgb_changed_texels': int((a0[..., :3] != a1[..., :3]).any(-1).sum()),
         'alpha_changed_texels': int((a0[..., 3] != a1[..., 3]).sum()), 'alpha_raised_texels': int((a1[..., 3] > a0[..., 3]).sum())}
    for t in (1, 16, 64):
        r[f'components_a{t}'] = [comps(a0[..., 3], t), comps(a1[..., 3], t)]
    r['one_component_a16'] = r['components_a16'][1] == 1
    r['fringe_before'] = fringe(a0.astype(float)); r['fringe_after'] = fringe(a1.astype(float))
    G['plates']['thief/' + rel] = r
G['fix_log'] = json.loads((H / 'tools' / '_fixlog.json').read_text())

o = json.loads((SC / 'old_metrics.json').read_text()); n = json.loads((SC / 'new_metrics.json').read_text())


def summ(m):
    return {'poses': len(m), 'island_poses_a64': sum(1 for r in m.values() if r['islands_a64']),
            'island_poses_a128': sum(1 for r in m.values() if r['islands_a128']),
            'island_poses_a16': sum(1 for r in m.values() if r['islands_a16']), 'islands_a16_total': sum(len(r['islands_a16']) for r in m.values()),
            'cut_runs_by_slot': dict(Counter(c[2] for r in m.values() for c in r['cut_runs'])),
            'hole_max_a128': max(r['hole_max_a128'] for r in m.values()), 'hole_max_a64': max(r['hole_max_a64'] for r in m.values()),
            'clip_px2_max': max(r['clip_px2'] for r in m.values()), 'canvas_edge_any': any(r['canvas_edge'] for r in m.values())}


KEYS = ['below_a64_rows', 'below_a128_rows', 'top_a128', 'height_a128', 'hole_max_a128', 'hole_max_a64', 'clip_px2', 'tip_P', 'tip_exposed_px2',
        'tip_overlap_along_axis', 'C_near', 'near_exposed_px2', 'A5_root_cover', 'A6_covered_share', 'A7_runs', 'C_far', 'far_exposed_px2',
        'E2_centroid_forward', 'E2_front_edge_gap', 'opening_px2', 'eye1x_full_composite']
G['export_thief'] = {
    'instrument': 'tools/rv.mjs (copy of proof-r3-verify/tools/render_r3v.mjs md5 ed0c2edf + texel / visibility dumps), tools/thief_metrics.py (verbatim copy, md5 2356bc57)',
    'json': 'proof-r3/export/thief/thief-proof.json md5 ' + md5(CAST / 'proof-r3' / 'export' / 'thief' / 'thief-proof.json'),
    'before': summ(o), 'after': summ(n),
    'other_hard_metrics_changed_poses': {k: sum(1 for p in o if o[p].get(k) != n[p].get(k)) for k in KEYS},
    'hole_max_a64_changes': [[p, o[p]['hole_max_a64'], n[p]['hole_max_a64']] for p in o if o[p]['hole_max_a64'] != n[p]['hole_max_a64']],
    'residual_cut_runs': [[p, c] for p, r in n.items() for c in r['cut_runs']],
    'residual_islands_a16': [[p, i] for p, r in n.items() for i in r['islands_a16']]}

REST = json.loads((CAST / 'proof-r3' / 'build' / 'rest-pids.json').read_text())['thief']
REST_KEYS = {f'{VIEW[v]}_{p}': v for v, p in REST.items()}


def idsum(f):
    d = json.loads(Path(f).read_text())
    return {'poses': len(d), 'poses_changed': sum(1 for v in d.values() if not v['identical']), 'max_abs_premult': max(v['max_abs'] for v in d.values()),
            'px_changed_total_hires': sum(v['px_diff'] for v in d.values()), 'min_iou': {t: min(v[f'iou_a{t}'] for v in d.values()) for t in (16, 64, 128)},
            'rests': {REST_KEYS[k]: {kk: v[kk] for kk in ('identical', 'px_diff', 'max_abs', 'iou_a16', 'iou_a64', 'iou_a128')} for k, v in d.items() if k in REST_KEYS}}


G['protected_identity'] = {'set': 'rest F/S/B + 34 idle-state frames of the proof timeline (37 poses), 12 px per game px, premultiplied RGBA',
                           'erosion_only_L2_N3': idsum(SC / 'v_er.idle_rd.json'), 'clean_only_L1': idsum(SC / 'v_cl.idle_rd.json'),
                           'all': idsum(SC / 'new.idle_rd.json')}
cy = {}
for f in sorted((H / 'cyan' / 'images').glob('*.png')):
    a0 = np.asarray(Image.open(SRC_C / f.name).convert('RGBA')); a1 = np.asarray(Image.open(f).convert('RGBA'))
    G['sources_md5']['cyan/' + f.name] = md5(SRC_C / f.name)
    cy[f.name] = {'file': f'cyan/images/{f.name}', 'md5': md5(f), 'size_before': list(a0.shape[1::-1]), 'size_after': list(a1.shape[1::-1]),
                  'alpha_identical_to_v3': bool((a0[..., 3] == a1[..., 3]).all()), 'components_a16': comps(a1[..., 3], 16)}
rd = json.loads((SC / 'cy_rd.json').read_text())
cy['renders_identical_old_vs_new'] = {k: v['identical'] for k, v in rd.items()}
gm0 = json.loads((SC / 'r' / 'cyold' / 'grin_metric.json').read_text()); gm1 = json.loads((SC / 'r' / 'cynew' / 'grin_metric.json').read_text())
cy['contrast_1x'] = {
    'definition': 'tools/grin_metric.py: 1x (box-down 12) over the lane board, 5 sub-px phases [min, max]; dL = L* with mouth - L* of the same pose with the mouth slot hidden',
    'poses': {'F_smile': 'b91ad752cff4 (perk k10)', 'F_grin': '68181de90da4 (perk k40, grin at 1.10)', 'S_smile': '962b92b7096f (I-14 float)',
              'S_grin': '63a3f7f69d4f (I-14 taunt f4)', 'F_o': '8318c2682b39'},
    'before': {k: v['min_max'] for k, v in gm0.items()}, 'after': {k: v['min_max'] for k, v in gm1.items()}}
G['cyan'] = cy
(H / 'gates.json').write_text(json.dumps(G, indent=1, default=lambda x: x.item() if hasattr(x, 'item') else str(x)))
print(json.dumps({k: G['plates'][k]['components_a16'] for k in G['plates']}))
print(json.dumps(G['export_thief']['after']))
print(json.dumps({k: (v['poses_changed'], v['max_abs_premult'], v['min_iou'], v['rests']) for k, v in G['protected_identity'].items() if isinstance(v, dict)}))
print(json.dumps({k: (G['plates'][k]['fringe_before'], G['plates'][k]['fringe_after']) for k in G['plates']}))
