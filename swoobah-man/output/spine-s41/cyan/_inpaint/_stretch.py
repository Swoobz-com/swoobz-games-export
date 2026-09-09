import sys, numpy as np
from PIL import Image, ImageDraw, ImageFont
LANE=(22,20,30)
def bs(p,size=45):
    c=Image.new('RGBA',(864,865),(0,0,0,0)); c.alpha_composite(Image.open(p).convert('RGBA'))
    for f in ('parts/bottom-wave.png','parts/highlight.png'): c.alpha_composite(Image.open(f).convert('RGBA'))
    b=Image.new('RGBA',c.size,LANE+(255,)); b.alpha_composite(c); return b.convert('RGB').resize((size,size),Image.LANCZOS)
def stretch(im):
    a=np.asarray(im).astype(float); m=np.asarray(im).sum(-1)>40   # body only, not the lane
    lo,hi=np.percentile(a[m],2),np.percentile(a[m],98)
    return Image.fromarray(np.clip((a-lo)/max(hi-lo,1e-6)*255,0,255).astype(np.uint8))
C=[x.split('=') for x in sys.argv[2:]]
try: F=ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf',14)
except Exception: F=ImageFont.load_default()
cell=45*8
s=Image.new('RGB',(len(C)*(cell+12)+12,2*cell+70),(18,18,22)); d=ImageDraw.Draw(s)
d.text((12,6),'back skin @45 board px, 8x  ·  top: as it ships   bottom: 2-98% contrast stretched (dome exposed if present)',fill=(230,230,235),font=F)
for i,(n,p) in enumerate(C):
    im=bs(p); x=12+i*(cell+12)
    s.paste(im.resize((cell,cell),Image.NEAREST),(x,26))
    s.paste(stretch(im).resize((cell,cell),Image.NEAREST),(x,26+cell+22))
    d.text((x,26+cell+4),n,fill=(235,235,240),font=F)
    d.text((x,26+2*cell+24),n+' · stretched',fill=(180,180,190),font=F)
s.save(sys.argv[1]); print(sys.argv[1],s.size)
