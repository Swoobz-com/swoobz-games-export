"""debug view: v3 tip vs candidate tip, alone and over hood-notip (hood frame crop), 5x nearest. usage: python view_tip.py <tip.png> <meta.json> <out.png>"""
import sys
from p4lib import *
H, W = 349, 512


def canv(im, x, y):
    c = np.zeros((H, W, 4), np.float32); h, w = im.shape[:2]; c[y:y + h, x:x + w] = im; return c


def over(top, bot):
    a = top[..., 3:] / 255; b = bot[..., 3:] / 255; oa = a + b * (1 - a)
    rgb = (top[..., :3] * a + bot[..., :3] * b * (1 - a)) / np.maximum(oa, 1e-6); return np.concatenate([rgb, oa * 255], -1)


def flat(c, bg):
    a = c[..., 3:] / 255; return c[..., :3] * a + np.array(bg, float) * (1 - a)


if __name__ == '__main__':
    tip = load(sys.argv[1]); meta = json.load(open(sys.argv[2]))
    ox, oy = meta['canvas_origin_hood_frame']
    nt = canv(load(os.path.join(V3, 'thief', 'side', 'hood-notip.png')), 32, 3)
    t3 = canv(load(os.path.join(V3, 'thief', 'side', 'hood-tip.png')), 240, 3)
    t4 = canv(tip, ox, oy)
    cr = (slice(0, 90), slice(200, 340))
    rows = []
    for bg in ((60, 60, 60), (235, 235, 235)):
        rows.append(np.concatenate([flat(t3, bg)[cr], flat(over(t3, nt), bg)[cr], flat(t4, bg)[cr], flat(over(t4, nt), bg)[cr]], 1))
    im = np.concatenate(rows, 0)
    Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)).resize((im.shape[1] * 4, im.shape[0] * 4), Image.NEAREST).save(sys.argv[3])
