import numpy as np, json
from PIL import Image, ImageFilter, ImageDraw, ImageFont
from scipy import ndimage
from skimage.color import rgb2lab, lab2rgb, deltaE_ciede2000

src = Image.open('parts/body.png').convert('RGBA')
ba = np.asarray(src); H, W = ba.shape[:2]
lab = rgb2lab(ba[..., :3].astype(np.float64) / 255.0)
L, A, B = lab[..., 0], lab[..., 1], lab[..., 2]
Cc = np.hypot(A, B)
op = ba[..., 3] > 250
edge_d = ndimage.distance_transform_edt(op)
interior = op & (edge_d > 30)
spec = L > 80
b0 = interior & ~spec
med = np.median(Cc[b0]); mad = np.median(np.abs(Cc[b0] - med))
clean = b0 & (np.abs(Cc - med) < 3.5 * max(mad, 1e-6))

yy, xx = np.mgrid[0:H, 0:W].astype(np.float64)
COMP = [('eye-L', 302.5, 204.0, 126.0, 124.0),
        ('eye-R', 565.0, 204.0, 118.0, 124.0),
        ('mouth', 436.5, 377.0,  62.0,  66.0)]
comps = {n: ((((xx-cx)/rx)**2 + ((yy-cy)/ry)**2) <= 1.0) & interior for n, cx, cy, rx, ry in COMP}
mask = np.zeros((H, W), bool)
for m in comps.values(): mask |= m
Image.fromarray((mask*255).astype(np.uint8)).save('_inpaint/mask-v2.png')

nx, ny = (xx-432.0)/432.0, (yy-330.0)/330.0
def design(x, y, deg=3):
    T = [np.ones_like(x)]
    for d in range(1, deg+1):
        for i in range(d+1): T.append(x**(d-i) * y**i)
    return np.stack(T, -1)
fitm = clean & ~mask
def field(ch, cen, sigma=140.0):
    w = np.exp(-(((xx-cen[0])**2 + (yy-cen[1])**2)/(2*sigma**2)))
    i = np.where(fitm); Xd = design(nx[i], ny[i]); ww = np.sqrt(w[i])
    c, *_ = np.linalg.lstsq(Xd*ww[:, None], ch[i]*ww, rcond=None)
    return design(nx, ny) @ c

def harmonic(fieldv, m, iters=1200):
    """Laplace solve of the residual, on the component bbox only (pad 24)."""
    ys, xs = np.where(m)
    y0, y1 = max(0, ys.min()-24), min(H, ys.max()+25)
    x0, x1 = max(0, xs.min()-24), min(W, xs.max()+25)
    u = fieldv[y0:y1, x0:x1].copy(); mm = m[y0:y1, x0:x1]
    for _ in range(iters):
        s2 = np.zeros_like(u)
        s2[1:-1,1:-1] = (u[:-2,1:-1]+u[2:,1:-1]+u[1:-1,:-2]+u[1:-1,2:])/4.0
        u = np.where(mm, s2, u)
    out = fieldv.copy(); out[y0:y1, x0:x1] = u
    return out

out_lab = lab.copy()
for n, cx, cy, rx, ry in COMP:
    m = comps[n]
    for k, ch in enumerate((L, A, B)):
        f = field(ch, (cx, cy))
        r = ch - f; r[m] = 0.0
        r = harmonic(r, m)                      # residual ~0 at the boundary -> seam only
        out_lab[..., k] = np.where(m, f + r, out_lab[..., k])

fill_rgb = np.clip(lab2rgb(out_lab), 0, 1) * 255.0
soft = np.asarray(Image.fromarray((mask*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.0))).astype(float)/255.0
soft *= mask
out = ba.astype(float).copy()
for k in range(3):
    out[..., k] = ba[..., k]*(1-soft) + fill_rgb[..., k]*soft
out[..., 3] = ba[..., 3]
res = np.clip(out, 0, 255).astype(np.uint8)
Image.fromarray(res, 'RGBA').save('parts/body-inpaint.png')

# ----------------------------------------------------------------- GATE v2
new = np.asarray(Image.open('parts/body-inpaint.png').convert('RGBA'))
alpha_identical = bool(np.array_equal(new[..., 3], ba[..., 3]))
nlab = rgb2lab(new[..., :3].astype(np.float64)/255.0)
nC = np.hypot(nlab[..., 1], nlab[..., 2])

crown = interior & (yy < 86) & (xx > 240) & (xx < 630) & ~spec
cheek = interior & (yy > 440) & (yy < 530) & (xx > 200) & (xx < 680) & ~spec
def stat(sel, src=nlab, srcC=nC):
    return dict(n=int(sel.sum()), lab=[round(float(src[sel][:, i].mean()), 2) for i in range(3)],
                chroma=round(float(srcC[sel].mean()), 2))
refs = {'crown_above': stat(crown, lab, Cc), 'cheeks_below': stat(cheek, lab, Cc)}
def de(p, q): return float(deltaE_ciede2000(np.array(p)[None], np.array(q)[None])[0])

report, worst_de, worst_ch = {}, 0.0, 0.0
for n in list(comps) + ['ALL']:
    sel = mask if n == 'ALL' else comps[n]
    s = stat(sel)
    for rn, r in refs.items():
        d = de(s['lab'], r['lab']); cr = abs(s['chroma'] - r['chroma'])/r['chroma']
        s[f'dE00_vs_{rn}'] = round(d, 2); s[f'chroma_ratio_vs_{rn}'] = round(cr, 3)
        worst_de = max(worst_de, d); worst_ch = max(worst_ch, cr)
    report[n] = s
spread_de = round(de(refs['crown_above']['lab'], refs['cheeks_below']['lab']), 2)
spread_ch = round(abs(refs['crown_above']['chroma']-refs['cheeks_below']['chroma'])/refs['cheeks_below']['chroma'], 3)

M = json.load(open('parts.json'))
tile = np.asarray(Image.open('../../cast-s40r/final/cyan.png').convert('RGBA'))
canvas = Image.new('RGBA', (W, H), (0,0,0,0))
for k in sorted(M['parts'], key=lambda k: M['parts'][k]['z']):
    if not M['parts'][k]['visible_in_setup']: continue
    f = 'parts/body-inpaint.png' if k == 'body' else M['parts'][k]['file'].replace('output/spine-s41/cyan/','')
    canvas.alpha_composite(Image.open(f).convert('RGBA'), (0,0))
ra = np.asarray(canvas); am, bm = tile[...,3] > 40, ra[...,3] > 40
iou = float((am & bm).sum()/max(1,(am|bm).sum()))
changed = (np.abs(new[..., :3].astype(int)-ba[..., :3].astype(int)).sum(-1) > 0)

ok = alpha_identical and iou >= 0.98 and int((changed & ~mask).sum()) == 0 and worst_de <= 4.0 and worst_ch <= 0.10
json.dump(dict(version=2, generations=2,
               model='fal-ai/flux-pro/v1/fill (2 gens, BOTH REJECTED) - shipped fill = Lab cubic shading field (deg 3, sigma 140, WLS on clean unmasked body) + harmonic residual',
               cost_estimate=0.075, iou=round(iou,5), alpha_identical=alpha_identical,
               rgb_changed_px=int(changed.sum()), rgb_changed_outside_mask=int((changed & ~mask).sum()),
               mask_px=int(mask.sum()), mask_px_v1_band=160568,
               field_fit_ring_dE00={'eye-L':2.83,'eye-R':2.81,'mouth':2.65},
               references=refs, filled=report,
               reference_spread_dE00=spread_de, reference_spread_chroma_ratio=spread_ch,
               worst_dE00=round(worst_de,2), worst_chroma_ratio=round(worst_ch,3), ok=ok),
          open('parts/inpaint-gate.json','w'), indent=1)
print(json.dumps(dict(iou=iou, alpha_identical=alpha_identical, outside=int((changed&~mask).sum()),
                      refs=refs, filled=report, spread_dE00=spread_de,
                      spread_chroma=spread_ch, worst_dE00=round(worst_de,2),
                      worst_chroma_ratio=round(worst_ch,3), ok=ok), indent=1))
