import os
from PIL import Image
T=os.environ['TEMP']+'/judge-alive-0929'
G=r"C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-motion-20260929/img/"
ts=[0,90,180,270,360,450,540,630]
ims=[Image.open(T+f'/inspect-pass-3x/f{t+1:04d}.png') for t in ts]
w,h=ims[0].size; s=0.5
out=Image.new('RGB',(int(w*s)*4+12,int(h*s)*2+4))
for k,im in enumerate(ims): out.paste(im.resize((int(w*s),int(h*s)),Image.LANCZOS),((k%4)*(int(w*s)+4),(k//4)*(int(h*s)+4)))
out.save(T+'/an/pass_grid.png')
ims=[Image.open(G+f'cast-k{k}-3x.png') for k in (110,190,300,620)]
print([i.size for i in ims])
w=max(i.size[0] for i in ims); h=sum(i.size[1] for i in ims)
out=Image.new('RGB',(w,h+12)); y=0
for i in ims: out.paste(i,(0,y)); y+=i.size[1]+4
out.save(T+'/an/cast3x.png'); print(out.size)
