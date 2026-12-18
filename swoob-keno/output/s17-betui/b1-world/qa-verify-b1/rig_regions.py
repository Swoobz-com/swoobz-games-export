import re, numpy as np
from PIL import Image
n3 = "../n3-world/tree/"
atl = open(n3 + "art/s13/rig/swoob_rig_v2_s13.atlas", encoding="utf8").read().splitlines()
reg = {}; cur = None
for ln in atl:
    if ln and not ln.startswith(" ") and ":" not in ln and not ln.endswith(".png"): cur = ln.strip()
    m = re.match(r"\s*bounds:\s*(\d+),\s*(\d+),\s*(\d+),\s*(\d+)", ln)
    if m and cur: reg[cur] = tuple(map(int, m.groups())); cur = None
src = np.asarray(Image.open(n3 + "art/s13/rig/swoob_rig_v2_s13.png").convert("RGBA")).astype(int)
ph = np.asarray(Image.open("tree/art-b1/phone/art/s13/rig/swoob_rig_v2_s13.webp").convert("RGBA")).astype(int)
print("regions", len(reg))
same, diff = [], []
for k, (x, y, w, h) in reg.items():
    a = src[y:y+h, x:x+w]; b = ph[y:y+h, x:x+w]
    ea = int(np.abs(a[..., 3] - b[..., 3]).max()); er = int(np.abs(a[..., :3] - b[..., :3]).max()) if ea == 0 else -1
    (same if ea == 0 else diff).append((k, ea, er))
print("alpha-equal regions:", [s[0] for s in same])
print("blanked/different regions:", len(diff), [d[0] for d in diff][:40])
