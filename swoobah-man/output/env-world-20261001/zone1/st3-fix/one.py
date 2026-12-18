import sys
from st3_lib import *
d=np.load('hole.npz'); mut=d['mutable']
t=sys.argv[1]
q=np.load(f'q_{t}.npz'); om=q['om']
o=full_post(q['out'],om,mut)
np.savez(f'qg_{t}.npz',out=o,om=om)
s,b=seam_stats(o.astype(float),om)
print(t,'seam dL %.2f dHue %.2f n=%d'%s,'| base',[('%.2f %.2f'%(x[0],x[1])) for x in b])
Image.fromarray(o[470:650,2020:2210]).resize((380,360),Image.LANCZOS).save(f'qg_{t}_thumb.png')
