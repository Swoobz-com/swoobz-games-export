import os; os.environ['PYTHONDONTWRITEBYTECODE']='1'
import numpy as np; from PIL import Image, ImageDraw
d=np.load('frames/desktop-5s.npy',mmap_mode='r')
def sheet(roi,frames,scale,cols,name):
    x0,y0,x1,y1=roi; w=(x1-x0)*scale; h=(y1-y0)*scale
    rows=(len(frames)+cols-1)//cols
    S=Image.new('RGB',(cols*(w+4),rows*(h+14)),(10,10,14)); D=ImageDraw.Draw(S)
    for k,f in enumerate(frames):
        t=Image.fromarray(np.array(d[f,y0:y1,x0:x1])).resize((w,h),Image.NEAREST)
        cx=(k%cols)*(w+4); cy=(k//cols)*(h+14)
        S.paste(t,(cx,cy+12)); D.text((cx+2,cy),f'f{f} {f*1000//60}ms',fill=(230,230,230))
    S.save(name)
import sys
#sheet((1098,316,1156,380),list(range(84,250,6)),4,10,'E1-4x-100ms.png')
#sheet((1060,300,1200,440),list(range(144,246,6)),1,9,'E1-1x-100ms.png')
#sheet((26,530,148,672),[0,60,120,180,240,299],3,6,'fE-3x-1s.png')
#sheet((1300,34,1356,112),list(range(0,300,30)),4,10,'P1-4x-500ms.png')
sheet((30,545,100,605),[0,120,200,240,270,299],6,6,'fE-toporb-6x.png')
