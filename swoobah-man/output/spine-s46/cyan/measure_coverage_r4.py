"""R4 per-frame stock delivery fidelity and R3 interior invariance; no camera fitting.
All three skins, all51frames. CSV and JSON are source evidence for the summary.
"""
from pathlib import Path
import json,csv,hashlib
import numpy as np,cv2
from PIL import Image
H=Path(__file__).resolve().parent;V=H/'r4'
rd=lambda p:np.asarray(Image.open(p).convert('RGBA'))
def down(a):
 a=a.astype(float);al=a[:,:,3:]/255;av=al.reshape(140,4,150,4,1).mean((1,3));rgb=(a[:,:,:3]*al).reshape(140,4,150,4,3).mean((1,3))/np.maximum(av,1e-20);return np.rint(np.concatenate([rgb,av*255],2)).clip(0,255).astype('uint8')
result={'rig_md5':hashlib.md5((H/'cyan.json').read_bytes()).hexdigest(),'round3_rig_md5':hashlib.md5((H/'cyan-r3.json').read_bytes()).hexdigest(),'definitions':{'delivery':'150x140 RGBA via4xpremultipliedBOX; mask alpha>=128; no translation/alignment','interior':'Common R4/R3 alpha>=250 eroded by7x7 at600x560, and3x3 at150x140; full RGBA compared; same matte plates','window':'f0..50, all3skins; stock rendered fresh under r4/check/stock/','stock_rgb':'Copied verifier also scores commonbodyalpha250 eroded3px excluding5pxmesh edges'},'skins':{}}
rows=[]
for skin in ['front','side','back']:
 per=[]
 for f in range(51):
  a=rd(V/f'full/{skin}/{f}.png');b=rd(V/f'check/stock/full/{skin}/{f}.png');c=rd(H/f'r3/full/{skin}/{f}.png');aa=down(a);bb=down(b);cc=down(c)
  ma=aa[:,:,3]>=128;mb=bb[:,:,3]>=128;union=ma|mb;diff=ma^mb
  m=cv2.erode(((a[:,:,3]>=250)&(c[:,:,3]>=250)).astype('uint8'),np.ones((7,7),'uint8')).astype(bool);ms=cv2.erode(((aa[:,:,3]>=250)&(cc[:,:,3]>=250)).astype('uint8'),np.ones((3,3),'uint8')).astype(bool)
  hi_diff=np.abs(a.astype(int)-c.astype(int));lo_diff=np.abs(aa.astype(int)-cc.astype(int));outer=union&~cv2.erode(union.astype('uint8'),np.ones((3,3),'uint8')).astype(bool)
  r={'skin':skin,'frame':f,'delivery_disagreeing_pixels':int(diff.sum()),'delivery_union_pixels':int(union.sum()),'delivery_IoU':float(np.sum(ma&mb)/union.sum()),'disagreeing_pixels_off_outer_boundary':int(np.sum(diff&~outer)),'hi_IoU':float(np.sum((a[:,:,3]>=128)&(b[:,:,3]>=128))/np.sum((a[:,:,3]>=128)|(b[:,:,3]>=128))),'interior_hi_max_RGBA_delta_vs_r3':int(hi_diff[m].max()),'interior_delivery_max_RGBA_delta_vs_r3':int(lo_diff[ms].max()),'interior_hi_pixels_gt1':int(np.count_nonzero(np.any(hi_diff[m]>1,axis=1))),'interior_delivery_pixels_gt1':int(np.count_nonzero(np.any(lo_diff[ms]>1,axis=1)))}
  bodya=down(rd(V/f'body/{skin}/{f}.png'))[:,:,3]>=128;bodyb=down(rd(V/f'check/stock/body/{skin}/{f}.png'))[:,:,3]>=128;bd=bodya^bodyb
  r['body_isolation_disagreeing_including_internal_cut']=int(bd.sum());r['body_isolation_disagreeing_on_full_outer_boundary']=int(np.sum(bd&outer))
  per.append(r);rows.append(r)
 result['skins'][skin]={'max_delivery_disagreeing_pixels':max(x['delivery_disagreeing_pixels'] for x in per),'min_delivery_IoU':min(x['delivery_IoU'] for x in per),'min_hi_IoU':min(x['hi_IoU'] for x in per),'interior_hi_max_RGBA_delta_vs_r3':max(x['interior_hi_max_RGBA_delta_vs_r3'] for x in per),'interior_delivery_max_RGBA_delta_vs_r3':max(x['interior_delivery_max_RGBA_delta_vs_r3'] for x in per),'frames_at_max_disagreement':[x['frame'] for x in per if x['delivery_disagreeing_pixels']==max(z['delivery_disagreeing_pixels'] for z in per)],'per_frame':per}
 print(skin,{k:v for k,v in result['skins'][skin].items() if k!='per_frame'})
with (V/'coverage-per-frame.csv').open('w',encoding='utf-8',newline='') as f:
 w=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator='\n');w.writeheader();w.writerows(rows)
(V/'coverage-results.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n')
assert result['rig_md5']==result['round3_rig_md5'],'Deformation JSON changed'
assert all(z['min_delivery_IoU']>=.999 and z['max_delivery_disagreeing_pixels']<=9 and z['interior_hi_max_RGBA_delta_vs_r3']<=1 and z['interior_delivery_max_RGBA_delta_vs_r3']<=1 for z in result['skins'].values()),'Coverage or interior gate failed'
