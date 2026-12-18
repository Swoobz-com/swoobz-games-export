import sys, os, subprocess, importlib.util, numpy as np
from PIL import Image
from skimage import color as skcolor
SM=r'C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man'; os.chdir(SM)
BL=r'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe'
sp=importlib.util.spec_from_file_location('probe','output/s35/probe.py'); pr=importlib.util.module_from_spec(sp); sp.loader.exec_module(pr)
cfg=sys.argv[1]
env=dict(os.environ); env['SWOOBAH_S35_E']=cfg
means={}
HEM={'cyan':'#76f9e3','violet':'#eabbfb','pink':'#fdb9d5','white':'#fcf1cf'}
for c in ('cyan','violet','pink','white'):
    tag='_e'+c
    subprocess.run([BL,'-b','output/blender/cast.blend','--python','tools/blender-cast.py','--','rewalk','ghost_'+c,'D','--frames','1','--tag',tag],env=env,capture_output=True,check=True)
    subprocess.run([sys.executable,'tools/blender-post.py',tag,'D','--lift','1.00','--gamma','0.94','--bloom','0.62','--radius','7'],check=True,capture_output=True)
    pr.report(tag+'D',(18,36,494,497),256,c,HEM[c])
    t=pr.tile('output/fal/%sD/f000-k.png'%tag,(18,36,494,497),256)
    im=Image.fromarray(t,'RGBA').resize((40,40),Image.LANCZOS)
    a=np.asarray(im).astype(np.float32)/255; rgb,m=a[...,:3],a[...,3]>0.78
    L=(rgb.max(-1)+rgb.min(-1))/2; body=m&(L>0.10)&(L<0.92); means[c]=rgb[body].mean(0)
cols=list(means)
worst=1e9
for i,a in enumerate(cols):
    for b in cols[i+1:]:
        de=float(skcolor.deltaE_ciede2000(skcolor.rgb2lab(means[a].reshape(1,1,3)),skcolor.rgb2lab(means[b].reshape(1,1,3)))[0,0])
        worst=min(worst,de); print('   %-7s %-7s dE00 %.2f'%(a,b,de))
print('WORST %.2f  cfg=%s'%(worst,cfg))
