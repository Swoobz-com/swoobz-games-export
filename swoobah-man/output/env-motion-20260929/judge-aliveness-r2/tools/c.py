import os
from PIL import Image
T=os.environ['TEMP']+'/judge-alive-r2'
box=(960,460,1100,600)
ts=[0,60,120,180,240]
W=box[2]-box[0]
out=Image.new('RGB',((W*3+4)*5,W*3))
for k,t in enumerate(ts):
    out.paste(Image.open(T+f'/desktop-full/f{t+1:04d}.png').crop(box).resize((W*3,W*3),Image.NEAREST),(k*(W*3+4),0))
out.save(T+'/an/hot3x.png')
out=Image.new('RGB',((W+4)*5,W))
for k,t in enumerate(ts):
    out.paste(Image.open(T+f'/desktop-full/f{t+1:04d}.png').crop(box),(k*(W+4),0))
out=out.resize((out.size[0]*2,out.size[1]*2),Image.NEAREST); out.save(T+'/an/hot1x_nearest2.png')
ims=[Image.open(T+f'/pool-r1-vs-r2-1x/f{t+1:04d}.png') for t in (0,90,180,270)]
w,h=ims[0].size; o=Image.new('RGB',(w*2,(h+4)*4))
for k,im in enumerate(ims): o.paste(im.resize((w*2,h*2),Image.NEAREST).crop((0,0,w*2,h+4)) if False else im.resize((w*2,h*2),Image.NEAREST),(0,0)) if False else None
o=Image.new('RGB',(w*2,(h*2+4)*4))
for k,im in enumerate(ims): o.paste(im.resize((w*2,h*2),Image.NEAREST),(0,k*(h*2+4)))
o.save(T+'/an/r1r2.png')
