# SN1 pass renderer (run inside Blender after build_sn1.py). Per frame: key / fill / detail passes as float32 .npy
# (RGBA, linear, 2x plate scale) + the waterline polygon (z=0 section of the stone) in canvas plate px.
import bpy, json, math, os
import numpy as np

EV = r"C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/zone1/blender-stone/"
OUT = EV + "passes/"
os.makedirs(OUT, exist_ok=True)
scn = bpy.data.scenes["env_world_zone1"]
stone = scn.objects["SN1_stone"]; key = scn.objects["SN1_key"]
M_DIFF = bpy.data.materials["SN1_diffuse"]; M_DET = bpy.data.materials["SN1_detail"]; M_ZP = bpy.data.materials["SN1_zprox"]
lava_em = next(n for n in bpy.data.materials["ENV_lava_emit"].node_tree.nodes if n.type == "EMISSION")
CANVAS_W, CANVAS_H, OX, OY = 72, 64, 36, 38
FRAMES = globals().get("SN1_FRAMES", list(range(24)))

def render_to_npy(path_npy):
    tmp = OUT + "_tmp.exr"
    scn.render.filepath = tmp
    bpy.ops.render.render(write_still=True, scene=scn.name)
    img = bpy.data.images.load(tmp, check_existing=False)
    a = np.empty(img.size[0] * img.size[1] * 4, np.float32); img.pixels.foreach_get(a)
    a = a.reshape(img.size[1], img.size[0], 4)[::-1]          # top row first
    bpy.data.images.remove(img); np.save(path_npy, a)

def set_pass(p):
    stone.data.materials[0] = {"detail": M_DET, "zprox": M_ZP}.get(p, M_DIFF)
    key.hide_render = (p != "key")
    lava_em.inputs["Strength"].default_value = 1.0 if p == "fill" else 0.0

from mathutils import Matrix, Euler
rig = scn.objects["SN1_rig"]
_act = rig.animation_data.action if rig.animation_data else None
if rig.animation_data: rig.animation_data.action = None      # drive the pose directly (motion() from build_sn1.py),
meta = {}                                                    # the keyed action is restored afterwards for the .blend
for f in FRAMES:
    z, rx, ry = motion(f)
    rig.location = (0, 0, z); rig.rotation_euler = (rx, ry, 0)
    scn.frame_current = f
    mw = Matrix.Translation((0, 0, z)) @ Euler((rx, ry, 0)).to_matrix().to_4x4() @ stone.matrix_parent_inverse @ stone.matrix_basis
    me = stone.data
    pts = []
    vs = [mw @ v.co for v in me.vertices]
    for e in me.edges:
        a, b = vs[e.vertices[0]], vs[e.vertices[1]]
        if (a.z > 0) != (b.z > 0):
            t = a.z / (a.z - b.z); p = a.lerp(b, t)
            pts.append((OX + p.x, OY - 0.8660254 * p.y))      # ground point -> canvas plate px (y down)
    cx = sum(p[0] for p in pts) / len(pts); cy = sum(p[1] for p in pts) / len(pts)
    pts.sort(key=lambda p: math.atan2(p[1] - cy, p[0] - cx))
    top = max(v.z for v in vs)
    meta[f] = dict(waterline=pts, z_top=top, rig_loc=[0, 0, z], rig_rot_deg=[math.degrees(rx), math.degrees(ry), 0])
    for p in ("key", "fill", "detail", "zprox"):
        set_pass(p); render_to_npy(OUT + "f%02d_%s.npy" % (f, p))
set_pass("key")
if _act is not None: rig.animation_data.action = _act
old = {}
if os.path.exists(OUT + "meta.json"):
    old = json.load(open(OUT + "meta.json"))
old.update({str(k): v for k, v in meta.items()})
json.dump(old, open(OUT + "meta.json", "w"), indent=0)
print("rendered", FRAMES)
