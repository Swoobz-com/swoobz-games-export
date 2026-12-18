import sys, json, numpy as np, cv2
from PIL import Image
cells=json.load(open('cells.json'))
def wood(img):
    a=img.astype(int); R,G,B=a[...,0],a[...,1],a[...,2]
    return ((R>G+25)&(R>B+45)&(R>90)).astype(np.uint8)
def blob(mask, x0,y0,x1,y1):
    sub=mask[y0:y1,x0:x1]; n,lab,st,cen=cv2.connectedComponentsWithStats(sub,8)
    if n<2: return None
    i=1+np.argmax(st[1:,cv2.CC_STAT_AREA]); x,y,w,h,a=st[i]
    return (int(x0+x), int(y0+y), int(w), int(h), int(a))
base=np.array(Image.open('f_nonum.png').convert('RGB')); gen=np.array(Image.open(sys.argv[1]).convert('RGB'))
mb,mg=wood(base),wood(gen)
k=np.ones((3,3),np.uint8); mb=cv2.morphologyEx(mb,cv2.MORPH_CLOSE,k); mg=cv2.morphologyEx(mg,cv2.MORPH_CLOSE,k)
out={}
for n in range(1,41):
    x,y,w,h,v=cells[str(n)]; x0,y0,x1,y1=int(x)-18,int(y)-10,int(x+w)+18,int(y+h)+14
    bb,bg=blob(mb,x0,y0,x1,y1),blob(mg,x0,y0,x1,y1)
    if not bb or not bg: out[n]=None; continue
    cxb,cxg=bb[0]+bb[2]/2,bg[0]+bg[2]/2
    out[n]=dict(dx=round(cxg-cxb,1), dtop=int(bg[1]-bb[1]), dbot=int((bg[1]+bg[3])-(bb[1]+bb[3])), wr=round(bg[2]/bb[2],3), hr=round(bg[3]/bb[3],3), base=bb[:4], gen=bg[:4])
json.dump(out,open(sys.argv[2],'w'),indent=1)
for n in range(1,41): print(n, out[n] and {k:out[n][k] for k in ('dx','dtop','dbot','wr','hr')})
