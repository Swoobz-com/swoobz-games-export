# verotty: ST1 seam measured at the boundary of the CHANGED region (alpha edge is plate-identical), calibrated on zone-1 ST2
import numpy as np, json, cv2
from PIL import Image
from scipy.ndimage import binary_fill_holes
from skimage.color import rgb2lab
exec(open('v_st1.py').read().split('R={}')[0])
def seam2(f,x,y):
    out,am=comp(f,x,y); P=Image.open(W+'assets/env-world/'+f); w,h=P.size; x0,y0,x1,y1=x-30,y-30,x+w+30,y+h+30
    labC=rgb2lab(out[y0:y1,x0:x1]/255.); labP=rgb2lab(plate[y0:y1,x0:x1]/255.)
    chg=np.abs(out[y0:y1,x0:x1]-plate[y0:y1,x0:x1]).max(-1)>2
    k=lambda n: np.ones((n,n),np.uint8)
    M=binary_fill_holes(cv2.morphologyEx(chg.astype(np.uint8),cv2.MORPH_CLOSE,k(7))>0)
    M=cv2.morphologyEx(M.astype(np.uint8),cv2.MORPH_OPEN,k(3))>0
    res={'changed_region_px':int(M.sum())}
    for nm,(lab,mm) in {'seam_composite':(labC,M),'same_line_original_plate':(labP,M),'ring_plate_8px_out':(labP,cv2.dilate(M.astype(np.uint8),k(17))>0)}.items():
        ins=mm&~(cv2.erode(mm.astype(np.uint8),k(5))>0); outs=(cv2.dilate(mm.astype(np.uint8),k(5))>0)&~mm
        band=(cv2.dilate(mm.astype(np.uint8),k(3))>0)&~(cv2.erode(mm.astype(np.uint8),k(3))>0)
        res[nm]=pairs(lab[...,0],hue(lab),ins,outs,band)
    res['seam_over_ring_dL']=round(res['seam_composite']['dL']/res['ring_plate_8px_out']['dL'],2)
    res['seam_over_ring_dHue']=round(res['seam_composite']['dHue']/res['ring_plate_8px_out']['dHue'],2)
    # visual of seam line
    return res,M,(x0,y0)
R={}
R['ST2_zone1_calib'],_,_=seam2('zone1/clean/ST2-wall.png',2273,72)
R['ST1_zone2'],M,(x0,y0)=seam2('zone2/clean/ST1-wall.png',905,71)
json.dump(R,open(OUT+'v_st1_seam2_numbers.json','w'),indent=1); print(json.dumps(R))
