import sys
sys.argv=['x','ST1-wall.new.png']
exec(open('metrics_st1.py').read().split("res={'png'")[0])
S=A>0.004; K=A>=0.999
din=ndi.distance_transform_edt(K); dout=ndi.distance_transform_edt(~S)
Aband=K&(din<=4); Bband=(~S)&(dout<=4)&(dout>=1); Cband=(~S)&(dout>=9)&(dout<=12)
def pp(img,Ab,Bb):
    d,idx=ndi.distance_transform_edt(~Bb,return_indices=True)
    ys,xs=np.nonzero(Ab); qy=idx[0][ys,xs]; qx=idx[1][ys,xs]
    L=lab(img)[...,0]; h,s,v=hue(img)
    ok=(s[ys,xs]>0.12)&(s[qy,qx]>0.12)
    dH=hdist(h[ys,xs],h[qy,qx]); dL=np.abs(L[ys,xs]-L[qy,qx])
    return ys,xs,dH,dL,ok
ys,xs,dH,dL,ok=pp(COMP,Aband,Bband)
for nm,(a,b) in dict(wall=(0,137),ledge=(137,188),lane=(188,300)).items():
    sel=ok&(ys>=a)&(ys<b); print(nm,sel.sum(),'dH',dH[sel].mean().round(2),'dL',dL[(ys>=a)&(ys<b)].mean().round(2))
ys2,xs2,dH2,dL2,ok2=pp(PLATE,Bband,Cband)
for nm,(a,b) in dict(wall=(0,137),ledge=(137,188),lane=(188,300)).items():
    sel=ok2&(ys2>=a)&(ys2<b); print('ring',nm,sel.sum(),'dH',dH2[sel].mean().round(2),'dL',dL2[(ys2>=a)&(ys2<b)].mean().round(2))
# worst
o=np.argsort(-dH*ok)[:15]
for i in o: print((xs[i],ys[i]),dH[i].round(1),COMP[ys[i],xs[i]].round(0))
