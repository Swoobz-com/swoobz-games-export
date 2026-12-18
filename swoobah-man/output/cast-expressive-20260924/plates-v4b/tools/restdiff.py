"""plates-v4b: rest identity. Compares the rest renders (3 rests + 3 idle f0) of two render dirs: byte equality of the PNG pixels, alpha IoU at
>=16/64/128, max |d| per channel on PREMULTIPLIED rgba (straight RGB under alpha ~0 is noise), count of differing px. usage: python restdiff.py <dirA> <dirB>"""
import sys, json
from pathlib import Path
import numpy as np
from PIL import Image
A, B = Path(sys.argv[1]), Path(sys.argv[2]); res = {}
for f in sorted(A.glob('*.png')):
    a = np.asarray(Image.open(f).convert('RGBA')).astype(int); b = np.asarray(Image.open(B / f.name).convert('RGBA')).astype(int)
    pa = np.concatenate([a[..., :3] * a[..., 3:] / 255, a[..., 3:]], -1); pb = np.concatenate([b[..., :3] * b[..., 3:] / 255, b[..., 3:]], -1)
    d = np.round(np.abs(pa - pb)).astype(int).max(-1); r = {'identical': bool((d == 0).all()), 'px_diff': int((d > 0).sum()), 'px_diff_gt2': int((d > 2).sum()), 'max_abs': int(d.max())}
    for th in (16, 64, 128):
        ma, mb = a[..., 3] >= th, b[..., 3] >= th; r[f'iou_a{th}'] = round(float((ma & mb).sum() / max(1, (ma | mb).sum())), 6)
    res[f.stem] = r
print(json.dumps(res, indent=0))
