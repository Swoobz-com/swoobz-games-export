# verotty: texture (high-freq) in the changed region vs its 8-20 px ring, ST1 vs zone-1 ST2 (accepted)
import numpy as np, json, cv2
from PIL import Image
from scipy.ndimage import binary_fill_holes
from skimage.color import rgb2lab
exec(open('v_st1.py').read().split('R={}')[0])
R={}
for k,(f,x,y) in {'ST2_zone1':('zone1/clean/ST2-wall.png',2273,72),'ST1_zone2':('zone2/clean/ST1-wall.png',905,71)}.items():
    out,am=comp(f,x,y); P=Image.open(W+'assets/env-world/'+f); w,h=P.size; x0,y0,x1,y1=x-30,y-30,x+w+30,y+h+30
    chg=np.abs(out[y0:y1,x0:x1]-plate[y0:y1,x0:x1]).max(-1)>2; k_=lambda n: np.ones((n,n),np.uint8)
    M=binary_fill_holes(cv2.morphologyEx(chg.astype(np.uint8),cv2.MORPH_CLOSE,k_(7))>0)
    ring=(cv2.dilate(M.astype(np.uint8),k_(41))>0)&~(cv2.dilate(M.astype(np.uint8),k_(17))>0)
    L=rgb2lab(out[y0:y1,x0:x1]/255.)[...,0].astype(np.float32); lap=np.abs(cv2.Laplacian(L,cv2.CV_32F,ksize=3))
    inner=cv2.erode(M.astype(np.uint8),k_(5))>0
    R[k]={'lap_mean_fill':round(float(lap[inner].mean()),3),'lap_mean_ring':round(float(lap[ring].mean()),3),'ratio':round(float(lap[inner].mean()/lap[ring].mean()),2),
          'L_mean_fill':round(float(L[inner].mean()),2),'L_mean_ring':round(float(L[ring].mean()),2)}
json.dump(R,open(OUT+'v_st1_texture_numbers.json','w'),indent=1); print(json.dumps(R))
