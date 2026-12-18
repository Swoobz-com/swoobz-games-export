"""Measure edge-alpha profiles and test stock-coverage radius without altering any rig or plate.
Predictions use stock compositing alpha to price coverage; final rendered checks are independent.
"""
from pathlib import Path
import json
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_cdt,binary_erosion
H=Path(__file__).resolve().parent;V=H/'verify/round3'
rd=lambda p:np.asarray(Image.open(p).convert('RGBA'))
def downalpha(a):return np.rint(a.reshape(140,4,150,4).mean((1,3)))
report={'definition':'outer edge of r3 body alpha>=128, Chebyshev pixel distance; stock alpha copied only in a narrow boundary band; RGB unchanged','profiles':[],'radius_prediction':{str(i):[] for i in [0,1,2,3,4,5]}}
for f in range(51):
 b=rd(V/'custom/body/side'/f'{f}.png');s=rd(V/'stock/body/side'/f'{f}.png');sf=rd(V/'stock/full/side'/f'{f}.png');bf=rd(V/'custom/full/side'/f'{f}.png')
 ba=b[:,:,3].astype(float);sa=s[:,:,3].astype(float);sfa=sf[:,:,3].astype(float);d=distance_transform_cdt(ba>=128,metric='chessboard')
 rest=np.divide(sfa-sa,255-sa,out=np.zeros_like(sa),where=sa<255).clip(0,1)
 for radius in [0,1,2,3,4,5]:
  replace=d<=radius;alpha=np.where(replace,sa,ba);out=np.rint(alpha+(255-alpha)*rest)
  ma=downalpha(out)>=128;mb=downalpha(sfa)>=128;union=ma|mb
  report['radius_prediction'][str(radius)].append({'frame':f,'disagreeing_pixels':int((ma^mb).sum()),'IoU':float((ma&mb).sum()/union.sum()),'changed_hi_alpha_pixels':int(np.count_nonzero(alpha!=ba)),'max_alpha_change_deeper_than3':float(np.abs(alpha-ba)[d>3].max())})
 if f in [0,13,38,45]:
  outer=d<=3;actual=(ba>0)|(sa>0);diff=ba-sa
  report['profiles'].append({'frame':f,'r3_only_delivery_pixels':int(((downalpha(bf[:,:,3].astype(float))>=128)&(downalpha(sfa)<128)).sum()),'stock_only_delivery_pixels':int(((downalpha(sfa)>=128)&(downalpha(bf[:,:,3].astype(float))<128)).sum()),'edge_alpha_delta_r3_minus_stock_p0_p50_p99_p100':np.percentile(diff[outer&actual],[0,50,99,100]).tolist(),'interior_alpha_delta_p99':float(np.percentile(np.abs(diff[d>3]),99))})
for r,rows in report['radius_prediction'].items():print('radius',r,'max mismatch',max(x['disagreeing_pixels'] for x in rows),'minIoU',min(x['IoU'] for x in rows),'deepestchange',max(x['max_alpha_change_deeper_than3'] for x in rows))
(H/'r4/coverage-prediction.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8',newline='\n')
print('profiles',report['profiles'])
