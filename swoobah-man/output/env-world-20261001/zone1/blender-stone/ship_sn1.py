# SN1 ship: post the Blender passes straight into the worktree, gate them, and ADD the manifest entry (text insert,
# every existing byte kept). Usage: python ship_sn1.py  (re-runnable; refuses to add SN1 twice)
import json, os, sys, shutil, subprocess, hashlib
import numpy as np, cv2
from PIL import Image

EV = os.path.dirname(os.path.abspath(__file__)) + "/"
WT = "C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/"
Z1 = WT + "assets/env-world/zone1/"
MAN = Z1 + "manifest.json"
LX, LY, CW, CH = 2048, 314, 72, 64
PIVOT = [2084.0, 352.0]
NF, PERIOD_MS = 24, 8400

# 1. frames -> worktree (post_sn1 writes stone/ + ring/ into a staging dir, then renamed to the contract names)
stage = EV + "_stage/"
shutil.rmtree(stage, ignore_errors=True)
subprocess.run([sys.executable, EV + "post_sn1.py", stage], check=True)
for sub, dst, pat in (("stone", "layers/SN1-frames/", "frame_%02d.png"), ("ring", "layers/SN1-ring-frames/", "ring_%02d.png")):
    d = Z1 + dst; os.makedirs(d, exist_ok=True)
    for f in range(NF):
        src = stage + sub + "/" + ("frame_%02d.png" if sub == "stone" else "ring_%02d.png") % f
        shutil.copyfile(src, d + pat % f)

# 2. gates on the shipped files
PL = np.array(Image.open(WT + "characterpacman/board-plate-XL.png").convert("RGB")).astype(int)
gate = {}
edge_max = 0; union = np.zeros((CH, CW), np.float32)
for f in range(NF):
    for fn in (Z1 + "layers/SN1-frames/frame_%02d.png" % f, Z1 + "layers/SN1-ring-frames/ring_%02d.png" % f):
        im = np.array(Image.open(fn)); assert im.shape == (CH, CW, 4) and im.dtype == np.uint8, fn
        a = im[..., 3]
        edge_max = max(edge_max, int(a[0].max()), int(a[-1].max()), int(a[:, 0].max()), int(a[:, -1].max()))
        union = np.maximum(union, a / 255.0)
gate["canvas_edge_alpha_max"] = edge_max
under = PL[LY:LY + CH, LX:LX + CW]
lava = (under[..., 0] >= 190) & (under[..., 0] > under[..., 2] * 2.2)
gate["nonlava_px_under_layer_union_a>0.02"] = int(((union > 0.02) & ~lava).sum())
gate["layer_union_px"] = int((union > 0.02).sum())

# 3. manifest: insert the SN1 entry as text before the end of "layers" (CRLF, indent 1, same as the file)
depth_foot_y = None
meta = json.load(open(EV + "passes/meta.json"))
foot = max(max(p[1] for p in meta[str(f)]["waterline"]) for f in range(NF)) + LY
H = None
def solveH(d):
    (x0, y0), (x1, y1), (x2, y2), (x3, y3) = d
    dx1, dx2, dx3 = x1 - x2, x3 - x2, x0 - x1 + x2 - x3; dy1, dy2, dy3 = y1 - y2, y3 - y2, y0 - y1 + y2 - y3
    den = dx1 * dy2 - dx2 * dy1; g = (dx3 * dy2 - dx2 * dy3) / den; h = (dx1 * dy3 - dx3 * dy1) / den
    return np.array([[x1 - x0 + g * x1, x3 - x0 + h * x3, x0], [y1 - y0 + g * y1, y3 - y0 + h * y3, y0], [g, h, 1]])
Hi = np.linalg.inv(solveH([[577, 164], [2225, 192], [2612, 1431], [149, 1419]]))
p = Hi @ [PIVOT[0], foot, 1]; depth_row = round(float(p[1] / p[2] * 29), 2)
gate["depthRow_foot_y"] = round(float(foot), 2)

entry = {
    "id": "SN1",
    "file": "layers/SN1-frames/frame_00.png",
    "x": LX, "y": LY, "w": CW, "h": CH,
    "pivot": PIVOT,
    "kind": "stone",
    "group": "SN1",
    "parent": None,
    "pass": "mid",
    "depthRow": depth_row,
    "motion": {"frames": NF, "period_ms": PERIOD_MS, "baked": True, "amp_px": 0, "tilt_deg": 0,
               "note": "Blender-rendered heavy bob (centroid 3.0 px p-p) + elliptical tilt (3.0-4.5 deg) baked into the frames; draw frame floor(t/period*24)%24 at (x,y) with NO extra transform; a 2-frame crossfade is optional (350 ms/frame)"},
    "sheet": {"dir": "layers/SN1-frames/", "pattern": "frame_%02d.png", "count": NF, "frame_w": CW, "frame_h": CH},
    "ring": {"dir": "layers/SN1-ring-frames/", "pattern": "ring_%02d.png", "count": NF, "x": LX, "y": LY, "w": CW, "h": CH,
             "pass": "mid", "drawBelow": "SN1",
             "note": "contact ring (dark core #2a0c24 60 %, south-weighted + hot meniscus rim, cap #ff980c); same frame index as the stone; never drawn over the cast"},
    "cleanPatch": None,
    "source": "Blender 5.2.1 scene env_world_zone1 (assets/env-world/zone1/blender/zone1-stones.blend); colours from S15's painted body ramp; evidence output/env-world-20261001/zone1/blender-stone/",
}
raw = open(MAN, "rb").read()
old = json.loads(raw)
if any(l.get("id") == "SN1" for l in old["layers"]):
    print("SN1 already in manifest -- not added again"); new_raw = raw
else:
    shutil.copyfile(MAN, EV + "manifest.before-SN1.json")
    anchor = b"\r\n ],\r\n \"vents\""
    assert raw.count(anchor) == 1
    block = json.dumps(entry, indent=1, ensure_ascii=False).replace("\n", "\r\n")
    block = "\r\n".join("  " + ln for ln in block.split("\r\n"))
    ins = (",\r\n" + block).encode("utf-8")
    i = raw.index(anchor)
    new_raw = raw[:i] + ins + raw[i:]
    open(MAN, "wb").write(new_raw)
    gate["inserted_bytes"] = len(ins)
before = open(EV + "manifest.before-SN1.json", "rb").read()
new = json.loads(open(MAN, "rb").read())
gate["manifest_parses"] = True
gate["layers_before_after"] = [len(json.loads(before)["layers"]), len(new["layers"])]
gate["previous_entries_identical"] = (new["layers"][:-1] == json.loads(before)["layers"]) and all(new[k] == json.loads(before)[k] for k in new if k != "layers")
ins_len = len(open(MAN, "rb").read()) - len(before)
cur = open(MAN, "rb").read(); j = cur.index(b"\r\n ],\r\n \"vents\"")
gate["bytes_outside_insert_identical"] = (cur[:j - ins_len] + cur[j:]) == before
gate["manifest_md5_before"] = hashlib.md5(before).hexdigest(); gate["manifest_md5_after"] = hashlib.md5(cur).hexdigest()
json.dump(gate, open(EV + "ship_gates.json", "w"), indent=1)
print(json.dumps(gate, indent=1))
