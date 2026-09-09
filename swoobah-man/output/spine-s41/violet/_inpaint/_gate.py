import numpy as np, json
from PIL import Image
from scipy import ndimage
from skimage.color import rgb2lab, deltaE_ciede2000
LANE=(22,20,30); S=45
COMP=[('eye-L',288.5,196.,103.,152.),('eye-R',527.5,196.,103.,152.),('mouth',420.,428.,84.,105.)]
ba=np.asarray(Image.open('parts/body.png').convert('RGBA')); H,W=ba.shape[:2]
new=np.asarray(Image.open('parts/body-inpaint.png').convert('RGBA'))
mask=np.asarray(Image.open('_inpaint/mask.png'))>127
lab0=rgb2lab(ba[...,:3].astype(np.float64)/255.); labn=rgb2lab(new[...,:3].astype(np.float64)/255.)
C0=np.hypot(lab0[...,1],lab0[...,2]); Cn=np.hypot(labn[...,1],labn[...,2])
op=ba[...,3]>250; ed=ndimage.distance_transform_edt(op); interior=op&(ed>30); spec=lab0[...,0]>80
yy,xx=np.mgrid[0:H,0:W].astype(float)
comps={n:((((xx-cx)/rx)**2+((yy-cy)/ry)**2)<=1.)&interior for n,cx,cy,rx,ry in COMP}
alpha_identical=bool(np.array_equal(new[...,3],ba[...,3]))
changed=np.abs(new[...,:3].astype(int)-ba[...,:3].astype(int)).sum(-1)>0
def down(b): return np.asarray(Image.fromarray((b*255).astype(np.uint8)).resize((S,S),Image.BOX)).astype(float)/255.
def backskin(p):
    c=Image.new('RGBA',(W,H),(0,0,0,0)); c.alpha_composite(Image.open(p).convert('RGBA'))
    for f in ('parts/bottom-wave.png','parts/highlight.png'): c.alpha_composite(Image.open(f).convert('RGBA'))
    b=Image.new('RGBA',c.size,LANE+(255,)); b.alpha_composite(c)
    return rgb2lab(np.asarray(b.convert('RGB').resize((S,S),Image.LANCZOS)).astype(np.float64)/255.)[...,0]
Lb_new, Lb_old = backskin('parts/body-inpaint.png'), backskin('parts/body.png')
de=lambda p,q: float(deltaE_ciede2000(np.array(p)[None],np.array(q)[None])[0])
rep={}
for n,cx,cy,rx,ry in COMP:
    m=comps[n]
    ring_plain=ndimage.binary_dilation(m,iterations=34)&~mask&interior      # the local untouched ring
    ring=ring_plain&~spec                                                   # tile-space colour stats only
    ci,cr=down(m)>0.60, down(ring_plain)>0.60
    cr2=down(ring)>0.60
    fl=[round(float(labn[m][:,i].mean()),2) for i in range(3)]
    rg=[round(float(lab0[ring][:,i].mean()),2) for i in range(3)]
    rep[n]=dict(cell45_dL=round(float(Lb_new[ci].mean()-Lb_new[cr].mean()),2),
                cell45_dL_ring_excl_specular=round(float(Lb_new[ci].mean()-Lb_new[cr2].mean()),2) if cr2.sum() else None,
                cell45_dL_before=round(float(Lb_old[ci].mean()-Lb_old[cr].mean()),2),
                cell45_px_in=int(ci.sum()), cell45_px_ring=int(cr.sum()),
                filled_lab=fl, ring_lab=rg, dE00_vs_ring=round(de(fl,rg),2),
                filled_chroma=round(float(Cn[m].mean()),2), ring_chroma=round(float(C0[ring].mean()),2))
    rep[n]['chroma_ratio_vs_ring']=round(abs(rep[n]['filled_chroma']-rep[n]['ring_chroma'])/rep[n]['ring_chroma'],3)
M=json.load(open('parts.json'))
tile=np.asarray(Image.open('../../cast-s40r/final/violet.png').convert('RGBA'))
canvas=Image.new('RGBA',(W,H),(0,0,0,0))
for k in sorted(M['parts'],key=lambda k:M['parts'][k]['z']):
    if not M['parts'][k]['visible_in_setup']: continue
    f='parts/body-inpaint.png' if k=='body' else M['parts'][k]['file'].replace('output/spine-s41/violet/','')
    canvas.alpha_composite(Image.open(f).convert('RGBA'),(0,0))
ra=np.asarray(canvas); am,bm=tile[...,3]>40, ra[...,3]>40
iou=float((am&bm).sum()/max(1,(am|bm).sum()))
worst=max(abs(rep[n]['cell45_dL']) for n in rep)
ok=alpha_identical and iou>=0.98 and int((changed&~mask).sum())==0 and worst<=1.0
json.dump(dict(figure='violet',version=3,method='cyan v3 reproduced: per-hole quadratic field on the '
   'untouched ring (deg 2, ring 80) + harmonic residual, then ref = normalised convolution sigma 45 of '
   'untouched body, fill = ref + lambda*(stage1 - ref), 3 px boundary ramp',
   lam_eye=0.95, lam_mouth=0.62, sigma=45, ramp_px=3, ring_px=80, erode_px=30,
   generations=0, cost_estimate=0.0, iou=round(iou,5), alpha_identical=alpha_identical,
   rgb_changed_px=int(changed.sum()), rgb_changed_outside_mask=int((changed&~mask).sum()),
   mask_px=int(mask.sum()), per_hole=rep, worst_cell45_dL=round(worst,2), ok=ok),
   open('parts/inpaint-gate.json','w'),indent=1)
print(json.dumps(dict(iou=iou,alpha=alpha_identical,outside=int((changed&~mask).sum()),
                      per_hole=rep,worst_cell45_dL=worst,ok=ok),indent=1))
