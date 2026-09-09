import numpy as np
from PIL import Image
from scipy import ndimage
im = Image.open('parts/body.png').convert('RGBA'); W,H = im.size
al = np.asarray(im)[...,3]
yy, xx = np.mgrid[0:H, 0:W]
face = (np.abs((xx-432)/315.0)**3 + np.abs((yy-200)/182.0)**3) <= 1.0
mouth = (((xx-436)/70.0)**2 + ((yy-382)/74.0)**2) <= 1.0
mm = (face | mouth) & ndimage.binary_erosion(al>128, iterations=38)
mm = ndimage.binary_fill_holes(mm)
Image.fromarray((mm*255).astype(np.uint8)).save('_inpaint/mask.png')
bg = Image.new('RGBA',(W,H),(128,128,128,255)); bg.alpha_composite(im)
bg.convert('RGB').save('_inpaint/input.png')
print('mask px', int(mm.sum()))
