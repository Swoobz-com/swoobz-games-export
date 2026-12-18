"""gateotty: independent barrel-centreline fit on the six gun plates vs the rig's knob->muzzle axis.
For stations 25..95 % of the rig's K->M, walk the perpendicular both ways and take the strongest
colour+alpha edge within 4..0.16L px on each side; the barrel centre = midpoint. Fit a line through
the centres: angle vs rig axis (deg) and centre offset at the muzzle (px). Also the angle between the
rig recoil vector and measure.json's recoil_axis."""
import json, math, numpy as np
from PIL import Image
from scipy import ndimage as ndi
P={"tl":((24,6),(126,108)),"tr":((172,28),(78,118)),"bl":((3,103),(157,11)),"br":((213,126),(43,47)),"left":((72,10),(132,331)),"right":((102,11),(42,329))}
MJ={"tl":(-0.86,0.51),"tr":(0.86,0.51),"bl":(-0.9,0.44),"br":(0.9,0.44),"left":(0,1),"right":(0,1)}
res={}
for c,(M,K) in P.items():
    a=np.asarray(Image.open(f'../../gun/gun_{c}.png').convert('RGBA')).astype(float)
    rgb=a[...,:3]*(a[...,3:]/255.0)  # premultiplied over black: alpha edges become colour edges
    g=sum(np.hypot(ndi.sobel(rgb[...,i],0),ndi.sobel(rgb[...,i],1)) for i in range(3))
    L=math.hypot(M[0]-K[0],M[1]-K[1]); u=np.array([(M[0]-K[0])/L,(M[1]-K[1])/L]); n=np.array([-u[1],u[0]])
    cents=[]; widths=[]
    for f in np.linspace(0.25,0.95,29):
        p=np.array(K)+f*L*u
        side=[]
        for sgn in (1,-1):
            ds=np.arange(4,int(0.16*L)+1,0.5)
            pts=p[None,:]+sgn*ds[:,None]*n[None,:]
            vals=ndi.map_coordinates(g,[pts[:,1],pts[:,0]],order=1,mode='constant')
            side.append(ds[int(np.argmax(vals))]*sgn)
        cents.append(p+n*(side[0]+side[1])/2); widths.append(side[0]-side[1])
    cents=np.array(cents)
    # fit centreline: PCA
    m=cents.mean(0); U,S,Vt=np.linalg.svd(cents-m); v=Vt[0]
    if v@u<0: v=-v
    ang=math.degrees(math.atan2(u[0]*v[1]-u[1]*v[0], u@v))
    offs=(cents-np.array(K))@n  # signed perpendicular offset of each centre from the rig axis
    rec=-u; mj=np.array(MJ[c])/np.linalg.norm(MJ[c])
    res[c]=dict(L=round(L,1),fit_angle_vs_rig_deg=round(ang,2),centre_offset_px_median=round(float(np.median(offs)),2),
                centre_offset_px_front20=round(float(np.median(offs[-6:])),2),barrel_width_px_median=round(float(np.median(widths)),1),
                rig_recoil_img=(round(rec[0],3),round(rec[1],3)),
                angle_rig_vs_measure_json_deg=round(math.degrees(math.acos(max(-1,min(1,rec@mj)))),1))
    print(c,res[c])
json.dump(res,open('numbers_axis.json','w'),indent=1)
