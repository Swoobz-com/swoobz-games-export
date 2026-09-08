"""Predict the QC's ground.drop from the SHEETS + the engine constants alone.

band  = rows base+1..base+8 (base = the QC's eroded alpha>0.75 body bottom), x over the body's
        own x-extent, minus the body mask.
model bandL = plateLocal * (1 - SHADOW_ALPHA * coverage)   ->  drop = ringL - bandL
"""
import os,json,numpy as np
from PIL import Image
from scipy import ndimage
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CAP=os.path.join(R,'output','cohesion-s37i')
META=json.load(open(os.path.join(CAP,'_meta.json')))
J={r['tag']:r for r in json.load(open(os.path.join(CAP,'qc','cohesion-qc.json')))}
SH_A=0.42
P=dict(Rr=1.6479,L=0.320,DROP=1.18,RX=0.62,RY=0.26)
H=dict(Rr=1.9806,L=0.1595,DROP=0.97,RX=0.62*1.2,RY=0.26*1.2)
G=dict(Rr=1.8889,L=0.5659,DROP=0.90,RX=0.62,RY=0.26)
ACT={'thief':P,'warden-approach':H,'warden-search':H,'warden-caught':H,
     'ghost-cyan':G,'ghost-violet':G,'ghost-pink':G,'ghost-white':G,'ghost-taunt-violet':G}
def hslL(rgb): return (rgb.max(-1)+rgb.min(-1))/2.0
def native(f):
    m=META['meta'][f]; z=int(m['zoom'])
    im=np.asarray(Image.open(os.path.join(CAP,f+'.png')).convert('RGB'),float)/255
    return im[::z,::z]
def tiles(png,box=128,cols=6):
    a=np.asarray(Image.open(png).convert('RGBA'),float)[...,3]/255
    return [a[r*box:(r+1)*box,c*box:(c+1)*box] for r in range(a.shape[0]//box) for c in range(cols)]
def rs(a,side): return np.asarray(Image.fromarray((a*255).astype(np.uint8)).resize((side,side),Image.BILINEAR),float)/255

def measure(tag, drop_override=None, sub=8):
    r=J[tag]; a=ACT[tag]
    rgb=native(r['file']); L=hslL(rgb)
    A=rs(tiles(os.path.join(R,r['fit_sheet']))[r['fit_frame']],r['fit_side'])
    body=ndimage.binary_erosion(A>0.75,np.ones((3,3)))
    side=r['fit_side']; cx,cy=r['fit_centre']; oy,ox=cy-side//2,cx-side//2
    m=np.zeros(rgb.shape[:2],bool)
    ys0,xs0=max(0,oy),max(0,ox); ys1,xs1=min(rgb.shape[0],oy+side),min(rgb.shape[1],ox+side)
    m[ys0:ys1,xs0:xs1]=body[ys0-oy:ys1-oy,xs0-ox:xs1-ox]
    ys,xs=np.nonzero(m); base=ys.max(); x0,x1=xs.min(),xs.max(); w=x1-x0+1
    # THE ENGINE'S own screen geometry: the box was drawn side px across, so s = side/(2R).
    s=side/(2*a['Rr'])
    # the cell centre in crop px: the box centre is at (cx, cy) and sits LIFT cells above the cell
    ccy = cy + a['L']*s
    drop = a['DROP'] if drop_override is None else drop_override
    ey = ccy + drop*s; erx=a['RX']*s; ery=a['RY']*s
    yy,xx=np.mgrid[0:rgb.shape[0],0:rgb.shape[1]]
    # supersampled ellipse coverage
    cov=np.zeros(rgb.shape[:2])
    for dy in np.linspace(-0.5+0.5/sub,0.5-0.5/sub,sub):
        for dx in np.linspace(-0.5+0.5/sub,0.5-0.5/sub,sub):
            cov+=(((xx+dx-cx)/erx)**2+((yy+dy-ey)/ery)**2)<=1
    cov/=sub*sub
    bandm=np.zeros(rgb.shape[:2],bool)
    bandm[base+1:min(rgb.shape[0],base+9),x0:x1+1]=True
    bandm&=~m
    # local plate: same rows, one body-width to the side (never under the ellipse)
    sx0=x1+6; sx1=sx0+w
    if sx1>rgb.shape[1]: sx1=x0-6; sx0=max(0,sx1-w)
    ctl=np.zeros(rgb.shape[:2],bool); ctl[base+1:min(rgb.shape[0],base+9),sx0:sx1]=True; ctl&=~m
    plate=float(L[ctl].mean())
    covm=float(cov[bandm].mean())
    ringL=r['ground']['ring_L']
    return dict(tag=tag,base=base,s=s,plate=plate,cov=covm,ringL=ringL,
                pred=ringL-plate*(1-SH_A*covm), meas=r['ground']['drop'],
                bandL_meas=r['ground']['under_L'], bandL_pred=plate*(1-SH_A*covm))

print('%-20s %6s %6s %6s | %8s %8s | %8s %8s'%('subject','s px','plate','cov','bandMeas','bandPred','dropMeas','dropPred'))
for t in ACT:
    o=measure(t)
    print('%-20s %6.2f %6.3f %6.3f | %8.3f %8.3f | %8.3f %8.3f'%(t,o['s'],o['plate'],o['cov'],o['bandL_meas'],o['bandL_pred'],o['meas'],o['pred']))

print()
for t in ('ghost-cyan','thief','warden-approach'):
    r=J[t]; a=ACT[t]
    rgb=native(r['file'])
    A=rs(tiles(os.path.join(R,r['fit_sheet']))[r['fit_frame']],r['fit_side'])
    body=ndimage.binary_erosion(A>0.75,np.ones((3,3)))
    side=r['fit_side']; cx,cy=r['fit_centre']
    ys,xs=np.nonzero(body)
    base=cy-side//2+ys.max(); s=side/(2*a['Rr']); ccy=cy+a['L']*s
    print(t,'side',side,'cx,cy',cx,cy,'bodyBottomInTile',ys.max(),'base',base,'s',round(s,2),
          'ccy',round(ccy,1),'ey',round(ccy+a['DROP']*s,1),'ery',round(a['RY']*s,2),
          'band',base+1,base+8)
