import sys; sys.dont_write_bytecode=True
import numpy as np
EV='../ev'
# windows in crop coords (crop origin 20,520): top orb q2 (44,560)-(70,582) ; mid q1 (44,582)-(70,605); q3 (49,612)-(73,631)
W={'q2top':(18,34,56,68),'q1mid':(18,58,56,90),'q3low':(24,88,58,116)}
for t in ['current','livelier']:
    a=np.load(f'{EV}/{t}-fE.npy').astype(np.float32)
    for n,(x0,y0,x1,y1) in W.items():
        p=a[:,y0:y1,x0:x1]; g=p[...,0]*0.6+p[...,1]*0.4
        w=np.clip(g-120,0,None); yy,xx=np.mgrid[y0:y1,x0:x1]
        cx=(w*xx).sum((1,2))/w.sum((1,2)); cy=(w*yy).sum((1,2))/w.sum((1,2))
        cx-=cx.mean(); cy-=cy.mean()
        print(f'{t:8s} {n}: x pp {np.ptp(cx):.2f} (max@{cx.argmax()/60:.2f}s min@{cx.argmin()/60:.2f}s) y pp {np.ptp(cy):.2f}  x@0.5s:',' '.join(f'{v:+.1f}' for v in cx[::30]))
