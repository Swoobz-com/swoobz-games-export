# S11 · re-light the S8 play objects for the golden-hour harbour. HEADLESS, never saves the .blend:
#   blender -b tripo-brief/out/keno-models.blend --python preview-s11-harbour/_s11/blender/render_s11_objects.py -- <outdir> [light-json]
# Same camera (S8_cam), same geometry, same visibility/holdout setup as the S8 passes (probe_passes.py proved IoU 1.000),
# so every crop box / anchor stays identical. Only lights (+ optional material grade) change. Extra passes: MIRROR (true
# reflection = geometry mirrored in the water plane z 0.07) and CATCH (Cycles shadow catcher on the water plane = contact shadow).
import bpy, math, os, sys, json, mathutils
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUTROOT = argv[0] if argv else r"C:\Users\Erstr\swoobz-archive\keno-s11-objects\r1"
CFG = dict(key_dir=[0.62, -0.50, -0.60], key_col=[1.0, 0.80, 0.56], key_E=3.8, key_ang=0.10,
           bounce_E=0.45, world_col=[0.42, 0.62, 0.74], world_E=0.55,
           wood_sat=1.0, wood_val=1.0, gold_col=[1.0, 0.70, 0.22])
if len(argv) > 1: CFG.update(json.loads(open(argv[1]).read()))
os.makedirs(OUTROOT, exist_ok=True); json.dump(CFG, open(os.path.join(OUTROOT, 'light.json'), 'w'), indent=1)
sc = bpy.context.scene; sc.camera = bpy.data.objects['S8_cam']
Z0 = 0.07
# ---- light rig ----
sun = bpy.data.objects['S8_sun']
if 'key_az' in CFG:   # horizontal TRAVEL azimuth (x right = 0, +y away from camera = 90) + elevation, deg
    az, el = math.radians(CFG['key_az']), math.radians(CFG['key_el']); CFG['key_dir'] = [math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), -math.sin(el)]
d = mathutils.Vector(CFG['key_dir']).normalized()
sun.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
sun.data.color = CFG['key_col']; sun.data.energy = CFG['key_E']; sun.data.angle = CFG['key_ang']
bpy.data.objects['S8_bounce'].data.energy = CFG['bounce_E']
bg = [n for n in sc.world.node_tree.nodes if n.type == 'BACKGROUND'][0]
bg.inputs[0].default_value = CFG['world_col'] + [1.0]; bg.inputs[1].default_value = CFG['world_E']
# ---- optional wood grade (a Hue/Sat node in front of Base Color of the object materials) ----
def grade(mat, s, v):
    if not mat or not mat.use_nodes or (abs(s - 1) < 1e-3 and abs(v - 1) < 1e-3): return
    nt = mat.node_tree; bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if not bsdf or not bsdf.inputs['Base Color'].is_linked: return
    link = bsdf.inputs['Base Color'].links[0]; hs = nt.nodes.new('ShaderNodeHueSaturation')
    hs.inputs['Saturation'].default_value = s; hs.inputs['Value'].default_value = v
    nt.links.new(link.from_socket, hs.inputs['Color']); nt.links.new(hs.outputs['Color'], bsdf.inputs['Base Color'])
for mn in {m.name for o in bpy.data.objects if o.type == 'MESH' for m in o.data.materials if m and m.name != 'S8_gold'}:
    grade(bpy.data.materials[mn], CFG['wood_sat'], CFG['wood_val'])
g = bpy.data.materials.get('S8_gold')
if g and g.use_nodes:
    b = next((n for n in g.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if b and not b.inputs['Base Color'].is_linked:
        b.inputs['Base Color'].default_value = CFG['gold_col'] + [1.0]; b.inputs['Metallic'].default_value = CFG.get('gold_metal', 0.55)
        b.inputs['Roughness'].default_value = CFG.get('gold_rough', 0.35)
        b.inputs['Emission Color'].default_value = CFG.get('gold_emit_col', [1.0, 0.6, 0.15]) + [1.0]; b.inputs['Emission Strength'].default_value = CFG.get('gold_emit', 0.4)

# ---- chest trim (hasp, bands, frame): mask by base-colour hue/sat of the chest texture -> metallic / roughness ----
TRIM = CFG.get('trim')
if TRIM:
    mt = bpy.data.materials['tripo_mat_78f0f843']; nt = mt.node_tree; bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    base = bsdf.inputs['Base Color'].links[0].from_socket
    sep = nt.nodes.new('ShaderNodeSeparateColor'); sep.mode = 'HSV'; nt.links.new(base, sep.inputs['Color'])
    mh = nt.nodes.new('ShaderNodeMapRange'); mh.inputs['From Min'].default_value = TRIM['h0']; mh.inputs['From Max'].default_value = TRIM['h1']; nt.links.new(sep.outputs[0], mh.inputs['Value'])
    ms = nt.nodes.new('ShaderNodeMapRange'); ms.inputs['From Min'].default_value = TRIM['s0']; ms.inputs['From Max'].default_value = TRIM['s1']; nt.links.new(sep.outputs[1], ms.inputs['Value'])
    mk = nt.nodes.new('ShaderNodeMath'); mk.operation = 'MULTIPLY'; nt.links.new(mh.outputs[0], mk.inputs[0]); nt.links.new(ms.outputs[0], mk.inputs[1])
    for sock, val in (('Metallic', TRIM['metal']), ('Roughness', TRIM['rough'])):
        old = bsdf.inputs[sock].links[0].from_socket if bsdf.inputs[sock].is_linked else None
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'FLOAT'; nt.links.new(mk.outputs[0], mix.inputs['Factor'])
        if old: nt.links.new(old, mix.inputs['A'])
        else: mix.inputs['A'].default_value = bsdf.inputs[sock].default_value
        mix.inputs['B'].default_value = val; nt.links.new(mix.outputs['Result'], bsdf.inputs[sock])
    if TRIM.get('coat'):   # clear coat on the trim only: white specular glints on the brass (a metal highlight is tinted orange)
        cm = nt.nodes.new('ShaderNodeMath'); cm.operation = 'MULTIPLY'; cm.inputs[1].default_value = TRIM['coat']; nt.links.new(mk.outputs[0], cm.inputs[0])
        nt.links.new(cm.outputs[0], bsdf.inputs['Coat Weight']); bsdf.inputs['Coat Roughness'].default_value = TRIM.get('coat_rough', 0.12)
    if TRIM.get('mask_out'):   # a trim-mask AOV-free check: render the mask as emission on a copy is overkill; the post measures trim by colour
        pass

PROXY = {}; LIDHOOK = None
def EXPAND(names): return tuple(names)
if CFG.get('tripo'):   # r3: the Tripo parts models replace the S8 geometry inside the same rig (tripo_setup.py)
    exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tripo_setup.py')).read(), globals())
def only(names, holdouts=()):
    names = EXPAND(names); holdouts = EXPAND(holdouts)
    for ob in bpy.data.objects:
        if ob.type in ('MESH', 'CURVE'):
            ob.hide_render = ob.name not in names and ob.name not in holdouts
            ob.is_holdout = ob.name in holdouts
def render(path):
    os.makedirs(os.path.dirname(path), exist_ok=True); sc.render.filepath = path; bpy.ops.render.render(write_still=True)
MIR = mathutils.Matrix.Translation((0, 0, Z0)) @ mathutils.Matrix.Scale(-1, 4, (0, 0, 1)) @ mathutils.Matrix.Translation((0, 0, -Z0))
def mirrored(roots, names, path):
    keep = {r: r.matrix_world.copy() for r in roots}
    for r in roots: r.matrix_world = MIR @ r.matrix_world
    bpy.context.view_layer.update(); only(names); render(path)
    for r, m in keep.items(): r.matrix_world = m
    bpy.context.view_layer.update()
def catcher(names, path):
    eng = sc.render.engine; sc.render.engine = 'CYCLES'; sc.cycles.samples = 64; sc.cycles.use_denoising = True
    wE = bg.inputs[1].default_value; bg.inputs[1].default_value = 0.0; bE = bpy.data.objects['S8_bounce'].data.energy; bpy.data.objects['S8_bounce'].data.energy = 0
    only(names + ('S8_water',)); w = bpy.data.objects['S8_water']; w.is_shadow_catcher = True
    en = set(EXPAND(names))
    for ob in bpy.data.objects:
        if ob.name in en: ob.visible_camera = False
    render(path)
    for ob in bpy.data.objects:
        if ob.name in en: ob.visible_camera = True
    w.is_shadow_catcher = False; bg.inputs[1].default_value = wE; bpy.data.objects['S8_bounce'].data.energy = bE; sc.render.engine = eng

# ---- RAFT b (the S8 script, output redirected; it renders foam + break_full/break_above 0..7) ----
V = 'b'
src = open(r"C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoob-keno\art\s8\v3\render_variant.py").read()
src = src.replace('ROOT = r"C:\\Users\\Erstr\\OneDrive\\Bureaublad\\swoobz-games-export\\swoobz-games-export\\swoob-keno\\art\\s8\\v3"', 'ROOT = OUTROOT_RAFT')
assert 'OUTROOT_RAFT' in src
NL = chr(10)
src = src.replace('def only(names, holdouts=()):' + NL, 'def only(names, holdouts=()):' + NL + '    names = EXPAND(names); holdouts = EXPAND(holdouts)' + NL); assert 'EXPAND(names)' in src
exec(src, {'V': V, 'OUTROOT_RAFT': os.path.join(OUTROOT, 'raft'), '__name__': 'render_variant', 'EXPAND': EXPAND})
LOGN = tuple(f'raft_log_{i}' for i in range(5)) + (('raft_rope_end',) if not bpy.data.objects['raft_rope_end'].hide_render else ())
mirrored([bpy.data.objects['raft_root']] + [bpy.data.objects['raft_rope_end']] * (bpy.data.objects['raft_rope_end'].parent is None), LOGN, os.path.join(OUTROOT, 'raft', 'b', 'mirror.png'))
catcher(LOGN, os.path.join(OUTROOT, 'raft', 'b', 'catch.png'))
# ---- BOAT (v2 passes) ----
B = os.path.join(OUTROOT, 'boat')
only(('boat_hull',), ('S8_water',)); render(os.path.join(B, 'boat_hull.png'))
only(('boat_rig',), ('S8_water', 'boat_hull')); render(os.path.join(B, 'boat_rig.png'))   # r3: hull as holdout, so a mast that runs into the hull ends at the deck (the S8 rig mesh was pre-cut)
only(('boat_hull', 'boat_rig'), ('S8_water',)); render(os.path.join(B, 'boat_idle.png'))
only(('boat_hull', 'boat_rig')); render(os.path.join(B, '_boat_full_nowater.png'))
mirrored([bpy.data.objects['boat_v3']], ('boat_hull', 'boat_rig'), os.path.join(B, 'mirror.png'))
catcher(('boat_hull', 'boat_rig'), os.path.join(B, 'catch.png'))
# ---- CHEST (v4 passes: lid 0/20/50/85/110/100 deg, gold visible) ----
C = os.path.join(OUTROOT, 'chest'); lid = bpy.data.objects['chest_lid']
for f, a in enumerate((0, 20, 50, 85, 110, 100)):
    lid.rotation_euler = (math.radians(-a), 0, 0); bpy.context.view_layer.update(); LIDHOOK and LIDHOOK(a)
    only(('chest_body', 'chest_lid', 'chest_gold'), ('S8_water',)); render(os.path.join(C, 'lid_above', f'{f:03d}.png'))
    only(('chest_body', 'chest_lid', 'chest_gold')); render(os.path.join(C, 'lid_full', f'{f:03d}.png'))
# exact masks: gold only (body + lid + water as holdouts) and lid only (body + gold + water as holdouts)
for f, a in enumerate((0, 20, 50, 85, 110, 100)):
    lid.rotation_euler = (math.radians(-a), 0, 0); bpy.context.view_layer.update(); LIDHOOK and LIDHOOK(a)
    only(('chest_gold',), ('chest_body', 'chest_lid', 'S8_water')); render(os.path.join(C, 'gold_mask', f'{f:03d}.png'))
    only(('chest_lid',), ('chest_body', 'chest_gold', 'S8_water')); render(os.path.join(C, 'lid_mask', f'{f:03d}.png'))
lid.rotation_euler = (0, 0, 0); bpy.context.view_layer.update(); LIDHOOK and LIDHOOK(0)
mirrored([bpy.data.objects['chest_root']], ('chest_body', 'chest_lid'), os.path.join(C, 'mirror.png'))
catcher(('chest_body', 'chest_lid'), os.path.join(C, 'catch.png'))
print('S11 OBJECTS DONE', OUTROOT)
