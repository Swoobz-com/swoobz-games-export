# verotty: S01-under "lighter oval" vs LAVA-ONLY ring (stencil), and vs the original plate's own glow at the same place
import numpy as np, json, cv2
from PIL import Image
from skimage.color import rgb2lab
W='C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/'
OUT='C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/zone2/plates-r2/vrun/'
plate=np.array(Image.open(W+'characterpacman/board-plate-XL.png').convert('RGB')).astype(np.float64)
U=np.array(Image.open(W+'assets/env-world/zone2/clean/S01-under.png')).astype(np.float64); S=np.array(Image.open(W+'assets/env-world/zone2/layers/S01.png')).astype(np.float64)
base=plate.copy(); a=U[...,3:4]/255.; base[290:315,1701:1733]=U[...,:3]*a+base[290:315,1701:1733]*(1-a)
y0,y1,x0,x1=230,380,1640,1800
Lb=rgb2lab(base[y0:y1,x0:x1]/255.)[...,0]; lava=(plate[y0:y1,x0:x1,0]>150)&(plate[y0:y1,x0:x1,1]<120)
hole=np.zeros_like(lava); hole[290-y0:315-y0,1701-x0:1733-x0]=S[...,3]>=255
k=lambda n: np.ones((n,n),np.uint8)
r=(cv2.dilate(hole.astype(np.uint8),k(25))>0)&~(cv2.dilate(hole.astype(np.uint8),k(7))>0)&lava
# split ring by side: below/left/right of hole (lava sides) 
R={'hole_px':int(hole.sum()),'hole_fill_meanL':round(float(Lb[hole].mean()),2),'lava_ring_meanL':round(float(Lb[r].mean()),2),'lava_ring_n':int(r.sum())}
R['fill_minus_lava_ring_dL']=round(R['hole_fill_meanL']-R['lava_ring_meanL'],2)
# natural variation: 11x11 block means of lava in the P05 basin away from the stone
blk=cv2.blur(Lb.astype(np.float32),(15,15)); far=lava&~(cv2.dilate(hole.astype(np.uint8),k(41))>0)
far=cv2.erode(far.astype(np.uint8),k(15))>0
R['far_lava_blockmean_p5_p50_p95']=[round(float(np.percentile(blk[far],q)),2) for q in (5,50,95)]
R['hole_blockmean_max']=round(float(blk[hole].max()),2)
# the hole fill's own internal oval contrast: centre (eroded 6px) vs hole edge band
core=cv2.erode(hole.astype(np.uint8),k(13))>0; edge=hole&~core
R['fill_core_minus_edge_dL']=round(float(Lb[core].mean()-Lb[edge].mean()),2)
json.dump(R,open(OUT+'v_s01_oval_numbers.json','w'),indent=1); print(json.dumps(R))
