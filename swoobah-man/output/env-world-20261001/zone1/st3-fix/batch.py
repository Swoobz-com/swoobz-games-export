import sys
from st3_lib import *
d=np.load('hole.npz'); mut=d['mutable']
tags=sys.argv[1:]
ims=[]
for t in tags:
    q=np.load(f'q_{t}.npz'); om=q['om']
    o=full_post(q['out'],om,mut)
    np.savez(f'qg_{t}.npz',out=o,om=om)
    s,b=seam_stats(o.astype(float),om)
    print(t,'seam dL %.2f dHue %.2f n=%d'%s,'| base',[('%.2f %.2f'%(x[0],x[1])) for x in b])
    ims.append(Image.fromarray(o[470:650,2020:2210]).resize((380,360),Image.LANCZOS))
n=len(ims); cols=4; rows=(n+3)//4
W=Image.new('RGB',(380*cols,360*rows))
for i,im in enumerate(ims): W.paste(im,((i%cols)*380,(i//cols)*360))
W.save('sheet_batch.png')
