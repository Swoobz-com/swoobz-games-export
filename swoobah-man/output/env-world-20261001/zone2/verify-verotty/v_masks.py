# verotty: masks P02/P04/P05 vs zone-1 P03/P10 recipe: coverage, edge width, lava agreement (HLS stencil H<=45,S>=0.45,L>=0.20)
import numpy as np, json, cv2
from PIL import Image
W='C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/'
OUT='C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/zone2/verify-verotty/'
plate=np.array(Image.open(W+'characterpacman/board-plate-XL.png').convert('RGB'))
hls=cv2.cvtColor(plate,cv2.COLOR_RGB2HLS_FULL).astype(np.float32)  # H 0-255 full circle
H=hls[...,0]*360/255; Lh=hls[...,1]/255; Sh=hls[...,2]/255
stencil=((H<=45)|(H>=345))&(Sh>=0.45)&(Lh>=0.20)
M={'P03':('zone1/masks/P03.png',1863,233),'P10':('zone1/masks/P10.png',1910,542),'P04':('zone2/masks/P04.png',989,241),'P02':('zone2/masks/P02.png',1331,234),'P05':('zone2/masks/P05.png',1512,239)}
R={}; tiles=[]
for k,(f,x,y) in M.items():
    a=np.array(Image.open(W+'assets/env-world/'+f)).astype(np.float64)/255.; h,w=a.shape
    b=a>=0.5; st=stencil[y:y+h,x:x+w]
    cnts,_=cv2.findContours(b.astype(np.uint8),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); per=sum(cv2.arcLength(c,True) for c in cnts)
    trans=(a>0.1)&(a<0.9); part=(a>0)&(a<1)
    # edge profile: mean alpha vs signed distance to the 0.5 contour
    din=cv2.distanceTransform(b.astype(np.uint8),cv2.DIST_L2,5); dout=cv2.distanceTransform((~b).astype(np.uint8),cv2.DIST_L2,5)
    sd=np.where(b,din,-dout); prof={int(d):round(float(a[(sd>=d-0.5)&(sd<d+0.5)].mean()),3) for d in range(-4,6)}
    R[k]={'sum_alpha':round(float(a.sum()),1),'bin_px':int(b.sum()),'partial_frac_of_nonzero':round(float(part.sum()/max(1,(a>0).sum())),3),
      'edge_10_90_width_px':round(float(trans.sum()/per),2),'perimeter':round(per,1),'n_components':len(cnts),
      'precision(stencil|a>=.5)':round(float(st[b].mean()),3),'recall(a>=.5|stencil in box)':round(float(b[st].mean()),3),
      'alpha_profile_by_signed_dist':prof,'touches_box_edge':bool(a[0].max()>0 or a[-1].max()>0 or a[:,0].max()>0 or a[:,-1].max()>0)}
    ov=plate[y:y+h,x:x+w].astype(np.float64); ov=ov*0.5+np.array([0,255,255])*0.5*a[...,None]+ov*0.5*(1-a[...,None])
    t=np.ascontiguousarray(np.concatenate([plate[y:y+h,x:x+w],ov.clip(0,255).astype(np.uint8),(np.stack([a]*3,-1)*255).astype(np.uint8)],1))
    cv2.putText(t,k,(3,14),cv2.FONT_HERSHEY_SIMPLEX,0.5,(255,255,255),1); tiles.append(t)
W2=max(t.shape[1] for t in tiles); sheet=np.concatenate([np.pad(t,((0,4),(0,W2-t.shape[1]),(0,0))) for t in tiles],0)
Image.fromarray(sheet).save(OUT+'A5_masks_plate_overlay_alpha_1x.png')
json.dump(R,open(OUT+'v_masks_numbers.json','w'),indent=1)
for k,v in R.items(): print(k,{kk:vv for kk,vv in v.items() if kk!='alpha_profile_by_signed_dist'}); print('  prof',v['alpha_profile_by_signed_dist'])
