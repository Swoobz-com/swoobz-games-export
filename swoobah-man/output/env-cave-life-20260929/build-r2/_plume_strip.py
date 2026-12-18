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
X0, Y0, X1, Y1 = A.roi
ims = []
for t in range(0, 1600, 200):
    w, _ = c2.render_plume_site2(A, float(t), I[Y0:Y1, X0:X1])
    ims.append(Image.fromarray((np.clip(w, 0, 1) * 255 + .5).astype(np.uint8)).resize(((X1 - X0) * 4, (Y1 - Y0) * 4), Image.NEAREST))
st = Image.new('RGB', (len(ims) * (ims[0].width + 6), ims[0].height))
for i, im in enumerate(ims):
    st.paste(im, (i * (im.width + 6), 0))
st.save(W / 'build-r2' / 'inspect' / 'P1-model-strip-200ms.png')
