# verotty: engine opaqueBox (alpha>60) vs the stone body box; drawStoneRing sizes the contact ring from opaqueBox (envworld.js:540-545, 1092-1094)
import numpy as np, json
from PIL import Image
W='C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/assets/env-world/'
OUT='C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/zone2/verify-verotty/'
R={}
for k,f in (('S01','zone2/layers/S01.png'),('S15','zone1/layers/S15.png')):
    S=np.array(Image.open(W+f)).astype(int); a=S[...,3]
    ys,xs=np.nonzero(a>60); ob=[int(xs.min()),int(ys.min()),int(xs.max()+1),int(ys.max()+1)]
    body=(a==255)&~((S[...,0]>150)&(S[...,1]<120)); by,bx=np.nonzero(body)
    bb=[int(bx.min()),int(by.min()),int(bx.max()+1),int(by.max()+1)]
    bw=ob[2]-ob[0]; bwb=bb[2]-bb[0]
    R[k]={'opaqueBox_a>60':ob,'ob_width':bw,'body_box':bb,'body_width':bwb,'ring_rx_px(ob*0.58)':round(bw*0.58,1),'ring_width_over_body_width':round(2*bw*0.58/bwb,2)}
json.dump(R,open(OUT+'v_ringbox_numbers.json','w'),indent=1); print(json.dumps(R))
