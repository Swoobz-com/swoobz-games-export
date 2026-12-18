import sys
from common import *
from PIL import ImageDraw
def zoom(img,box,k,out,mask=None,grid=10):
    x0,y0,x1,y1=box
    c=Image.fromarray(np.clip(img[y0:y1,x0:x1],0,255).astype(np.uint8)).resize(((x1-x0)*k,(y1-y0)*k),Image.LANCZOS)
    a=np.asarray(c).copy()
    if mask is not None:
        mm=np.kron(mask[y0:y1,x0:x1],np.ones((k,k),bool)); a[mm&~ndi.binary_erosion(mm)]=(255,255,0)
    c=Image.fromarray(a); d=ImageDraw.Draw(c)
    for x in range((x0//grid+1)*grid,x1,grid):
        d.line([((x-x0)*k,0),((x-x0)*k,6)],fill=(0,255,255)); d.text(((x-x0)*k+1,6),str(x),fill=(255,255,0))
    for y in range((y0//grid+1)*grid,y1,grid):
        d.line([(0,(y-y0)*k),(6,(y-y0)*k)],fill=(0,255,255)); d.text((8,(y-y0)*k-5),str(y),fill=(255,255,0))
    c.save(out)
if __name__=='__main__':
    mask=np.load('mask_full3.npy'); full=np.zeros(PLATE.shape[:2],bool); full[Y0:Y1,X0:X1]=mask
    zoom(PLATE,(900,125,1020,205),8,'plan_B.png',full)
    zoom(PLATE,(900,185,1020,262),8,'plan_C.png',full)
