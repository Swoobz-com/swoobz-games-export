import os, json, numpy as np
from PIL import Image
from scipy import ndimage
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
A=os.path.join(R,'assets'); BOX=128; COLS=6

P=dict(R=1.6479,L=0.320,DROP=1.18,RX=0.62,RY=0.26,SZ=1.0)
H=dict(R=1.9806,L=0.1595,DROP=0.97,RX=0.62*1.2,RY=0.26*1.2,SZ=1.0)
G=dict(R=1.8889,L=0.5659,DROP=0.90,RX=0.62,RY=0.26,SZ=1.0)

SUBJ=[  # tag, sheet, frame, actor, pitch
 ('thief','player/walk_L.png',1,P,19.135),
 ('warden-approach','hunter/walk_R.png',1,H,15.033),
 ('warden-search','hunter-clips/search/walk_R.png',15,H,15.034),
 ('warden-caught','hunter-clips/lunge/walk_U.png',8,H,20.211),
 ('ghost-cyan','ghosts-small/cyan_D.png',7,G,20.042),
 ('ghost-violet','ghosts-small/violet_L.png',6,G,16.116),
 ('ghost-pink','ghosts-small/pink_D.png',7,G,16.926),
 ('ghost-white','ghosts-small/white_R.png',11,G,19.996),
 ('ghost-taunt-violet','ghost-clips/violet/taunt/small_U.png',5,G,16.400),
]
MEAS={'thief':0.063,'warden-approach':-0.005,'warden-search':0.005,'warden-caught':0.108,
 'ghost-cyan':0.106,'ghost-violet':0.036,'ghost-pink':0.152,'ghost-white':0.104,'ghost-taunt-violet':0.032}

def tile(png,f):
    a=np.asarray(Image.open(os.path.join(A,png)).convert('RGBA'),float)[...,3]/255
    r,c=f//COLS,f%COLS
    return a[r*BOX:(r+1)*BOX,c*BOX:(c+1)*BOX]

def foot_rows(t,side):
    """QC's own body mask: resize to `side`, alpha>0.75, erode 3x3. Returns bottom row (in side px) and x extent."""
    im=np.asarray(Image.fromarray((t*255).astype(np.uint8)).resize((side,side),Image.BILINEAR),float)/255
    b=ndimage.binary_erosion(im>0.75,np.ones((3,3)))
    ys,xs=np.nonzero(b)
    f=np.nonzero(im>0.35)
    return (ys.max(),xs.min(),xs.max(),f[0].max())

def cells_of(row,side,a):
    """drawn-box row (0..side) -> cells below the cell centre"""
    return -a['L']+(2.0*row/side-1.0)*a['R']

print('%-20s %6s %6s | %7s %7s %7s | %7s %7s | %7s %7s %7s | %6s'%(
 'subject','pitch','side','foot75','foot35','shBot','ovl_px','cov%','shTop-f','shC-f','shB-f','meas'))
out=[]
for tag,png,f,a,pitch in SUBJ:
    side=int(round(2*a['R']*pitch))
    t=tile(png,f)
    yb,x0,x1,yf=foot_rows(t,side)
    foot75=cells_of(yb+1,side,a); foot35=cells_of(yf+1,side,a)
    shT,shC,shB=a['DROP']-a['RY']*a['SZ'],a['DROP'],a['DROP']+a['RY']*a['SZ']
    # QC band in cells
    b0,b1=foot75+1.0/pitch, foot75+8.0/pitch
    ov=max(0.0,min(b1,shB)-max(b0,shT))
    out.append(dict(tag=tag,pitch=pitch,side=side,foot75=foot75,foot35=foot35,shB=shB,
                    ov_px=ov*pitch,cov=ov/(b1-b0)*100,d1=shT-foot75,d2=shC-foot75,d3=shB-foot75,meas=MEAS[tag]))
    r=out[-1]
    print('%-20s %6.2f %6d | %7.3f %7.3f %7.3f | %7.2f %6.1f%% | %7.3f %7.3f %7.3f | %6.3f'%(
      tag,pitch,side,foot75,foot35,shB,r['ov_px'],r['cov'],r['d1'],r['d2'],r['d3'],r['meas']))
json.dump(out,open(os.path.join(R,'output/shadow-s38/predict.json'),'w'),indent=1)
