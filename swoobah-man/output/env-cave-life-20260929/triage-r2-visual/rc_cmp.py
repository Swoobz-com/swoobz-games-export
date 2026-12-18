import os, subprocess, numpy as np
from PIL import Image
def grab(src,f,x0,y0,x1,y1):
    w,h=x1-x0,y1-y0
    raw=subprocess.run(['ffmpeg','-v','error','-i',src,'-vf',f'select=eq(n\,{f}),crop={w}:{h}:{x0}:{y0},scale=in_color_matrix=bt709:in_range=tv,format=rgb24','-frames:v','1','-f','rawvideo','-'],capture_output=True,check=True).stdout
    return np.frombuffer(raw,np.uint8).reshape(h,w,3)
roi=(278,638,340,696); out=[]
for f in (163,72):
    a=grab('../proof/desktop-5s.mp4',f,*roi); b=grab('../proof-r2/desktop-5s.mp4',f,*roi)
    print('frame',f,'r1-vs-r2 px>12:',int((np.abs(a.astype(int)-b.astype(int)).max(-1)>12).sum()))
    out += [a,b]
im=Image.fromarray(np.hstack([np.pad(x,((0,0),(0,3),(0,0))) for x in out])); im.resize((im.width*5,im.height*5),Image.NEAREST).save('Rc-f163-f72-r1-r2-x5.png')
roi=(1098,316,1156,380)
