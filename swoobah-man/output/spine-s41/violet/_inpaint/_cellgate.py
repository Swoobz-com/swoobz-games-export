"""Shipped-cell test: mean L* inside each former hole vs its local untouched ring, measured on the
45 px BACK-SKIN render (body + bottom-wave + highlight) on the lane, i.e. on what actually ships."""
import sys, numpy as np
from PIL import Image
from scipy import ndimage
from skimage.color import rgb2lab
LANE=(22,20,30); S=45
COMP=[('eye-L',288.5,196.,103.,152.),('eye-R',527.5,196.,103.,152.),('mouth',420.,428.,84.,105.)]
ba=np.asarray(Image.open('parts/body.png').convert('RGBA')); H,W=ba.shape[:2]
op=ba[...,3]>250; ed=ndimage.distance_transform_edt(op); interior=op&(ed>30)
yy,xx=np.mgrid[0:H,0:W].astype(float)
comps={n:((((xx-cx)/rx)**2+((yy-cy)/ry)**2)<=1.)&interior for n,cx,cy,rx,ry in COMP}
mask=np.zeros((H,W),bool)
for m in comps.values(): mask|=m
def down(b):     # tile mask -> 45 px cell coverage
    return np.asarray(Image.fromarray((b*255).astype(np.uint8)).resize((S,S),Image.BOX)).astype(float)/255.
def backskin(p):
    c=Image.new('RGBA',(W,H),(0,0,0,0)); c.alpha_composite(Image.open(p).convert('RGBA'))
    for f in ('parts/bottom-wave.png','parts/highlight.png'): c.alpha_composite(Image.open(f).convert('RGBA'))
    b=Image.new('RGBA',c.size,LANE+(255,)); b.alpha_composite(c)
    return rgb2lab(np.asarray(b.convert('RGB').resize((S,S),Image.LANCZOS)).astype(np.float64)/255.)[...,0]
groups={'eye-L':['eye-L'],'eye-R':['eye-R'],'mouth':['mouth']}
cells={}
for g,ks in groups.items():
    u=np.zeros((H,W),bool)
    for k in ks: u|=comps[k]
    ring=ndimage.binary_dilation(u,iterations=34)&~mask&interior
    cells[g]=(down(u)>0.60, down(ring)>0.60)
rows=[]
for p in sys.argv[1:]:
    Lm=backskin(p); o=[]
    for g,(ci,cr) in cells.items():
        if ci.sum()<1 or cr.sum()<1: o.append(f'{g} n/a'); continue
        d=float(Lm[ci].mean()-Lm[cr].mean())
        o.append(f'{g} {d:+5.2f} (in {ci.sum():3d}px ring {cr.sum():3d}px)')
    worst=max(abs(float(Lm[ci].mean()-Lm[cr].mean())) for ci,cr in cells.values() if ci.sum() and cr.sum())
    rows.append((p,worst,o))
    print(f'{p:34s} worst {worst:5.2f} | '+' | '.join(o))
