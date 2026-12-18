"""plateotty v4c gates. usage: python gates4c.py <scratch> <g>   (reads <scratch>/r/{old,new}-ex, rim_{old,new}.json, locate jsons)
Writes plates-v4c/gates.json and data/render_identity_front.json."""
import json, sys, hashlib
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
S = Path(sys.argv[1]); G = float(sys.argv[2]); H = Path(__file__).resolve().parents[1]; CAST = H.parent
md5 = lambda p: hashlib.md5(Path(p).read_bytes()).hexdigest()
SRC = CAST / 'proof-r3b' / 'export' / 'thief' / 'images' / 'front' / 'stub-L.png'; NEW = H / 'thief' / 'images' / 'front' / 'stub-L.png'
a0 = np.asarray(Image.open(SRC).convert('RGBA')); a1 = np.asarray(Image.open(NEW).convert('RGBA'))
comp = lambda al, t: int(ndi.label(al >= t, structure=np.ones((3, 3)))[1])
m0, m1 = a0[..., 3] >= 128, a1[..., 3] >= 128
plate = {'file': 'thief/images/front/stub-L.png', 'md5_before': md5(SRC), 'md5_after': md5(NEW), 'size_before': list(Image.open(SRC).size),
         'size_after': list(Image.open(NEW).size), 'mode_after': Image.open(NEW).mode,
         'alpha_changed_texels': int((a0[..., 3] != a1[..., 3]).sum()), 'alpha_identical': bool((a0[..., 3] == a1[..., 3]).all()),
         'silhouette_iou_a128': float((m0 & m1).sum() / (m0 | m1).sum()),
         'rgb_changed_texels': int(np.any(a0[..., :3] != a1[..., :3], -1).sum()),
         'components_a16_before_after': [comp(a0[..., 3], 16), comp(a1[..., 3], 16)], 'components_a1_before_after': [comp(a0[..., 3], 1), comp(a1[..., 3], 1)],
         'paint_log': json.loads((H / 'data' / 'paint_log.json').read_text())}
F = json.loads((S / 'jobs' / 'front.json').read_text()); prot = set(F['vis'])
rows = {}
for pid in F['front']:
    x0 = np.asarray(Image.open(S / 'r' / 'old-ex' / f'{pid}.png').convert('RGBA')).astype(int)
    x1 = np.asarray(Image.open(S / 'r' / 'new-ex' / f'{pid}.png').convert('RGBA')).astype(int)
    pm = lambda x: np.concatenate([x[..., :3] * x[..., 3:4] / 255.0, x[..., 3:4]], -1)
    d = np.abs(pm(x0) - pm(x1)); ch = np.any(x0 != x1, -1)
    rows[pid] = {'protected': pid in prot, 'px_changed': int(ch.sum()), 'max_premult_diff': round(float(d.max()), 2),
                 'alpha_px_changed': int((x0[..., 3] != x1[..., 3]).sum())}
Path(H / 'data' / 'render_identity_front.json').write_text(json.dumps(rows, indent=1))
P = [r for p, r in rows.items() if r['protected']]; O = {p: r for p, r in rows.items() if not r['protected'] and r['px_changed']}
ident = {'protected_poses': len(P), 'protected_byte_identical': sum(r['px_changed'] == 0 for r in P),
         'protected_max_premult_diff': max(r['max_premult_diff'] for r in P), 'render_alpha_px_changed_any_front_pose': sum(r['alpha_px_changed'] for r in rows.values()),
         'front_poses_total': len(rows), 'unprotected_poses_changed': len(O),
         'unprotected_changed_list': {p: [r['px_changed'], r['max_premult_diff']] for p, r in sorted(O.items(), key=lambda kv: -kv[1]['px_changed'])}}
lb = json.loads((H / 'data' / 'locate_before.json').read_text()); la = json.loads((H / 'data' / 'locate_after.json').read_text())
sumr = lambda L: [[r['pid'], r['reading'], r['extent_px'], len(r['texels'])] for r in L['runs']]
ro = json.loads((S / 'rim_old.json').read_text()); rn = json.loads((S / 'rim_new.json').read_text())
rim = {lab: {'before': ro[pid], 'after': rn[pid]} for pid, lab in (('4ffd42bb6cd8', 'celebrate f1'), ('7eb59a29cb05', 'celebrate f0'))}
g = {'agent': 'plateotty (claude-opus-5-5)', 'date': '2026-09-25', 'fal_spend_usd': 0.0, 'gain_g': G,
     'instrument': 'gateotty render_r3bv.mjs / probe_r3b.mjs byte copies (md5 974fec72 / 58ff19a5), export json 83aee9eb, canvas 140x128 game px, 12x',
     'plate': plate,
     'gate_one_component_a16': plate['components_a16_before_after'][1] == 1,
     'gate_alpha_identical': plate['alpha_identical'], 'gate_size_same': plate['size_before'] == plate['size_after'],
     'gate_rest_idle_identical': ident['protected_byte_identical'] == ident['protected_poses'],
     'render_identity_front': ident,
     'rim_contrast_note': 'edge - inner luma on the 12x render (tools/rim4c.py); [mean, median, n]; k = inner depth in hi-res px. k5 reproduces gateotty sleeve_edge.json before-values (f1 run mean 26.9 vs 27.3, rest 34.1/36.7 vs 32.7/33.7)',
     'rim_contrast': rim,
     'l2_runs_before': sumr(lb), 'l2_runs_after': sumr(la),
     'l2_note': 'the run detector is geometric (outline texels unseen at rest/idle), so the same texels are still found; what changed is that they now carry the stub light rim (ruling b fix)'}
g['gate_rim_f1_k5_median_ge_30'] = rim['celebrate f1']['after']['k5']['run'][1] >= 30
g['gate_rim_f0_k5_median_ge_30'] = rim['celebrate f0']['after']['k5']['run'][1] >= 30
(H / 'gates.json').write_text(json.dumps(g, indent=1))
print(json.dumps({k: v for k, v in g.items() if k.startswith('gate')}, indent=1)); print(json.dumps(ident)[:1500])
