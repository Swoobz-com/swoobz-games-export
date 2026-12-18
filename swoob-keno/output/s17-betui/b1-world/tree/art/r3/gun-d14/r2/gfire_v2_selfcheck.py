"""gfire_v2_selfcheck.py - plateotty's self-check of RULING-GUNS §3 G-FIRE-v2 on the r2 hit plates (gateotty verifies later
on real rendered frames; this is a flat-host simulation).

Host: cell box filled with the shipped raft body rgb(162,131,91); everything outside the box = phone water rgb(107,244,226)
(sampled from output/shots-s7r2/pixel7-drawing.png). ROI = cell box + a 15 % ring. Before-contact frame = host.
Timeline at 24 fps (ruling): hit F0 x1, F1 x2, F2 x3 frames = 250 ms; rig scale 0.75 -> 1.25 linear over the 6 frames;
fire_core_add (ADDITIVE) on F0 only. Frame 7 (+292 ms) = nothing drawn.
Plate mapping: at rig scale 1.0 the plate canvas spans K cells (K = 1.0 is the round-1 convention "100 units = 1 cell").
Criteria (ruling §3): (a) dE00 >= 15 on >= 45 % of the cell for >= 2 consecutive frames; (b) >= 50 % of the changed px at
H 15-55 deg, S >= 0.55; (c) >= 12 % of the cell at |dL*| >= 25; (d) all channels >= 250 on <= 2 % of the cell;
(e) at +292 ms >= 97 % of the ROI within dE00 3 of settled. Pass = (a)+(b) on the same 2 consecutive frames, (c) on at
least one of them, (d) on every frame, (e).
Denominator "of the cell" = cell box area; changed px are counted inside the ROI (box + ring) - the stricter box-only
count is reported too.
Must-fail control: a flat #F58220 disc, 60 % of the cell diameter, over the same host -> must FAIL (c).

  python r2/gfire_v2_selfcheck.py -> r2/qa/gfire_v2_numbers.json, r2/qa/gfire_v2_strip.png
"""
import json, os
import numpy as np, cv2
from PIL import Image
from skimage.color import rgb2lab, deltaE_ciede2000

R2 = os.path.dirname(os.path.abspath(__file__)); FX = os.path.join(R2, 'fx'); QA = os.path.join(R2, 'qa')
RAFT = (162, 131, 91); WATER = (107, 244, 226)
FPS = 24; SEQ = [0, 1, 1, 2, 2, 2]; S0, S1 = 0.75, 1.25
CELLS = {'desktop': (88, 176), 'phone': (60, 120)}


def host(cell):
    W = int(round(cell * 2.0)); img = np.zeros((W, W, 3), np.float32); img[:] = WATER
    o = (W - cell) // 2; img[o:o + cell, o:o + cell] = RAFT
    ring = int(round(0.15 * cell))
    box = np.zeros((W, W), bool); box[o:o + cell, o:o + cell] = True
    roi = np.zeros((W, W), bool); roi[o - ring:o + cell + ring, o - ring:o + cell + ring] = True
    return img, box, roi


def place(dst, plate, d_px, mode='normal'):
    W = dst.shape[0]; d = max(2, int(round(d_px)))
    p = cv2.resize(plate.astype(np.float32), (d, d), interpolation=cv2.INTER_AREA if d < plate.shape[0] else cv2.INTER_LINEAR)
    big = np.zeros((W + 2 * d, W + 2 * d, 4), np.float32)
    x = (W + 2 * d) // 2 - d // 2; big[x:x + d, x:x + d] = p
    p = big[d:d + W, d:d + W]
    a = p[..., 3:4] / 255.0
    if mode == 'normal':
        return p[..., :3] * a + dst * (1 - a)
    return np.clip(dst + p[..., :3] * a, 0, 255)


def lab(img):
    return rgb2lab(np.clip(img, 0, 255) / 255.0)


def measure(fr, base, box, roi, settled_L=None):
    Lf, Lb = lab(fr), lab(base)
    de = deltaE_ciede2000(Lf, Lb); dL = Lf[..., 0] - Lb[..., 0]
    hsv = cv2.cvtColor(np.clip(fr, 0, 255).astype(np.uint8), cv2.COLOR_RGB2HSV_FULL).astype(np.float32)
    H = hsv[..., 0] * 360 / 256; S = hsv[..., 1] / 255
    cell = box.sum()
    ch = (de >= 15) & roi; chb = (de >= 15) & box
    fire = ch & (H >= 15) & (H <= 55) & (S >= 0.55)
    return dict(a_changed_pct_of_cell=round(float(ch.sum() / cell * 100), 1), a_boxonly_pct=round(float(chb.sum() / cell * 100), 1),
                b_fire_pct_of_changed=round(float(fire.sum() / max(1, ch.sum()) * 100), 1),
                c_value_pct_of_cell=round(float(((np.abs(dL) >= 25) & roi).sum() / cell * 100), 1),
                d_white_pct_of_cell=round(float(((fr >= 250).all(-1) & roi).sum() / cell * 100), 2),
                e_clear_pct_roi=round(float(((de <= 3) & roi).sum() / roi.sum() * 100), 1))


def run(cell, plate_px, K, core=True):
    base, box, roi = host(cell)
    plates = [np.array(Image.open(os.path.join(FX, f'fire_hit_{i}_{plate_px}.png')).convert('RGBA')) for i in range(3)]
    corep = np.array(Image.open(os.path.join(FX, f'fire_core_add_{plate_px}.png')).convert('RGBA'))
    frames, rows = [], []
    for f in range(8):
        img = base.copy()
        if f < len(SEQ):
            sc = S0 + (S1 - S0) * f / len(SEQ)
            img = place(img, plates[SEQ[f]], cell * K * sc)
            if SEQ[f] == 0 and core:
                img = place(img, corep, cell * K * sc, 'add')
        else:
            sc = None
        m = measure(img, base, box, roi); m.update(frame=f, t_ms=round(f * 1000 / FPS, 1), plate=(SEQ[f] if f < len(SEQ) else None),
                                                  rig_scale=(round(sc, 3) if sc else None))
        rows.append(m); frames.append(img)
    ok_pairs = [f for f in range(len(SEQ) - 1)
                if all(rows[g]['a_changed_pct_of_cell'] >= 45 and rows[g]['b_fire_pct_of_changed'] >= 50 for g in (f, f + 1))
                and max(rows[f]['c_value_pct_of_cell'], rows[f + 1]['c_value_pct_of_cell']) >= 12]
    verdict = dict(a_b_c_consecutive_pair=ok_pairs, d_all_frames=all(r['d_white_pct_of_cell'] <= 2 for r in rows),
                   e_clear_292ms=rows[7]['e_clear_pct_roi'] >= 97)
    verdict['PASS'] = bool(ok_pairs) and verdict['d_all_frames'] and verdict['e_clear_292ms']
    return rows, verdict, frames


def control(cell):
    base, box, roi = host(cell)
    img = base.copy(); W = img.shape[0]
    cv2.circle(img, (W // 2, W // 2), int(round(0.3 * cell)), (0xF5, 0x82, 0x20), -1, lineType=cv2.LINE_AA)
    m = measure(img, base, box, roi)
    dL = float(lab(np.array([[[0xF5, 0x82, 0x20]]], np.float32))[0, 0, 0] - lab(np.array([[RAFT]], np.float32))[0, 0, 0])
    m.update(disc_dL=round(dL, 1), c_FAILS=m['c_value_pct_of_cell'] < 12)
    return m, img


def main():
    out = {}; strips = []
    for name, (cell, plate_px) in CELLS.items():
        out[name] = {}
        for K in (1.0, 1.1, 1.2, 1.25, 1.3, 1.4, 1.5):
            rows, verdict, frames = run(cell, plate_px, K)
            out[name][f'K{K}'] = dict(verdict=verdict, frames=rows)
            if K in (1.0, 1.3):
                strips.append(np.hstack([cv2.resize(f, (176, 176), interpolation=cv2.INTER_NEAREST) for f in frames]))
        m, img = control(cell)
        out[name]['control_F58220_disc'] = m
        strips.append(np.hstack([cv2.resize(img, (176, 176), interpolation=cv2.INTER_NEAREST)] + [np.full((176, 176, 3), 40, np.float32)] * 7))
        passing = [k for k in out[name] if k.startswith('K') and out[name][k]['verdict']['PASS']]
        out[name]['smallest_passing_K'] = passing[0] if passing else None
    json.dump(out, open(os.path.join(QA, 'gfire_v2_numbers.json'), 'w'), indent=1)
    Image.fromarray(np.vstack(strips).clip(0, 255).astype(np.uint8)).save(os.path.join(QA, 'gfire_v2_strip.png'))
    for name in CELLS:
        print('==', name, 'smallest passing K:', out[name]['smallest_passing_K'])
        for K in ('K1.0', 'K1.3'):
            print(' ', K, out[name][K]['verdict'])
            for r in out[name][K]['frames']:
                print('   ', r)
        print('  control', out[name]['control_F58220_disc'])


if __name__ == '__main__':
    main()
