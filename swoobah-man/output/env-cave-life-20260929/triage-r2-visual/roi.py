# triage r2: decode only small ROIs of proof-r2/desktop-5s.mp4 at chosen times (read-only input)
import os, subprocess, numpy as np
from PIL import Image, ImageDraw
SRC='../proof-r2/desktop-5s.mp4'
def grab(t,x0,y0,x1,y1):
    w,h=x1-x0,y1-y0
    raw=subprocess.run(['ffmpeg','-v','error','-ss',f'{t:.4f}','-i',SRC,'-frames:v','1','-vf',
        f'crop={w}:{h}:{x0}:{y0},scale=in_color_matrix=bt709:in_range=tv,format=rgb24','-f','rawvideo','-'],capture_output=True,check=True).stdout
    return np.frombuffer(raw,np.uint8).reshape(h,w,3)
def sheet(roi,times,sc,name):
    x0,y0,x1,y1=roi; W=(x1-x0)*sc; H=(y1-y0)*sc
    S=Image.new('RGB',(len(times)*(W+4),H+14),(10,10,14)); D=ImageDraw.Draw(S)
    for i,t in enumerate(times):
        S.paste(Image.fromarray(grab(t,*roi)).resize((W,H),Image.NEAREST),(i*(W+4),14)); D.text((i*(W+4)+2,0),f'{int(t*1000)}ms',fill=(230,230,230))
    S.save(name)
sheet((30,545,100,605),[0,2.0,3.333,4.0,4.5,4.983],5,'r2-fE-toporb-x5.png')
sheet((1300,34,1356,112),[i*0.25 for i in range(0,20,2)],4,'r2-P1-x4-500ms.png')
sheet((1300,34,1356,112),[2.0+i/60*4 for i in range(10)],4,'r2-P1-x4-67ms.png')
sheet((278,638,340,696),[2.7167,1.2,4.2],5,'r2-Rc-x5.png')
