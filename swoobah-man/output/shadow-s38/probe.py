import os,json,numpy as np
from PIL import Image
from scipy import ndimage
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CAP=os.path.join(R,'output','cohesion-s37i')
META=json.load(open(os.path.join(CAP,'_meta.json')))
J=json.load(open(os.path.join(CAP,'qc','cohesion-qc.json')))
J=J if isinstance(J,list) else J['subjects']

def hslL(rgb):
    return (rgb.max(-1)+rgb.min(-1))/2.0

def native(f):
    m=META['meta'][f]; z=int(m['zoom'])
    im=np.asarray(Image.open(os.path.join(CAP,f+'.png')).convert('RGB'),float)/255
    return im[::z,::z],m['rect']

def tiles(png,box=128,cols=6):
    a=np.asarray(Image.open(png).convert('RGBA'),float)[...,3]/255
    rows=a.shape[0]//box
    return [a[r*box:(r+1)*box,c*box:(c+1)*box] for r in range(rows) for c in range(cols)]

def rs(a,side):
    return np.asarray(Image.fromarray((a*255).astype(np.uint8)).resize((side,side),Image.BILINEAR),float)/255

print('%-20s %6s %6s %6s %6s %6s %6s'%('subject','bandL','ringL','drop','ctlL','shadow?','bandRows'))
for r in J:
    if not r.get('fit_sheet'): continue
    rgb,rect=native(r['file']); L=hslL(rgb)
    A=rs(tiles(os.path.join(R,r['fit_sheet']))[r['fit_frame']],r['fit_side'])
    body=ndimage.binary_erosion(A>0.75,np.ones((3,3)))
    side=r['fit_side']; cx,cy=r['fit_centre']; oy,ox=cy-side//2,cx-side//2
    m=np.zeros(rgb.shape[:2],bool)
    ys0,xs0=max(0,oy),max(0,ox); ys1,xs1=min(rgb.shape[0],oy+side),min(rgb.shape[1],ox+side)
    m[ys0:ys1,xs0:xs1]=body[ys0-oy:ys1-oy,xs0-ox:xs1-ox]
    ys,xs=np.nonzero(m); base=ys.max(); x0,x1=xs.min(),xs.max(); w=x1-x0+1
    rows=slice(base+1,min(rgb.shape[0],base+9))
    band=L[rows,x0:x1+1]
    # control: same rows, shifted a full body width to the right (or left if off-crop)
    sx0=x1+6; sx1=sx0+w
    if sx1>rgb.shape[1]: sx1=x0-6; sx0=sx1-w
    ctl=L[rows,max(0,sx0):max(0,sx1)]
    prof=[round(float(L[y,x0:x1+1].mean()),3) for y in range(base+1,min(rgb.shape[0],base+13))]
    print('%-20s %6.3f %6.3f %6.3f %6.3f %6.3f  %s'%(r['tag'],band.mean(),r['ring']['L50'] if False else r['ground']['ring_L'],
          r['ground']['drop'],ctl.mean(),ctl.mean()-band.mean(),prof))
