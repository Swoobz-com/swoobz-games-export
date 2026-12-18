import subprocess, numpy as np, os, shutil, sys
from PIL import Image
def try_params(tag, ref, params):
    tmp='_rp'
    if os.path.exists('output/blender/'+tmp): shutil.rmtree('output/blender/'+tmp)
    shutil.copytree('output/blender/'+tag, 'output/blender/'+tmp)
    subprocess.run([sys.executable,'tools/blender-post.py',tmp,'D']+params, check=True, capture_output=True)
    a=np.asarray(Image.open('output/fal/%sD/f000-k.png'%tmp)).astype(int)
    b=np.asarray(Image.open('output/fal/%s/f000-k.png'%ref)).astype(int)
    print('%-22s %-52s maxdiff %3d mean %.4f'%(tag,' '.join(params),np.abs(a-b).max(),np.abs(a-b).mean()))
T=['--lift','1.22','--gamma','0.88','--bloom','0.4']
W=['--lift','1.3','--gamma','0.85','--bloom','0.55']
for t in ('thief_idle_break','thief_hit72','thief_celebrate'): try_params(t,t+'D',T)
for t in ('warden_search','warden_lunge60','warden_caught','warden_withdraw'): try_params(t,t+'D',W)
for t in ('ghost_cyan_taunt','ghost_cyan_sprint','ghost_cyan_strike','ghost_cyan_spook'): try_params(t,t+'D',[])
