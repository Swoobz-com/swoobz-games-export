# judge: decode ONLY small ROIs (all 300 frames) from delivered MP4s, read-only
import os, subprocess, numpy as np
from PIL import Image, ImageDraw
V='../video/'
def clip(name,x0,y0,x1,y1,src=None):
    w,h=x1-x0,y1-y0; src=src or V+name+'.mp4'
    raw=subprocess.run(['ffmpeg','-v','error','-i',src,'-vf',f'crop={w}:{h}:{x0}:{y0},scale=in_color_matrix=bt709:in_range=tv,format=rgb24','-f','rawvideo','-'],capture_output=True,check=True).stdout
    return np.frombuffer(raw,np.uint8).reshape(-1,h,w,3)
def sheet(arr,frames,sc,name,cols=None,label=''):
    n=len(frames); cols=cols or n; h,w=arr.shape[1:3]; W,H=w*sc,h*sc; rows=(n+cols-1)//cols
    S=Image.new('RGB',(cols*(W+4),rows*(H+14)+12),(10,10,14)); D=ImageDraw.Draw(S); D.text((2,0),label,fill=(255,220,120))
    for k,f in enumerate(frames):
        cx=(k%cols)*(W+4); cy=12+(k//cols)*(H+14)
        S.paste(Image.fromarray(np.array(arr[f])).resize((W,H),Image.NEAREST),(cx,cy+12)); D.text((cx+2,cy),f'f{f} {round(f*1000/60)}ms',fill=(230,230,230))
    S.save(name)
