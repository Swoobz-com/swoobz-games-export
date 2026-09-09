import numpy as np, json, sys
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage
from skimage.color import rgb2lab, deltaE_ciede2000
sys.path.insert(0, '_inpaint')
from _v2d import build

DEG, RING = 2, 80
img, mask = build(DEG, RING, save='parts/body-inpaint.png')
Image.fromarray((mask*255).astype(np.uint8)).save('_inpaint/mask-v2.png')

src = np.asarray(Image.open('parts/body.png').convert('RGBA'))
new = np.asarray(Image.open('parts/body-inpaint.png').convert('RGBA'))
H, W = src.shape[:2]
alpha_identical = bool(np.array_equal(new[..., 3], src[..., 3]))
changed = np.abs(new[..., :3].astype(int) - src[..., :3].astype(int)).sum(-1) > 0

slab = rgb2lab(src[..., :3].astype(np.float64)/255.); nlab = rgb2lab(new[..., :3].astype(np.float64)/255.)
sC = np.hypot(slab[...,1], slab[...,2]); nC = np.hypot(nlab[...,1], nlab[...,2])
op = src[..., 3] > 250; ed = ndimage.distance_transform_edt(op); interior = op & (ed > 30)
spec = slab[..., 0] > 80
yy, xx = np.mgrid[0:H, 0:W].astype(float)
COMP = {'eye-L': (302.5,204.,126.,124.), 'eye-R': (565.,204.,118.,124.), 'mouth': (436.5,377.,62.,66.)}
comps = {n: ((((xx-c[0])/c[2])**2 + ((yy-c[1])/c[3])**2) <= 1.) & interior for n, c in COMP.items()}

crown = interior & (yy < 86) & (xx > 240) & (xx < 630) & ~spec & ~mask
cheek = interior & (yy > 440) & (yy < 530) & (xx > 200) & (xx < 680) & ~spec & ~mask
def st(sel, lab, C): return dict(n=int(sel.sum()),
    lab=[round(float(lab[sel][:, i].mean()), 2) for i in range(3)], chroma=round(float(C[sel].mean()), 2))
refs = {'crown_above_untouched': st(crown, slab, sC), 'cheeks_below_untouched': st(cheek, slab, sC)}
de = lambda p, q: float(deltaE_ciede2000(np.array(p)[None], np.array(q)[None])[0])

filled = {}
for n in list(comps) + ['ALL']:
    sel = mask if n == 'ALL' else comps[n]
    s = st(sel, nlab, nC)
    # local untouched annulus of REAL body immediately outside the hole (never fill)
    ring = ndimage.binary_dilation(sel, iterations=34) & ~mask & interior & ~spec
    r = st(ring, slab, sC)
    s['local_ring_untouched'] = r
    s['dE00_vs_local_ring'] = round(de(s['lab'], r['lab']), 2)
    s['chroma_ratio_vs_local_ring'] = round(abs(s['chroma']-r['chroma'])/r['chroma'], 3)
    for rn, rv in refs.items():
        s[f'dE00_vs_{rn}'] = round(de(s['lab'], rv['lab']), 2)
        s[f'chroma_ratio_vs_{rn}'] = round(abs(s['chroma']-rv['chroma'])/rv['chroma'], 3)
    filled[n] = s
# v1 on the identical metrics, for the record
v1 = np.asarray(Image.open('_inpaint/body-inpaint-v1-laplace.png').convert('RGBA'))
v1lab = rgb2lab(v1[..., :3].astype(np.float64)/255.); v1C = np.hypot(v1lab[...,1], v1lab[...,2])
v1s = st(mask, v1lab, v1C)
v1s['dE00_vs_crown_above_untouched'] = round(de(v1s['lab'], refs['crown_above_untouched']['lab']), 2)
v1s['chroma_ratio_vs_crown_above_untouched'] = round(abs(v1s['chroma']-refs['crown_above_untouched']['chroma'])/refs['crown_above_untouched']['chroma'], 3)

spread = round(de(refs['crown_above_untouched']['lab'], refs['cheeks_below_untouched']['lab']), 2)
spread_c = round(abs(refs['crown_above_untouched']['chroma']-refs['cheeks_below_untouched']['chroma'])
                 / refs['cheeks_below_untouched']['chroma'], 3)

M = json.load(open('parts.json'))
tile = np.asarray(Image.open('../../cast-s40r/final/cyan.png').convert('RGBA'))
canvas = Image.new('RGBA', (W, H), (0,0,0,0))
for k in sorted(M['parts'], key=lambda k: M['parts'][k]['z']):
    if not M['parts'][k]['visible_in_setup']: continue
    f = 'parts/body-inpaint.png' if k == 'body' else M['parts'][k]['file'].replace('output/spine-s41/cyan/','')
    canvas.alpha_composite(Image.open(f).convert('RGBA'), (0,0))
ra = np.asarray(canvas); am, bm = tile[...,3] > 40, ra[...,3] > 40
iou = float((am & bm).sum()/max(1, (am | bm).sum()))

worst_local = max(filled[n]['dE00_vs_local_ring'] for n in COMP)
worst_localc = max(filled[n]['chroma_ratio_vs_local_ring'] for n in COMP)
ok = (alpha_identical and iou >= 0.98 and int((changed & ~mask).sum()) == 0
      and worst_local <= 4.0 and worst_localc <= 0.10)
json.dump(dict(version=2, supersedes='v1 band-Laplace (rejected: grey wash, chroma collapse)',
  generations=2, cost_estimate=0.075,
  model='fal-ai/flux-pro/v1/fill x2, BOTH REJECTED; shipped fill = Lab quadratic shading field '
        'fitted on the untouched annulus around each hole (deg 2, ring 80 px) + harmonic residual',
  iou=round(iou,5), alpha_identical=alpha_identical, rgb_changed_px=int(changed.sum()),
  rgb_changed_outside_mask=int((changed & ~mask).sum()),
  mask_px=int(mask.sum()), mask_px_v1_band=160568,
  references=refs, reference_spread_dE00=spread, reference_spread_chroma_ratio=spread_c,
  filled=filled, v1_rejected_for_comparison=v1s,
  worst_dE00_vs_local_ring=round(worst_local,2), worst_chroma_ratio_vs_local_ring=round(worst_localc,3),
  ok=ok), open('parts/inpaint-gate.json','w'), indent=1)
print(json.dumps(dict(iou=iou, alpha=alpha_identical, outside=int((changed&~mask).sum()),
                      refs=refs, spread=spread, spread_c=spread_c,
                      filled={k: {kk: vv for kk, vv in v.items() if kk != 'local_ring_untouched'}
                              for k, v in filled.items()}, v1=v1s, ok=ok), indent=1))
