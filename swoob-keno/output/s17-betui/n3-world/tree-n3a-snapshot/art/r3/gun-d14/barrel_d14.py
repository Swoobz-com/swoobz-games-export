"""barrel_d14.py - OPTION B: an iron barrel for the barrel-less d14 carriages.

d14's painted "cannons" are carriages with empty trunnion notches (no barrel). This cuts the barrel ONLY out of a
nano-banana-pro/edit of the carriage crops (barrel/barrel_edit_out_r1.png, seed 2302, see PACK-LOG.md), registers it
to d14 and ships it as a separate recoiling layer that lies ON TOP of the original carriage.

  python barrel_d14.py  -> barrel/barrel_<g>.png, barrel/barrel_meta.json, qa/barrel_composite_<g>.png
"""
import json, os
import numpy as np, cv2
from PIL import Image
from cut_gun_d14 import IMG, OUT, bbox, largest, fill_holes, save_rgba, unmix_edge, H_, W_

CROPS = {'bl': (51, 1085, 384, 288), 'br': (2318, 1086, 384, 288)}
# barrel centreline in the REGISTERED edit, picked on a 3x grid (backdrop px, +-3): cascabel knob -> muzzle ring centre
AXIS = {'bl': ((158, 1245), (341, 1132), 36), 'br': ((2598, 1243), (2405, 1134), 36)}
SRC = os.path.join(OUT, 'barrel', 'barrel_edit_out_r1.png')


def main():
    geo = json.load(open(os.path.join(OUT, 'geometry_d14.json')))
    st = np.array(Image.open(SRC).convert('RGB')); hh = st.shape[0] // 2
    halves = {'bl': st[:hh], 'br': st[hh:]}
    meta = {}
    for name, (x0, y0, cw, ch) in CROPS.items():
        z = np.load(os.path.join(OUT, 'fill', f'masks_{name}.npz'))
        cm, om_band, add, full, fillm, occ = z['m']
        C = IMG[y0:y0 + ch, x0:x0 + cw].astype(np.float32)
        E = cv2.resize(halves[name], (cw, ch), interpolation=cv2.INTER_AREA).astype(np.float32)
        car = full[y0:y0 + ch, x0:x0 + cw]
        keep = (cv2.dilate(car, np.ones((121, 121), np.uint8)) == 0).astype(np.uint8)
        warp = np.eye(2, 3, dtype=np.float32)
        _, warp = cv2.findTransformECC(cv2.cvtColor(C, cv2.COLOR_RGB2GRAY), cv2.cvtColor(E, cv2.COLOR_RGB2GRAY), warp,
                                       cv2.MOTION_AFFINE, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 200, 1e-6), keep, 5)
        Ew = cv2.warpAffine(E, warp, (cw, ch), flags=cv2.INTER_LINEAR + cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
        reg_err = float(np.abs(Ew - C)[keep > 0].mean())
        hsv = cv2.cvtColor(Ew.clip(0, 255).astype(np.uint8), cv2.COLOR_RGB2HSV_FULL).astype(np.float32)
        H = hsv[..., 0] * 360 / 256; S = hsv[..., 1] / 255; V = hsv[..., 2] / 255
        near = cv2.dilate(car, np.ones((101, 101), np.uint8)) > 0
        # capsule prior along the picked centreline: FG = the axis line, PR_FG = capsule r, BG beyond r+10;
        # wood inside the capsule is PR_BG (the edit's carriage cheeks cover the barrel's lower side)
        (ax0, ay0), (ax1, ay1), rad = AXIS[name]
        p0 = (ax0 - x0, ay0 - y0); p1 = (ax1 - x0, ay1 - y0)
        cap = np.zeros((ch, cw), np.uint8); cv2.line(cap, p0, p1, 1, 2 * rad)
        cap = cv2.dilate(cap, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
        capbig = cv2.dilate(cap, np.ones((21, 21), np.uint8))
        axis = np.zeros((ch, cw), np.uint8)
        d = np.array(p1, float) - np.array(p0, float); u = d / np.linalg.norm(d)
        q0 = tuple(int(v) for v in np.array(p0) + u * 14); q1 = tuple(int(v) for v in np.array(p1) - u * 6)
        cv2.line(axis, q0, q1, 1, 11)
        wood = (S > 0.45) & (H > 8) & (H < 45)
        gc = np.full((ch, cw), cv2.GC_BGD, np.uint8)
        gc[capbig > 0] = cv2.GC_PR_BGD
        gc[cap > 0] = cv2.GC_PR_FGD
        gc[(cap > 0) & wood] = cv2.GC_PR_BGD
        gc[(axis > 0) & ~wood] = cv2.GC_FGD
        cv2.setRNGSeed(7)
        cv2.grabCut(cv2.cvtColor(Ew.clip(0, 255).astype(np.uint8), cv2.COLOR_RGB2BGR), gc, None, np.zeros((1, 65)), np.zeros((1, 65)), 10, cv2.GC_INIT_WITH_MASK)
        m = fill_holes(largest(((gc == 1) | (gc == 3)).astype(np.uint8)))
        m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
        m = fill_holes(largest(m))
        # to backdrop coordinates
        M = np.zeros((H_, W_), np.uint8); M[y0:y0 + ch, x0:x0 + cw] = m
        R = IMG.astype(np.float32).copy(); R[y0:y0 + ch, x0:x0 + cw] = Ew
        rgb, a = unmix_edge(R, M, R, np.zeros_like(M))
        bb = bbox(M, 2)
        save_rgba(os.path.join(OUT, 'barrel', f'barrel_{name}.png'), rgb, a, bb)
        # barrel axis from the mask (PCA) and muzzle = extreme point along the carriage's muzzle direction
        ys, xs = np.nonzero(M)
        P = np.stack([xs, ys], 1).astype(np.float64); mu = P.mean(0)
        w_, v_ = np.linalg.eigh(np.cov((P - mu).T)); ax = v_[:, np.argmax(w_)]
        gdir = np.array(geo['guns'][name]['muzzle_dir_image'])
        if ax @ gdir < 0: ax = -ax
        proj = (P - mu) @ ax
        perp = (P - mu) @ np.array([-ax[1], ax[0]])
        tip = mu + ax * proj.max(); tail = mu + ax * proj.min()
        # muzzle mouth centre: mean of the front 6 px slab
        slab = proj > proj.max() - 6
        mouth = P[slab].mean(0)
        meta[name] = dict(barrel_png=f'barrel/barrel_{name}.png', barrel_offset=bb[:2], barrel_size=[bb[2] - bb[0], bb[3] - bb[1]],
                          barrel_axis_image=[round(float(ax[0]), 4), round(float(ax[1]), 4)],
                          barrel_axis_deg_image=round(float(np.degrees(np.arctan2(ax[1], ax[0]))), 2),
                          angle_vs_carriage_axis_deg=round(float(np.degrees(np.arccos(np.clip(ax @ gdir, -1, 1)))), 2),
                          barrel_length_px=round(float(proj.max() - proj.min()), 1), barrel_width_px=round(float(perp.max() - perp.min()), 1),
                          muzzle_mouth=[round(float(mouth[0]), 1), round(float(mouth[1]), 1)],
                          cascabel_end=[round(float(tail[0]), 1), round(float(tail[1]), 1)],
                          edit_registration_mean_abs_err=round(reg_err, 2), barrel_area_px=int(M.sum()))
        # composite: d14 + basepatch + carriage + barrel + occluder (rest)
        from patch_gun_d14 import composite
        g = geo['guns'][name]
        L = lambda f: np.array(Image.open(os.path.join(OUT, f)).convert('RGBA')).astype(np.float32)
        img = composite(IMG.astype(np.float32), L(g['basepatch_png']), g['basepatch_offset'])
        img = composite(img, L(g['carriage_png']), g['carriage_offset'])
        img = composite(img, L(f'barrel/barrel_{name}.png'), bb[:2])
        img = composite(img, L(g['occluder_png']), g['occluder_offset'])
        X0, Y0 = x0, y0
        tiles = [IMG[Y0:Y0 + ch, X0:X0 + cw].astype(np.float32), Ew, img[Y0:Y0 + ch, X0:X0 + cw]]
        Image.fromarray(np.hstack(tiles).clip(0, 255).astype(np.uint8)).save(os.path.join(OUT, 'qa', f'barrel_composite_{name}.png'))
    json.dump(meta, open(os.path.join(OUT, 'barrel', 'barrel_meta.json'), 'w'), indent=1)
    print(json.dumps(meta, indent=1))


if __name__ == '__main__':
    main()
