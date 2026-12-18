import os; os.environ['PYTHONDONTWRITEBYTECODE']='1'
import numpy as np, subprocess
from PIL import Image, ImageDraw
def frame(src,n,w,h):
    raw=subprocess.run(['ffmpeg','-v','error','-i',src,'-vf',f'select=eq(n\,{n}),scale=in_color_matrix=bt709:in_range=tv,format=rgb24','-frames:v','1','-f','rawvideo','-'],capture_output=True,check=True).stdout
    return np.frombuffer(raw,np.uint8).reshape(h,w,3)
d=frame('../video/desktop-full.mp4',150,1568,846); Image.fromarray(d).save('desktop-full-f150-decoded-1x.png')
p=np.array(Image.open('../frames/desktop-full/f0150.png').convert('RGB'))
e=np.abs(d.astype(int)-p.astype(int)).max(-1)
print('max err',e.max(),'px>60',(e>60).sum(),'px>30',(e>30).sum(),'mean',e.mean().round(2))
ys,xs=np.nonzero(e>60); print('err>60 bbox sample', list(zip(xs[:8],ys[:8])))
y,x=np.unravel_index(e.argmax(),e.shape); x0=max(0,x-30);y0=max(0,y-30)
t=np.hstack([p[y0:y0+60,x0:x0+60],d[y0:y0+60,x0:x0+60]])
Image.fromarray(t).resize((t.shape[1]*5,t.shape[0]*5),Image.NEAREST).save(f'codec-maxerr-png-vs-decoded-x5-at{x}_{y}.png')
Image.fromarray(t).save(f'codec-maxerr-png-vs-decoded-1x-at{x}_{y}.png')
fc=frame('../video/fixed-crop-full.mp4',150,390,428); Image.fromarray(fc).save('fixed-crop-full-f150-1x.png')
fr=frame('../video/fixed-crop-reduced.mp4',150,390,428)
Image.fromarray(np.hstack([fr,np.zeros((428,4,3),np.uint8),fc])).save('fixed-crop-reduced-vs-full-f150-1x.png')
