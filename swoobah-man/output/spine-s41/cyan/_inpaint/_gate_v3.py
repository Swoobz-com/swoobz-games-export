import numpy as np, json
from PIL import Image
from scipy import ndimage
from skimage.color import rgb2lab, deltaE_ciede2000

ba = np.asarray(Image.open('parts/body.png').convert('RGBA')); H, W = ba.shape[:2]
new = np.asarray(Image.open('parts/body-inpaint.png').convert('RGBA'))
v2  = np.asarray(Image.open('_inpaint/body-inpaint-v2.png').convert('RGBA'))
mask = np.asarray(Image.open('_inpaint/mask-v2.png')) > 127
lab0 = rgb2lab(ba[..., :3].astype(np.float64)/255.); L0 = lab0[..., 0]
labn = rgb2lab(new[..., :3].astype(np.float64)/255.); Ln = labn[..., 0]
labv = rgb2lab(v2[..., :3].astype(np.float64)/255.); Lv = labv[..., 0]
C0 = np.hypot(lab0[...,1], lab0[...,2]); Cn = np.hypot(labn[...,1], labn[...,2])
op = ba[..., 3] > 250; ed = ndimage.distance_transform_edt(op)
interior = op & (ed > 30); spec = L0 > 80
b0 = interior & ~spec; med = np.median(C0[b0]); mad = np.median(np.abs(C0[b0]-med))
clean = b0 & (np.abs(C0-med) < 3.5*max(mad, 1e-6))
yy, xx = np.mgrid[0:H, 0:W].astype(float)
COMP = [('eye-L',302.5,204.,126.,124.), ('eye-R',565.,204.,118.,124.), ('mouth',436.5,377.,62.,66.)]
comps = {n: ((((xx-cx)/rx)**2 + ((yy-cy)/ry)**2) <= 1.) & interior for n,cx,cy,rx,ry in COMP}

alpha_identical = bool(np.array_equal(new[..., 3], ba[..., 3]))
changed = np.abs(new[..., :3].astype(int) - ba[..., :3].astype(int)).sum(-1) > 0
srs = clean & ~mask
disc = lambda cx,cy,rx,ry,dy: ((((xx-cx)/rx)**2 + ((yy-(cy+dy))/ry)**2) <= 1.) & clean & ~mask
de = lambda p,q: float(deltaE_ciede2000(np.array(p)[None], np.array(q)[None])[0])

rep = {}
for n, cx, cy, rx, ry in COMP:
    m = comps[n]
    up, dn = disc(cx,cy,rx,ry,-(ry+40)), disc(cx,cy,rx,ry,ry+40)
    La, Lb = float(L0[up].mean()), float(L0[dn].mean())
    rows = np.where(m.any(1))[0]
    rowd = [float(Ln[y][m[y]].mean() - L0[y][srs[y]].mean()) for y in rows
            if m[y].sum() > 3 and srs[y].sum() > 3]
    rowv = [float(Lv[y][m[y]].mean() - L0[y][srs[y]].mean()) for y in rows
            if m[y].sum() > 3 and srs[y].sum() > 3]
    ring = ndimage.binary_dilation(m, iterations=34) & ~mask & interior & ~spec
    v = float(Ln[m].mean())
    rep[n] = dict(
      filled_L=round(v, 2),
      disc_above=dict(L=round(La, 2), n=int(up.sum()), cy=cy-(ry+40), delta_L=round(v-La, 2)),
      disc_below=dict(L=round(Lb, 2), n=int(dn.sum()), cy=cy+(ry+40), delta_L=round(v-Lb, 2)),
      delta_L_to_nearer=round(min(abs(v-La), abs(v-Lb)), 2),
      same_row_mean_delta_L=round(float(np.mean(rowd)), 2),
      same_row_worst_delta_L=round(float(min(rowd)), 2),
      v2_same_row_worst_delta_L=round(float(min(rowv)), 2),
      filled_lab=[round(float(labn[m][:, i].mean()), 2) for i in range(3)],
      filled_chroma=round(float(Cn[m].mean()), 2),
      local_ring_lab=[round(float(lab0[ring][:, i].mean()), 2) for i in range(3)],
      local_ring_chroma=round(float(C0[ring].mean()), 2))
    rep[n]['dE00_vs_local_ring'] = round(de(rep[n]['filled_lab'], rep[n]['local_ring_lab']), 2)
    rep[n]['chroma_ratio_vs_local_ring'] = round(
        abs(rep[n]['filled_chroma']-rep[n]['local_ring_chroma'])/rep[n]['local_ring_chroma'], 3)

M = json.load(open('parts.json'))
tile = np.asarray(Image.open('../../cast-s40r/final/cyan.png').convert('RGBA'))
canvas = Image.new('RGBA', (W, H), (0,0,0,0))
for k in sorted(M['parts'], key=lambda k: M['parts'][k]['z']):
    if not M['parts'][k]['visible_in_setup']: continue
    f = 'parts/body-inpaint.png' if k == 'body' else M['parts'][k]['file'].replace('output/spine-s41/cyan/','')
    canvas.alpha_composite(Image.open(f).convert('RGBA'), (0,0))
ra = np.asarray(canvas); am, bm = tile[...,3] > 40, ra[...,3] > 40
iou = float((am & bm).sum()/max(1, (am|bm).sum()))

worst_near = max(rep[n]['delta_L_to_nearer'] for n in ('eye-L','eye-R'))
ok = (alpha_identical and iou >= 0.98 and int((changed & ~mask).sum()) == 0 and worst_near <= 1.5)
json.dump(dict(version=3, supersedes='v2 (ring-fit quadratic + full harmonic residual) - dome still read at 4x',
  method='reference = 2D normalised convolution of the untouched body (sigma 45, rim shadow dropped: '
         'L* > local median - 6); fill = ref + 0.80*(v2 fill - ref), i.e. the dome contrast damped to 80%; '
         'seam closed with a 3 px nearest-outside residual ramp',
  lam=0.80, sigma=45, ramp_px=3, generations=2, cost_estimate=0.075,
  fal_model='fal-ai/flux-pro/v1/fill x2, BOTH REJECTED - no fal spend in v2 or v3',
  iou=round(iou,5), alpha_identical=alpha_identical, rgb_changed_px=int(changed.sum()),
  rgb_changed_outside_mask=int((changed & ~mask).sum()), mask_px=int(mask.sum()),
  per_hole=rep, worst_delta_L_to_nearer_disc_eyes=round(worst_near,2), ok=ok),
  open('parts/inpaint-gate.json','w'), indent=1)
print(json.dumps(dict(iou=iou, alpha=alpha_identical, outside=int((changed&~mask).sum()),
                      per_hole=rep, worst_near=worst_near, ok=ok), indent=1))
