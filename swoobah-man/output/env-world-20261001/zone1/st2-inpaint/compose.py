import numpy as np, json
from PIL import Image
from scipy import ndimage as ndi
P='C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/'
MAN=json.load(open(P+'assets/env-world/zone1/manifest.json'))
PLATE=np.asarray(Image.open(P+'characterpacman/board-plate-XL.png').convert('RGB')).astype(np.float64)
PX,PY,PW,PH=2273,72,164,201   # manifest position of ST2-wall
def fb_layers():
    out=[]
    for L in MAN['layers']:
        if L['id'].startswith('FB-'):
            im=np.asarray(Image.open(P+'assets/env-world/zone1/'+L['file'])).astype(np.float64)
            out.append((L['id'],L['x'],L['y'],im))
    return out
def paste(canvas,im,x,y,dx=0.0,dy=0.0):
    """alpha-over with bilinear sub-pixel shift"""
    h,w=im.shape[:2]
    if dx or dy:
        im=ndi.shift(im,(dy,dx,0),order=1,mode='constant',cval=0.0)
    xi,yi=int(x),int(y)
    y0=max(yi,0);x0=max(xi,0);y1=min(yi+h,canvas.shape[0]);x1=min(xi+w,canvas.shape[1])
    s=im[y0-yi:y1-yi,x0-xi:x1-xi]
    a=(s[...,3:4]/255.0)
    canvas[y0:y1,x0:x1]=s[...,:3]*a+canvas[y0:y1,x0:x1]*(1-a)
def apply_patch(plate,patch_rgba,x=PX,y=PY):
    out=plate.copy(); h,w=patch_rgba.shape[:2]
    a=patch_rgba[...,3:4]/255.0
    out[y:y+h,x:x+w]=patch_rgba[...,:3]*a+out[y:y+h,x:x+w]*(1-a)
    return out
def composite(plate,patch_rgba,dx=0.0,dy=0.0,with_fb=True):
    c=apply_patch(plate,patch_rgba) if patch_rgba is not None else plate.copy()
    if with_fb:
        for id_,x,y,im in fb_layers():
            paste(c,im,x,y,dx,dy)
    return c
def crop(c,box=(2230,50,2470,290)):
    x0,y0,x1,y1=box; return c[y0:y1,x0:x1]
def up(a,k,filt=Image.BICUBIC):
    im=Image.fromarray(np.clip(a,0,255).astype(np.uint8)); return im.resize((int(im.width*k),int(im.height*k)),filt)

def make_patch(F,sub,X0=2230,Y0=40,thr=3,feather=1.5,grow=3):
    import build_st2 as B
    diff=np.abs(F-sub).max(-1)
    chg=ndi.binary_fill_holes(ndi.binary_closing(diff>thr,structure=B.disk(3)))
    core=ndi.binary_dilation(chg,iterations=grow)
    al=ndi.gaussian_filter(core.astype(float),feather); al[core]=1.0
    rgba=np.zeros((PH,PW,4)); oy,ox=PY-Y0,PX-X0
    rgba[...,:3]=F[oy:oy+PH,ox:ox+PW]; rgba[...,3]=al[oy:oy+PH,ox:ox+PW]*255
    return rgba
