import sys,glob,os,numpy as np
os.chdir(r'C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man')
sys.path.insert(0,'output/s37')
import importlib.util
sp=importlib.util.spec_from_file_location('m','output/s37/measure.py'); M=importlib.util.module_from_spec(sp); sp.loader.exec_module(M)
for tag in sys.argv[1:]:
    F=dict(tag=tag,box=128,fit=111,bbox=None)
    rgb,m,own=M.tile_of(F)
    px=M.AQ.measure(rgb,m,tag); t=M.thirds(rgb,m)
    print('%-18s L %.3f S %.3f H %5.1f dark %.3f rim %+.3f rimhex %s rimWCAG %.2f  b*t3 %5.1f b*b3 %5.1f  Lt3 %.3f Lb3 %.3f lightTB %+.3f  bodyWCAG %.2f  bbox %s'%(
        tag,px['L'],px['S'],px['H'],px['dark'],px['rim'],M.AQ.hexof(px['rim_rgb']),M.AQ.contrast(px['rim_rgb'],M.LANE),
        t.get('b*top3',float('nan')),t.get('b*bot3',float('nan')),t.get('Ltop3',float('nan')),t.get('Lbot3',float('nan')),
        px['lightTB'],M.AQ.contrast(px['mean_rgb'],M.LANE),list(own)))
