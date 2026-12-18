import os; os.environ['PYTHONDONTWRITEBYTECODE']='1'
import numpy as np; from PIL import Image, ImageDraw
d=np.load('frames/desktop-5s.npy',mmap_mode='r'); r=np.load('frames/reduced-5s.npy',mmap_mode='r')
R={'fA':(396,40,476,92),'fB':(1284,34,1356,152),'fE':(24,528,150,674),'R-a':(1128,412,1165,447),'R-b':(986,282,1018,309),'R-c':(278,638,340,696)}
rows=[]
for k,(x0,y0,x1,y1) in R.items():
    c=np.asarray(d[:,y0:y1,x0:x1]).astype(np.int16); ref=np.asarray(r[0,y0:y1,x0:x1]).astype(np.int16)
    df=np.abs(c-ref).max(-1)
    s=[(df[i]>12).sum() for i in range(300)]
    # pair of most different frames
    a=int(np.argmin(s)); b=int(np.argmax(s))
    pair=np.abs(c[a]-c[b]).max(-1)
    print(k,'moved-px(>12 vs reduced) min/max',min(s),max(s),'frames',a,b,'pairdiff>12 px',(pair>12).sum())
    sc=6 if (x1-x0)<90 else 4
    im=[Image.fromarray(np.uint8(np.clip(c[i],0,255))) for i in (a,b)]
    hm=np.uint8(np.clip(pair*3,0,255)); im.append(Image.fromarray(np.stack([hm,hm,hm],-1)))
    im.append(Image.fromarray(np.uint8(ref)))
    W=(x1-x0)*sc;H=(y1-y0)*sc
    S=Image.new('RGB',(4*(W+4),H+14),(10,10,14));D=ImageDraw.Draw(S)
    for j,t in enumerate(im):
        S.paste(t.resize((W,H),Image.NEAREST),(j*(W+4),14))
    D.text((2,0),f'{k} f{a} | f{b} | |diff|x3 | reduced rest',fill=(230,230,230))
    S.save(f'ext-{k}.png')
