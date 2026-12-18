"""(c) lane-joint continuity, measured on the PNG composite. Writes joints.json"""
import numpy as np, json
from common import *
COMP=np.load('COMP.npy'); pj=json.load(open('patch.json'))
A=np.zeros(PLATE.shape[:2],bool); p=np.asarray(Image.open('ST1-wall.new.png'))
A[pj['y']:pj['y']+pj['h'],pj['x']:pj['x']+pj['w']]=p[...,3]>0
yy,xx=np.mgrid[:1536,:2752]; zone=(yy>=196)&(yy<=262)&(xx>=900)&(xx<=1020)
def joints(img,thr):
    L=lab(img)[...,0]; Lloc=ndi.gaussian_filter(L,4); return (L<Lloc-thr)&(L<21)&zone
res={}
def comp_at(j,x,y,r=3):
    l_,n=ndi.label(j,structure=np.ones((3,3)))
    win=l_[y-r:y+r+1,x-r:x+r+1]; ids=set(win[win>0].tolist()); return l_,ids
for thr in (5,3.5):
    out={}
    for nm,img in (('before',PLATE),('after',COMP)):
        j=joints(img,thr); l_,ids_l=comp_at(j,938,214); _,ids_r=comp_at(j,992,207)
        out[nm]=dict(left_end_comp=sorted(ids_l),right_end_comp=sorted(ids_r),connected=bool(ids_l&ids_r),
                     left_comp_px=int(sum((l_==i).sum() for i in ids_l)),
                     joint_px_total=int(j.sum()),joint_px_touching_patch=int((j&ndi.binary_dilation(A,iterations=2)).sum()))
    res['thr_%s'%thr]=out
# the left / right joints that meet the patch border: pixels identical before/after outside patch support
res['joint_px_changed_outside_patch_support']=int(((np.abs(COMP-PLATE).max(-1)>0)&~A).sum())
# drawn joint darkness vs real joints (L* contrast to local surround)
Lc=lab(COMP)[...,0]; Lloc=ndi.gaussian_filter(Lc,4)
jl=np.zeros(PLATE.shape[:2],bool); jl[Y0:Y1,X0:X1]=np.load('joint_line_win.npy')
jl=ndi.binary_erosion(jl,structure=disk(1))   # centre line only
core=ndi.binary_erosion(jl,structure=disk(0)) if False else jl
res['drawn_joint']=dict(px=int(jl.sum()),mean_dL_to_surround=float((Lloc[jl]-Lc[jl]).mean()))
for nm,(x0,x1,y0,y1) in dict(real_right_joint_992_1001=(992,1001,206,222),real_vert_992_996=(992,996,243,256)).items():
    j=joints(PLATE,5)&(xx>=x0)&(xx<=x1)&(yy>=y0)&(yy<=y1); Lp=lab(PLATE)[...,0]; Lpl=ndi.gaussian_filter(Lp,4)
    res[nm]=dict(px=int(j.sum()),mean_dL_to_surround=float((Lpl[j]-Lp[j]).mean()))
# path gap (px) between the two joint ends along the drawn curve = 0 after; before = distance of the dangling ends
res['gap_before_px']=float(np.hypot(992-941,207-213))
json.dump(res,open('joints.json','w'),indent=1); print(json.dumps(res,indent=1))
