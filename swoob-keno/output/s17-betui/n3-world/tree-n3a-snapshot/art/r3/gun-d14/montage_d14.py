"""montage_d14.py -> qa_montage.png (one row per gun + one FX row). Labels are burned in."""
import json, os
import numpy as np, cv2
from PIL import Image
from cut_gun_d14 import IMG, OUT
from patch_gun_d14 import composite

geo = json.load(open(os.path.join(OUT, 'geometry_d14.json')))
bar = json.load(open(os.path.join(OUT, 'barrel', 'barrel_meta.json')))
T = 200


def ld(f):
    return np.array(Image.open(os.path.join(OUT, f)).convert('RGBA')).astype(np.float32)


def chk(h, w):
    y, x = np.mgrid[:h, :w]; return np.where(((y // 10 + x // 10) % 2) == 0, 205, 95)[..., None].astype(np.float32) * np.ones(3)


def over_chk(rg):
    a = rg[..., 3:] / 255; return rg[..., :3] * a + chk(*rg.shape[:2]) * (1 - a)


def fit(img, label):
    h, w = img.shape[:2]; s = T / max(h, w)
    im = cv2.resize(img.clip(0, 255).astype(np.uint8), (max(1, int(w * s)), max(1, int(h * s))), interpolation=cv2.INTER_AREA)
    tile = np.full((T + 18, T, 3), 18, np.uint8); tile[18:18 + im.shape[0], :im.shape[1]] = im
    cv2.putText(tile, label, (3, 13), cv2.FONT_HERSHEY_SIMPLEX, 0.38, (255, 255, 160), 1, cv2.LINE_AA)
    return tile


rows = []
for name, g in geo['guns'].items():
    x0, y0, x1, y1 = g['carriage_bbox']; X0, Y0, X1, Y1 = x0 - 40, y0 - 40, x1 + 40, y1 + 50
    base = composite(IMG.astype(np.float32), ld(g['basepatch_png']), g['basepatch_offset'])
    rest = composite(composite(base, ld(g['carriage_png']), g['carriage_offset']), ld(g['occluder_png']), g['occluder_offset'])
    ax = np.array(g['muzzle_dir_image']); L = g['carriage_length_L']
    peak = composite(composite(base, ld(g['carriage_png']), g['carriage_offset'], tuple(-ax * 0.18 * L)), ld(g['occluder_png']), g['occluder_offset'])
    b = bar[name]
    withb = composite(composite(composite(base, ld(g['carriage_png']), g['carriage_offset']), ld(b['barrel_png']), b['barrel_offset']), ld(g['occluder_png']), g['occluder_offset'])
    bax = np.array(b['barrel_axis_image']); BL = b['barrel_length_px']
    bpeak = composite(composite(composite(base, ld(g['carriage_png']), g['carriage_offset']), ld(b['barrel_png']), b['barrel_offset'], tuple(-bax * 0.18 * BL)), ld(g['occluder_png']), g['occluder_offset'])
    crop = lambda im: im[Y0:Y1, X0:X1]
    diff = np.abs(rest - IMG.astype(np.float32)) * 8
    tiles = [fit(crop(IMG.astype(np.float32)), f'{name} d14 original'), fit(over_chk(ld(g['carriage_png'])), 'carriage (recoil)'),
             fit(over_chk(ld(g['occluder_png'])), 'occluder (static, top)'), fit(over_chk(ld(g['basepatch_png'])), 'basepatch (static)'),
             fit(crop(base), 'd14 + patch'), fit(crop(rest), 'rest composite'), fit(crop(diff), 'rest diff x8'),
             fit(crop(peak), 'recoil peak -18%L'), fit(crop(withb), 'B: + barrel (gen.)'), fit(crop(bpeak), 'B: barrel -18%L')]
    rows.append(np.hstack(tiles))
fx = lambda f: np.array(Image.open(os.path.join(OUT, 'fx', f)).convert('RGBA')).astype(np.float32)
dk = lambda rg: rg[..., :3] * (rg[..., 3:] / 255) + 25 * (1 - rg[..., 3:] / 255)
gs = np.array(Image.open(os.path.join(OUT, 'qa', 'gfire_sim.png')).convert('RGB')).astype(np.float32)
core = fx('fire_core_add_256.png')
fxt = [fit(over_chk(fx('fire_burst_0_256.png')), 'fire_burst_0 (normal)'), fit(over_chk(fx('fire_burst_1_256.png')), 'fire_burst_1 (normal)'),
       fit(np.minimum(255, 25 + core[..., :3] * core[..., 3:] / 255), 'fire_core_add (add)'),
       fit(dk(fx('muzzle_flash_0.png')), 'muzzle_flash_0'), fit(dk(fx('muzzle_flash_1.png')), 'muzzle_flash_1'), fit(dk(fx('muzzle_flash_2.png')), 'muzzle_flash_2'),
       fit(gs[:, :176 * 2], 'G-FIRE proxy tan 88px s1/1.25'), fit(gs[:, 176 * 2:176 * 4], 'proxy dark water 88px'),
       fit(np.array(Image.open(os.path.join(OUT, 'qa', 'phone_bastion_preview.png')).convert('RGB')).astype(np.float32), 'phone bastion crops'),
       np.full((T + 18, T, 3), 18, np.uint8)]
rows.append(np.hstack(fxt))
Image.fromarray(np.vstack(rows)).save(os.path.join(OUT, 'qa_montage.png'))
print('ok', np.vstack(rows).shape)
