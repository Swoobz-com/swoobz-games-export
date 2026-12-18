import os
from PIL import Image
T=os.environ['TEMP']+'/judge-alive-r2'
box=(500,630,700,700)
a=Image.open(T+'/desktop-reduced/f0001.png').crop(box); b=Image.open(T+'/desktop-full/f0121.png').crop(box); c=Image.open(T+'/desktop-full/f0241.png').crop(box)
w,h=a.size; o=Image.new('RGB',(w*3,(h*3+4)*3))
for k,im in enumerate((a,b,c)): o.paste(im.resize((w*3,h*3),Image.NEAREST),(0,k*(h*3+4)))
o.save(T+'/an/edge3x.png')
