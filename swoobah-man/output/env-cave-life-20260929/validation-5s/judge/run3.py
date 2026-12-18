import os; os.environ['PYTHONDONTWRITEBYTECODE']='1'
exec(open('roi.py').read())
import numpy as np, subprocess
from PIL import Image, ImageDraw
# rocks: full vs r3 baseline, same frames
for k in ('Rc','Ra'):
    f=np.load(f'roi-{k}-full.npy'); b=np.load(f'roi-{k}-r3.npy')
    fr=[0,60,100,163,220,280]
    rows=[np.hstack([np.pad(x[i],((0,2),(0,2),(0,0))) for i in fr]) for x in (b,f)]
    im=Image.fromarray(np.vstack(rows)); im.resize((im.width*4,im.height*4),Image.NEAREST).save(f'{k}-r3base-top-vs-full-bottom-x4.png')
# E1 phone CSS: crop phone px then area-downscale by 3
w,h=330,240; x0,y0=690,1320
raw=subprocess.run(['ffmpeg','-v','error','-i','../video/phone-full.mp4','-vf',f'crop={w}:{h}:{x0}:{y0},scale=in_color_matrix=bt709:in_range=tv:w={w//3}:h={h//3}:flags=area,format=rgb24','-f','rawvideo','-'],capture_output=True,check=True).stdout
p=np.frombuffer(raw,np.uint8).reshape(-1,h//3,w//3,3); np.save('roi-E1-phonecss.npy',p)
sheet(p,list(range(84,270,9)),3,'E1-phoneCSS-x3-150ms.png',cols=11,label='E1 phone-full at CSS px (area /3), shown x3 nearest, every 150 ms')
sheet(p,[120,150,165,180,195,210,225],1,'E1-phoneCSS-1x.png',label='E1 phone CSS 1:1')
e=np.load('roi-E1-full.npy'); sheet(e,list(range(84,270,9)),3,'E1-desktop-x3-150ms.png',cols=11,label='E1 desktop-full x3 every 150 ms')
