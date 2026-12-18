"""r3b analysis: python ana.py press <folder>  |  strip <folder> <glob> <out.png> [cols] [scale]  |  roll <folder> <glob>"""
import sys, glob, os, json
from PIL import Image, ImageDraw
import numpy as np
OUT = os.path.dirname(os.path.abspath(__file__)) + '/'

def load(f):
    return np.asarray(Image.open(f).convert('RGB')).astype(int)

def diff(a, b, thr=8):
    if a.shape != b.shape: return -1
    return int((np.abs(a - b).max(axis=2) > thr).sum())

def press(folder):
    d = OUT + 'frames/' + folder + '/'
    names = sorted({os.path.basename(f).split('_f-1')[0] for f in glob.glob(d + '*_f-1_before.png')})
    res = {}
    for n in names:
        before = load(d + n + '_f-1_before.png')
        f1 = load(d + n + '_f001_down.png')
        rel = sorted(glob.glob(d + n + '_r*_rel.png'))
        last = load(rel[-1]) if rel else None
        res[n] = {'px_changed_first_frame_after_down': diff(before, f1), 'px_total': before.shape[0] * before.shape[1],
                  'release_end_vs_before_px': diff(before, last) if last is not None else None}
    print(json.dumps(res, indent=1))
    return res

def strip(folder, pat, out, cols=12, scale=2):
    fs = sorted(glob.glob(OUT + 'frames/' + folder + '/' + pat))
    if not fs: print('none', folder, pat); return
    ims = []
    for f in fs:
        im = Image.open(f).convert('RGB')
        im = im.resize((im.width * scale, im.height * scale), Image.NEAREST)
        lab = Image.new('RGB', (im.width, 14), (0, 0, 0))
        ImageDraw.Draw(lab).text((2, 1), os.path.basename(f)[:-4][-22:], fill=(255, 255, 0))
        c = Image.new('RGB', (im.width, im.height + 14)); c.paste(lab, (0, 0)); c.paste(im, (0, 14))
        ims.append(c)
    w = max(i.width for i in ims); h = max(i.height for i in ims)
    rows = (len(ims) + cols - 1) // cols
    S = Image.new('RGB', (cols * (w + 2), rows * (h + 2)), (40, 40, 40))
    for i, im in enumerate(ims): S.paste(im, ((i % cols) * (w + 2), (i // cols) * (h + 2)))
    S.save(OUT + out); print(out, len(ims), S.size)

def roll(folder, pat):
    """per frame: px differing from the first frame and from the last frame; a one-frame snap shows as
    a frame that equals the first and the next equals the last, with nothing in between."""
    fs = sorted(glob.glob(OUT + 'frames/' + folder + '/' + pat))
    A = [load(f) for f in fs]
    first, last = A[0], A[-1]
    rows = [(os.path.basename(f), diff(a, first), diff(a, last)) for f, a in zip(fs, A)]
    inter = [r for r in rows if r[1] > 0 and r[2] > 0]
    for r in rows: print(r)
    print('intermediate frames', len(inter))
    return rows

if __name__ == '__main__':
    a = sys.argv
    if a[1] == 'press': press(a[2])
    elif a[1] == 'strip': strip(a[2], a[3], a[4], int(a[5]) if len(a) > 5 else 12, int(a[6]) if len(a) > 6 else 2)
    elif a[1] == 'roll': roll(a[2], a[3])
