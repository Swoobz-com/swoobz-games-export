"""montage_r2.py - r2/qa_montage_r2.png: every r2 deliverable in one picture.
Rows: barrel bronze bl | br (d14 | r1 iron | r2 bronze); muzzle F0/F1/F2 fired from the bl gun at 1:1 backdrop scale;
hit F0 / F1 / F1-open / F2 on the raft colour; G-FIRE-v2 strips (desktop K1.0, K1.3, control; phone same);
de-shadow bl | br (d14 | r1 recoil | r2 recoil | r2 rest | shadow alpha); phone mocks (0.30, 0.30 firing, 0.24, off-screen).
  python r2/montage_r2.py
"""
import json, os, sys
import numpy as np, cv2
from PIL import Image

R2 = os.path.dirname(os.path.abspath(__file__)); PK = os.path.dirname(R2)
sys.path.insert(0, PK); os.chdir(PK)
from cut_gun_d14 import IMG
from patch_gun_d14 import composite

W = 2000


def fit(img, w=W):
    img = np.asarray(img)[..., :3].astype(np.uint8)
    h = int(round(img.shape[0] * w / img.shape[1]))
    return cv2.resize(img, (w, h), interpolation=cv2.INTER_AREA)


def muzzle_row():
    geo = json.load(open('geometry_d14.json'))['guns']['bl']; bm = json.load(open('barrel/barrel_meta.json'))['bl']
    dn = json.load(open(os.path.join(R2, 'patch', 'deshadow_numbers.json')))['bl']
    L = lambda f: np.array(Image.open(f).convert('RGBA')).astype(np.float32)
    base = composite(IMG.astype(np.float32), L(os.path.join(R2, 'patch', 'basepatch_r2_bl.png')), dn['basepatch_r2_offset'])
    base = composite(base, L(os.path.join(R2, 'patch', 'shadow_bl.png')), dn['shadow_offset'])
    base = composite(base, L(geo['carriage_png']), geo['carriage_offset'])
    base = composite(base, L(os.path.join(R2, 'barrel', 'barrel_bl.png')), bm['barrel_offset'])
    base = composite(base, L(geo['occluder_png']), geo['occluder_offset'])
    ang = bm['barrel_axis_deg_image']; mouth = bm['muzzle_mouth']
    tiles = []
    for f in range(3):
        m = L(os.path.join(R2, 'fx', f'muzzle_flash_{f}.png'))
        th = np.radians(ang)
        R = np.array([[np.cos(th), -np.sin(th)], [np.sin(th), np.cos(th)]])
        t = np.array(mouth) - R @ np.array([20.0, 96.0])
        M = np.hstack([R, t[:, None]]).astype(np.float32)
        P = np.dstack([m[..., :3] * m[..., 3:] / 255.0, m[..., 3] / 255.0])
        w = cv2.warpAffine(P, M, (IMG.shape[1], IMG.shape[0]), flags=cv2.INTER_LINEAR)
        img = w[..., :3] + base * (1 - w[..., 3:])
        tiles.append(img[900:1340, 60:620])
    return np.hstack(tiles)


def main():
    q = lambda f: np.array(Image.open(os.path.join(R2, 'qa', f)).convert('RGB'))
    rows = [np.hstack([fit(q('barrel_bronze_bl.png'), 1000), fit(q('barrel_bronze_br.png'), 1000)]) if False else None]
    a, b = fit(q('barrel_bronze_bl.png'), 1000), fit(q('barrel_bronze_br.png'), 1000)
    h = max(a.shape[0], b.shape[0]); pad = lambda x: np.pad(x, ((0, h - x.shape[0]), (0, 0), (0, 0)))
    rows = [np.hstack([pad(a), pad(b)]), fit(muzzle_row()), fit(q('_hit_frames_on_raft.png')), fit(q('gfire_v2_strip.png')),
            fit(np.hstack([q('deshadow_bl.png'), q('deshadow_br.png')])), fit(q('phone_mocks_r2.png'))]
    sep = np.full((8, W, 3), 30, np.uint8)
    out = np.vstack([np.vstack([r, sep]) for r in rows])
    Image.fromarray(out).save(os.path.join(R2, 'qa_montage_r2.png'))
    print(out.shape)


if __name__ == '__main__':
    main()
