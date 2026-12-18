"""B1 W4: SSIM of BEFORE vs AFTER state screenshots + side-by-side contact sheets.
python tools/ssim.py <beforeDir> <afterDir> <out.json> <sheetDir> [vp,...]
Frame SSIM = mean of the colour SSIM map (skimage, gaussian window, sigma 1.5, data_range 255) on the full device-pixel screenshot.
Worst tile = the lowest mean of that map over 64 x 64 device-px tiles. Criterion: frame >= 0.98, worst tile >= 0.93.
Sheet: BEFORE | AFTER | |difference| x 4, per state, one PNG per viewport (scaled to 760 px row height)."""
import sys, os, json
import numpy as np
from PIL import Image
from skimage.metrics import structural_similarity

bdir, adir, outp, sheetdir = sys.argv[1:5]
vps = sys.argv[5].split(',') if len(sys.argv) > 5 else sorted(d for d in os.listdir(bdir) if os.path.isdir(os.path.join(bdir, d)))
os.makedirs(sheetdir, exist_ok=True)
res = {}
for vp in vps:
    rows = []; res[vp] = {}
    for f in sorted(os.listdir(os.path.join(bdir, vp))):
        if not f.endswith('.png'): continue
        pa, pb = os.path.join(bdir, vp, f), os.path.join(adir, vp, f)
        if not os.path.exists(pb): res[vp][f] = {'missing': True}; continue
        A = np.asarray(Image.open(pa).convert('RGB')); B = np.asarray(Image.open(pb).convert('RGB'))
        if A.shape != B.shape: res[vp][f] = {'shape': [A.shape, B.shape]}; continue
        s, m = structural_similarity(A, B, channel_axis=2, data_range=255, gaussian_weights=True, sigma=1.5, use_sample_covariance=False, full=True)
        m = m.mean(axis=2); H, W = m.shape; T = 64; worst = (2.0, 0, 0)
        for y in range(0, H - T + 1, T):
            for x in range(0, W - T + 1, T):
                v = float(m[y:y + T, x:x + T].mean())
                if v < worst[0]: worst = (v, x, y)
        d = np.abs(A.astype(int) - B.astype(int))
        res[vp][f] = {'ssim': round(float(s), 5), 'worstTile': round(worst[0], 4), 'worstAt': [worst[1], worst[2]], 'maxAbs': int(d.max()), 'meanAbs': round(float(d.mean()), 3),
                      'pass': bool(s >= 0.98 and worst[0] >= 0.93)}
        D = np.clip(d * 4, 0, 255).astype(np.uint8)
        k = 760 / H; w = max(1, int(W * k))
        tiles = [Image.fromarray(x).resize((w, 760), Image.LANCZOS) for x in (A, B, D)]
        row = Image.new('RGB', (w * 3 + 40, 800), (24, 24, 24))
        for i, t in enumerate(tiles): row.paste(t, (i * (w + 20), 40))
        from PIL import ImageDraw
        dr = ImageDraw.Draw(row); dr.text((6, 8), f"{vp} {f}  BEFORE n3 | AFTER b1 | |diff| x4   SSIM {s:.4f}  worst64 {worst[0]:.3f} @ {worst[1]},{worst[2]}", fill=(255, 255, 255))
        rows.append(row)
    if rows:
        sheet = Image.new('RGB', (max(r.width for r in rows), sum(r.height for r in rows)), (24, 24, 24)); y = 0
        for r in rows: sheet.paste(r, (0, y)); y += r.height
        sheet.save(os.path.join(sheetdir, f'sheet-{vp}.png'))
    mn = [v for v in res[vp].values() if 'ssim' in v]
    print(vp, 'min ssim', min((v['ssim'] for v in mn), default=None), 'min tile', min((v['worstTile'] for v in mn), default=None), 'fails', [k for k, v in res[vp].items() if not v.get('pass')])
json.dump(res, open(outp, 'w'), indent=1)
