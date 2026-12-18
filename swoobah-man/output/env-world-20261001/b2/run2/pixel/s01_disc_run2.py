# verotty: moving-disc edge visibility. For S01 (zone2) and S15 (zone1, accepted) at extreme poses:
# step dL across the posed layer's alpha-0.5 contour in the composite, vs the same metric at rest pose.
import numpy as np, json, cv2
from PIL import Image
from skimage.color import rgb2lab
W='C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/'
OUT='C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/b2/run2/pixel/'
plate=np.array(Image.open(W+'characterpacman/board-plate-XL.png').convert('RGB')).astype(np.float64)
cases={'S01':('zone2/layers/S01.png',1701,290,'zone2/clean/S01-under.png',1701,290,(1717.2,302.3),1.15),
       'S15':('zone1/layers/S15.png',1998,747,'zone1/clean/S15-under.png',2003,752,(2034.0,781.0),2)}
th=np.linspace(0,2*np.pi,20001); f=np.sin(th)+0.18*np.sin(2*th+1)
R={}
for k,(lf,lx,ly,uf,ux,uy,piv,amp) in cases.items():
    S=np.array(Image.open(W+'assets/env-world/'+lf)).astype(np.float32); U=np.array(Image.open(W+'assets/env-world/'+uf)).astype(np.float64)
    h,w=S.shape[:2]; base=plate.copy(); a=U[...,3:4]/255.; base[uy:uy+U.shape[0],ux:ux+U.shape[1]]=U[...,:3]*a+base[uy:uy+U.shape[0],ux:ux+U.shape[1]]*(1-a)
    x0,y0=lx-30,ly-30; cw,chh=w+60,h+60; crop=base[y0:y0+chh,x0:x0+cw]
    pm=S.copy(); pm[...,:3]*=pm[...,3:4]/255.
    body=(S[...,3]==255)&~((S[...,0]>150)&(S[...,1]<120))
    r={'opaque_px':int((S[...,3]==255).sum()),'body_nonlava_px':int(body.sum()),'partial_px':int(((S[...,3]>0)&(S[...,3]<255)).sum())}
    r['carried_lava_px_ratio']=round((r['opaque_px']-r['body_nonlava_px'])/max(1,r['body_nonlava_px']),2)
    eu=4*0+amp*1.6*f.max(); ed=amp*1.6*f.min()
    TL=3 if k=='S01' else 6; poses=[(0,0),(-amp,TL),(-amp,-TL),(amp,TL),(amp,-TL),(round(ed,2),TL),(round(ed,2),-TL),(round(eu,2),TL),(round(eu,2),-TL)]
    r['engine_dy']=[round(ed,2),round(eu,2)]
    for dy,rt in poses:
        M=cv2.getRotationMatrix2D((piv[0]-lx,piv[1]-ly),-rt,1.0); M[0,2]+=lx-x0; M[1,2]+=ly-y0+dy
        lay=cv2.warpAffine(pm,M,(cw,chh),flags=cv2.INTER_LINEAR).astype(np.float64); al=lay[...,3]/255.
        comp=lay[...,:3]+crop*(1-al[...,None]); L=rgb2lab(comp/255.)[...,0]
        # contour of the moved layer alpha (outer support edge): px with al in (0.02,0.98)
        inner=cv2.erode((al>0.98).astype(np.uint8),np.ones((3,3)))>0
        outer=(cv2.dilate((al>0.02).astype(np.uint8),np.ones((7,7)))>0)&(al<=0.02)
        band=(al>0.02)&(al<0.98)
        # step: mean L just inside opaque edge ring (1-3px) vs just outside (1-3px), along the contour, local pairs via blur
        ins=(al>0.98)&~(cv2.erode((al>0.98).astype(np.uint8),np.ones((7,7)))>0)
        # local comparison: for each band px, L at nearest inside px minus nearest outside px
        _,ii=cv2.distanceTransformWithLabels((~ins).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
        _,oo=cv2.distanceTransformWithLabels((~outer).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
        iy,ix=np.nonzero(ins); lut=np.zeros((ii.max()+1,2),int); lut[ii[ins]]=np.stack([iy,ix],1)
        oy,ox=np.nonzero(outer); lut2=np.zeros((oo.max()+1,2),int); lut2[oo[outer]]=np.stack([oy,ox],1)
        by,bx=np.nonzero(band); pi=lut[ii[by,bx]]; po=lut2[oo[by,bx]]
        step=np.abs(L[pi[:,0],pi[:,1]]-L[po[:,0],po[:,1]])
        # restrict to carried-lava part of contour (outside stone body): skip band px within 4px of body
        bd=cv2.dilate(cv2.warpAffine(body.astype(np.uint8),M,(cw,chh),flags=cv2.INTER_NEAREST),np.ones((9,9)))>0
        sel=~bd[by,bx]
        r[f'dy{dy}_r{rt}']={'disc_edge_step_dL_mean':round(float(step[sel].mean()),2),'p95':round(float(np.percentile(step[sel],95)),2),'n':int(sel.sum())}
    R[k]=r
# rest-pose contrast is the natural baseline for each
for k in R:
    rb=R[k]['dy0_r0']['disc_edge_step_dL_mean']
    R[k]['worst_excess_over_rest']=round(max(v['disc_edge_step_dL_mean'] for kk,v in R[k].items() if kk.startswith('dy'))-rb,2)
json.dump(R,open(OUT+'s01-disc-run2.json','w'),indent=1); print(json.dumps(R))
