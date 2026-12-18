"""gateotty proof-r2 verify: per-pose hard-defect metrics from MY renders (render_r2v.mjs). Units: game px (12 hi-res px = 1 game px).
holes      interior holes of the composite alpha mask; largest component, game px^2; thresholds 128 / 64 / 192
ground     lowest alpha row below the root (+ = below), thresholds 128 / 64 / 1, RAW json pose and SHOWN (maker's post-pass replayed)
extent     top / left / right / below at alpha >= 1 and >= 26-ish (64) vs the maker's bake cell (thief 56x58 root 28,54; cyan 60x60 root 30,56)
pupil/eye  cyan: pupil px outside the eye whites; eye px outside the dome (body|bottom-wave|body-skirt), per my rasterizer's coverage
           bits at texel alpha >= 128 and >= 64
cutedge    outline px whose top texel lies on its own plate's soft edge (alpha 26..229) AND was hidden at the rest pose of that skin
           (rest texel set dilated 3 texels): a cut edge on the silhouette. Pixels whose top slot carries a swapped attachment in this
           pose (LA heads, mouths) are excluded (no rest reference exists for them) and counted separately.
valid      IoU of my rasterizer's union coverage (>=128) vs the composite alpha >= 128
usage: python pose_metrics.py <gv_r2 dir>"""
import json, sys, gzip
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
W = Path(sys.argv[1]); OUT = Path(__file__).resolve().parents[1] / 'data'
SS = 12
CELL = {'thief': dict(left=28, right=28, top=54, below=4), 'cyan': dict(left=30, right=30, top=56, below=4)}
res = {}
for rig in ('thief', 'cyan'):
    poses_ext = json.loads((W / 'cf' / f'poses-{rig}-ext.json').read_text())
    for part in ('ship', 'ext'):
        D = W / 'render' / f'{rig}-{part}'
        st = json.loads((D / 'stats.json').read_text())
        slots = st['slots']; Wd, Hd = st['W'], st['H']
        sidx = {n: i for i, n in enumerate(slots)}
        for key, r in st['rec'].items():
            if key.endswith('__body'): continue
            a = np.asarray(Image.open(D / f'{key}.png').convert('RGBA'))[..., 3]
            m = {}
            for th in (128, 64, 192):
                mk = a >= th; hl = ndi.binary_fill_holes(mk) & ~mk
                lab, n = ndi.label(hl)
                m[f'hole_max_{th}'] = float(ndi.sum(hl, lab, range(1, n + 1)).max() / SS ** 2) if n else 0.0
            raw = gzip.decompress((D / f'{key}__bits.gz').read_bytes())
            N = Wd * Hd
            bits = np.frombuffer(raw[:4 * N], np.uint32).reshape(Hd, Wd)
            bits64 = np.frombuffer(raw[4 * N:8 * N], np.uint32).reshape(Hd, Wd)
            idb = np.frombuffer(raw[8 * N:], np.uint8).reshape(Hd, Wd, 3)
            cov = bits != 0; comp = a >= 128
            m['valid_iou'] = float((cov & comp).sum() / max(1, (cov | comp).sum()))
            def S(b, pat):
                import re
                out = np.zeros(b.shape, bool)
                for n_, i in sidx.items():
                    if re.search(pat, n_): out |= ((b >> np.uint32(i)) & 1) > 0
                return out
            if rig == 'cyan' and r['skin'] != 'back':
                for tag, b in (('128', bits), ('64', bits64)):
                    pup, eye, dome = S(b, r'^pupil-'), S(b, r'^eye-(L|R)$'), S(b, r'^(body|bottom-wave|body-skirt)$')
                    m[f'pupil_off_eye_{tag}'] = float((pup & ~eye).sum() / SS ** 2)
                    m[f'eye_off_dome_{tag}'] = float((eye & ~dome).sum() / SS ** 2)
                    m[f'eye_off_figure_{tag}'] = float((eye & ~(a >= 1)).sum() / SS ** 2)
            # cut edges on the outline
            top = idb[..., 0].astype(int) - 1; cut = idb[..., 2] > 127
            swapped = set((poses_ext.get(key) or {}).get('att') or {})
            sw_ids = [sidx[s] for s in swapped if s in sidx]
            mk = a >= 128; outline = mk & ~ndi.binary_erosion(mk)
            ex = np.isin(top, sw_ids) if sw_ids else np.zeros_like(mk)
            m['cut_outline_px'] = float((outline & cut & ~ex).sum() / SS)      # outline length in game px
            m['cut_outline_swapped_excluded_px'] = float((outline & cut & ex).sum() / SS)
            inner = ndi.distance_transform_edt(ndi.binary_fill_holes(mk)) >= 3
            m['cut_inner_px2'] = float((inner & cut & ~ex).sum() / SS ** 2)
            if (outline & cut & ~ex).any():
                tops = top[outline & cut & ~ex]; u, c = np.unique(tops, return_counts=True)
                m['cut_outline_by_slot'] = {slots[i]: round(float(k) / SS, 2) for i, k in zip(u, c) if i >= 0}
            for which in ('raw', 'shown'):
                for th in ('a128', 'a64', 'a1'):
                    m[f'{which}_{th}'] = r[which][th]
            m['lift'] = r['lift']; m['it'] = r['it']; m['skin'] = r['skin']
            if 'mouth' in r: m['mouth'] = r['mouth']
            res[f'{rig}:{key}'] = m
OUT.mkdir(exist_ok=True)
(OUT / 'pose_metrics.json').write_text(json.dumps(res))
v = [x['valid_iou'] for x in res.values()]
print('poses', len(res), 'validation IoU min', round(min(v), 5), 'median', round(float(np.median(v)), 5))
