import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
im = Image.open('parts/body.png').convert('RGBA'); W,H = im.size
a = np.asarray(im)[...,3]
m = Image.new('L',(W,H),0); d = ImageDraw.Draw(m)
for cx,cy,rx,ry in [(302,200,165,145),(562,200,165,145),(436,382,68,72)]:
    d.ellipse([cx-rx,cy-ry,cx+rx,cy+ry],fill=255)
mm = (np.asarray(m)>127) & ndimage.binary_erosion(a>128, iterations=38)
Image.fromarray((mm*255).astype(np.uint8)).save('_inpaint/mask.png')
print('mask px', int(mm.sum()))
