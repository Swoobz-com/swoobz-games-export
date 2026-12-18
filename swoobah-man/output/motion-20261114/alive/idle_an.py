import glob, json, numpy as np
from PIL import Image
S='C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad/frames/desktop_idle/'
fs=sorted(glob.glob(S+'0*.png')); times=json.load(open(S+'times.json'))
ims=[np.asarray(Image.open(f).convert('L'),dtype=np.int16) for f in fs]
H,W=ims[0].shape
def chg(a,b,box=None):
    d=np.abs(a-b)>6
    if box: x0,y0,x1,y1=box; d=d[y0:y1,x0:x1]
    return 100*d.mean()
print('frames',len(ims),'span ms',times[-1]-times[0],'mean gap ms',np.mean(np.diff(times)))
pairs=[chg(ims[i],ims[i+1]) for i in range(len(ims)-1)]
print('canvas changed % consecutive (mean/max):',round(np.mean(pairs),2),round(max(pairs),2))
print('frame0 vs frame29 %:',round(chg(ims[0],ims[-1]),2))
for nm in ('late_7s','late_14s'):
    im=np.asarray(Image.open(S+nm+'.png').convert('L'),dtype=np.int16); print('frame0 vs',nm,round(chg(ims[0],im),2))
# regions: header+board+hud ; map change heat to blocks
acc=np.zeros((H,W),dtype=np.float32)
for i in range(len(ims)-1): acc+=(np.abs(ims[i]-ims[i+1])>6)
heat=acc/(len(ims)-1)
bs=100
rows=[]
for y in range(0,H,bs):
    rows.append(' '.join('%2d'%int(100*heat[y:y+bs,x:x+bs].mean()) for x in range(0,W,bs)))
print('change-frequency % per 100px block (rows=y):'); print('\n'.join(rows))
# HUD/footer/header regions static?
print('header (0-40) changed %:',round(100*heat[0:40,:].mean(),2),' footer(820-900):',round(100*heat[820:900,:].mean(),2))
