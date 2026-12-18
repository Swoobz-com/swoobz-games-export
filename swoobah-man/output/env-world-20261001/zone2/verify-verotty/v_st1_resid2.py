# verotty: ST1 residue after excluding emissive features (orange sparks/veins, C>=40) and a 4 px halo around them
import numpy as np, json, cv2
from PIL import Image
from skimage.color import rgb2lab
exec(open('v_st1.py').read().split('R={}')[0])
out,am=comp('zone2/clean/ST1-wall.png',905,71); x,y,w,h=905,71,104,195
R={}
for nm,img in (('before',plate),('after',out)):
    lab=rgb2lab(img[y:y+h,x:x+w]/255.); L=lab[...,0]; C=np.hypot(lab[...,1],lab[...,2]); Hh=hue(lab)
    emis=cv2.dilate(((C>=40)&(Hh>20)&(Hh<80)).astype(np.uint8),np.ones((9,9)))>0
    rl=rgb2lab(plate[y-20:y+h+20,x-20:x+w+20]/255.)[...,0]; rm=np.ones(rl.shape,bool); rm[20:-20,20:-20]=False; thr=np.percentile(rl[rm],95)
    pale=(L>thr)&(C<30)&~emis; beige=(Hh>35)&(Hh<100)&(L>thr)&~emis&(C<40)
    n,lab_=cv2.connectedComponents((pale|beige).astype(np.uint8))
    sizes=np.bincount(lab_.ravel())[1:] if n>1 else np.array([0])
    R[nm]={'pale_or_beige_nonemissive_px':int((pale|beige).sum()),'largest_cluster':int(sizes.max()),'clusters_ge4':int((sizes>=4).sum())}
    if nm=='after':
        ys,xs=np.nonzero(pale|beige); R['after_px_locations_plate']=[[int(a+x),int(b+y)] for a,b in zip(xs[:40],ys[:40])]
json.dump(R,open(OUT+'v_st1_residue2_numbers.json','w'),indent=1); print(json.dumps(R))
