# S8 v2 post: composites the Blender passes into the sprite layers (run from art/s8/v2)
import numpy as np, cv2, os
from PIL import Image
L=lambda p: np.array(Image.open(p).convert('RGBA')).astype(np.float32)/255
S=lambda a,p: Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)).save(p)
TEAL=np.array([0.10,0.42,0.47])
def over(top,bot):
    a=top[...,3:]+bot[...,3:]*(1-top[...,3:]); c=(top[...,:3]*top[...,3:]+bot[...,:3]*bot[...,3:]*(1-top[...,3:]))/np.maximum(a,1e-6)
    return np.dstack([c,a])
def underwater(full,above,k=0.42):
    ua=np.clip(full[...,3]-above[...,3],0,1)
    col=full[...,:3]*0.35+TEAL*0.65
    return np.dstack([col,ua*k])
os.makedirs('out/raft_break',exist_ok=True)
foam=L('raft_foam.png'); fk=[1,0.8,0.4,0,0,0,0,0]
frames=[]
for f in range(8):
    full=L(f'raft_break/raft_break_{f:03d}.png'); ab=L(f'raft_break_above/raft_break_{f:03d}.png')
    img=over(ab,underwater(full,ab))
    fm=foam.copy(); fm[...,3]*=fk[f]; img=over(fm,img)
    frames.append(img); S(img,f'out/raft_break/raft_break_{f:03d}.png')
S(frames[0],'out/raft_idle.png')
# raft contact shadow: a narrow soft band along the front waterline only (not a block)
m=(L('raft_break_above/raft_break_000.png')[...,3]>0.1).astype(np.float32)
ys,xs=np.nonzero(m); x0,x1,yb=xs.min(),xs.max(),ys.max()
Y,X=np.mgrid[0:488,0:432].astype(np.float32)
band=np.exp(-((Y-(yb+2))/5.0)**2)*np.clip(np.minimum(X-x0+6,x1+6-X)/18.0,0,1)
band=cv2.GaussianBlur(band,(0,0),3)*0.30*(1-m)
band*=0  # disabled 2026-09-24: misregistered in CSS; raft contact = foam + underwater tint
S(np.dstack([np.full(band.shape,0.02),np.full(band.shape,0.22),np.full(band.shape,0.27),np.clip(band,0,0.3)]),'out/raft_shadow.png')
# boat layers
hull=L('boat_hull.png'); rig=L('boat_rig.png'); idle=L('boat_idle.png'); full=L('_boat_full_nowater.png')
uw=np.clip(full[...,3]-idle[...,3],0,1)
ys,xs=np.nonzero(uw>0.2); cx,cy=xs.mean(),ys.min()+ (ys.max()-ys.min())*0.35; rx=(xs.max()-xs.min())/2; ry=rx*0.64*0.55
print('hull WL centre',round(cx,1),round(cy,1),'rx',round(rx,1))
glow=underwater(full,idle,0.38)
soft=cv2.GaussianBlur(uw,(0,0),10)*0.45
Y,X=np.mgrid[0:488,0:432].astype(np.float32)
ell=np.exp(-(((X-cx)/(rx*1.15))**2+((Y-cy)/(ry*1.3))**2)*2.0)*0.30
sa=np.clip(np.maximum(soft,ell),0,0.55)
shadow=np.dstack([np.full(sa.shape,0.02),np.full(sa.shape,0.20),np.full(sa.shape,0.25),sa])
S(over(glow,shadow),'out/boat_water_shadow.png')
S(hull,'out/boat_hull.png'); S(L('boat_foam.png'),'out/boat_foam.png'); S(rig,'out/boat_rig.png'); S(idle,'out/boat_idle.png')
# ripple ring (animated by CSS: scale + fade)
d=np.hypot((X-cx)/(rx*1.25),(Y-cy)/(ry*1.25))
ring=np.exp(-((d-1)*rx*1.25/3.0)**2)*0.55
nz=cv2.GaussianBlur(np.random.default_rng(3).random((488,432)).astype(np.float32),(0,0),6); nz=(nz-nz.min())/np.ptp(nz)
ring*= (0.55+0.9*nz)
S(np.dstack([np.full(ring.shape,0.92),np.full(ring.shape,0.99),np.full(ring.shape,0.98),np.clip(ring,0,0.6)]),'out/boat_ripple.png')
# pick splash, 6 frames, 432x488 canvas, centred on the hull at the waterline, ellipse = 40 deg view
rng=np.random.default_rng(7); drops=[(rng.uniform(-1,1),rng.uniform(0.5,1.0),rng.uniform(6,11)) for _ in range(34)]
os.makedirs('out/pick_splash',exist_ok=True)
for f in range(6):
    u=f/5.0
    rr=rx*0.9+rx*0.9*u; dd=np.hypot((X-cx)/rr,(Y-cy)/(rr*0.64*0.6))
    ring2=np.exp(-((dd-1)*rr/7.0)**2)*(1-u)**1.2*0.95
    cr=np.zeros_like(X)
    for dx,up,sz in drops:
        t=u*1.3; px=cx+dx*(20+rx*1.1*t); py=cy-up*(420*t-450*t*t); rad=sz*(1-0.5*u)
        cr=np.maximum(cr,np.exp(-(((X-px)**2+(Y-py)**2)/(rad*rad))*1.5))
    A=np.clip(np.maximum(ring2,cr*(1-u)**0.8),0,1)
    S(np.dstack([np.full(A.shape,0.93),np.full(A.shape,0.99),np.full(A.shape,0.98),A]),f'out/pick_splash/pick_splash_{f:03d}.png')
def strip(files,out):
    ims=[Image.open(p) for p in files]; w,h=ims[0].size; s=Image.new('RGBA',(w*len(ims),h))
    for i,im in enumerate(ims): s.paste(im,(i*w,0))
    s.save(out)
strip([f'out/raft_break/raft_break_{i:03d}.png' for i in range(8)],'out/raft_break_strip.png')
strip([f'out/raft_break/raft_break_{i:03d}.png' for i in (6,4,2,1,0)],'out/raft_return_strip.png')
strip([f'out/pick_splash/pick_splash_{i:03d}.png' for i in range(6)],'out/pick_splash_strip.png')
print('done')
