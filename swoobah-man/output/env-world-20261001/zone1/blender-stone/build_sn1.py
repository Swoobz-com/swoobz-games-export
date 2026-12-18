# SN1 heavy floating lava stone -- Blender build (run inside Blender 5.2 via exec(open(path).read())).
# Works ONLY in a new scene "env_world_zone1"; never touches the user's other scenes/objects.
# World units = plate px. Camera = ortho, optical axis 60 deg below horizon, camera SOUTH looking NORTH
# (STYLE-REFERENCE §4), verticals stay vertical. Image mapping of a world point P:
#   x_img = P.x ;  y_up = cos30*P.y + sin30*P.z = 0.8660*P.y + 0.5*P.z
import bpy, bmesh, math
from mathutils import Vector, noise, Matrix

EV = r"C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/zone1/blender-stone/"
SCN = "env_world_zone1"
CANVAS_W, CANVAS_H = 72, 64          # plate px
ORIGIN_IN_CANVAS = (36, 38)          # where world (0,0,0) (waterline centre) lands, plate px from top-left
SS = 2                               # supersample (render 2x plate scale, box-downsample later)
NFR = 24

# ---------- scene ----------
scn = bpy.data.scenes.get(SCN) or bpy.data.scenes.new(SCN)
for o in list(scn.collection.all_objects):
    if o.name.startswith("SN1_") or o.name.startswith("ENV_"):
        bpy.data.objects.remove(o, do_unlink=True)
coll = bpy.data.collections.get("SN1_stone") or bpy.data.collections.new("SN1_stone")
if coll.name not in [c.name for c in scn.collection.children]:
    scn.collection.children.link(coll)

def link(o):
    coll.objects.link(o); return o

# ---------- stone mesh ----------
me = bpy.data.meshes.get("SN1_stone_mesh")
if me: bpy.data.meshes.remove(me)
me = bpy.data.meshes.new("SN1_stone_mesh")
bm = bmesh.new()
bmesh.ops.create_icosphere(bm, subdivisions=5, radius=1.0)
SX, SY, SZ = 17.0, 14.5, 14.5
seed = Vector((3.7, 1.3, 8.2))
for v in bm.verts:
    d = v.co.normalized()
    # chunky low-frequency lumps (2 octaves), heavier on the sides than the top
    n = noise.noise(d * 1.4 + seed) * 0.08 + noise.noise(d * 2.6 + seed * 2) * 0.018
    p = Vector((d.x * SX, d.y * SY, d.z * SZ)) * (1.0 + n)
    # one broad soft facet on the north-west shoulder (hand-cut block feel)
    f = max(0.0, (-d.x * 0.55 + d.y * 0.45 + d.z * 0.70) - 0.78)
    p -= d * f * 5.0
    # flat-ish top: compress everything above z=6
    if p.z > 9.0:
        p.z = 9.0 + (p.z - 9.0) * 0.75
    v.co = p
bm.to_mesh(me); bm.free()
for poly in me.polygons: poly.use_smooth = True
stone = link(bpy.data.objects.new("SN1_stone", me))
stone.location = (0, 0, 0)

rig = link(bpy.data.objects.new("SN1_rig", None))   # empty: bob + tilt pivot at the stone's centroid
rig.empty_display_size = 10
rig.location = (0, 0, 4.5)                           # stone centre 4.5 px above the lava surface
stone.parent = rig

# ---------- materials ----------
def mat_diffuse():
    m = bpy.data.materials.get("SN1_diffuse") or bpy.data.materials.new("SN1_diffuse")
    m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial"); df = nt.nodes.new("ShaderNodeBsdfDiffuse")
    df.inputs["Color"].default_value = (0.8, 0.8, 0.8, 1); df.inputs["Roughness"].default_value = 1.0
    nt.links.new(df.outputs[0], out.inputs["Surface"]); return m

def mat_detail():
    m = bpy.data.materials.get("SN1_detail") or bpy.data.materials.new("SN1_detail")
    m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial"); em = nt.nodes.new("ShaderNodeEmission")
    tex = nt.nodes.new("ShaderNodeTexImage"); tc = nt.nodes.new("ShaderNodeTexCoord"); mp = nt.nodes.new("ShaderNodeMapping")
    img = bpy.data.images.load(EV + "detail_from_plate_2140_250.png", check_existing=True)
    img.colorspace_settings.name = "Non-Color"
    tex.image = img; tex.projection = "BOX"; tex.projection_blend = 0.35; tex.extension = "REPEAT"
    mp.inputs["Scale"].default_value = (1 / 96.0, 1 / 96.0, 1 / 96.0)   # 1 texel = 1 plate px
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"]); nt.links.new(mp.outputs[0], tex.inputs["Vector"])
    nt.links.new(tex.outputs["Color"], em.inputs["Color"]); nt.links.new(em.outputs[0], out.inputs["Surface"])
    return m

def mat_holdout():
    m = bpy.data.materials.get("ENV_holdout") or bpy.data.materials.new("ENV_holdout")
    m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial"); h = nt.nodes.new("ShaderNodeHoldout")
    nt.links.new(h.outputs[0], out.inputs["Surface"]); return m

def mat_lava():
    m = bpy.data.materials.get("ENV_lava_emit") or bpy.data.materials.new("ENV_lava_emit")
    m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial"); em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (1, 1, 1, 1); em.inputs["Strength"].default_value = 1.0
    nt.links.new(em.outputs[0], out.inputs["Surface"]); return m

def mat_zprox():
    # r2 (t15): lava-proximity pass = exp(-z_world / 2.5 px). Warms only the stone surface that is CLOSE to the lava
    # surface (the low / dipping side), replacing the uniform silhouette-edge rim of r1.
    m = bpy.data.materials.get("SN1_zprox") or bpy.data.materials.new("SN1_zprox")
    m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial"); em = nt.nodes.new("ShaderNodeEmission")
    geo = nt.nodes.new("ShaderNodeNewGeometry"); sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    mul = nt.nodes.new("ShaderNodeMath"); mul.operation = "MULTIPLY"; mul.inputs[1].default_value = -1 / 2.5
    ex = nt.nodes.new("ShaderNodeMath"); ex.operation = "EXPONENT"
    nt.links.new(geo.outputs["Position"], sep.inputs[0]); nt.links.new(sep.outputs["Z"], mul.inputs[0])
    nt.links.new(mul.outputs[0], ex.inputs[0]); nt.links.new(ex.outputs[0], em.inputs["Strength"])
    em.inputs["Color"].default_value = (1, 1, 1, 1)
    nt.links.new(em.outputs[0], out.inputs["Surface"]); return m

M_DIFF, M_DET, M_HOLD, M_LAVA = mat_diffuse(), mat_detail(), mat_holdout(), mat_lava()
M_ZPROX = mat_zprox()
stone.data.materials.clear(); stone.data.materials.append(M_DIFF)

def plane(name, z, size, mat):
    pm = bpy.data.meshes.get(name + "_mesh")
    if pm: bpy.data.meshes.remove(pm)
    pm = bpy.data.meshes.new(name + "_mesh"); s = size / 2
    pm.from_pydata([(-s, -s, z), (s, -s, z), (s, s, z), (-s, s, z)], [], [(0, 1, 2, 3)])
    o = link(bpy.data.objects.new(name, pm)); o.data.materials.append(mat); return o

hold = plane("ENV_lava_surface_holdout", 0.0, 400, M_HOLD)       # the lava surface hides the submerged body
for a in ("visible_shadow", "visible_diffuse", "visible_glossy", "visible_transmission", "visible_volume_scatter"):
    setattr(hold, a, False)
lava = plane("ENV_lava_fill_emitter", -0.4, 160, M_LAVA)          # warm fill from below (rendered as its own pass)
lava.visible_camera = False; lava.visible_shadow = False; lava.visible_glossy = False

# ---------- key light: cool dim key from top-left, above ----------
sd = bpy.data.lights.get("SN1_key") or bpy.data.lights.new("SN1_key", "SUN")
sd.energy = 3.0; sd.angle = math.radians(25)
key = link(bpy.data.objects.new("SN1_key", sd))
d_from = Vector((-0.55, 1.0, 0.75)).normalized()               # from west (+image left), north (+image up), above
key.rotation_euler = (-d_from).to_track_quat("-Z", "Y").to_euler()

# ---------- camera ----------
cd = bpy.data.cameras.get("SN1_cam") or bpy.data.cameras.new("SN1_cam")
cd.type = "ORTHO"; cd.ortho_scale = CANVAS_W; cd.sensor_fit = "HORIZONTAL"
cd.shift_x = (CANVAS_W / 2 - ORIGIN_IN_CANVAS[0]) / CANVAS_W
cd.shift_y = (ORIGIN_IN_CANVAS[1] - CANVAS_H / 2) / CANVAS_W
cd.clip_start = 1; cd.clip_end = 1000
cam = link(bpy.data.objects.new("SN1_cam", cd))
cam.rotation_euler = (math.radians(30), 0, 0)
vd = cam.rotation_euler.to_matrix() @ Vector((0, 0, -1))
cam.location = -vd * 300
scn.camera = cam

# ---------- render settings ----------
r = scn.render
try:
    r.engine = "CYCLES"
except TypeError as e:
    print("engine enum:", e)
scn.cycles.samples = 96
scn.cycles.use_denoising = False
r.resolution_x, r.resolution_y, r.resolution_percentage = CANVAS_W * SS, CANVAS_H * SS, 100
r.film_transparent = True
r.fps = 24
scn.frame_start, scn.frame_end = 0, NFR - 1
try:
    scn.view_settings.view_transform = "Standard"
except TypeError as e:
    print("view enum:", e)
scn.view_settings.look = "None" if "None" in [i.identifier for i in scn.view_settings.bl_rna.properties["look"].enum_items] else scn.view_settings.look
scn.view_settings.exposure = 0; scn.view_settings.gamma = 1
r.image_settings.file_format = "OPEN_EXR"
r.image_settings.color_depth = "32"
if scn.world is None:
    scn.world = bpy.data.worlds.new("ENV_world_black")
scn.world.use_nodes = True
bg = next(n for n in scn.world.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs["Strength"].default_value = 0.0

# ---------- motion: heavy bob + elliptical tilt, 24 frames, loop-exact ----------
BOB_Z = 4.0            # world px of vertical bob (screen = 0.5x of this)
PITCH, ROLL = 4.5, 3.0 # deg, 90 deg out of phase -> slow wobble, |tilt| <= 5.4 deg
def motion(f):
    t = f / NFR
    z = 4.5 + BOB_Z * (0.85 * math.sin(2 * math.pi * t) + 0.15 * math.sin(4 * math.pi * t + 1.1))
    rx = math.radians(PITCH) * math.sin(2 * math.pi * t + 0.8)
    ry = math.radians(ROLL) * math.sin(2 * math.pi * t + 0.8 + math.pi / 2)
    return z, rx, ry
rig.animation_data_clear()
for f in range(NFR + 1):
    z, rx, ry = motion(f % NFR)
    rig.location = (0, 0, z); rig.rotation_euler = (rx, ry, 0)
    rig.keyframe_insert("location", frame=f); rig.keyframe_insert("rotation_euler", frame=f)
print("SN1 build ok", scn.name, [o.name for o in coll.objects])
