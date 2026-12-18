import os; os.environ['PYTHONDONTWRITEBYTECODE']='1'
exec(open('roi.py').read())
import numpy as np
L=lambda k,v: np.load(f'roi-{k}-{v}.npy')
fr=list(range(0,300,15))
p=L('fBP1','full'); sheet(p,fr,1,'P1-fB-1x-250ms.png',label='P1+fB desktop-full 1:1 every 250 ms (decoded)')
sheet(p,list(range(0,300,30)),4,'P1-fB-x4-500ms.png',label='P1+fB desktop-full x4 nearest every 500 ms')
red=L('fBP1','red').astype(int); d=np.clip(np.abs(p.astype(int)-red).max(-1)*4,0,255).astype(np.uint8)
dd=np.stack([d]*3,-1); sheet(dd,list(range(0,300,30)),3,'P1-fB-diff-vs-reduced-x3-500ms.png',label='|full-reduced|x4, x3: where the new layers are (wisps above, fB below)')
e=L('fE','full'); sheet(e,list(range(0,300,30)),3,'fE-x3-500ms.png',label='fE desktop-full x3 every 500 ms')
a=L('fA','full'); sheet(a,list(range(0,300,30)),4,'fA-x4-500ms.png',label='fA desktop-full x4 every 500 ms')
