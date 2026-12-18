import numpy as np
from PIL import Image
W='C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/'
plate=np.array(Image.open(W+'characterpacman/board-plate-XL.png').convert('RGB')).astype(float)
U=np.array(Image.open(W+'assets/env-world/zone2/clean/S01-under.png')).astype(float)
S=np.array(Image.open(W+'assets/env-world/zone2/layers/S01.png')).astype(float)
b=plate.copy(); h,w=U.shape[:2]; a=U[...,3:4]/255; b[289:289+h,1700:1700+w]=U[...,:3]*a+b[289:289+h,1700:1700+w]*(1-a)
c0=plate[262:342,1680:1760]; c1=b[262:342,1680:1760]
Image.fromarray(np.concatenate([np.kron(c0,np.ones((6,6,1))),np.kron(c1,np.ones((6,6,1)))],1).astype(np.uint8)).save('glance_plate_vs_under_6x.png')
