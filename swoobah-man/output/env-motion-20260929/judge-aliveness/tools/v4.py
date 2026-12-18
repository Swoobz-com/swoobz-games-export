import os
from PIL import Image
T=os.environ['TEMP']+'/judge-alive-0929'
ts=[60,180,300,420,540,660]
out=Image.new('RGB',(6*392,560))
for k,t in enumerate(ts):
    im=Image.open(T+f'/phone-full/f{t+1:04d}.png').crop((0,300,1170,1980)).resize((390,560),Image.LANCZOS)
    out.paste(im,(k*392,0))
out.save(T+'/an/phone_seq.png')
# desktop crossing crops 1:1 at several times
box=(820,90,1340,400)
ts=[30,110,190,300,450,620]
W=box[2]-box[0];H=box[3]-box[1]
out=Image.new('RGB',(W*3+8,H*2+4))
for k,t in enumerate(ts): out.paste(Image.open(T+f'/desktop-full/f{t+1:04d}.png').crop(box),((k%3)*(W+4),(k//3)*(H+4)))
out.save(T+'/an/desk_cross.png')
