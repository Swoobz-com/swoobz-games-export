import numpy as np
from PIL import Image
exec(open('rc_cmp.py').read().split('roi=(278')[0])
roi=(30,545,100,605); ims=[]
for f in (0,200,299):
    a=grab('../proof/desktop-5s.mp4',f,*roi); b=grab('../proof-r2/desktop-5s.mp4',f,*roi)
    print('orb f',f,'r1-vs-r2 px>12',int((np.abs(a.astype(int)-b.astype(int)).max(-1)>12).sum())); ims+=[a,b]
im=Image.fromarray(np.hstack([np.pad(x,((0,0),(0,3),(0,0))) for x in ims])); im.resize((im.width*4,im.height*4),Image.NEAREST).save('orb-r1-r2-f0-200-299-x4.png')
