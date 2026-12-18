import numpy as np, cv2, os
from PIL import Image
os.makedirs('pick_splash',exist_ok=True)
W,H=352,320
rng=np.random.default_rng(7)
# ---- water_cell: rounded-rect hole, deep teal, soft caustics, feathered edge, thin foam rim
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
def rrect_sdf(x,y,cx,cy,hw,hh,r):
    qx=np.abs(x-cx)-hw+r; qy=np.abs(y-cy)-hh+r
    return np.hypot(np.maximum(qx,0),np.maximum(qy,0))+np.minimum(np.maximum(qx,qy),0)-r
d=rrect_sdf(xx,yy,W/2,H/2,W/2-6,H/2-6,38)          # <0 inside
noise=cv2.GaussianBlur(rng.random((H,W)).astype(np.float32),(0,0),9); noise=(noise-noise.min())/(np.ptp(noise)+1e-6)
d=d+ (noise-0.5)*10
feather=0.10*W
alpha=np.clip(-d/feather,0,1)**0.8
deep=np.array([34,128,140],np.float32); light=np.array([70,170,178],np.float32)
caus=cv2.GaussianBlur(rng.random((H,W)).astype(np.float32),(0,0),4); caus=np.clip((caus-0.5)*6,0,1)*0.25
col=deep[None,None,:]*(1-caus[...,None])+light[None,None,:]*caus[...,None]
foam=np.exp(-((d+feather*0.55)/2.2)**2)*0.9
col=col*(1-foam[...,None])+np.array([225,245,240],np.float32)*foam[...,None]
a=np.maximum(alpha,foam*alpha.clip(0.3,1))
Image.fromarray(np.dstack([col.clip(0,255),a*255]).astype(np.uint8)).save('water_cell.png')
lum=(0.2126*(col/255)**2.2@np.ones(1) if False else None)
inner=alpha>0.95; c=(col/255.0)**2.2; L=0.2126*c[...,0]+0.7152*c[...,1]+0.0722*c[...,2]
print('water_cell inner lum mean %.3f std %.3f'%(L[inner].mean(),L[inner].std()))
# ---- boat_water_shadow: underwater part of the hull + soft dark ellipse, max alpha 0.6 (432x488)
bi=np.array(Image.open('boat_idle.png')).astype(np.float32); bf=np.array(Image.open('boat_full_noholdout.png')).astype(np.float32)
under=np.clip(bf[...,3]-bi[...,3],0,255)/255
ys,xs=np.nonzero(bi[...,3]>20); cx=(xs.min()+xs.max())/2; by=ys.max()
Y,X=np.mgrid[0:488,0:432].astype(np.float32)
ell=np.exp(-(((X-cx)/115)**2+((Y-(by-18))/34)**2)*2.2)
sh=np.clip(np.maximum(under*0.8,ell*0.55),0,0.6)
sh=cv2.GaussianBlur(sh,(0,0),3)
Image.fromarray(np.dstack([np.full((488,432),10),np.full((488,432),48),np.full((488,432),60),sh*255]).astype(np.uint8)).save('boat_water_shadow.png')
# ---- pick_splash: 6 frames, contact at the hull (tile frame coords)
hx,hy=cx-40, by-168-10   # boat canvas -> tile frame
drops=[(rng.uniform(-1,1)*0.9, rng.uniform(0.5,1.0), rng.uniform(7,13)) for _ in range(34)]
for f in range(6):
    u=f/5.0
    img=np.zeros((H,W,4),np.float32)
    # ring
    rr=60+ (W*0.5-60)*u; ring=np.exp(-((np.hypot((xx-hx)/rr,(yy-hy)/(rr*0.38))-1)*rr/9.0)**2)
    ra=ring*(1-u)**1.2*0.95
    # crown: droplets thrown up and out, peak at f2
    cr=np.zeros((H,W),np.float32)
    for dx,up,sz in drops:
        t=u*1.3
        px=hx+dx*(30+110*t); py=hy-up*(520*t-560*t*t)
        rad=sz*(1-0.5*u)
        cr=np.maximum(cr,np.exp(-(((xx-px)**2+(yy-py)**2)/(rad*rad))*1.5))
    ca=cr*(1-u)**0.8
    A=np.clip(np.maximum(ra,ca),0,1)
    img[...,0]=235;img[...,1]=250;img[...,2]=248;img[...,3]=A*255
    Image.fromarray(img.astype(np.uint8)).save(f'pick_splash/pick_splash_{f:03d}.png')
print('hull contact tile frame',hx,hy)
