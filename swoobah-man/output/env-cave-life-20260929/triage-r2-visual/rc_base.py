import numpy as np
from PIL import Image
exec(open('rc_cmp.py').read().split('roi=(278')[0])
roi=(278,638,340,696); ims=[]
for f in (150,163,176):
    b=grab('../../env-motion-20260929/video-r3/desktop-full.mp4',f,*roi); r=grab('../proof-r2/desktop-5s.mp4',f,*roi)
    ims += [b,r]
im=Image.fromarray(np.hstack([np.pad(x,((0,0),(0,3),(0,0))) for x in ims])); im.resize((im.width*4,im.height*4),Image.NEAREST).save('Rc-r3base-vs-r2-f150-163-176-x4.png')
