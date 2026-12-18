"""Own pose render (same warp as the verifier's posed_at): composite at a pose, 8x, plus the L*-stretched version, to inspect arcs. Diagnostic."""
import numpy as np, cv2, json, sys
from PIL import Image
from skimage.color import rgb2lab
W='C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/'
rep=json.load(open('cut_s01_r2_report.json'))['layer']; SX,SY=rep['x'],rep['y']; PIV=(1717.2,302.3)
plate=np.array(Image.open(W+'characterpacman/board-plate-XL.png').convert('RGB')).astype(np.float64)
S=np.array(Image.open(W+'assets/env-world/zone2/layers/S01.png')).astype(np.float64); U=np.array(Image.open(W+'assets/env-world/zone2/clean/S01-under.png')).astype(np.float64)
base=plate.copy(); a=U[...,3:4]/255.; h,w=U.shape[:2]; base[SY:SY+h,SX:SX+w]=U[...,:3]*a+base[SY:SY+h,SX:SX+w]*(1-a)
pm=S.copy(); pm[...,:3]*=pm[...,3:4]/255.; pm=pm.astype(np.float32)
x0,y0,x1,y1=1676,266,1760,340
def pose(dy,rt):
    img=base[y0:y1,x0:x1]
    M=cv2.getRotationMatrix2D((PIV[0]-SX,PIV[1]-SY),-rt,1.0); M[0,2]+=SX-x0; M[1,2]+=SY-y0+dy
    lay=cv2.warpAffine(pm,M,(x1-x0,y1-y0),flags=cv2.INTER_LINEAR).astype(np.float64)
    return lay[...,:3]+img*(1-lay[...,3:4]/255.)
rows=[]
for dy,rt in ((0,0),(-4,6),(-7.44,-6),(5.67,6)):
    c=pose(dy,rt); L=rgb2lab(c/255.)[...,0]
    big=np.kron(c,np.ones((6,6,1))).clip(0,255).astype(np.uint8)
    st=np.kron(((L-52)*6+128).clip(0,255),np.ones((6,6))).astype(np.uint8); st=np.stack([st]*3,-1)
    rows.append(np.concatenate([big,st],1))
Image.fromarray(np.concatenate(rows[:2],0)).save('posezoom_a_rest_m4.png'); Image.fromarray(np.concatenate(rows[2:],0)).save('posezoom_b_m744_p567.png')
