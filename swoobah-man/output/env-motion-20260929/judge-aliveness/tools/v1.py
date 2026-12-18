import os,numpy as np
from PIL import Image
T=os.environ['TEMP']+'/judge-alive-0929'
mp=np.load(T+'/an/mp.npy'); pool=np.load(T+'/an/pool.npy')
# amplified 1s and 3s diff maps, full desktop, gray=0, x10
for lagf,lab in ((12,'1s'),(36,'3s')):
    d=mp[36+lagf]-mp[36]
    img=np.clip(128+d*12,0,255).astype(np.uint8)
    Image.fromarray(img).save(T+f'/an/diff_{lab}.png')
# temporal std map x40
s=mp.std(0); Image.fromarray(np.clip(s*40,0,255).astype(np.uint8)).save(T+'/an/std.png')
