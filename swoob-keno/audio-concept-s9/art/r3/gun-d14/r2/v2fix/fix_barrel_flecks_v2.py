"""plateotty v2fix (2026-09-23, $0) - delete the stray flecks on barrel_bl_alt_d14exact.png (gateotty E3: 4 comps, 167 px).
Keep the largest alpha>0.5 component (the barrel body) and its own 2 px anti-alias rim. Cleared to alpha 0: every other
alpha>0.5 component grown 2 px (never a body px), and every alpha>0 px outside the body's 2 px rim (the flecks' faint
halos). RGB untouched (no darkening; bl vs wood dE00 margin is only 0.23)."""
import os, json, hashlib
import numpy as np, cv2
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); R2 = os.path.dirname(HERE)
src = os.path.join(R2, 'pre-v2fix', 'barrel_bl_alt_d14exact.png'); dst = os.path.join(R2, 'barrel', 'barrel_bl_alt_d14exact.png')
P = np.asarray(Image.open(src).convert('RGBA')).copy()
n, lab, st, _ = cv2.connectedComponentsWithStats((P[..., 3] > 127).astype(np.uint8), 8)
big = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
stray = ((lab > 0) & (lab != big)).astype(np.uint8)
body_rim = cv2.dilate((lab == big).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0   # the body's own 2 px AA rim
kill = ((cv2.dilate(stray, np.ones((5, 5), np.uint8)) > 0) & (lab != big)) | ((P[..., 3] > 0) & ~body_rim)
before = {'components': n - 1, 'stray_areas': sorted([int(st[i, 4]) for i in range(1, n) if i != big], reverse=True),
          'stray_bboxes_xywh': [[int(v) for v in st[i, :4]] for i in range(1, n) if i != big]}
P[kill, 3] = 0
n2, _, st2, _ = cv2.connectedComponentsWithStats((P[..., 3] > 127).astype(np.uint8), 8)
n3, _, _, _ = cv2.connectedComponentsWithStats((P[..., 3] > 0).astype(np.uint8), 8)
Image.fromarray(P, 'RGBA').save(dst)
o = np.asarray(Image.open(src).convert('RGBA'))
log = {'before': before, 'after_components_alpha>0.5': n2 - 1, 'after_components_alpha>0': n3 - 1, 'px_alpha_cleared': int((kill & (o[..., 3] > 0)).sum()),
       'alpha_sum_removed_0_255': int(o[..., 3][kill].astype(int).sum()), 'rgb_changed_px': int((np.abs(P[..., :3].astype(int) - o[..., :3]).max(-1) > 0).sum()),
       'body_px_changed(alpha>=.99 of kept comp)': int(((lab == big) & (P[..., 3] != o[..., 3])).sum()), 'md5': hashlib.md5(open(dst, 'rb').read()).hexdigest()}
json.dump(log, open(os.path.join(HERE, 'fix_barrel_flecks_numbers.json'), 'w'), indent=1); print(json.dumps(log))
