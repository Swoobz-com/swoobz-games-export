"""plates-v4 P1 gates on the R2 rig (RAW setup, patched in memory): protrusion P (spec §1.1: per row, rear-most tip px minus rear-most px
of every other slot, max over the tip rows, alpha >= 128), exposed tip area, base overlap along the axis, junction notch vs rest,
over a rotation sweep of S_hood-tip (plus the hood's walk rotations +6.5 / +4.0). usage: python gate_tip.py <tip.png> <meta.json> [tag]"""
import sys
from p4lib import *
from scipy import ndimage as ndi
ALL = ['S_body', 'S_cloak-R', 'S_cloak-L', 'S_stub-L', 'S_hood', 'S_hood-tip', 'S_visor']
SWEEP = [-15, -10, -5, 0, 5, 10, 15]


def disc(r):
    y, x = np.mgrid[-r:r + 1, -r:r + 1]; return x * x + y * y <= r * r


def P_rows(tip, oth):
    rows = np.nonzero(tip.any(1))[0]; best = -99
    for r in rows:
        o = np.nonzero(oth[r])[0]
        if len(o) == 0: continue
        best = max(best, (np.nonzero(tip[r])[0].max() - o.max()) / SS)
    return best


def run(tip_png, meta, tag='cand', hood_rots=(0.0, 6.5, 4.0)):
    out = os.path.join(TMP, 'gt_' + tag)
    patch = {'attachments': [{'skin': 'side', 'slot': 'S_hood-tip', 'name': 'hood-tip', 'att': meta['region']}]}
    poses = []
    for hr in hood_rots:
        for th in SWEEP:
            b = {'S_hood-tip': {'drot': th}, 'S_hood': {'drot': hr}}
            poses.append({'key': f'tip_h{hr}_r{th}', 'skin': 'side', 'bones': b, 'slots': {s: None for s in ALL if s != 'S_hood-tip'}, 'noBits': True})
            if th == 0:
                poses.append({'key': f'oth_h{hr}', 'skin': 'side', 'bones': b, 'slots': {'S_hood-tip': None}, 'noBits': True})
                poses.append({'key': f'hood_h{hr}', 'skin': 'side', 'bones': b, 'slots': {s: None for s in ALL if s != 'S_hood'}, 'noBits': True})
    log = render(out, poses, overrides={'side/hood-tip.png': tip_png}, patch=patch)
    res = {}
    for hr in hood_rots:
        oth = rgba(out, f'oth_h{hr}')[..., 3] >= 128; hood = rgba(out, f'hood_h{hr}')[..., 3] >= 128
        U0 = None
        for th in SWEEP:
            k = f'tip_h{hr}_r{th}'; tip = rgba(out, k)[..., 3] >= 128
            bw = log['poses'][k]['bones']['S_hood-tip']; bx, by = 42 * SS + bw[0] * UNIT, 74 * SS - bw[1] * UNIT
            ang = np.radians(-20.0 + th + hr)                     # painted axis in world (y up); image y down
            d = np.array([np.cos(ang), -np.sin(ang)])
            ys, xs = np.nonzero(tip & hood)
            u = ((xs + .5 - bx) * d[0] + (ys + .5 - by) * d[1]) / SS
            # B5 overlap ALONG THE AXIS: per axis-parallel line through the junction, the length where tip and hood are both opaque
            nrm = np.array([-d[1], d[0]]); ov_px = tip & hood
            vv = ((xs + .5 - bx) * nrm[0] + (ys + .5 - by) * nrm[1])
            lines = {}
            for vb, uu in zip(np.round(vv).astype(int), u): lines.setdefault(vb, []).append(uu)
            vk = sorted(lines); lens = [len(lines[k]) / SS / SS * SS for k in vk]      # px per unit-width line ~ length in hi-res px
            lens = np.array([len(lines[k]) for k in vk], float) / SS
            core = lens[int(len(lens) * 0.15):int(np.ceil(len(lens) * 0.85))] if len(lens) > 6 else lens
            U = ndi.binary_fill_holes(tip | oth)
            win = ndi.binary_dilation(tip, iterations=SS)
            F = ndi.binary_closing(U, structure=disc(SS)) & ~U & win
            depth = float(ndi.distance_transform_edt(F).max()) / SS if F.any() else 0.0
            if th == 0: U0 = depth
            # point height vs hood top row and pivot row (B4)
            tys = np.nonzero(tip.any(1))[0]; hys = np.nonzero(hood.any(1))[0]
            txs = np.nonzero(tip.any(0))[0]; pt_row = np.nonzero(tip[:, txs.max()])[0].mean()
            res[f'h{hr}_r{th}'] = {'P': round(P_rows(tip, oth), 3), 'exposed_game_px2': round(float((tip & ~oth).sum()) / SS ** 2, 2),
                                   'overlap_forward_of_pivot_along_axis_px': round(float(-u.min()) if len(u) else 0.0, 2), 'overlap_along_axis_px_min_mid70': round(float(core.min()), 2), 'overlap_along_axis_px_median': round(float(np.median(lens)), 2),
                                   'notch_depth_px': round(depth, 3), 'point_above_hood_top_px': round((hys.min() - pt_row) / SS, 2),
                                   'point_below_pivot_row_px': round((pt_row - by) / SS, 2),
                                   'tip_union_hood_components': int(ndi.label(tip | hood, structure=np.ones((3, 3)))[1])}
        for th in SWEEP:
            r = res[f'h{hr}_r{th}']; r['notch_excess_vs_rest_px'] = round(r['notch_depth_px'] - U0, 3)
    return res


if __name__ == '__main__':
    tag = sys.argv[3] if len(sys.argv) > 3 else 'cand'
    r = run(sys.argv[1], json.load(open(sys.argv[2])), tag)
    for k, v in r.items(): print(k, v)
