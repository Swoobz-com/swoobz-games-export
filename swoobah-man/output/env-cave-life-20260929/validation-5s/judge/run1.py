import os; os.environ['PYTHONDONTWRITEBYTECODE']='1'
exec(open('roi.py').read())
import numpy as np
R={'Ra':(1128,412,1166,448),'E1':(1098,316,1156,380)}
for k,r in R.items():
    a=clip('desktop-full',*r); np.save(f'roi-{k}-full.npy',a)
    b=clip('desktop-reduced',*r); np.save(f'roi-{k}-red.npy',b)
    base=clip(None,*r,src='../../../env-motion-20260929/video-r3/desktop-full.mp4')[:300]; np.save(f'roi-{k}-r3.npy',base)
    print(k,a.shape,b.shape,base.shape)
