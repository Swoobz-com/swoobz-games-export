"""gateotty measure-only knob variants (NEVER shipped; written only under verify/variants/). Base = the maker's new/ JSON (read-only).
   k_end300    : smoke fade ends at 0.30 s instead of 0.36 (same ease)                       -> tests "decay end ~300 ms"
   k_linear    : smoke alpha 0.8 -> 0 linear 0.05..0.30                                       -> tests "alpha curve shape"
   k_fbonly    : fireball 0..0.05 then nothing (no smoke)                                     -> isolates the fireball's own count
   k_fbfade    : fireball alpha 1 -> 0 smooth 0.05..0.20, no smoke                            -> a smooth fireball-only decay
   k_grey      : new JSON + an atlas COPY whose muzzle_flash_2 (smoke) is recoloured to a grey-cyan at water luminance
                 (composite within ~0.05 of the water), fireball untouched                  -> the art-side "luminance-neutral smoke" fix
   python art/s10-muzzle/verify/make_knobs.py   (cwd = swoob-keno/)"""
import json, copy, os, shutil
import numpy as np
from PIL import Image
SRC = "art/s10-muzzle/new"; OUT = "art/s10-muzzle/verify/variants"
GUNS = ["cannon_bl", "cannon_br", "cannon_phone"]


def muzzle_clip(slot, att_keys, alpha_keys):
    return {"slots": {slot: {"attachment": att_keys, "alpha": alpha_keys}}}


def variant(name, fn, png=None):
    d = f"{OUT}/{name}"; os.makedirs(d, exist_ok=True)
    for g in GUNS:
        j = json.load(open(f"{SRC}/{g}.json"))
        for m in ("muzzle_a", "muzzle_b"):
            j["animations"][m] = fn(m, copy.deepcopy(j["animations"][m]))
        json.dump(j, open(f"{d}/{g}.json", "w"))
    shutil.copy(f"{SRC}/impact.json", f"{d}/impact.json")
    if png is not None: png.save(f"{d}/swoob_rig_v2.png")
    print("wrote", d)


def end300(m, a):
    s = a["slots"][m]; s["attachment"][-1]["time"] = 0.30; s["alpha"][-1]["time"] = 0.30
    c = s["alpha"][1]["curve"]; s["alpha"][1]["curve"] = [0.05 + (c[0] - 0.05) * 0.25 / 0.31, c[1], 0.05 + (c[2] - 0.05) * 0.25 / 0.31, c[3]]
    a["bones"][m]["scale"][-1]["time"] = 0.30; return a


def linear(m, a):
    s = a["slots"][m]; s["attachment"][-1]["time"] = 0.30; s["alpha"][-1]["time"] = 0.30; s["alpha"][1].pop("curve", None)
    a["bones"][m]["scale"][-1]["time"] = 0.30; return a


def fbonly(m, a):
    return muzzle_clip(m, [{"time": 0, "name": "muzzle_flash_0", "curve": "stepped"}, {"time": 0.05, "name": None, "curve": "stepped"}, {"time": 0.36, "name": None}],
                       [{"time": 0, "value": 1, "curve": "stepped"}, {"time": 0.05, "value": 0}, {"time": 0.36, "value": 0}])


def fbfade(m, a):
    return muzzle_clip(m, [{"time": 0, "name": "muzzle_flash_0", "curve": "stepped"}, {"time": 0.20, "name": None, "curve": "stepped"}, {"time": 0.36, "name": None}],
                       [{"time": 0, "value": 1}, {"time": 0.05, "value": 1}, {"time": 0.20, "value": 0}, {"time": 0.36, "value": 0}])


variant("k_end300", end300); variant("k_linear", linear); variant("k_fbonly", fbonly); variant("k_fbfade", fbfade)
# k_grey: recolour the smoke region of an atlas copy (bounds from the live atlas: muzzle_flash_2 = 2, 767, 288, 192)
im = Image.open("art/r3/rig/v2/swoob_rig_v2.png").convert("RGBA"); A = np.array(im).astype(float)
x, y, w, h = 2, 767, 288, 192
reg = A[y:y + h, x:x + w]
lin = lambda c: np.where(c / 255 <= 0.04045, c / 255 / 12.92, ((c / 255 + 0.055) / 1.055) ** 2.4)
L = (lin(reg[..., :3]) * [0.2126, 0.7152, 0.0722]).sum(-1)
m = reg[..., 3] > 0; Lm = L[m].mean()
target = 0.30 + 0.25 * (L - Lm)   # water under the smoke is L ~0.30-0.37; keep 25 % of the plate's own shading for texture
base = np.array([0.80, 1.00, 1.04])   # grey-cyan hue (linear ratios), scaled to hit the target luminance
k = target / (base * [0.2126, 0.7152, 0.0722]).sum()
rgb_lin = np.clip(k[..., None] * base, 0, 1)
srgb = np.where(rgb_lin <= 0.0031308, rgb_lin * 12.92, 1.055 * rgb_lin ** (1 / 2.4) - 0.055) * 255
reg[..., :3] = np.where(m[..., None], srgb, reg[..., :3]); A[y:y + h, x:x + w] = reg
print("smoke plate mean L before", round(float(Lm), 3), "after", round(float((lin(reg[..., :3]) * [0.2126, 0.7152, 0.0722]).sum(-1)[m].mean()), 3))
variant("k_grey", lambda m_, a: a, Image.fromarray(A.astype(np.uint8), "RGBA"))
