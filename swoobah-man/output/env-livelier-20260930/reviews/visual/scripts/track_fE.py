import sys; sys.dont_write_bytecode=True
import numpy as np, os
from PIL import Image
EV='../ev'
def pc(a,b):
    A=np.fft.fft2(a-a.mean()); B=np.fft.fft2(b-b.mean()); R=A*np.conj(B); R/=np.abs(R)+1e-9
    r=np.real(np.fft.ifft2(R)); y,x=np.unravel_index(r.argmax(),r.shape); h,w=r.shape
    def sub(v,c,n):
        l=r[(y if c else (y-1)%h, (x-1)%w) if not c else ((y-1)%h,x)]; return 0
    dy=y if y<h/2 else y-h; dx=x if x<w/2 else x-w
    # parabolic subpixel on x
    l,m,rr=r[y,(x-1)%w],r[y,x],r[y,(x+1)%w]; dx+=0.5*(l-rr)/(l-2*m+rr+1e-9)
    l,m,rr=r[(y-1)%h,x],r[y,x],r[(y+1)%h,x]; dy+=0.5*(l-rr)/(l-2*m+rr+1e-9)
    return dx,dy
out={}
for t in ['current','livelier']:
    a=np.load(f'{EV}/{t}-fE.npy').astype(np.float32).mean(3)
    for name,(x0,y0,x1,y1) in {'topOrb':(12,28,60,72),'midOrb':(12,72,60,112),'lowOrbs':(0,112,70,150)}.items():
        tr=np.array([pc(a[i,y0:y1,x0:x1],a[0,y0:y1,x0:x1]) for i in range(600)])
        out[(t,name)]=tr
        dx=tr[:,0]; print(t,name,'x pp %.2f'%(dx.max()-dx.min()),'argmax t=%.2fs argmin t=%.2fs'%(dx.argmax()/60,dx.argmin()/60), 'y pp %.2f'%(tr[:,1].max()-tr[:,1].min()))
np.save(f'{EV}/fE-track.npy',np.array([out[k] for k in sorted(out)]))
# 1s-sampled x for livelier top & mid
for t in ['current','livelier']:
    print(t,'top x@0.5s:',' '.join('%.1f'%v for v in out[(t,'topOrb')][::30,0]))
    print(t,'mid x@0.5s:',' '.join('%.1f'%v for v in out[(t,'midOrb')][::30,0]))
