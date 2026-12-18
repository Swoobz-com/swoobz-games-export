import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from skimage import color
PL='C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/characterpacman/board-plate-XL.png'
PLATE=np.asarray(Image.open(PL).convert('RGB')).astype(np.float64)
X0,Y0,X1,Y1=840,40,1060,290       # work window
def lab(rgb): return color.rgb2lab(np.clip(rgb,0,255)/255.0)
def hue(rgb):
    h=color.rgb2hsv(np.clip(rgb,0,255)/255.0); return h[...,0]*360.0,h[...,1],h[...,2]
def hdist(a,b): d=np.abs(a-b)%360; return np.minimum(d,360-d)
def disk(r):
    y,x=np.ogrid[-r:r+1,-r:r+1]; return x*x+y*y<=r*r
def up(a,k,filt=Image.NEAREST):
    im=Image.fromarray(np.clip(a+0.5,0,255).astype(np.uint8)); return im.resize((int(im.width*k),int(im.height*k)),filt)
