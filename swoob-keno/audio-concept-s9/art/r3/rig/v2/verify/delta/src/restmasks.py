"""gateotty delta: save rest layer alphas per rig (shadow, barrel, carriage, occluder, basepatch/bastion) for restdelta classification."""
import json, os
import numpy as np
from rast3 import *
seqn = json.load(open(os.path.join(HERE, 'numbers_cannon_seq.json')))
for g in ('bl', 'br', 'phone'):
    X0, Y0, W, H = seqn[g]['window']; view = (1, -1, -X0, -Y0); r = quads(f'rest_{g}')[0]
    np.savez(os.path.join(HERE, f'restmasks_{g}.npz'), **{s: raster(r['quads'], view, W, H, only=lambda x, s=s: x == s)[..., 3] for s in ('shadow', 'barrel', 'carriage', 'occluder', 'basepatch', 'bastion')})
