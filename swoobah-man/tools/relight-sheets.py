"""relight-sheets.py -- lift the CRUST of the player sheets so the ball reads on the dark lane,
without washing the magma grout or the purple glasses.

    python tools/relight-sheets.py <in_dir> <out_dir> [--gamma 0.55] [--warm 0.06] [--plate 77,54,42]

Why: the play gate's 1a needs the annulus ink (0.50..0.85 r of the drawn ball) at >= 2.0:1 WCAG
contrast against the stone. A flat cold screen (ROPE_DEAD_LIGHT at 0.58) reaches it but turns the
cobbles lilac and the grout pale. This lifts only the LOW-SATURATION pixels (the basalt crust) with
a gamma curve — darks come up, the near-black between cobbles comes up less than mid-tones, the
brights barely move — and leaves saturated pixels (grout, glasses) untouched, plus a small warm
push so the crust reads as stone lit by magma rather than by moonlight.

Prints, per facing, the frame-0 annulus mean RGB before and after and the WCAG contrast against
--plate (the camera's measured bare-plate RGB under the walk cell), so the alpha can be judged
BEFORE a 646 s gate run.
"""
import sys, os, json
import numpy as np
from PIL import Image

BOX = 256; COLS = 6


def opt(name, default):
    a = sys.argv
    return a[a.index(name) + 1] if name in a else default


def lum(rgb):
    c = np.asarray(rgb, np.float64) / 255.0
    c = np.where(c <= 0.03928, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return 0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]


def contrast(a, b):
    la, lb = lum(a), lum(b)
    hi, lo = max(la, lb), min(la, lb)
    return (hi + 0.05) / (lo + 0.05)


def relight(arr, gamma, warm):
    rgb = arr[..., :3].astype(np.float32) / 255.0
    a = arr[..., 3:4].astype(np.float32) / 255.0
    mx = rgb.max(-1); mn = rgb.min(-1)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    # crust weight: 1 for sat<0.30, fades to 0 by sat 0.60 (grout and glasses stay themselves)
    w = np.clip((0.60 - sat) / 0.30, 0, 1)[..., None]
    lifted = rgb ** gamma
    lifted = lifted + np.array([warm, warm * 0.45, 0.0], np.float32) * lifted.max(-1, keepdims=True)
    out = rgb * (1 - w) + lifted * w
    return np.dstack([(out.clip(0, 1) * 255).round().astype(np.uint8), arr[..., 3:4]])


def annulus_mean(frame):
    """mean RGB of opaque pixels between 0.50 and 0.85 of the drawn radius (r = 128 in the 256 box,
    hit disc 0.70/0.91 of it = 98 px), the gate's own annulus geometry in sheet space"""
    r_hit = 128 * (0.70 / 0.91)
    yy, xx = np.mgrid[0:BOX, 0:BOX]
    d = np.sqrt((xx - 128) ** 2 + (yy - 128) ** 2) / r_hit
    m = (d >= 0.50) & (d <= 0.85) & (frame[..., 3] > 128)
    return frame[..., :3][m].mean(0) if m.any() else np.zeros(3)


if __name__ == '__main__':
    src, dst = sys.argv[1], sys.argv[2]
    gamma = float(opt('--gamma', '0.55')); warm = float(opt('--warm', '0.06'))
    plate = np.array([int(v) for v in opt('--plate', '77,54,42').split(',')])
    os.makedirs(dst, exist_ok=True)
    report = {}
    for k in 'UDLR':
        im = np.asarray(Image.open(f'{src}/walk_{k}.png').convert('RGBA'))
        out = relight(im, gamma, warm)
        Image.fromarray(out, 'RGBA').save(f'{dst}/walk_{k}.png')
        f0 = im[0:BOX, 0:BOX]; g0 = out[0:BOX, 0:BOX]
        b, a = annulus_mean(f0), annulus_mean(g0)
        report[k] = {'before_rgb': [int(v) for v in b.round()], 'after_rgb': [int(v) for v in a.round()],
                     'before_contrast': round(contrast(b, plate), 2), 'after_contrast': round(contrast(a, plate), 2)}
        print(k, json.dumps(report[k]))
    if os.path.exists(f'{src}/manifest.json'):
        man = json.load(open(f'{src}/manifest.json')); man['relight'] = {'gamma': gamma, 'warm': warm, 'report': report}
        json.dump(man, open(f'{dst}/manifest.json', 'w'), indent=2)
    # a contact of frame 0 before/after
    c = Image.new('RGBA', (BOX * 4, BOX * 2), (40, 34, 46, 255))
    for i, k in enumerate('UDLR'):
        c.alpha_composite(Image.open(f'{src}/walk_{k}.png').convert('RGBA').crop((0, 0, BOX, BOX)), (i * BOX, 0))
        c.alpha_composite(Image.open(f'{dst}/walk_{k}.png').convert('RGBA').crop((0, 0, BOX, BOX)), (i * BOX, BOX))
    c.save(f'{dst}/_before-after.png')
