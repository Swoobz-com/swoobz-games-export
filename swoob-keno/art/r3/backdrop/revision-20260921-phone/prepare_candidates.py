"""Reproduce the saved rejected candidates from untouched model outputs. No generation call."""
from pathlib import Path
from PIL import Image
import numpy as np
O=Path(__file__).resolve().parent
for n,gamma in [(1,1.65),(2,1.0)]:
    im=Image.open(O/f'proof{n}-native.png').convert('RGB')
    w,h=im.size;cw=round(h*412/915);left=(w-cw)//2
    im=im.crop((left,0,left+cw,h))
    im.save(O/f'proof{n}-cropped.png')
    a=np.array(im,dtype=float)/255
    Image.fromarray(np.round(a**gamma*255).astype('uint8')).save(O/f'proof{n}-graded.png')
# Deliberately do not publish/overwrite phone-d14.png: this is a rejected candidate.
