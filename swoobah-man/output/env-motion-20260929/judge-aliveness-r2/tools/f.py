import os,sys,numpy as np
sys.path.insert(0,os.path.dirname(__file__))
from lab import *
T=os.environ['TEMP']+'/judge-alive-r2'
a=Lstar(load(T+'/desktop-full/f0720.png')); b=Lstar(load(T+'/desktop-full/f0001.png')); c=Lstar(load(T+'/desktop-full/f0719.png'))
print('wrap jump px>10L: %d ; normal step px>10L: %d'%((np.abs(b-a)>10).sum(),(np.abs(a-c)>10).sum()))
from scipy import ndimage as ndi
lab,n=ndi.label(np.abs(b-a)>10); print('blobs at wrap',n)
