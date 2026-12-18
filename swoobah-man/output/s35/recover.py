import subprocess, numpy as np, os, shutil, sys
from PIL import Image
def try_params(tag, ref, params):
    tmp='_rp'
    if os.path.exists('output/blender/'+tmp): shutil.rmtree('output/blender/'+tmp)
    shutil.copytree('output/blender/'+tag, 'output/blender/'+tmp)
    subprocess.run([sys.executable,'tools/blender-post.py',tmp,'D']+params, check=True, capture_output=True)
    a=np.asarray(Image.open('output/fal/%sD/f000-k.png'%tmp)).astype(int)
    b=np.asarray(Image.open('output/fal/%s/f000-k.png'%ref)).astype(int)
    print(params,'maxdiff',np.abs(a-b).max(),'mean',round(np.abs(a-b).mean(),4))
for p in (['--lift','1.3','--gamma','0.85','--bloom','0.55'],
          ['--lift','1.22','--gamma','0.88','--bloom','0.4'],
          ['--lift','1.3','--gamma','0.85','--bloom','0.62']):
    try_params('thiefglb_s35','thiefglb_s35D',p)
for p in (['--lift','1.3','--gamma','0.85','--bloom','0.55'],):
    try_params('wardenglb_s35','wardenglb_s35D',p)
for p in ([],):
    try_params('ghost','ghostD',p)
