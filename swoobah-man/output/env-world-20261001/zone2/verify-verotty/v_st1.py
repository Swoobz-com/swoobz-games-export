# verotty: ST1 wall patch (A4) - residue, seam vs ring (calibrated on zone-1 ST2), joint views
import numpy as np, json, cv2
from PIL import Image
from skimage.color import rgb2lab
W='C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/'
OUT='C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/zone2/verify-verotty/'
plate=np.array(Image.open(W+'characterpacman/board-plate-XL.png').convert('RGB')).astype(np.float64)
def comp(f,x,y):
    P=np.array(Image.open(W+'assets/env-world/'+f)).astype(np.float64); h,w=P.shape[:2]; out=plate.copy(); a=P[...,3:4]/255.
    out[y:y+h,x:x+w]=P[...,:3]*a+out[y:y+h,x:x+w]*(1-a); am=np.zeros(plate.shape[:2]); am[y:y+h,x:x+w]=a[...,0]; return out,am
def hue(lab): return np.degrees(np.arctan2(lab[...,2],lab[...,1]))
def hd(a,b): d=np.abs(a-b)%360; return np.minimum(d,360-d)
def pairs(L,H,inside,outside,band):
    _,ii=cv2.distanceTransformWithLabels((~inside).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
    _,oo=cv2.distanceTransformWithLabels((~outside).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
    iy,ix=np.nonzero(inside); l1=np.zeros((ii.max()+1,2),int); l1[ii[inside]]=np.stack([iy,ix],1)
    oy,ox=np.nonzero(outside); l2=np.zeros((oo.max()+1,2),int); l2[oo[outside]]=np.stack([oy,ox],1)
    by,bx=np.nonzero(band); p=l1[ii[by,bx]]; q=l2[oo[by,bx]]
    dl=np.abs(L[p[:,0],p[:,1]]-L[q[:,0],q[:,1]]); dh=hd(H[p[:,0],p[:,1]],H[q[:,0],q[:,1]])
    return {'n':int(len(dl)),'dL':round(float(dl.mean()),2),'dHue':round(float(dh.mean()),2),'dL_p95':round(float(np.percentile(dl,95)),2)}
def seam(f,x,y):
    out,am=comp(f,x,y); x0,y0=x-30,y-30; P=Image.open(W+'assets/env-world/'+f); w,h=P.size; x1,y1=x+w+30,y+h+30
    labC=rgb2lab(out[y0:y1,x0:x1]/255.); labP=rgb2lab(plate[y0:y1,x0:x1]/255.); A=am[y0:y1,x0:x1]
    # where the patch actually changed something
    chg=np.abs(out[y0:y1,x0:x1]-plate[y0:y1,x0:x1]).max(-1)>2
    sup=(A>0.02); k=lambda n: np.ones((n,n),np.uint8)
    inside=(A>0.98)&~(cv2.erode((A>0.98).astype(np.uint8),k(5))>0)
    outside=(cv2.dilate(sup.astype(np.uint8),k(5))>0)&~sup
    band=(cv2.dilate(sup.astype(np.uint8),k(3))>0)&~(cv2.erode((A>0.98).astype(np.uint8),k(3))>0)
    # restrict seam to where the patch differs from plate near the edge (else trivially 0)
    s=pairs(labC[...,0],hue(labC),inside,outside,band)
    # ring baseline: same geometry pushed 6..10 px outward, on the untouched plate
    sup2=cv2.dilate(sup.astype(np.uint8),k(13))>0
    ins2=sup2&~(cv2.erode(sup2.astype(np.uint8),k(5))>0); out2=(cv2.dilate(sup2.astype(np.uint8),k(5))>0)&~sup2
    band2=(cv2.dilate(sup2.astype(np.uint8),k(3))>0)&~(cv2.erode(sup2.astype(np.uint8),k(3))>0)
    rb=pairs(labP[...,0],hue(labP),ins2,out2,band2)
    # same seam geometry on the ORIGINAL plate (what the plate had across that line before)
    sp=pairs(labP[...,0],hue(labP),inside,outside,band)
    return {'seam':s,'ring_plate':rb,'same_line_on_original_plate':sp,'alpha_gt0':int(sup.sum()),'alpha_full':int((A>0.98).sum()),'changed_px_gt2':int(chg.sum())},out
R={}
R['ST2_zone1_calib'],_=seam('zone1/clean/ST2-wall.png',2273,72)
R['ST1_zone2'],outST1=seam('zone2/clean/ST1-wall.png',905,71)
# residue: beige/pale plume signature (light, yellow-ish hue, low-mid chroma) inside the patch box, before vs after
x,y,w,h=905,71,104,195
def resid(img):
    lab=rgb2lab(img[y:y+h,x:x+w]/255.); L=lab[...,0]; Hh=hue(lab); C=np.hypot(lab[...,1],lab[...,2])
    ringlab=rgb2lab(plate[y-20:y+h+20,x-20:x+w+20]/255.); rmask=np.ones(ringlab.shape[:2],bool); rmask[20:-20,20:-20]=False
    Lr=ringlab[...,0][rmask]; thr=np.percentile(Lr,95)
    beige=(Hh>35)&(Hh<100)&(L>thr)
    pale=(L>thr)&(C<25)
    return {'ring_L_p95':round(float(thr),2),'beige_px(hue35-100,L>ringp95)':int(beige.sum()),'pale_lowchroma_px(L>ringp95,C<25)':int(pale.sum())}
R['ST1_residue_before']=resid(plate); R['ST1_residue_after']=resid(outST1)
# joint zone numbers: drawn arc box x936-992 y200-220 vs real joint x992-1030 same band, after image
labA=rgb2lab(outST1/255.)[...,0]
def jstats(x0,x1,y0,y1):
    Lb=labA[y0:y1,x0:x1]; bg=cv2.blur(Lb.astype(np.float32),(9,9)); dk=(bg-Lb)>5
    cols=dk.sum(0); return {'dark_px':int(dk.sum()),'mean_depth_dL':round(float((bg-Lb)[dk].mean()),2) if dk.any() else None,'cols_with_line':int((cols>0).sum()),'cols':int(x1-x0),'median_width_px':float(np.median(cols[cols>0])) if (cols>0).any() else 0}
R['joint_drawn_936_992_y200_222']=jstats(936,992,200,222); R['joint_real_992_1040_y200_222']=jstats(992,1040,200,222); R['joint_real_850_905_y200_222']=jstats(850,905,200,222)
json.dump(R,open(OUT+'v_st1_numbers.json','w'),indent=1); print(json.dumps(R))
# sheets: before|after at 1x(nn3), 3x(bilinear) crop 880-1040 x 50-280; phone 0.42 and desktop 0.55 of 760-1160 x 0-360
def lbl(img,t):
    img=np.ascontiguousarray(img.clip(0,255).astype(np.uint8)); cv2.putText(img,t,(3,14),cv2.FONT_HERSHEY_SIMPLEX,0.45,(255,255,255),1); return img
c0,c1,r0,r1=880,1040,50,280
B=plate[r0:r1,c0:c1]; A=outST1[r0:r1,c0:c1]
Image.fromarray(np.concatenate([lbl(cv2.resize(B.astype(np.float32),None,fx=3,fy=3,interpolation=cv2.INTER_LINEAR),'before 3x'),lbl(cv2.resize(A.astype(np.float32),None,fx=3,fy=3,interpolation=cv2.INTER_LINEAR),'after 3x')],1)).save(OUT+'A4_ST1_before_after_3x.png')
Image.fromarray(np.concatenate([lbl(B,'before'),lbl(A,'after 1x')],1)).save(OUT+'A4_ST1_before_after_1x.png')
J=outST1[190:235,915:1015]; Jb=plate[190:235,915:1015]
Image.fromarray(np.concatenate([lbl(np.kron(Jb,np.ones((5,5,1))),'joint before 5x'),lbl(np.kron(J,np.ones((5,5,1))),'joint after 5x (drawn arc x936-992)')],0)).save(OUT+'A4_ST1_joint_5x.png')
for sc,nm in ((0.42,'phone042'),(0.55,'desktop055')):
    reg=lambda im: cv2.resize(im[0:360,760:1160].astype(np.float32),None,fx=sc,fy=sc,interpolation=cv2.INTER_AREA)
    Image.fromarray(np.concatenate([lbl(np.kron(reg(plate),np.ones((2,2,1))),f'{nm} before (x2 view)'),lbl(np.kron(reg(outST1),np.ones((2,2,1))),f'{nm} after (x2 view)')],1)).save(OUT+f'A4_ST1_{nm}.png')
