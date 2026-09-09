import sys
from PIL import Image, ImageDraw, ImageFont
LANE=(22,20,30)
def bs(p):
    c=Image.new('RGBA',(864,865),(0,0,0,0)); c.alpha_composite(Image.open(p).convert('RGBA'))
    for f in ('parts/bottom-wave.png','parts/highlight.png'): c.alpha_composite(Image.open(f).convert('RGBA'))
    b=Image.new('RGBA',c.size,LANE+(255,)); b.alpha_composite(c); return b.convert('RGB').resize((45,45),Image.LANCZOS)
C=[a.split('=') for a in sys.argv[2:]]
try: F=ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf',14)
except Exception: F=ImageFont.load_default()
cell=45*8
s=Image.new('RGB',(len(C)*(cell+12)+12,cell+44),(18,18,22)); d=ImageDraw.Draw(s)
d.text((12,6),'back skin @45 board px, 8x',fill=(230,230,235),font=F)
for i,(n,p) in enumerate(C):
    x=12+i*(cell+12); s.paste(bs(p).resize((cell,cell),Image.NEAREST),(x,24)); d.text((x,24+cell+2),n,fill=(235,235,240),font=F)
s.save(sys.argv[1]); print(sys.argv[1], s.size)
