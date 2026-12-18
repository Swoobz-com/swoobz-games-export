"""Final: build patch, metrics (old vs new, same instrument), evidence images, re-cut F-B layers, ship."""
import numpy as np, json, os, shutil
from PIL import Image
from scipy import ndimage as ndi
import build_st2 as B, make_st2 as M, compose as C, metrics_st2 as X
SHIP='C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/assets/env-world/zone1/clean/'
r=M.run(grain_k=0.8); F=r['F']
rgba=C.make_patch(F,B.sub)
png=np.clip(rgba+0.5,0,255).astype(np.uint8)
Image.fromarray(png,'RGBA').save('ST2-wall.new.png')
old=np.asarray(Image.open('ST2-wall.prev.png')).astype(np.float64)
new=np.asarray(Image.open('ST2-wall.new.png')).astype(np.float64)
Pu=C.PLATE.copy(); Pu[B.Y0:B.Y1,B.X0:B.X1]=M.unveiled_plate(r)
res={}
for nm,p in (('before_prev_patch',old),('after_new_patch',new)):
    t,comp=X.seam_table(C.PLATE,p,nm); res[nm]={'seam':t,'plume':X.plume_cluster_test(C.PLATE,comp,p)}
# pale-remnant variant: brighter than p95 AND saturation<0.60 (veil is pale/peach, strands/lava are saturated orange)
def pale_test(comp,p95):
    L=X.lab(comp)[...,0]; h,s,v=X.hue(comp)
    m=X.M['plume']&(L>p95)&(s<0.60)
    lab,n=ndi.label(m); sz=ndi.sum(m,lab,range(1,n+1)) if n else np.array([])
    return dict(px=int(m.sum()),clusters_ge4=int((sz>=4).sum()),largest=int(sz.max()) if n else 0)
p95=res['after_new_patch']['plume']['wall_L_p95']
res['pale_remnant']={'before_plate':pale_test(C.PLATE,p95),'prev_patch':pale_test(C.apply_patch(C.PLATE,old),p95),'new_patch':pale_test(C.apply_patch(C.PLATE,new),p95),'L_p95_used':p95}
# headroom on the filled pixels (veil region + unknown), brightest channel
fillpx=(r['a']>0.05)|r['body']|r['st']
res['headroom']={'fill_px':int(fillpx.sum()),'mean_brightest_channel':float(F[fillpx].max(-1).mean()),'p99_brightest':float(np.percentile(F[fillpx].max(-1),99)),'max':float(F[fillpx].max())}
res['patch']={'size':list(new.shape[:2][::-1]),'origin':[C.PX,C.PY],'alpha_gt0':int((new[...,3]>0).sum()),'alpha_full':int((new[...,3]>=254).sum()),'unknown_filled_px':int(r['body'].sum()),'veil_px_a_gt_0.05':int((r['a']>0.05).sum()),'streak_px':int(r['st'].sum())}
json.dump(res,open('numbers.json','w'),indent=1)
print(json.dumps(res,indent=1))
np.save('F_final.npy',F); np.save('Pu_win.npy',Pu[B.Y0:B.Y1,B.X0:B.X1])
