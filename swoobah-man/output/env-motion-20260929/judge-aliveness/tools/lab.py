import numpy as np
from PIL import Image
def load(p): return np.asarray(Image.open(p).convert('RGB'),dtype=np.float32)/255.
def Lstar(rgb):
    c=np.where(rgb<=0.04045,rgb/12.92,((rgb+0.055)/1.055)**2.4)
    Y=0.2126*c[...,0]+0.7152*c[...,1]+0.0722*c[...,2]
    return np.where(Y>0.008856,116*np.cbrt(Y)-16,903.3*Y)
