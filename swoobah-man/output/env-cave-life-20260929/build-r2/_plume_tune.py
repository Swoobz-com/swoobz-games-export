import sys, importlib.util
sys.dont_write_bytecode = True
from pathlib import Path
W = Path(__file__).resolve().parents[1]
sys.argv = ['x']
s = importlib.util.spec_from_file_location('c2', W / 'build-cave-life-r2.py'); c2 = importlib.util.module_from_spec(s); sys.modules['cave2'] = c2; s.loader.exec_module(c2)
c2.install()
import numpy as np
from PIL import Image
C = c2.C
I = C.still('desktop').astype(float) / 255; lab = C.lab_of(I); M = C.masks('desktop')
A = C.build_plume_site(I, lab, M)
reg = A.pm > 0.3
print('source bake alpha mean in plume core', round(float(A.al[reg].mean()), 3), 'p90', round(float(np.quantile(A.al[reg], .9)), 3))
X0, Y0, X1, Y1 = A.roi
for a0, sk in ((0.70, (0.18, 0.11)),):
    c2.PL2.update(a0=a0, sig_k=sk)
    al = np.mean([c2.plume_alpha2(A, t)[0][reg].mean() for t in np.arange(0, 3000, 300)])
    print(a0, sk, 'mean alpha', round(float(al), 3))
    w, _ = c2.render_plume_site2(A, 1200.0, I[Y0:Y1, X0:X1])
    Image.fromarray((np.clip(w, 0, 1) * 255 + .5).astype(np.uint8)).resize(((X1 - X0) * 4, (Y1 - Y0) * 4), Image.NEAREST).save(W / 'build-r2' / ('_plume-a%.2f.png' % a0))
