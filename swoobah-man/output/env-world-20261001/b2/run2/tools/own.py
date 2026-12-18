# gate 4.2b: expected breath-off cells = lava cells whose centre (plate px, rounded like zoneMaskIndex) hits alpha >= 128 in a LOADED zone's mask file.
# python own.py <g4-own.json> <out.json>
import json, sys, numpy as np
from PIL import Image
WT = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/assets/env-world/'
J = json.load(open(sys.argv[1])); masks = {}
for z in ['zone1', 'zone2']:
    man = json.load(open(WT + z + '/manifest.json', encoding='utf8'))
    masks[z] = []
    for m in man['masks']:
        if m.get('kind') != 'lava': continue
        q = np.asarray(Image.open(WT + z + '/' + m['file']).convert('RGBA')); a = q[:, :, 3]
        if a.min() == 255: a = q[:, :, 0]          # mirrors engine readAlpha: an opaque (grey) mask's grey IS the membership
        masks[z].append((m['id'], int(m['x']), int(m['y']), a))
def owner(px, py, loaded):
    for z in loaded:
        for mid, ox, oy, a in masks[z]:
            x, y = int(np.floor(px - ox + 0.5)), int(np.floor(py - oy + 0.5))
            if 0 <= x < a.shape[1] and 0 <= y < a.shape[0] and a[y, x] >= 128:
                return z + ':' + mid
    return None
out = {}
for arm, A in J['arms'].items():
    loaded = [z['id'] for z in A['zones'] if z['ready']]
    rows = [(c, r, px, py, d, owner(px, py, loaded)) for c, r, px, py, d in A['cells']]
    wrongOn = [list(x[:4]) + [x[5]] for x in rows if x[5] and x[4] > 0]
    wrongOff = [list(x[:4]) for x in rows if not x[5] and x[4] == 0]
    byZone = {}
    for x in rows:
        if x[5]:
            k = x[5].split(':')[0]; byZone[k] = byZone.get(k, 0) + 1
    out[arm] = {'loaded': loaded, 'lavaCells': len(rows), 'expectedOff': sum(1 for x in rows if x[5]), 'expectedOffByZone': byZone, 'measuredOff': sum(1 for x in rows if x[4] == 0),
                'breathOnInsideLoadedMask': len(wrongOn), 'breathOffOutsideMasks': len(wrongOff), 'examplesOn': wrongOn[:6], 'examplesOff': wrongOff[:6], 'noisePx': A['noise'],
                'pass': not wrongOn and not wrongOff}
    print(arm, json.dumps(out[arm]))
json.dump(out, open(sys.argv[2], 'w'), indent=1)
