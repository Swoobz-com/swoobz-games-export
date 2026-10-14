"""Generate the comic-con VS card strip crops: public/assets/ui/vs-card/<id>.webp (512x512 RGBA).

One crop per fighter in src/characters/index.ts. Source = the purpose-built frontal 512x512 bust
public/assets/enemies/<id>-pfp.webp, matted with local u2net (no network, no generation), or, where
u2net cannot separate the art from the backdrop (black armour on dark grey), the keyed cutout
public/assets/enemies/<id>.webp cropped around the head. The contrast/saturation lift and the baked
black ink outline are the ones the approved round-5 preview used (hud5/blade-comic/matte.py).

Run:  python scripts/ui/gen-vs-card-crops.py [id ...]         (no ids = all twelve)
      python scripts/ui/gen-vs-card-crops.py --sheet out.png  (also write a review sheet on cyan)
Needs: pillow numpy scipy rembg (u2net weights in ~/.u2net).
An optional scripts/ui/vs-card-crops.override.json ({id: cfg}) replaces a CFG entry without editing this file.
The per-fighter eye line the card aligns on lives in src/ui/vsCard.ts (EYE_LINE); keep it in step.
"""
import sys, json, os
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'public', 'assets', 'enemies')
OUT = os.path.join(ROOT, 'public', 'assets', 'ui', 'vs-card')

# method: 'u2' = u2net on the pfp | 'lumu2' = (luma > lum) OR u2net | 'bg' = distance from the flat backdrop colour
#         (the pfp backdrop is a flat grey, so black armour is separable by difference, not by brightness)
#         | 'cut' = head crop of the keyed cutout (box in cutout px)
# edge = horizontal edge fade fraction (the bust is cut off at the sides of the square)
CFG = {
    'gargoyle-spear':      dict(method='lumu2', lum=58, edge=.17),
    'sora-yari':           dict(method='u2', edge=.11),
    'ir56-lion-serpent':   dict(method='u2', edge=.11),
    'oni-tetsubo':         dict(method='u2', edge=.11, neutral=True),
    'eclipse-ofuda':       dict(method='u2', edge=.11),
    'hollow-pale':         dict(method='u2', edge=.11),
    'ir37-pink-tessen':    dict(method='bg', tol=7, edge=.06),
    'ir48-hex-paper-lord': dict(method='u2', edge=.11),
    'lady-kurotachi':      dict(method='bg', tol=7, edge=.06),
    'lich-scythe':         dict(method='u2', edge=.11),
    'satoshi-odachi':      dict(method='u2', edge=.11),
    'thorn-warden':        dict(method='u2', edge=.11),
}
OVERRIDE = os.path.join(os.path.dirname(__file__), 'vs-card-crops.override.json')
_SESS = None


def u2_alpha(im):
    global _SESS
    from rembg import remove, new_session
    if _SESS is None:
        _SESS = new_session('u2net')
    return np.array(remove(im, session=_SESS, post_process_mask=True).split()[3]).astype(float) / 255


def build(i, cfg):
    if cfg['method'] == 'cut':
        cut = Image.open(os.path.join(SRC, i + '.webp')).convert('RGBA')
        x0, y0, x1, y1 = cfg['box']
        w = max(x1 - x0, y1 - y0)
        sq = Image.new('RGBA', (w, w), (0, 0, 0, 0))
        sq.paste(cut.crop((x0, y0, x1, y1)), ((w - (x1 - x0)) // 2, 0))
        sq = sq.resize((512, 512), Image.LANCZOS)
        al = np.array(sq.getchannel('A')).astype(float) / 255
        rgb = np.array(sq.convert('RGB')).astype(float) / 255
    else:
        im = Image.open(os.path.join(SRC, i + '-pfp.webp')).convert('RGB')
        a = np.array(im).astype(float)
        u = u2_alpha(im)
        if cfg['method'] == 'bg':
            border = np.concatenate([a[:6].reshape(-1, 3), a[:, :6].reshape(-1, 3), a[:, -6:].reshape(-1, 3)])
            d = np.abs(a - np.median(border, 0)).max(2)
            m = ndi.binary_opening(d > cfg['tol'], iterations=2)
            m = ndi.binary_closing(m, iterations=3)
            m = ndi.binary_fill_holes(m)
            lab, n = ndi.label(m)
            sizes = ndi.sum(m, lab, range(1, n + 1))
            m = lab == (1 + int(np.argmax(sizes)))
            al = ndi.gaussian_filter(m.astype(float), 1.0)
        elif cfg['method'] == 'lumu2':
            m = (a.mean(2) > cfg['lum']) | (u > .5)
            m = ndi.binary_opening(m, iterations=2)
            m = ndi.binary_closing(m, iterations=4)
            m = ndi.binary_fill_holes(m)
            lab, n = ndi.label(m)
            sizes = ndi.sum(m, lab, range(1, n + 1))
            m = lab == (1 + int(np.argmax(sizes)))
            al = ndi.gaussian_filter(m.astype(float), 1.2)
        else:
            al = ndi.gaussian_filter(u, .6)
        if cfg.get('neutral'):  # drop grey backdrop specks that survive next to the red skin
            sat = a.max(2) - a.min(2)
            nb = (sat < 16) & (a.mean(2) < 85)
            nb[150:, :] = False
            al = al * (1 - ndi.binary_dilation(nb, iterations=1))
        al = np.clip((al - .35) / .4, 0, 1)
        xs = np.linspace(0, 1, al.shape[1])
        fade = np.clip(np.minimum(xs, 1 - xs) / cfg['edge'], 0, 1)
        al = al * (fade * fade * (3 - 2 * fade))[None, :]
        rgb = np.array(im).astype(float) / 255
    rgb = np.clip((rgb - .5) * 1.12 + .52, 0, 1)
    g = rgb.mean(2, keepdims=True)
    rgb = np.clip(g + (rgb - g) * 1.18, 0, 1)
    face = Image.fromarray(np.dstack([rgb * 255, al * 255]).astype(np.uint8), 'RGBA')
    big = Image.fromarray((al * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(11)).filter(ImageFilter.GaussianBlur(.8))
    out = Image.new('RGBA', face.size, (0, 0, 0, 0))
    out.paste(Image.new('RGBA', face.size, (7, 8, 12, 255)), (0, 0), big)
    out.alpha_composite(face)
    return out


def main():
    args = sys.argv[1:]
    sheet = None
    if '--sheet' in args:
        k = args.index('--sheet')
        sheet = args[k + 1]
        del args[k:k + 2]
    cfgs = dict(CFG)
    if os.path.exists(OVERRIDE):
        cfgs.update(json.load(open(OVERRIDE)))
    ids = args or list(cfgs)
    os.makedirs(OUT, exist_ok=True)
    tiles = []
    for i in ids:
        out = build(i, cfgs[i])
        p = os.path.join(OUT, i + '.webp')
        out.save(p, quality=88, method=6)
        print(i, os.path.getsize(p) // 1024, 'KB')
        t = Image.new('RGBA', out.size, (0, 160, 255, 255))
        t.alpha_composite(out)
        tiles.append((i, t.convert('RGB').resize((300, 300))))
    if sheet:
        from PIL import ImageDraw
        W = 4
        H = (len(tiles) + W - 1) // W
        s = Image.new('RGB', (W * 300, H * 300), (20, 20, 20))
        for k, (i, t) in enumerate(tiles):
            ImageDraw.Draw(t).text((4, 4), i, fill=(255, 255, 0))
            s.paste(t, ((k % W) * 300, (k // W) * 300))
        s.save(sheet)


if __name__ == '__main__':
    main()
