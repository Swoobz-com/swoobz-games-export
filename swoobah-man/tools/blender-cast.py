"""blender-cast.py -- the SWOOBAH MAN cast as procedural, rigged-lite Blender models, rendered into the engine's sheets.

Runs INSIDE Blender (5.2). Two entry points:

  live (through the MCP socket, Tim's open session):
      python tools/blender-mcp.py run tools/blender-cast.py      # builds everything, saves output/blender/cast.blend
  headless render:
      blender -b output/blender/cast.blend --python tools/blender-cast.py -- render thief D,U,L,R 30
      -> output/blender/<who>/<DIR>/f000.png ... (512 RGBA, no bloom; tools/blender-post.py adds bloom + copies to output/fal/<tag>/fNNN-k.png)

Every number here follows docs/BLENDER-3D-BRIEF.md + docs/STYLE-FORMULA.md: front faces -Y, the camera
sits SOUTH (-Y) about 60 degrees above, dim cool key top-left, dominant warm light from BELOW, matte
materials, flat colours, no textures, no ground, no shadow catcher. Frame f of 30 has t=(f-1)/30 so
frame 31 == frame 1 (the loop closes by construction); frame 1 is the rest pose.
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector

SM = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) if '__file__' in globals() else \
    r'C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man'
OUT = os.path.join(SM, 'output', 'blender')
FRAMES = 30
DIR_ROT = {'D': 0.0, 'U': 180.0, 'L': -90.0, 'R': 90.0}   # rotation about Z; D faces the camera (-Y)

MAT = {
    'thief':  {'cloak': '#cc7a3e', 'cloak_dark': '#9a4e22', 'face': '#0a0a0f', 'visor': '#40e0e0'},
    'warden': {'glass': '#1a1a20', 'glass_dark': '#08080a', 'face': '#050508', 'visor': '#ff3030'},
    'ghost':  {'cyan': ('#60a0a0', '#3d7a7a', '#b0f0e0'), 'violet': ('#907090', '#5e4a60', '#d0b0f0'),
               'pink': ('#b07080', '#703040', '#ffb0c0'), 'white': ('#a09090', '#7a6a6a', '#fff0d0'),
               'eye': '#f0ece0', 'pupil': '#202020'},
}


def hexrgb(h):
    h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)) + (1.0,)


def srgb_to_linear(c):
    return tuple((v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) if i < 3 else v for i, v in enumerate(c))


# ------------------------------------------------------------------ materials
def mat_matte(name, hex_mid, hex_dark, roughness=0.9, spec=0.1):
    """Flat colour with a painted vertical gradient (lighter top, dustier bottom) — no textures."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.inputs['Roughness'].default_value = roughness
    if 'Specular IOR Level' in bsdf.inputs: bsdf.inputs['Specular IOR Level'].default_value = spec
    tex = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    mapr = nt.nodes.new('ShaderNodeMapRange'); mapr.inputs['From Min'].default_value = -1.2; mapr.inputs['From Max'].default_value = 1.2
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = srgb_to_linear(hexrgb(hex_dark)); ramp.color_ramp.elements[1].color = srgb_to_linear(hexrgb(hex_mid))
    ramp.color_ramp.elements[0].position = 0.15; ramp.color_ramp.elements[1].position = 0.8
    nt.links.new(tex.outputs['Object'], sep.inputs[0]); nt.links.new(sep.outputs['Z'], mapr.inputs['Value'])
    nt.links.new(mapr.outputs[0], ramp.inputs['Fac']); nt.links.new(ramp.outputs['Color'], bsdf.inputs['Base Color'])
    nt.links.new(bsdf.outputs[0], out.inputs[0])
    return m


def mat_emissive(name, hex_col, strength=4.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = srgb_to_linear(hexrgb(hex_col)); em.inputs['Strength'].default_value = strength
    em.name = 'EMIT'
    nt.links.new(em.outputs[0], out.inputs[0])
    return m


def mat_void(name, hex_col):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; bsdf = nt.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = srgb_to_linear(hexrgb(hex_col)); bsdf.inputs['Roughness'].default_value = 1.0
    if 'Specular IOR Level' in bsdf.inputs: bsdf.inputs['Specular IOR Level'].default_value = 0.0
    return m


# ------------------------------------------------------------------ mesh helpers
def sphere(name, r=1.0, seg=64, rings=40, loc=(0, 0, 0)):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob); ob.location = loc
    for p in me.polygons: p.use_smooth = True
    return ob


def deform(ob, fn):
    """fn(x, y, z, theta) -> (x, y, z) on every vertex (object space)."""
    for v in ob.data.vertices:
        x, y, z = v.co; th = math.atan2(y, x)
        v.co = Vector(fn(x, y, z, th))
    ob.data.update()


def lathe(name, R, Z, fold=None, seg=96, rings=72, zfold=None):
    """Build a closed body of revolution: ring s in [0,1] top->bottom, radius R(s), height Z(s), optional
    fold(s, theta) added to the radius (hem folds). Poles are fans. Smooth shaded."""
    bm = bmesh.new(); prev = None
    top = bm.verts.new((0, 0, Z(0.0)))
    for i in range(1, rings):
        s_ = i / rings; ring = []
        for j in range(seg):
            th = 2 * math.pi * j / seg
            r = R(s_) + (fold(s_, th) if fold else 0.0)
            ring.append(bm.verts.new((r * math.cos(th), r * math.sin(th), Z(s_) + (zfold(s_, th) if zfold else 0.0))))
        if prev is None:
            for j in range(seg): bm.faces.new((top, ring[j], ring[(j + 1) % seg]))
        else:
            for j in range(seg): bm.faces.new((prev[j], ring[j], ring[(j + 1) % seg], prev[(j + 1) % seg]))
        prev = ring
    bot = bm.verts.new((0, 0, Z(1.0)))
    for j in range(seg): bm.faces.new((prev[(j + 1) % seg], prev[j], bot))
    bm.normal_update()
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    for p in me.polygons: p.use_smooth = True
    return ob


def ease(a, b, q, k=1.0):
    return a + (b - a) * (q ** k)


def subsurf(ob, levels=2):
    m = ob.modifiers.new('subsurf', 'SUBSURF'); m.levels = levels; m.render_levels = levels
    return m


def shape_key_hem(ob, amount=0.08, z_from=-0.2):
    """A 'hem_sway' shape key: the lower cloak shifts sideways with depth (sway), animated 0..1..0."""
    ob.shape_key_add(name='Basis'); sk = ob.shape_key_add(name='hem_sway')
    for i, v in enumerate(ob.data.vertices):
        x, y, z = v.co
        if z < z_from:
            w = ((z_from - z) / (z_from + 1.05)) ** 1.6
            sk.data[i].co = Vector((x + amount * w, y, z))
    return sk


# ------------------------------------------------------------------ characters
def build_thief():
    P = MAT['thief']
    root = bpy.data.objects.new('thief_root', None); bpy.context.collection.objects.link(root)
    # cloak + hood: one sphere pushed into a bell with a pointed hood
    def R(s_):
        if s_ < 0.42:   # hood dome, quarter-ellipse 0 -> 0.90
            q = s_ / 0.42; return 0.90 * math.sqrt(max(0.0, 1 - (1 - q) ** 2))
        if s_ < 0.88:   # cloak widening 0.90 -> 1.12
            return ease(0.90, 1.12, (s_ - 0.42) / 0.46, 1.4)
        q = (s_ - 0.88) / 0.12; return 1.12 - 0.30 * (1 - math.cos(q * math.pi / 2))   # rounded base edge
    def Z(s_):
        z = 1.12 - 1.92 * s_
        if s_ < 0.10: z += 0.16 * (1 - s_ / 0.10) ** 2       # soft hood point
        if s_ > 0.88: z = (1.12 - 1.92 * 0.88) - 0.14 * math.sin((s_ - 0.88) / 0.12 * math.pi / 2)
        return z
    def fold(s_, th):
        return 0.075 * math.sin(5 * th + 0.4) * max(0.0, (s_ - 0.55) / 0.35) ** 1.4 if s_ > 0.55 else 0.0
    cloak = lathe('thief_cloak', R, Z, fold)
    sol = cloak.modifiers.new('solid', 'SOLIDIFY'); sol.thickness = 0.14; sol.offset = -1
    cutter = sphere('thief_cutter', 0.80, 32, 24, loc=(0, -0.80, 0.40)); cutter.hide_render = True; cutter.display_type = 'WIRE'
    cutter.scale = (1.0, 1.0, 0.90)
    bo = cloak.modifiers.new('hood', 'BOOLEAN'); bo.operation = 'DIFFERENCE'; bo.object = cutter; bo.solver = 'EXACT'
    subsurf(cloak, 2)
    shape_key_hem(cloak, 0.07)
    cloak.data.materials.append(mat_matte('thief_cloak', P['cloak'], P['cloak_dark']))
    # face void + visor smile
    face = sphere('thief_face', 0.66, 48, 32, loc=(0, -0.26, 0.40)); face.scale = (1.0, 0.9, 0.95)
    face.data.materials.append(mat_void('thief_face', P['face']))
    visor = mat_emissive('thief_visor', P['visor'], 4.0)
    eyeL = sphere('thief_eyeL', 0.10, 24, 16, loc=(-0.22, -0.84, 0.52)); eyeR = sphere('thief_eyeR', 0.10, 24, 16, loc=(0.22, -0.84, 0.52))
    for e in (eyeL, eyeR): e.scale = (1, 0.5, 1); e.data.materials.append(visor)
    # smile: lower half of a thin torus, bent toward the camera
    bpy.ops.mesh.primitive_torus_add(major_radius=0.27, minor_radius=0.04, major_segments=48, minor_segments=12)
    smile = bpy.context.active_object; smile.name = 'thief_smile'
    # keep only the lower half (torus lies in XY; rotate so it stands in XZ and cut z>0.02)
    smile.rotation_euler = (math.radians(90), 0, 0)
    bpy.context.view_layer.objects.active = smile; smile.select_set(True)
    bpy.ops.object.transform_apply(rotation=True)
    bm = bmesh.new(); bm.from_mesh(smile.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z > 0.02], context='VERTS'); bm.to_mesh(smile.data); bm.free()
    smile.location = (0, -0.83, 0.42); smile.scale = (1, 0.5, 0.7)
    for p in smile.data.polygons: p.use_smooth = True
    smile.data.materials.append(visor)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.70, minor_radius=0.11, major_segments=64, minor_segments=16)
    rim = bpy.context.active_object; rim.name = 'thief_hoodrim'; rim.rotation_euler = (math.radians(90), 0, 0)
    rim.location = (0, -0.46, 0.40); rim.scale = (1.0, 1.0, 0.88); rim.rotation_euler = (math.radians(90 - 12), 0, 0)
    for p in rim.data.polygons: p.use_smooth = True
    rim.data.materials.append(cloak.data.materials[0])
    for ob in (cloak, cutter, face, eyeL, eyeR, smile, rim): ob.parent = root
    return root, {'body': cloak, 'hem': cloak.data.shape_keys.key_blocks['hem_sway'], 'emit': visor, 'hover': 0.10, 'squash': 0.045, 'tilt': 5.0}


def build_warden():
    P = MAT['warden']
    root = bpy.data.objects.new('warden_root', None); bpy.context.collection.objects.link(root)
    def R(s_):
        if s_ < 0.30:
            q = s_ / 0.30; return 0.78 * math.sqrt(max(0.0, 1 - (1 - q) ** 2))
        if s_ < 0.90:
            return ease(0.78, 1.05, (s_ - 0.30) / 0.60, 1.5)
        q = (s_ - 0.90) / 0.10; return 1.05 - 0.28 * (1 - math.cos(q * math.pi / 2))
    def Z(s_):
        z = 1.55 - 2.75 * s_
        if s_ < 0.12: z += 0.30 * (1 - s_ / 0.12) ** 1.6      # pointed hood
        if s_ > 0.90: z = (1.55 - 2.75 * 0.90) - 0.12 * math.sin((s_ - 0.90) / 0.10 * math.pi / 2)
        return z
    def fold(s_, th):
        return 0.035 * math.sin(6 * th + 1.0) * max(0.0, (s_ - 0.45) / 0.45) ** 1.3 if s_ > 0.45 else 0.0
    body = lathe('warden_body', R, Z, fold)
    sol = body.modifiers.new('solid', 'SOLIDIFY'); sol.thickness = 0.14; sol.offset = -1
    cutter = sphere('warden_cutter', 0.72, 32, 24, loc=(0, -0.74, 0.55)); cutter.hide_render = True; cutter.display_type = 'WIRE'
    cutter.scale = (1.0, 1.0, 0.85)
    bo = body.modifiers.new('hood', 'BOOLEAN'); bo.operation = 'DIFFERENCE'; bo.object = cutter; bo.solver = 'EXACT'
    subsurf(body, 2); shape_key_hem(body, 0.04, -0.3)
    body.data.materials.append(mat_matte('warden_glass', P['glass'], P['glass_dark'], roughness=0.45, spec=0.3))
    face = sphere('warden_face', 0.60, 48, 32, loc=(0, -0.20, 0.55)); face.scale = (1.0, 0.9, 0.95)
    face.data.materials.append(mat_void('warden_face', P['face']))
    visor = mat_emissive('warden_visor', P['visor'], 5.0)
    bpy.ops.mesh.primitive_cube_add(size=1.0); slit = bpy.context.active_object; slit.name = 'warden_slit'
    slit.location = (0, -0.78, 0.66); slit.scale = (0.50, 0.06, 0.06)
    bev = slit.modifiers.new('bevel', 'BEVEL'); bev.width = 0.02; bev.segments = 4
    for p in slit.data.polygons: p.use_smooth = True
    slit.data.materials.append(visor)
    for ob in (body, cutter, face, slit): ob.parent = root
    return root, {'body': body, 'hem': body.data.shape_keys.key_blocks['hem_sway'], 'emit': visor, 'hover': 0.05, 'squash': 0.015, 'tilt': 2.0}


def build_ghost(colour='cyan'):
    P = MAT['ghost']; mid, dark, hem = P[colour]
    root = bpy.data.objects.new(f'ghost_{colour}_root', None); bpy.context.collection.objects.link(root)
    # profile tuned to the approved sprite's silhouette: w/h 0.95, widest row at 73 % of the height
    def R(s_):
        if s_ < 0.34:
            q = s_ / 0.34; return 0.80 * math.sqrt(max(0.0, 1 - (1 - q) ** 2))
        if s_ < 0.62: return ease(0.80, 0.86, (s_ - 0.34) / 0.28, 1.0)          # straight flanks
        if s_ < 0.86: return ease(0.86, 1.18, (s_ - 0.62) / 0.24, 1.4)          # the hem flares
        q = (s_ - 0.86) / 0.14; return 1.18 - 0.16 * (1 - math.cos(q * math.pi / 2))
    def Z(s_):
        z = 1.05 - 2.0 * s_
        if s_ > 0.86: z = (1.05 - 2.0 * 0.86) - 0.20 * math.sin((s_ - 0.86) / 0.14 * math.pi / 2)
        return z
    def fold(s_, th):
        w = max(0.0, (s_ - 0.62) / 0.28) ** 1.4 if s_ < 0.90 else max(0.0, 1 - (s_ - 0.90) / 0.10) ** 0.8
        return 0.20 * math.sin(5 * th) * w
    def zfold(s_, th):
        return 0.12 * math.sin(5 * th) * max(0.0, (s_ - 0.78) / 0.22) ** 1.3 if s_ > 0.78 else 0.0
    body = lathe(f'ghost_{colour}_body', R, Z, fold, zfold=zfold)
    subsurf(body, 2); shape_key_hem(body, 0.05, -0.25)
    body.data.materials.append(mat_matte(f'ghost_{colour}', mid, dark))
    # inner hem glow: a flat emissive disc just above the base
    bpy.ops.mesh.primitive_cylinder_add(radius=0.92, depth=0.04, vertices=64); disc = bpy.context.active_object; disc.name = f'ghost_{colour}_innerhem'
    disc.location = (0, 0, -0.70)   # tucked INSIDE the skirt: only peeks through the fold valleys (Tim: the disc under the hem read as a platform); disc.data.materials.append(mat_emissive(f'ghost_{colour}_hem', hem, 0.7))
    eye_m = mat_void(f'ghost_eye', P['eye']); pup_m = mat_void('ghost_pupil', P['pupil'])
    eyes = []
    for sx in (-0.30, 0.30):
        e = sphere(f'ghost_{colour}_eye{sx:+.0f}', 0.24, 32, 20, loc=(sx * 0.9, -0.64, 0.50)); e.scale = (1, 0.42, 1); e.data.materials.append(eye_m)
        p = sphere(f'ghost_{colour}_pupil{sx:+.0f}', 0.115, 24, 16, loc=(sx * 0.9 + 0.02, -0.735, 0.50)); p.scale = (1, 0.5, 1); p.data.materials.append(pup_m)
        eyes += [e, p]
    for ob in [body, disc] + eyes: ob.parent = root
    return root, {'body': body, 'hem': body.data.shape_keys.key_blocks['hem_sway'], 'emit': None, 'hover': 0.13, 'squash': 0.05, 'tilt': 4.0}


# ------------------------------------------------------------------ scene, animation, render
def build_scene():
    sc = bpy.context.scene
    for ob in list(bpy.data.objects): bpy.data.objects.remove(ob, do_unlink=True)
    sc.render.engine = 'BLENDER_EEVEE'; sc.render.film_transparent = True
    sc.render.resolution_x = sc.render.resolution_y = 512; sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
    sc.eevee.taa_render_samples = 24; sc.eevee.use_shadows = True; sc.eevee.use_raytracing = True; sc.eevee.use_fast_gi = True
    sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'
    sc.frame_start = 1; sc.frame_end = FRAMES; sc.render.fps = 24
    w = sc.world or bpy.data.worlds.new('World'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (0.05, 0.04, 0.07, 1); bg.inputs['Strength'].default_value = 1.0
    # camera: south of the character, ~60 degrees above, long-ish lens (the plate is a mild one-point perspective)
    cam = bpy.data.cameras.new('cam'); cam.lens = 70; cam.sensor_width = 36
    co = bpy.data.objects.new('Camera', cam); bpy.context.collection.objects.link(co); sc.camera = co
    dist = 8.0; el = math.radians(35)
    co.location = (0, -dist * math.cos(el), dist * math.sin(el) + 0.1); co.rotation_euler = (math.radians(90 - 35), 0, 0)
    # lights: dim cool key top-left, dominant warm from below, faint cool rim behind
    def area(name, loc, rot, col, energy, size):
        l = bpy.data.lights.new(name, 'AREA'); l.color = col; l.energy = energy; l.size = size; l.shape = 'DISK'
        o = bpy.data.objects.new(name, l); bpy.context.collection.objects.link(o); o.location = loc; o.rotation_euler = rot
        return o
    area('key_cool', (-3.0, -4.5, 5.0), (math.radians(42), math.radians(-28), 0), (0.85, 0.86, 0.95), 700, 5.0)
    area('under_warm', (0.0, -1.6, -2.6), (math.radians(180 - 18), 0, 0), (1.0, 0.52, 0.22), 650, 5.0)
    area('rim_cool', (0.0, 3.5, 1.5), (math.radians(-70), 0, 0), (0.55, 0.62, 0.9), 90, 4.0)


def animate(root, spec):
    """Hover + squash + tilt on the root, hem sway shape key, emissive pulse. All sinusoidal over FRAMES so frame FRAMES+1 == frame 1."""
    sc = bpy.context.scene
    body, hem, emit = spec['body'], spec['hem'], spec['emit']
    for f in range(1, FRAMES + 2):
        t = (f - 1) / FRAMES; ph = 2 * math.pi * t
        sc.frame_set(f)
        root.location = (0, 0, spec['hover'] * (0.5 - 0.5 * math.cos(ph)))
        sq = spec['squash'] * math.sin(ph)
        root.scale = (1 + sq, 1 + sq, 1 - 1.4 * sq)
        root.rotation_euler = (math.radians(spec['tilt']) * math.sin(ph) * 0.4, 0, root.rotation_euler.z)
        root.keyframe_insert('location', frame=f); root.keyframe_insert('scale', frame=f); root.keyframe_insert('rotation_euler', index=0, frame=f)
        if hem is not None:
            hem.value = 0.5 - 0.5 * math.cos(ph + math.pi * 0.5); hem.keyframe_insert('value', frame=f)
        if emit:
            n = emit.node_tree.nodes['EMIT']; base = n.inputs['Strength'].default_value if f == 1 else n.inputs['Strength'].default_value
            n.inputs['Strength'].default_value = spec.get('emit_base', 4.0) * (1 + 0.35 * (0.5 - 0.5 * math.cos(ph + math.pi)))
            n.inputs['Strength'].keyframe_insert('default_value', frame=f)
    sc.frame_set(1)


def import_glb(who, path, front_rot_z=0.0, height=2.0, base_z=-0.8):
    """Import a fal image-to-3D GLB (trellis-2) as '<who>glb_root': one joined mesh, matte, height-normalised,
    base at base_z, front toward -Y (front_rot_z corrects the generator's facing)."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in new if o.type == 'MESH']
    for o in new:
        if o.type != 'MESH' and not o.children: bpy.data.objects.remove(o, do_unlink=True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes: o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1: bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active; ob.name = who + 'glb_mesh'
    ob.parent = None; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    ob.rotation_euler = (0, 0, math.radians(front_rot_z)); bpy.ops.object.transform_apply(rotation=True)
    # trellis adds a plinth under the character: any vertex that sits far outside the mid-height footprint is plinth
    zs = [v.co.z for v in ob.data.vertices]; zmin, zmax = min(zs), max(zs); h0 = zmax - zmin
    mid = [math.hypot(v.co.x, v.co.y) for v in ob.data.vertices if abs(v.co.z - (zmin + 0.5 * h0)) < 0.08 * h0]
    rmid = max(mid) if mid else 1.0
    plinth = [v.co.z for v in ob.data.vertices if math.hypot(v.co.x, v.co.y) > 1.25 * rmid]
    if plinth:
        cut = max(plinth) + 0.01 * h0
        bm = bmesh.new(); bm.from_mesh(ob.data)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < cut], context='VERTS'); bm.to_mesh(ob.data); bm.free()
        print(who, 'plinth removed below z', round(cut, 3), 'of', round(zmin, 3), '..', round(zmax, 3))
    xs = [v.co.x for v in ob.data.vertices]; ys = [v.co.y for v in ob.data.vertices]; zs = [v.co.z for v in ob.data.vertices]
    h = max(zs) - min(zs); sc = height / h
    ob.scale = (sc, sc, sc); bpy.ops.object.transform_apply(scale=True)
    ob.location = (-(max(xs) + min(xs)) / 2 * sc, -(max(ys) + min(ys)) / 2 * sc, base_z - min(zs) * sc)
    bpy.ops.object.transform_apply(location=True)
    for p in ob.data.polygons: p.use_smooth = True
    for m in ob.data.materials:
        if m and m.use_nodes:
            for n in m.node_tree.nodes:
                if n.type == 'BSDF_PRINCIPLED':
                    n.inputs['Roughness'].default_value = 0.85; n.inputs['Metallic'].default_value = 0.0
                    if 'Specular IOR Level' in n.inputs: n.inputs['Specular IOR Level'].default_value = 0.15
    root = bpy.data.objects.new(who + 'glb_root', None); bpy.context.collection.objects.link(root); ob.parent = root
    return root, {'body': ob, 'hem': None, 'emit': None, 'hover': 0.10, 'squash': 0.04, 'tilt': 4.0}


CAST = {}


def build_all(which=('thief', 'warden', 'ghost')):
    build_scene()
    xs = {'thief': 0.0, 'warden': 3.2, 'ghost': -3.2}
    if 'thief' in which:
        r, s = build_thief(); s['emit_base'] = 4.0; animate(r, s); CAST['thief'] = (r, s)
    if 'warden' in which:
        r, s = build_warden(); s['emit_base'] = 5.0; animate(r, s); CAST['warden'] = (r, s)
    if 'ghost' in which:
        r, s = build_ghost('cyan'); animate(r, s); CAST['ghost'] = (r, s)
    # park them side by side for the viewport; render moves the chosen one to the origin
    for k, (r, s) in CAST.items():
        r.delta_location = (xs[k], 0, 0)
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'cast.blend'))
    return sorted(CAST)


def render(who, dirs='D,U,L,R', frames=FRAMES, pitch=0.0, tag=None):
    """Render <who> into output/blender/<tag or who>/<DIR>/.

    `pitch` (degrees) tips the root FORWARD about its own X axis before the facing spin — the R5
    warden LOOM. delta_rotation_euler is XYZ order, so X is applied in the root's own frame first
    and the Z facing spin after it: the lean is always 'forward along the way he walks', and for D
    (facing the camera) that is a tip toward the viewer. The root origin sits at the character's
    base, so the feet stay planted and the pitched sheet registers with the flat one.
    NEVER saves the .blend: this only touches delta transforms of an already-built scene."""
    sc = bpy.context.scene
    roots = {o.name[:-5]: o for o in bpy.data.objects if o.name.endswith('_root')}   # 'thief', 'ghost_cyan', 'thiefglb', ...
    for k, o in roots.items():
        o.hide_render = (k != who)
        for c in o.children_recursive: c.hide_render = (k != who) or c.name.endswith('_cutter')
        o.delta_location = (0, 0, 0) if k == who else (99, 99, 0)
    root = roots[who]
    warm = bpy.data.objects['under_warm'].data
    if who.startswith('ghost'): warm.energy = 260; warm.color = (1.0, 0.75, 0.55)
    else: warm.energy = 650; warm.color = (1.0, 0.52, 0.22)
    for d in dirs.split(','):
        root.delta_rotation_euler = (math.radians(pitch), 0, math.radians(DIR_ROT[d]))
        od = os.path.join(OUT, tag or who, d); os.makedirs(od, exist_ok=True)
        for f in range(1, frames + 1):
            sc.frame_set(f); sc.render.filepath = os.path.join(od, f'f{f - 1:03d}.png')
            bpy.ops.render.render(write_still=True)
        print('rendered', tag or who, d, frames, 'pitch', pitch)


if __name__ == '__main__' and '--' in sys.argv:
    a = sys.argv[sys.argv.index('--') + 1:]
    if a[0] == 'render':
        # render <root> [dirs] [frames] [--pitch <deg>] [--tag <outdir>]
        def _o(n, dv):
            return a[a.index(n) + 1] if n in a else dv
        render(a[1], a[2] if len(a) > 2 and not a[2].startswith('--') else 'D,U,L,R',
               int(a[3]) if len(a) > 3 and not a[3].startswith('--') else FRAMES,
               float(_o('--pitch', 0.0)), _o('--tag', None))
    elif a[0] == 'build':
        build_all()
