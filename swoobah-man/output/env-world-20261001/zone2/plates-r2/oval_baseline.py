"""Baseline for the verifier's oval metric (v_s01_oval.py: hole mean L minus the lava ring 3..12 px beyond the hole). The SAME formula is evaluated on the ORIGINAL
plate at natural lava places (truth, no stone) with the S01 hole shape, so the number 'fill - ring' of S01-under can be read against what lava does by itself.
Diagnostic only; reads the plate, writes oval_baseline.json."""
import numpy as np, cv2, json, os
from PIL import Image
from scipy import ndimage as ndi
from skimage.color import rgb2lab
H=os.path.dirname(os.path.abspath(__file__)); W='C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/'
plate=np.array(Image.open(W+'characterpacman/board-plate-XL.png').convert('RGB')).astype(np.float64)
L=rgb2lab(plate/255.)[...,0]; lava=(plate[...,0]>150)&(plate[...,1]<120)
npz=np.load(f'{H}/../plates/_s01_masks.npz'); body=npz['body']; d=ndi.distance_transform_edt(~body)
ys,xs=np.nonzero(body); hole0=(d<=3.5)[ys.min()-14:ys.max()+15, xs.min()-14:xs.max()+15]; hh,hw=hole0.shape
k=lambda n: np.ones((n,n),np.uint8)
ring0=(cv2.dilate(hole0.astype(np.uint8),k(25),borderType=cv2.BORDER_CONSTANT)>0)&~(cv2.dilate(hole0.astype(np.uint8),k(7))>0)
res=[]; res_t=[]
for y in range(200,900,4):
    for x in range(900,2100,4):
        y0,x0=y-hh//2,x-hw//2
        if y0<0 or x0<0 or y0+hh>=plate.shape[0] or x0+hw>=plate.shape[1]: continue
        lv=lava[y0:y0+hh,x0:x0+hw]
        if not (lv[hole0].all() and lv[ring0].mean()>0.97): continue
        if abs(x-1717)<45 and abs(y-302)<45: continue
        l=L[y0:y0+hh,x0:x0+hw]; res.append(float(l[hole0].mean()-l[ring0&lv].mean()))
res=np.array(res)
out={'n_natural_windows':int(len(res)),'natural_hole_minus_ring_dL_p5_p25_p50_p75_p95':[round(float(np.percentile(res,q)),2) for q in (5,25,50,75,95)],
     'natural_abs_dL_le_1_share':round(float((np.abs(res)<=1).mean()),3),'natural_abs_dL_le_3.78_share':round(float((np.abs(res)<=3.78).mean()),3)}
json.dump(out,open(f'{H}/oval_baseline.json','w'),indent=1); print(out)
