"""S11b r2 · ONE shadow-angle instrument for plate and sprites (screen deg, 0 = right, 90 = down, 270 = up):
angle of centroid(shadow px) - centroid(caster px). Plate: caster = the rock/barrel colour blob, shadow = sand px darker than the
box's sand median - 18 (artotty's r1 reading). Sprite: caster = the object's full-render alpha > 0.5 (whole object, like the rock),
shadow = shadow-catcher alpha outside the object. Usage: python _s11/shadow_angle.py <catch_dir_or_file_pattern>"""
import sys, math, json, glob, os, numpy as np, cv2
from PIL import Image
def sprite_angle(catch, full):
    c = np.array(Image.open(catch).convert('RGBA'))[..., 3].astype(float) / 255; f = np.array(Image.open(full).convert('RGBA'))[..., 3] > 128
    c = c * (~cv2.dilate(f.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool)); Y, X = np.mgrid[0:c.shape[0], 0:c.shape[1]]
    sy, sx = (Y * c).sum() / c.sum(), (X * c).sum() / c.sum(); fy, fx = np.argwhere(f).mean(0)
    return round(math.degrees(math.atan2(sy - fy, sx - fx)) % 360, 1)
def plate_angles(p='art/s11/backdrop/desktop-s11.png'):
    P = np.array(Image.open(p).convert('RGB')).astype(np.float32); PL = P @ [.299, .587, .114]
    hsv = cv2.cvtColor(P.astype(np.uint8), cv2.COLOR_RGB2HSV_FULL).astype(np.float32); hue = hsv[..., 0] * 360 / 256; out = {}
    for nm, (x0, y0, x1, y1) in {'rock_a': (1540, 320, 1615, 385), 'barrel': (1450, 200, 1530, 285)}.items():
        s = np.s_[y0:y1, x0:x1]; h = hue[s]; sat = hsv[s][..., 1]; L = PL[s]
        caster = (((h > 230) | (h < 20)) & (sat < 150) & (L < 140)) if nm != 'barrel' else ((h < 45) & (sat > 90) & (L < 200))
        caster = cv2.morphologyEx(caster.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)).astype(bool)
        sand = (h > 20) & (h < 50) & (sat > 40) & ~caster; shade = sand & (L < np.median(L[sand]) - 18)
        cy, cx = np.argwhere(caster).mean(0); sy, sx = np.argwhere(shade).mean(0); out[nm] = round(math.degrees(math.atan2(sy - cy, sx - cx)) % 360, 1)
    return out
if __name__ == '__main__':
    R8 = 'C:/Users/Erstr/swoobz-archive/keno-s11-objects/r8/'
    FULL = {'raft': R8 + 'raft/b/break_full/000.png', 'boat': R8 + 'boat/_boat_full_nowater.png', 'chest': R8 + 'chest/lid_full/000.png'}
    print('plate', plate_angles())
    d = sys.argv[1]
    for az in sorted({os.path.basename(p).split('_')[0] for p in glob.glob(d + '/az*_catch.png')}, key=lambda s: int(s[2:])):
        print(az, {g: sprite_angle(f'{d}/{az}_{g}_catch.png', FULL[g]) for g in FULL})
