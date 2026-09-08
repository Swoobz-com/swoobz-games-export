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
    # S35 A1: the four ghost triplets (mid = ramp top, dark = ramp bottom, hem = the emissive rung).
    # Every `dark` is a SATURATED dark of its own hue, never a grey -- Mario Party keeps dark values
    # coloured -- and white's shadow rung is BLUE (#6e7ba6), which is what makes a white toy read as
    # white instead of as dirty. Pairwise dE00 at 40 px: 46.4 / 75.0 / 30.9 / 25.2 / 52.7 / 43.6.
    'ghost':  {'cyan': ('#5ededa', '#227781', '#76f9e3'), 'violet': ('#cea9ea', '#6938a8', '#eabbfb'),
               'pink': ('#f395ae', '#b8283c', '#fdb9d5'), 'white': ('#eee7d3', '#6e7ba6', '#fcf1cf'),
               'eye': '#fbf7ea', 'pupil': '#171523'},        # A2: a wet eye and a COLOURED black
}

# ------------------------------------------------------------------ S35 · THE MATERIAL / LIGHT PASS
# docs/ART-QC-S35.md sections A1-A7. Tim: "ik vind de kleuren van de monsters niet heel mooi ... het
# moet echt Mario Party vibe geven" -- saturated clean hues, glossy toy plastic with ONE crisp
# specular, a warm key + a soft cool fill, a rim, and dark values that stay coloured.
#
# The cast lives in output/blender/cast.blend, which is NEVER re-saved (the S32 R3 rule), so none of
# this can be baked in at build time: apply_s35_look() PATCHES the already-built materials and lights
# of the loaded .blend at render time, idempotently. Set SWOOBAH_S35_LOOK=0 in the environment to skip
# it -- that is the control path, and with it every pre-S35 render still reproduces byte for byte.
S35_LOOK = os.environ.get('SWOOBAH_S35_LOOK', '1') != '0'
S35_ROUGH, S35_SPEC, S35_COAT_W, S35_COAT_R = 0.34, 0.50, 0.25, 0.12     # A3, the whole cast
S35_RAMP = (0.10, 0.86)                                                  # A3, widen the painted ramp
S35_HEM_STRENGTH, S35_HEM_Z = 1.6, -0.74                                 # A4
S35_WARDEN = (0.28, 0.55, 0.25, 0.12)                                    # A7, his glass is wetter
S35_EYE_SHADER = (0.30, 0.55, 0.0, 0.12)                                 # A2, an eye is wet
S35_GHOST_WARM_E = 110                                                   # A5 asked 340; see S35_E

# A5's five lights. The DIRECTIONS, sizes and colours are the spec's verbatim; the ENERGIES were
# re-solved against A8's acceptance bands, because the spec's own numbers (900/1600/420/180 on top of
# the unchanged 650 magma bounce) are 2.6x the pre-S35 total and blow straight past them -- measured
# on the first probe render: ghost body L 0.848 against the 0.50-0.75 band, hiBody 0.495 against
# 0.006-0.020 (half the body over L 0.85 is not a specular, it is an over-exposure), the thief 0.739
# and dE00 39 off his own colour, the warden 0.531 against 0.29. The RATIO between them is what makes
# the look; the absolute level is exposure. Override for a sweep with
# SWOOBAH_S35_E="key=420,spec=700,rim=240,fill=90,warm_ghost=200".
S35_E = {'key': 200.0, 'spec': 340.0, 'rim': 180.0, 'rim2': 0.0, 'fill': 55.0,
         'warm_ghost': float(S35_GHOST_WARM_E),
         # positions, flattened so a sweep can move a light without an edit
         'key_x': -3.0, 'key_y': -4.5, 'key_z': 5.0, 'key_size': 7.0,
         'spec_x': -2.2, 'spec_y': -3.6, 'spec_z': 4.2, 'spec_size': 0.5,
         'rim_x': 0.0, 'rim_y': 2.6, 'rim_z': -0.8, 'rim_size': 4.0,
         'rim2_x': 0.0, 'rim2_y': 2.6, 'rim2_z': 2.6, 'rim2_size': 4.0,
         'fill_x': 2.8, 'fill_y': -4.0, 'fill_z': 1.2,
         # A5 asks for a RIM. A rim built out of LIGHTS cannot deliver one on these bodies: they are
         # bodies of revolution, so their silhouette normals sweep through every direction in the
         # plane perpendicular to the camera, and any single light only ever grazes one arc of that
         # outline. Measured, on the ghost, with the spec's rim light behind and below: -0.098 at
         # 240 W, -0.040 at 900 W, -0.043 with a second rim moved high. The band is >= +0.06.
         # So the rim is a VIEW-SPACE FRESNEL on the material -- Layer Weight (Facing) ^ p, scaled,
         # into the Principled's Emission Strength, with the ghost's own third rung (A1 calls that
         # hex "rim / hem emissive") as the colour. It lights the WHOLE outline by construction and
         # it is still "detail as shapes": no texture, no noise, one term.
         # per body: g_ = the four ghosts, t_ = the thief, w_ = the warden. ONE light rig lights the
         # whole cast (that is the cohesion); what differs per body is its own SURFACE and its own
         # post grade, exactly as `under_warm` and blender-post's lift/gamma already differed.
         'g_rimshade': 1.8, 'g_rim_pow': 1.5, 'g_coat': 0.50, 'g_coat_rough': 0.04, 'g_rough': 0.34,
         'g_rim_lo': 0.0, 't_rim_lo': 0.0, 'w_rim_lo': 0.42,
         't_rimshade': 1.8, 't_rim_pow': 1.5, 't_coat': 0.25, 't_coat_rough': 0.12, 't_rough': 0.34,
         'w_rimshade': 38.0, 'w_rim_pow': 1.35, 'w_coat': 0.25, 'w_coat_rough': 0.12, 'w_rough': 0.28,
         'w_spec': 0.55,
         # A7 says the warden stays the darkest thing on the board (L 0.29) AND carries a rim that
         # clears 3.0:1 against the graded lane (#ff9a52, 5.14:1). Those two cannot both come out of
         # blender-post: his `--lift` multiplies EVERY channel, so a lift low enough to hold him at
         # L 0.29 also caps his emissive rim at 0.6 of full red and it can never reach #ff9a52. So
         # his darkness moves into the SHADER (w_dim multiplies his base colour) and his post lift
         # goes back to 1.0, which is what lets the rim clip to its own hex.
         # The dim is a COLOUR, not a scalar: A7 says the warden's identity is being the darkest thing
         # on the board and that it must not be graded away, and the S35 rig is warm on every axis
         # (key 1.00/0.93/0.82, magma bounce 1.0/0.52/0.22, rim #ff9a52) where the pre-S35 key was
         # COOL. Rendered neutral, he came out golden-brown at L 0.41 -- looked at, four variants of
         # him side by side in output/s35/warden-look.png, none of them obsidian. Cooling his base
         # puts him back at #4-5 neutral-dark and makes the warm rim read AS a rim.
         # w_dim turned out to be a nearly dead knob (0.42 / 0.55 / 1.0 measured L 0.364 / 0.366 /
         # 0.368): the warden's GLB base texture is already near-black, so what makes him read is
         # his specular and his rim, not his albedo. Left at 1.0 -- his darkness is the texture's.
         'w_dim': 1.00, 'w_dim_g': 1.00, 'w_dim_b': 1.00,
         'rim_blend': 0.30,
         # PER-BODY EXPOSURE. One rig lights the cast; its LEVEL is per body, exactly the way
         # `under_warm` has been 650 for the thief and the warden and 260 for the ghosts since S32.
         # It has to be: A1's four pigments are not equally light (material L 0.62 cyan, 0.79 violet,
         # 0.77 pink, 0.88 white), so an exposure that puts cyan in A8's 0.50-0.75 L band CLIPS
         # white in the render (measured at exp 1.0: white L 0.836, L90 0.998 -- no post grade can
         # bring back what the render clipped, which is why --gamma 1.25 only moved it to 0.788).
         'exp_ghost': 0.75, 'exp_other': 1.00}
for _kv in os.environ.get('SWOOBAH_S35_E', '').split(','):
    if '=' in _kv:
        _k, _v = _kv.split('='); S35_E[_k.strip()] = float(_v)
if 'exp' in S35_E:                       # one knob that scales the whole rig, ratios held
    for _k in ('key', 'spec', 'rim', 'rim2', 'fill', 'warm_ghost'): S35_E[_k] *= S35_E['exp']
S35_GHOST_WARM_E = S35_E['warm_ghost']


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
    # S35 A4 · the bug: until now this `materials.append` sat INSIDE the trailing comment, so the disc
    # was created and parented but never got a material and the ghosts' third colour rung has never
    # rendered once (measured: 1/43/115/130 pixels within dE00 12 of the rim hex, of 13 745).
    disc.location = (0, 0, S35_HEM_Z)   # tucked INSIDE the skirt: only peeks through the fold valleys
                                        # (Tim: the disc under the hem read as a platform)
    disc.data.materials.append(mat_emissive(f'ghost_{colour}_hem', hem, S35_HEM_STRENGTH))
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



# ------------------------------------------------------------------ S35 · apply the look
def _principled(mat):
    if not mat or not getattr(mat, 'node_tree', None): return None
    for n in mat.node_tree.nodes:
        if n.type == 'BSDF_PRINCIPLED': return n
    return None


def _gloss(mat, rough=None, spec=None, coat=None, coat_r=None):
    """A3: the ONLY thing that changes is the specular response -- no textures, no noise, and the
    base colour / gradient ramp are left exactly where they were (STYLE-FORMULA 'detail as shapes')."""
    n = _principled(mat)
    if not n: return False
    n.inputs['Roughness'].default_value = S35_ROUGH if rough is None else rough
    if 'Specular IOR Level' in n.inputs:
        n.inputs['Specular IOR Level'].default_value = S35_SPEC if spec is None else spec
    if 'Coat Weight' in n.inputs:
        n.inputs['Coat Weight'].default_value = S35_COAT_W if coat is None else coat
    if 'Coat Roughness' in n.inputs:
        n.inputs['Coat Roughness'].default_value = S35_COAT_R if coat_r is None else coat_r
    return True


def _ramp(mat, mid, dark, pos=None):
    pos = pos or S35_RAMP
    if not getattr(mat, 'node_tree', None): return False
    for n in mat.node_tree.nodes:
        if n.type == 'VALTORGB':
            e = n.color_ramp.elements
            e[0].color = srgb_to_linear(hexrgb(dark)); e[0].position = pos[0]
            e[1].color = srgb_to_linear(hexrgb(mid));  e[1].position = pos[1]
            return True
    return False


def _rim_shader(mat, hex_col, strength, power=None, blend=None, lo=0.0):
    """A view-space rim baked into the material's own emission (see S35_E['rimshade']).

    Facing -> MapRange(lo..1 -> 0..1, clamped) -> ^power -> xstrength -> Emission Strength.

    The MAP RANGE is the load-bearing part and it was added after looking at the warden: a bare
    Facing^p term is NOT zero over the body -- a curved cloak sits at Facing ~0.5 everywhere, so
    0.5^6 x 90 is still 1.4 of emission over the whole character, and he rendered golden-brown at
    every setting (output/s35/warden-look.png, warden-look3.png, six variants). Clamping the term to
    zero below `lo` makes the rim a BAND at the silhouette instead of a wash."""
    n = _principled(mat)
    nt = getattr(mat, 'node_tree', None)
    if not n or not nt or 'Emission Strength' not in n.inputs: return False
    power = S35_E['g_rim_pow'] if power is None else power
    blend = S35_E['rim_blend'] if blend is None else blend

    def node(name, kind):
        x = nt.nodes.get(name)
        if x is None:
            x = nt.nodes.new(kind); x.name = x.label = name
        return x
    lw = node('S35_LW', 'ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = blend
    mr = node('S35_MR', 'ShaderNodeMapRange'); mr.clamp = True
    mr.inputs['From Min'].default_value = lo; mr.inputs['From Max'].default_value = 1.0
    mr.inputs['To Min'].default_value = 0.0; mr.inputs['To Max'].default_value = 1.0
    pw = node('S35_POW', 'ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = power
    ml = node('S35_MUL', 'ShaderNodeMath'); ml.operation = 'MULTIPLY'; ml.inputs[1].default_value = strength
    nt.links.new(lw.outputs['Facing'], mr.inputs['Value'])
    nt.links.new(mr.outputs['Result'], pw.inputs[0])
    nt.links.new(pw.outputs[0], ml.inputs[0])
    nt.links.new(ml.outputs[0], n.inputs['Emission Strength'])
    n.inputs['Emission Color'].default_value = srgb_to_linear(hexrgb(hex_col))
    return True


def _dim(mat, k):
    """Multiply a material's Base Color by k, whether it is a constant or a linked texture."""
    n = _principled(mat)
    nt = getattr(mat, 'node_tree', None)
    if not n or not nt or k >= 0.999: return False
    inp = n.inputs['Base Color']
    mix = nt.nodes.get('S35_DIM')
    if mix is None:
        # ShaderNodeMix, not the legacy ShaderNodeMixRGB: the old node still CREATES in Blender 5.2
        # and still takes values, but EEVEE renders straight through it -- w_dim 0.30 and 0.18
        # measured byte-identical before this was changed.
        mix = nt.nodes.new('ShaderNodeMix'); mix.name = mix.label = 'S35_DIM'
        mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
        mix.inputs['Factor'].default_value = 1.0
        if inp.is_linked:
            nt.links.new(inp.links[0].from_socket, mix.inputs[6])       # A
        else:
            mix.inputs[6].default_value = tuple(inp.default_value)
        nt.links.new(mix.outputs[2], inp)                               # Result
    mix.inputs[7].default_value = (k, k * S35_E['w_dim_g'], k * S35_E['w_dim_b'], 1.0)   # B
    return True


def _base_col(mat, hex_col):
    n = _principled(mat)
    if n and not n.inputs['Base Color'].is_linked:
        n.inputs['Base Color'].default_value = srgb_to_linear(hexrgb(hex_col))
        return True
    return False


def _aim(ob, target=(0.0, 0.0, 0.0)):
    """Point an area light's -Z at `target` (A5 says 'aimed at origin' and gives no euler)."""
    ob.rotation_euler = (Vector(target) - ob.location).to_track_quat('-Z', 'Y').to_euler()


def s35_lights():
    """A5. The pre-S35 rig was a 5.0-size COOL key, a warm bounce from below and a faint cool rim --
    which physically cannot make a crisp specular (a 5.0 disk smears one over the whole body) and
    measured a NEGATIVE rim on every character. Five lights now:

      key_cool  -> is the spec's `key_warm`: warm (1.00,0.93,0.82), E 200, and size 7.0, not 1.8.
                   A5 wanted a SMALL key so it could make a crisp specular; measured, that gives the
                   body TWO highlights (the key's and key_spec's, 283 px and 429 px apart on the
                   ghost's dome, photographed in output/s35/hi-map.png) and A8 asks for exactly one
                   blob >= 150 px. A broad key + one small spec light is the way to get one.
      key_spec  -> NEW. size 0.5, E 340 -- the ONE crisp specular the whole document is about
      under_warm-> the world's magma bounce, unchanged in colour (ghosts E 260 -> 340)
      rim_cool  -> is the spec's `rim_warm`: (1.00,0.62,0.30) E 420, moved BEHIND and BELOW, which is
                   where the lava is; it is also the warden's rim against the graded lane
      fill_cool -> NEW. size 6.0, E 180, cool -- what makes the warm key read as warm

    The two existing objects keep their NAMES (`key_cool`, `rim_cool`) because cast.blend and four
    render entry points address them by name; only their values are the spec's."""
    O = bpy.data.objects

    def ensure(name, size):
        o = O.get(name)
        if o is None:
            l = bpy.data.lights.new(name, 'AREA')
            o = bpy.data.objects.new(name, l); bpy.context.collection.objects.link(o)
        o.data.shape = 'DISK'; o.data.size = size
        return o
    E = S35_E
    k = ensure('key_cool', E['key_size']);  k.data.color = (1.00, 0.93, 0.82); k.data.energy = E['key']
    k.location = (E['key_x'], E['key_y'], E['key_z']); _aim(k)
    ks = ensure('key_spec', E['spec_size']); ks.data.color = (1.00, 0.97, 0.92); ks.data.energy = E['spec']
    ks.location = (E['spec_x'], E['spec_y'], E['spec_z']); _aim(ks)
    r = ensure('rim_cool', E['rim_size']); r.data.color = (1.00, 0.62, 0.30); r.data.energy = E['rim']
    r.location = (E['rim_x'], E['rim_y'], E['rim_z']); _aim(r)
    r2 = ensure('rim_high', E['rim2_size']); r2.data.color = (1.00, 0.72, 0.42); r2.data.energy = E['rim2']
    r2.location = (E['rim2_x'], E['rim2_y'], E['rim2_z']); _aim(r2)
    f = ensure('fill_cool', 6.0); f.data.color = (0.62, 0.72, 1.00); f.data.energy = E['fill']
    f.location = (E['fill_x'], E['fill_y'], E['fill_z']); _aim(f)


_S35_APPLIED = [False]


def s35_body_exposure(who):
    """Scale the four rig lights for the body about to render (see S35_E['exp_ghost']). Called by
    every render entry point right after apply_s35_look(); a no-op on the control path."""
    if not S35_LOOK: return
    k = S35_E['exp_ghost'] if str(who).startswith('ghost') else S35_E['exp_other']
    for name, base in (('key_cool', 'key'), ('key_spec', 'spec'), ('rim_cool', 'rim'), ('fill_cool', 'fill')):
        o = bpy.data.objects.get(name)
        if o: o.data.energy = S35_E[base] * k


def apply_s35_look(force=False):
    """Patch the loaded cast.blend's materials + lights to docs/ART-QC-S35.md A1-A7. Idempotent, and
    it NEVER saves the .blend. Returns False when the control path (SWOOBAH_S35_LOOK=0) is on."""
    if not S35_LOOK: return False
    if _S35_APPLIED[0] and not force: return True
    _S35_APPLIED[0] = True
    O, M = bpy.data.objects, bpy.data.materials
    P = MAT['ghost']
    for colour in ('cyan', 'violet', 'pink', 'white'):
        if colour not in P: continue
        mid, dark, hem = P[colour]
        body = O.get('ghost_%s_body' % colour)
        if body:
            for m in body.data.materials:
                if m:
                    _ramp(m, mid, dark)
                    _gloss(m, S35_E['g_rough'], None, S35_E['g_coat'], S35_E['g_coat_rough'])
                    _rim_shader(m, hem, S35_E['g_rimshade'], S35_E['g_rim_pow'], lo=S35_E['g_rim_lo'])
        disc = O.get('ghost_%s_innerhem' % colour)          # A4: the rung that never rendered
        if disc:
            name = 's35_hem_%s' % colour
            mm = M.get(name) or mat_emissive(name, hem, S35_HEM_STRENGTH)
            mm.node_tree.nodes['EMIT'].inputs['Color'].default_value = srgb_to_linear(hexrgb(hem))
            mm.node_tree.nodes['EMIT'].inputs['Strength'].default_value = S35_HEM_STRENGTH
            disc.data.materials.clear(); disc.data.materials.append(mm)
            disc.location = (0.0, 0.0, S35_HEM_Z)
    for m in M:                                              # A2: the eyes
        if m.name.startswith('ghost_eye'):
            _base_col(m, P['eye']); _gloss(m, *S35_EYE_SHADER)
        elif m.name.startswith('ghost_pupil'):
            _base_col(m, P['pupil'])
    # A7 · the thief and the warden take the SAME gloss lift. Neither body's COLOUR is touched:
    # the thief is the family's colour reference (S 0.734, b* +40.1) and must not shift hue, and the
    # warden must stay the darkest thing on the board -- his L 0.244 -> 0.29 comes from the rim and
    # the fill, not from a brighter material.
    # A7 gives the warden's rim colour as #ff9a52 (5.14:1 against the graded lane); the thief takes
    # the same warm lava rim, which is where the world's only warm light comes from.
    T = (S35_E['t_rough'], None, S35_E['t_coat'], S35_E['t_coat_rough'], S35_E['t_rimshade'], S35_E['t_rim_pow'], S35_E['t_rim_lo'])
    W = (S35_E['w_rough'], S35_E['w_spec'], S35_E['w_coat'], S35_E['w_coat_rough'], S35_E['w_rimshade'], S35_E['w_rim_pow'], S35_E['w_rim_lo'])
    for on, k in (('thiefglb_mesh', T), ('wardenglb_mesh', W),
                  ('thief_cloak', T), ('thief_hoodrim', T), ('warden_body', W)):
        ob = O.get(on)
        if not ob or ob.type != 'MESH': continue
        for m in ob.data.materials:
            if m:
                _gloss(m, k[0], k[1], k[2], k[3]); _rim_shader(m, '#ff9a52', k[4], k[5], lo=k[6])
                if k is W: _dim(m, S35_E['w_dim'])
    s35_lights()
    apply_s37_look()
    print('S35 look applied: ghost palette + gloss + hem emissive + the five-light rig')
    return True


# ================================================================== S37 · ONE SUN, FROM THE MAGMA
# Tim: "de monsters, het touw en de warden komen niet samen met de art van de map." Two reviewers
# measured why, and both landed on the same sentence: the PLATE is lit FROM INSIDE (every cobble
# carries a hot orange line on the edge facing a magma seam) and the CAST is lit from above-left with
# a cool crown. S35 gave the cast gloss and a rim; it did not move the SUN.
#
# S37 keeps everything S35/S36 decided about geometry, gait, gloss, ramps, hem, anchors and boxes and
# changes only WHERE THE LIGHT COMES FROM, WHAT COLOUR THE BODIES ARE, and the warden's silhouette:
#
#   1. under_warm is promoted from a bounce to THE KEY. Same colour it always had (1.00, 0.52, 0.22),
#      and -- this is the cohesion fix -- the SAME ENERGY for every character. S35 ran it at 110 for
#      the ghosts and 650 for everyone else, i.e. the four monsters were explicitly shielded from the
#      one warm source in the world (17 % of the world's bounce) and then over-exposed from the top
#      to compensate. That single asymmetry is what "the monsters don't come together with the map"
#      measures as.
#   2. the top-left key becomes DIM so the top of a body is no longer the brightest part of it, and a
#      low cool fill sits camera-right.
#   3. the Fresnel rim is biased to EMBER (#ff9a52 for the WHOLE cast -- one world, one light) and
#      weighted toward the UNDERSIDE by an object-space vertical gradient, so it reads as lava
#      catching a lower edge instead of a halo painted evenly round a toy.
#   4. the four ghost pigments are re-cut DARKER and MORE SATURATED (S35's own hexes are the reason
#      hiBody hit 0.222/0.239: violet and pink material L 0.79/0.77 under a top key is an
#      over-exposure, not a specular), violet and pink are separated by VALUE, and the white ghost
#      becomes a warm cream with a BLUE shadow rung instead of a grey.
#   5. the warden becomes obsidian: his GLB's brown-gold image texture is tinted to plum-basalt
#      (#2A2230), his rim strength drops from 38 (which CLIPPED to white -- that is the "pale keying
#      fringe" on the caught pose, an emissive that blew past 1.0, not a matte edge) to a band that
#      reads as ember, and his silhouette is squared and widened to ~1.25x a ghost.
#   6. the faces get bigger: the ghosts' sclera and the thief's cyan glasses render at ~2 px today.
#
# SWOOBAH_S37_LOOK=0 is the control path -- with it every S35/S36 render reproduces byte for byte.
S37_LOOK = os.environ.get('SWOOBAH_S37_LOOK', '1') != '0'

# --- 4 · the pigments. mid = ramp top, dark = ramp bottom (a saturated dark of its OWN hue, never a
# grey), hem = the emissive inner rung. Violet is now the DARK one and pink the light one: at 40 px
# their hues are 60 deg apart and still measured dE00 15.9 under one rig, so they separate by VALUE.
S37_GHOST = {
    'cyan':   ('#11b083', '#063f45', '#2ff0d0'),
    'violet': ('#5a3ff0', '#1a1560', '#5a7cff'),
    'pink':   ('#961050', '#4c0d29', '#ff5f9a'),
    'white':  ('#a68c28', '#6076ae', '#ffb44e'),   # S38: the BONE re-cut, see below
}
# S38 pass 1 - THE BONE. The cohesion re-review measured ghost-white's DRAWN hue at 24.3 deg against
# the hero's 27.4 deg (3 deg apart: the bone ghost and the thief read as one pigment family) and asked
# for "a true bone -- hue > 60 or negative b*, or -10 L". Nineteen probe renders later (the matrix is
# in output/cast-s38/PROBES.md) the first two of those three are provably CLOSED by the rest of the
# cast, and this is the third door:
#   mid  #c4a14a -> #a68c28   a cleaner, more chromatic yellow: the warm LIT side of a bone.
#   dark #4d5f96 -> #6076ae   a LIGHTER, bluer shadow rung: the cool SHADOW side of a bone.
#   hem  #ffb44e unchanged    it is also the rim shader's colour (see _rim_shader) -- the one ember
#                             the S37 pass put on every cast tile, and it is not a ghost's to move.
# Drawn on the board over the graded lane (output/cast-s38/measure.py), against the shipped sheets:
#   hue 22.4 -> 16.4 (40 px) / 21.6 -> 16.2 (12 px)   -- 6 deg further from the hero on both sizes
#   b*   9.9 ->  5.6, L 0.626 -> 0.617                -- cooler and no brighter; the thief stays
#                                                        strictly brightest AND most saturated
#   all six ghost pairs >= 20 at BOTH sizes: cyan 27.7, violet 28.3, pink 22.3 (the family worst is
#   still the untouched violet-pink pair, 20.31 / 21.09)
#   U-facing sclera 7.3 % -> 9.4 % -- the cooler shadow rung is what lifts it
# WHY NOT the other two doors, both measured, neither guessable:
#   * hue > 60 (a khaki bone) walks into the CYAN ghost, which S37 turned green-teal at hue 155: at
#     the saturation a pale bone can carry, the cyan-white pair collapses 28.4 -> 18.2 -> 16.4 (probes
#     x, y). Cyan owns the whole 50-155 band; the minimum saturation that clears dE00 20 at hue 60-80
#     is 0.31-0.38 against a pale bone's 0.19. This door is COUPLED to Tim's open decision on the
#     "cyan" ghost (HANDOFF S37 CLOSE section 4.3) -- re-hue cyan and the bone band opens.
#   * a COOL bone (negative b*) clears all six pairs only by rendering BRIGHTER than the thief
#     (probes d, f: L 0.661 / 0.663 against his 0.638, so the hierarchy fails); at ghost brightness
#     violet takes the pair (probe e, 18.07). It also breaks the cool-sclera stencil: a cool body's
#     own highlights land within dE00 15 of the #eef2ff eye, and the eye reading doubles to a false
#     24.7 % (probe d) -- S37 chose a COOL sclera precisely because the body was warm.
#   * -10 L is reachable (probe z7 lands L* 66.0 -> 56.6) but it costs the PINK pair its margin
#     (20.74 at 12 px, 0.74 off the floor) and it drags the drawn hue UP to 26 -- i.e. it buys value
#     separation by making the hue collision worse, which is the opposite of the finding's intent.
#   The window left for this ghost is drawn hue 15-25: pink (344.9) closes it from below and cyan
#   closes it from above. #a68c28 sits at the bottom of that window.
# S37 pass 5 re-cut the four pigments AGAIN, and this time against a different instrument: the two
# re-reviews judged the DRAWN sprite on the lit board, not the sheet, and on the drawn sprite pink and
# white measured dE00 19.5 (they merged into one cream blob) and cyan read sage-grey. The moves:
#  · CYAN goes green-teal (#2fe0d8 -> #11b083). A blue-cyan cannot survive a (1.00, 0.52, 0.22) sun --
#    the light has almost no blue for it to return -- but a GREEN keeps its channel, because the sun
#    still carries 0.52 of it. Hue is the fix; saturation was never the knob.
#  · PINK goes true magenta and DARK (#d94a7e -> #961050). The cohesion re-review measured it on the
#    board at #e1654d, hue 10 -- CORAL, inside the lava's own 0-30 band and colliding with the thief
#    at 21.6 -- because the engine's drawLavaBounce adds a warm pass on top of an already-warm pink.
#    Going magenta buys the headroom that warm pass eats.
#  · WHITE stays the warm cream but comes down in value, and pink is set 0.12 of L BELOW it, which is
#    what finally separates them at 12 px.
#  · every ghost sits below the thief in BOTH L and S: the hero is the brightest thing on the board.
# Two decisions inside those twelve hexes, both measured, neither obvious:
#  · VIOLET IS NOW A BLUE-VIOLET (#6f7ef5, rendered hue 258 where S35 rendered 282). Under a
#    saturated orange sun every pigment is pulled toward the red end, and violet and pink -- 63 deg
#    apart as pigments -- landed 42 deg apart as renders and measured dE00 15.9 at 40 px. Value alone
#    did not fix it either: every setting that made violet dark enough to separate also put it under
#    the 3:1 floor against the lane, and every setting that lifted it merged it into pink again
#    (four probes, 17.6 / 19.0 / 19.5 / 19.8). Pushing the PIGMENT into blue is what buys the hue
#    distance back on the far side of the sun: worst pair 22.7 (band >= 20), all six clear.
#  · EVERY HEM RUNG IS CHOSEN SO strength 1.6 DOES NOT CLIP TO WHITE. S35's rungs (#76f9e3 / #eabbfb
#    / #fdb9d5 / #fff0d0) all multiply past 1.0 in every channel at the shipped emissive strength, so
#    the accent rung rendered as white glare rather than as the ghost's own colour -- the same defect
#    class as the blown bodies, one node further down.
S37_EYE = '#eef2ff'              # 4 · a COOL self-lit sclera. Two jobs: at 31 px a cool white on a
                                 # warm body is the only thing that reads as an eye, and it gives
                                 # tools/art-qc.py a stencil it can trust -- S35's exclusion was a
                                 # dE00 16 ball round a warm cream, which swallows a cream GHOST.
S37_RIM_HEX = '#ff9a52'          # A7's ember, 5.14:1 against the graded lane #612c41
# S37 pass 8 · '#2A2230' -> '#503f50', AND w_dark 0.05 -> 1.00, which is the change that matters:
# at w_dark 0.05 this hex was multiplied down to #020203 and the warden had no albedo at all -- what
# you saw was pure specular and rim, which is why every earlier probe of his BASE COLOUR was a dead
# knob. #503f50 is the reviewers' own second plum-basalt hex (#2A2230 / #4a3a4a family), one step
# lighter, at FULL strength. See section 13 for why the play gate forced this and why the cooler
# direction the decision asked for makes 1c worse, measured.
S37_WARDEN_BASE = os.environ.get('SWOOBAH_S37_WBASE', '#503f50')   # the warden's albedo, scaled by w_dark

S37_E = {
    # ---- THE SUN. ONE energy for every body; s37_body_exposure() never scales it.
    #      S35 ran this light at 110 for the ghosts and 650 for everyone else. That one asymmetry is
    #      the cohesion break both reviewers measured, and removing it is the pass.
    'under': 1250.0, 'under_size': 2.6, 'under_x': 0.0, 'under_y': -2.4, 'under_z': -3.4,
    # ---- the dim warm key, top-left. Kept where S35 put it; the LEVEL fell 200 -> 90 and the colour
    #      went from (1.00,0.93,0.82) to (1.00,0.94,0.86), because a yellower key pushed the thief's
    #      rendered hue from 28 to 42 (measured) -- he is the family reference and must not drift.
    'key': 90.0, 'key_size': 7.0, 'key_x': -3.0, 'key_y': -4.5, 'key_z': 5.0,
    # ---- the ONE crisp specular, moved DOWN and to camera-front so its blob sits on the lower
    #      camera-facing surface (the surface the magma actually hits), not on the crown.
    'spec': 95.0, 'spec_size': 0.5, 'spec_x': -1.9, 'spec_y': -3.3, 'spec_z': -0.9,
    # ---- the ember rim light, behind AND below
    'rim': 560.0, 'rim_size': 4.0, 'rim_x': 0.0, 'rim_y': 2.6, 'rim_z': -1.5,
    # ---- the CAVE's own ambient. The plate's darkest cobbles are still PLUM, not black, because the
    #      cave bounces a cool violet back into every shadow; the cast had a near-black world
    #      (0.05,0.04,0.07 at strength 1) and so its darks went neutral brown under an orange sun.
    #      2.0 is the setting where the thief lands dE00 7.4 off his own S35 colour; 5.0 was probed
    #      and it flattens the whole pass (lightTB goes POSITIVE on three of four ghosts).
    'world': 2.0,
    # ---- the low cool fill, camera-right
    # 130, not 90: the two bodies that lose the most chroma to an orange sun are the two cool ones,
    # and the cool fill is the only light in the rig that gives them any blue back. At 90 the drawn
    # violet-pink pair measured dE00 19.6 and would not clear 20 at any pigment; at 130 it is 21.1.
    'fill': 130.0, 'fill_size': 6.0, 'fill_x': 2.8, 'fill_y': -3.6, 'fill_z': 0.5,
    # ---- the rim SHADER (S35's finding: a rim light cannot rim a body of revolution)
    'g_rimshade': 14.0, 'g_rim_pow': 1.6, 'g_rim_lo': 0.38,
    't_rimshade': 6.0, 't_rim_pow': 1.6, 't_rim_lo': 0.36,
    'w_rimshade': 48.0, 'w_rim_pow': 1.5, 'w_rim_lo': 0.34,
    # the vertical gradient the rim strength is multiplied by: TOP of the body -> `grad_top` of full
    # strength, BOTTOM -> 1.0. This is what turns "a halo" into "lava catching the underside".
    'grad_top': 0.06, 'grad_z_top': 1.20, 'grad_z_bot': -1.00,
    # ---- per-body exposure of the FOUR non-sun lights (the sun is shared by law)
    'exp_ghost': 1.00, 'exp_other': 1.00,
    # the warden alone dims the KEY and the SPEC (never the sun, never the ember rim, never the cool
    # fill -- dimming those last two is what made him read as brown leather instead of black glass).
    'w_keyscale': 0.10,
    # his share of the COOL FILL. Kept at 1.0 by default (it is what gives an obsidian body coloured
    # darks instead of leather), but it is the one knob that moves the play gate's 1c ink along b*:
    # the lane is a* +30.8 / b* +4.0 and the warden's ring ink is a* +28.0 / b* +23.0, so the ONLY
    # separation 1c has is the b* gap -- and blue is what closes it.
    'w_fillscale': 0.10,
    # his share of the sun. Left at 1.00: "the same energy for every character" is the pass, and it
    # is his ALBEDO, not his exposure, that makes him the darkest thing on the board.
    'w_sunscale': 1.00,
    # ---- the warden's obsidian
    'w_tint': 1.00,         # how far his GLB's brown-gold texture is pulled onto the plum
    'w_dark': 1.00,         # and how far that plum itself is taken down (S37d: 0.05 -- see above)
    # ---- the eyes are self-lit: a Mario Party sclera is a white disc, and under a magma key an
    #      albedo-only eye renders as a warm cream at L 0.7 and the face stops reading at 31 px
    'eye_emit': 0.7, 'pupil_emit': 0.0,
    # ---- the faces. S37 pass 5: the eyes move from the FRONT of the skirt onto the TOP OF THE DOME.
    #      The cohesion re-review: "the U sheet ships a blank back and L/R nearly so -- Pac-Man ghosts
    #      never lose their eyes." Two spheres pressed onto the -Y face are invisible from +Y by
    #      construction; two spheres sitting ON the crown break the silhouette from every facing,
    #      which is why this is a placement change and not a size change. `eye_sz` flattens them onto
    #      a horizontal-ish surface now instead of a vertical one (the old 0.42 was a y-squash).
    'ghost_eye_scale': 1.42, 'eye_x': 0.27, 'eye_y': -0.20, 'eye_z': 0.84,
    # the pupil is placed ON THE SCLERA'S SURFACE, as an ABSOLUTE offset from the eye's centre --
    # a multiplier of the eye's own position buries it inside the ball (probed: the first round
    # rendered four eyeless white domes) because the sclera's y-radius is larger than the offset.
    'eye_sy': 0.90, 'eye_sz': 0.80, 'pupil_dy': -0.30, 'pupil_dz': 0.06,
    'thief_eye_scale': 1.35, 'thief_smile_scale': 1.20,
    # ---- the warden's VISOR. The re-review: the red band is "lost under the dark sheet, reads as a
    #      thin gold slit". Both halves of that are true -- the S37 body is far darker than the S32
    #      body the 5.0 was set against, and the ember rim runs right through the hood mouth beside
    #      it. So the emission goes up and the slit gets bigger; his BODY values are untouched.
    # THE VISOR WRAPS. The slit is one flat bar across the FRONT of a round hood, so from L or R it is
    # edge-on and has no pixels to light -- emission cannot fix that, and widening the bar past the
    # hood's radius (probed at x 2.6) pushes its ends straight through the hood as two floating red
    # slabs, which is worse than the problem. So the band gets two side segments that sit ON the
    # hood's flanks at `w_band_r`, turned to lie along the surface: a helmet band instead of a letterbox.
    'w_visor_emit': 3.0, 'w_visor_x': 1.9, 'w_visor_y': 1.8, 'w_visor_z': 1.6,
    # The band segments were probed and dropped: at the hood's own radius they render as detached
    # pink slabs beside the head (looked at, output/s37/eyes-q5.png). What replaces them is a red
    # EMISSIVE inside the hood cavity plus a red lamp there -- the hood mouth is an opening, so an
    # interior glow reads on the inner rim from L and R, which is where a flat front slit cannot.
    'w_band': 0.0,          # the side segments; 0 = off (they looked like stickers)
    'w_band_r': 0.80, 'w_band_y': -0.30, 'w_band_z': 0.576,
    'w_band_len': 0.30, 'w_band_h': 0.075, 'w_band_t': 0.05, 'w_band_deg': 52.0,
    'w_glow': 1.0, 'w_glow_r': 0.26, 'w_glow_y': -0.40, 'w_glow_z': 0.576,
    'w_glow_emit': 4.0, 'w_glow_lamp': 22.0,
    # ---- the warden's silhouette
    'w_width': 1.45,        # a ghost's drawn width x1.22 -- broad + dark + one red eye at 10 px. 1.25
                            # was probed first and lands 1.04x a ghost: the S36 warden was NARROWER
                            # than a ghost (0.81x), not equal to one, so a x1.25 mesh scale only got
                            # him back to parity. 1.55 was probed too and reads squat (looked at,
                            # output/s37/warden-width.png).
    'w_square': 0.80,       # how far the upper body is pushed toward a rounded SQUARE cross-section
    'w_sq_n': 4.0,          # the superellipse exponent (2 = circle, 4 = a squared shoulder)
    'w_sq_z0': 0.05, 'w_sq_z1': 0.45,   # the shoulder band the squaring ramps in over
}
for _kv in os.environ.get('SWOOBAH_S37_E', '').split(','):
    if '=' in _kv:
        _k, _v = _kv.split('='); S37_E[_k.strip()] = float(_v)
for _kv in os.environ.get('SWOOBAH_S37_PAL', '').split(';'):
    # cyan=#2ec0bd/#0b4a55/#76f9e3;violet=... -- a palette sweep with no edit
    if '=' in _kv:
        _c, _hx = _kv.split('='); _p = _hx.split('/')
        if len(_p) == 3: S37_GHOST[_c.strip()] = tuple(_p)


def _scale_hex(h, k):
    r, g, b, _ = hexrgb(h)
    return '#%02x%02x%02x' % tuple(int(round(min(1.0, v * k) * 255)) for v in (r, g, b))


def _emit(mat, strength):
    """Give a Principled material its own emission at its own base colour -- used for the ghosts'
    sclera, which has to stay near L 0.90 under a magma key or the face stops reading at 31 px."""
    n = _principled(mat)
    if not n or 'Emission Strength' not in n.inputs: return False
    if n.inputs['Emission Strength'].is_linked: return False
    n.inputs['Emission Color'].default_value = tuple(n.inputs['Base Color'].default_value)
    n.inputs['Emission Strength'].default_value = strength
    return True


def _rim_grad(mat):
    """Object-space vertical gradient, 1.0 at the body's BOTTOM and `grad_top` at its TOP, as a
    factor on the rim's emission strength. Object coordinates, not world: the sheets are rendered by
    spinning the ROOT through D/U/L/R, and object coords do not spin with it, so 'the underside' stays
    the underside in all four directions."""
    nt = getattr(mat, 'node_tree', None)
    if not nt: return None

    def node(name, kind):
        x = nt.nodes.get(name)
        if x is None:
            x = nt.nodes.new(kind); x.name = x.label = name
        return x
    tc = node('S37_TC', 'ShaderNodeTexCoord')
    sp = node('S37_SEP', 'ShaderNodeSeparateXYZ')
    mr = node('S37_GRAD', 'ShaderNodeMapRange'); mr.clamp = True
    mr.inputs['From Min'].default_value = S37_E['grad_z_bot']; mr.inputs['To Min'].default_value = 1.0
    mr.inputs['From Max'].default_value = S37_E['grad_z_top']; mr.inputs['To Max'].default_value = S37_E['grad_top']
    nt.links.new(tc.outputs['Object'], sp.inputs['Vector'])
    nt.links.new(sp.outputs['Z'], mr.inputs['Value'])
    return mr


def _rim_shader_s37(mat, hex_col, strength, power, lo):
    """S35's Facing -> MapRange -> ^p -> xstrength -> Emission, with S37's vertical gradient folded
    in as a second multiply. Reuses S35's own node names so it PATCHES the same chain."""
    if not _rim_shader(mat, hex_col, strength, power, lo=lo): return False
    nt = mat.node_tree
    mr = _rim_grad(mat)
    n = _principled(mat)
    ml = nt.nodes.get('S35_MUL')
    if mr is None or ml is None: return True
    g = nt.nodes.get('S37_MUL')
    if g is None:
        g = nt.nodes.new('ShaderNodeMath'); g.name = g.label = 'S37_MUL'; g.operation = 'MULTIPLY'
    nt.links.new(ml.outputs[0], g.inputs[0])
    nt.links.new(mr.outputs['Result'], g.inputs[1])
    nt.links.new(g.outputs[0], n.inputs['Emission Strength'])
    return True


def _tint(mat, hex_col, fac):
    """Pull a material's Base Color toward `hex_col` by `fac`, whether it is a constant or a linked
    IMAGE TEXTURE. The warden's GLB carries a brown-gold texture; S35's _dim() multiplied it, which
    S35 itself measured as a nearly dead knob (w_dim 0.42 / 0.55 / 1.0 -> L 0.364 / 0.366 / 0.368,
    because a multiply cannot change a hue). A MIX can, and obsidian is a hue change."""
    n = _principled(mat)
    nt = getattr(mat, 'node_tree', None)
    if not n or not nt: return False
    inp = n.inputs['Base Color']
    mix = nt.nodes.get('S37_TINT')
    if mix is None:
        mix = nt.nodes.new('ShaderNodeMix'); mix.name = mix.label = 'S37_TINT'
        mix.data_type = 'RGBA'; mix.blend_type = 'MIX'
        if inp.is_linked:
            nt.links.new(inp.links[0].from_socket, mix.inputs[6])
        else:
            mix.inputs[6].default_value = tuple(inp.default_value)
        nt.links.new(mix.outputs[2], inp)
    mix.inputs['Factor'].default_value = fac
    mix.inputs[7].default_value = srgb_to_linear(hexrgb(hex_col))
    return True


def s37_lights():
    """The rig of record. Same five objects, same names (cast.blend and four render entry points
    address them by name); the SUN moved from the top-left key to the world's own under-light."""
    O = bpy.data.objects
    E = S37_E

    def ensure(name, size):
        o = O.get(name)
        if o is None:
            l = bpy.data.lights.new(name, 'AREA')
            o = bpy.data.objects.new(name, l); bpy.context.collection.objects.link(o)
        o.data.shape = 'DISK'; o.data.size = size
        return o
    u = ensure('under_warm', E['under_size']); u.data.color = (1.00, 0.52, 0.22); u.data.energy = E['under']
    u.location = (E['under_x'], E['under_y'], E['under_z']); _aim(u)
    k = ensure('key_cool', E['key_size']); k.data.color = (1.00, 0.94, 0.86); k.data.energy = E['key']
    k.location = (E['key_x'], E['key_y'], E['key_z']); _aim(k)
    ks = ensure('key_spec', E['spec_size']); ks.data.color = (1.00, 0.80, 0.55); ks.data.energy = E['spec']
    ks.location = (E['spec_x'], E['spec_y'], E['spec_z']); _aim(ks)
    r = ensure('rim_cool', E['rim_size']); r.data.color = (1.00, 0.58, 0.26); r.data.energy = E['rim']
    r.location = (E['rim_x'], E['rim_y'], E['rim_z']); _aim(r)
    r2 = ensure('rim_high', 4.0); r2.data.energy = 0.0
    f = ensure('fill_cool', E['fill_size']); f.data.color = (0.62, 0.72, 1.00); f.data.energy = E['fill']
    f.location = (E['fill_x'], E['fill_y'], E['fill_z']); _aim(f)
    w = bpy.context.scene.world
    if w and w.use_nodes and 'Background' in w.node_tree.nodes:
        w.node_tree.nodes['Background'].inputs['Strength'].default_value = E['world']


def s37_body_exposure(who):
    """Scale the four NON-SUN lights for the body about to render. `under_warm` is deliberately not
    in this list: 'the same energy for every character' is the whole point of the pass."""
    if not S37_LOOK: return
    k = S37_E['exp_ghost'] if str(who).startswith('ghost') else S37_E['exp_other']
    kk = S37_E['w_keyscale'] if str(who).startswith('warden') else 1.0
    # the warden dims the KEY and the SPEC only: the cool FILL and the ember RIM are what give an
    # obsidian body its coloured darks and its one hot edge, and dimming them made him leather.
    ww = str(who).startswith('warden')
    for name, base, sc in (('key_cool', 'key', kk), ('key_spec', 'spec', kk),
                           ('rim_cool', 'rim', 1.0),
                           ('fill_cool', 'fill', S37_E['w_fillscale'] if ww else 1.0)):
        o = bpy.data.objects.get(name)
        if o: o.data.energy = S37_E[base] * k * sc
    u = bpy.data.objects.get('under_warm')
    if u:
        u.data.energy = S37_E['under'] * (S37_E['w_sunscale'] if str(who).startswith('warden') else 1.0)
        u.data.color = (1.0, 0.52, 0.22)


_S37_BASIS = {}


def _mesh_basis(ob):
    """Remember a mesh's undeformed vertex coordinates once, so every deform below is idempotent and
    a second render call in the same Blender session cannot compound it."""
    key = ob.name
    if key not in _S37_BASIS:
        _S37_BASIS[key] = [tuple(v.co) for v in ob.data.vertices]
    return _S37_BASIS[key]


def s37_warden_silhouette():
    """3 · broad + dark + one red eye at 10 px, instead of domed + pale + coloured.

    Two terms, both radial-outward only (no folding, no self-intersection):
      SQUARE   in the shoulder band the cross-section is pushed from a circle toward a superellipse
               of exponent `w_sq_n` -- the corners move out, the flats stay -- so the shoulders read
               as a slab instead of a dome.
      WIDE     the whole body is scaled x`w_width` on its own X. The direction sheets are rendered by
               spinning the ROOT about Z, so this is a body-local width: he is broad seen from the
               front and from behind, and no wider than before seen from the side, which is what a
               square-shouldered figure actually does.
    Vertex-level, on the mesh, never on the root -- the gait keys are root transforms and are
    untouched, so every S36 pose is bit-for-bit the pose it was."""
    ob = bpy.data.objects.get('wardenglb_mesh')
    if not ob: return False
    basis = _mesh_basis(ob)
    E = S37_E
    n, kw, ks = E['w_sq_n'], E['w_width'], E['w_square']
    zlo, zhi = E['w_sq_z0'], E['w_sq_z1']
    for v, (x0, y0, z0v) in zip(ob.data.vertices, basis):
        r = math.hypot(x0, y0)
        x, y = x0, y0
        if r > 1e-6 and ks > 0:
            w = 0.0 if z0v <= zlo else (1.0 if z0v >= zhi else (z0v - zlo) / (zhi - zlo))
            w = w * w * (3 - 2 * w)                                   # smoothstep
            c, s_ = x0 / r, y0 / r
            se = (abs(c) ** n + abs(s_) ** n) ** (-1.0 / n)           # 1 on the axes, 2^(1/n) at 45
            f = 1.0 + w * ks * (se - 1.0)
            x, y = x0 * f, y0 * f
        v.co = (x * kw, y, z0v)
    ob.data.update()
    return True


def s37_faces():
    """4/5 · the faces. The ghosts' sclera and the thief's cyan glasses are geometry, not texture, so
    this is a scale AND a placement on the eye objects -- both inside the body's silhouette in D, so
    the family bbox does not move.

    NB anything set here is set BEFORE the clip rigs key, never after: `key_clips` in
    blender-clips-ghost.py and `key_warden_clips` in blender-clips-warden.py both read the CURRENT
    value as the base their multipliers are relative to and then keyframe it, so a look pass that runs
    afterwards is silently overwritten at render time. That ordering cost 112 red anchors once."""
    E = S37_E
    ex, ey, ez = E['eye_x'], E['eye_y'], E['eye_z']
    for c in ('cyan', 'violet', 'pink', 'white'):
        for sgn, tag in ((+1, '+0'), (-1, '-0')):
            e = bpy.data.objects.get('ghost_%s_eye%s' % (c, tag))
            if e:
                e.location = (sgn * ex, ey, ez)
                e.scale = (E['ghost_eye_scale'], E['ghost_eye_scale'] * E['eye_sy'], E['ghost_eye_scale'] * E['eye_sz'])
            p = bpy.data.objects.get('ghost_%s_pupil%s' % (c, tag))
            if p:
                p.location = (sgn * ex * 1.04, ey + E['pupil_dy'], ez + E['pupil_dz'])
                p.scale = (E['ghost_eye_scale'], E['ghost_eye_scale'], E['ghost_eye_scale'])
    for nme in ('thiefglb_eye0', 'thiefglb_eye1'):
        o = bpy.data.objects.get(nme)
        if o: o.scale = (E['thief_eye_scale'], 0.5, E['thief_eye_scale'])
    o = bpy.data.objects.get('thiefglb_smile')
    if o: o.scale = (E['thief_smile_scale'], 0.5, 0.7 * E['thief_smile_scale'])
    return True


def _s37_visor_glow():
    """The red inside the hood. An emissive ball in the cavity plus a small red lamp at the same
    place: the ball is what the L/R camera sees through the hood's mouth, the lamp is what makes the
    inner rim itself go red so the opening reads as lit rather than as a decal."""
    E = S37_E
    root = bpy.data.objects.get('wardenglb_root')
    if root is None: return False
    name = 'wardenglb_glow'
    o = bpy.data.objects.get(name)
    if o is None:
        bpy.ops.mesh.primitive_uv_sphere_add(radius=1.0, segments=24, ring_count=16)
        o = bpy.context.active_object; o.name = name
        for pp in o.data.polygons: pp.use_smooth = True
        o.parent = root
    mm = bpy.data.materials.get('s37_visor_glow') or mat_emissive('s37_visor_glow', MAT['warden']['visor'], E['w_glow_emit'])
    mm.node_tree.nodes['EMIT'].inputs['Strength'].default_value = E['w_glow_emit']
    mm.node_tree.nodes['EMIT'].inputs['Color'].default_value = srgb_to_linear(hexrgb(MAT['warden']['visor']))
    o.data.materials.clear(); o.data.materials.append(mm)
    o.location = (0.0, E['w_glow_y'], E['w_glow_z'])
    o.scale = (E['w_glow_r'],) * 3
    o.hide_render = (E['w_glow'] <= 0)
    ln = bpy.data.objects.get('wardenglb_glowlamp')
    if ln is None:
        l = bpy.data.lights.new('wardenglb_glowlamp', 'POINT')
        ln = bpy.data.objects.new('wardenglb_glowlamp', l); bpy.context.collection.objects.link(ln)
        ln.parent = root
    ln.data.color = hexrgb(MAT['warden']['visor'])[:3]
    ln.data.energy = E['w_glow_lamp'] if E['w_glow'] > 0 else 0.0
    ln.data.shadow_soft_size = 0.12
    ln.location = (0.0, E['w_glow_y'], E['w_glow_z'])
    return True


def _s37_visor_band():
    """The two side segments of the warden's visor band. Created here, never in cast.blend (the S32 R3
    rule: the .blend is never re-saved), idempotent by name, parented to the same root so every gait
    key and every clip pose carries them for free."""
    E = S37_E
    root = bpy.data.objects.get('wardenglb_root')
    mat = None
    for m in bpy.data.materials:
        if m.name.startswith('wardenglb_visor'): mat = m; break
    if root is None or mat is None: return False
    for sgn, tag in ((+1, '+'), (-1, '-')):
        name = 'wardenglb_band' + tag
        o = bpy.data.objects.get(name)
        if o is None:
            bpy.ops.mesh.primitive_cube_add(size=1.0)
            o = bpy.context.active_object; o.name = name
            o.data.materials.clear(); o.data.materials.append(mat)
            for pp in o.data.polygons: pp.use_smooth = True
            o.parent = root
        th = math.radians(E['w_band_deg'])
        # ON the hood's surface: measured at z 0.576 the hood runs |x| 0.86 / -y 0.66 at its widest,
        # so a segment placed at a RADIUS (not at a fixed y) is the only one that sits in the skin.
        o.location = (sgn * E['w_band_r'] * math.sin(th), -E['w_band_r'] * math.cos(th), E['w_band_z'])
        o.rotation_euler = (0, 0, sgn * -th)
        o.scale = (E['w_band_len'], E['w_band_t'], E['w_band_h'])
        o.hide_render = (E['w_band'] <= 0)
    return True


_S37_APPLIED = [False]


def apply_s37_look(force=False):
    """Patch the S35 look into the S37 one. Called from the tail of apply_s35_look(), so every render
    entry point (blender-cast render/rewalk, blender-clips, -ghost, -warden) gets it for free.
    Idempotent, and it NEVER saves the .blend."""
    if not S37_LOOK: return False
    if _S37_APPLIED[0] and not force: return True
    _S37_APPLIED[0] = True
    O, M = bpy.data.objects, bpy.data.materials
    for colour in ('cyan', 'violet', 'pink', 'white'):
        mid, dark, hem = S37_GHOST[colour]
        body = O.get('ghost_%s_body' % colour)
        if body:
            for m in body.data.materials:
                if m:
                    _ramp(m, mid, dark)
                    _rim_shader_s37(m, S37_RIM_HEX, S37_E['g_rimshade'], S37_E['g_rim_pow'], S37_E['g_rim_lo'])
        disc = O.get('ghost_%s_innerhem' % colour)
        if disc:
            name = 's35_hem_%s' % colour
            mm = M.get(name) or mat_emissive(name, hem, S35_HEM_STRENGTH)
            mm.node_tree.nodes['EMIT'].inputs['Color'].default_value = srgb_to_linear(hexrgb(hem))
            mm.node_tree.nodes['EMIT'].inputs['Strength'].default_value = S35_HEM_STRENGTH
            disc.data.materials.clear(); disc.data.materials.append(mm)
            disc.location = (0.0, 0.0, S35_HEM_Z)
    for m in M:                                     # 4 · a self-lit sclera
        if m.name.startswith('ghost_eye'):
            _base_col(m, S37_EYE); _emit(m, S37_E['eye_emit'])
        elif m.name.startswith('ghost_pupil'):
            _base_col(m, MAT['ghost']['pupil']); _emit(m, S37_E['pupil_emit'])
    for on, k in (('thiefglb_mesh', 't'), ('thief_cloak', 't'), ('thief_hoodrim', 't'),
                  ('wardenglb_mesh', 'w'), ('warden_body', 'w')):
        ob = O.get(on)
        if not ob or ob.type != 'MESH': continue
        for m in ob.data.materials:
            if not m: continue
            _rim_shader_s37(m, S37_RIM_HEX, S37_E[k + '_rimshade'], S37_E[k + '_rim_pow'], S37_E[k + '_rim_lo'])
            if k == 'w':
                _tint(m, _scale_hex(S37_WARDEN_BASE, S37_E['w_dark']), S37_E['w_tint'])
                _gloss(m, S35_WARDEN[0], S35_WARDEN[1], S35_WARDEN[2], S35_WARDEN[3])
    for nme in ('wardenglb_visor', 'warden_visor'):                 # the red band, restored
        for mm in M:
            if mm.name.startswith(nme) and getattr(mm, 'node_tree', None) and 'EMIT' in mm.node_tree.nodes:
                # cast.blend CARRIES A BAKED F-CURVE on this emission (the S32/S34 clip pulse), and an
                # F-curve beats a default_value at render time -- so setting the strength here changed
                # the walk sheet and NOT the clip sheets, and warden search/withdraw/lunge f0 came out
                # 26/255 brighter than the walk f0 they are supposed to BE. Clearing the animation is
                # what makes the value the value; blender-clips-warden.py re-keys the clip pulse from
                # it on every render, idempotently, so nothing is lost.
                if mm.node_tree.animation_data: mm.node_tree.animation_data_clear()
                mm.node_tree.nodes['EMIT'].inputs['Strength'].default_value = S37_E['w_visor_emit']
                mm.node_tree.nodes['EMIT'].inputs['Color'].default_value = srgb_to_linear(hexrgb(MAT['warden']['visor']))
    for nme in ('wardenglb_slit', 'warden_slit'):
        o = O.get(nme)
        if o:
            b = _S37_BASIS.setdefault('scale:' + nme, tuple(o.scale))
            o.scale = (b[0] * S37_E['w_visor_x'], b[1] * S37_E['w_visor_y'], b[2] * S37_E['w_visor_z'])
    _s37_visor_band(); _s37_visor_glow()
    s37_warden_silhouette()
    s37_faces()
    s37_lights()
    print('S37 look applied: one sun from the magma + ember rim + obsidian warden + the faces')
    return True


# ------------------------------------------------------------------ S35 · THE WALK CYCLE
# Measured before this rewrite (docs/MOTION-QC-S35.md §H3b): a whole 1.25 s walk cycle moved the
# thief 1.44 px vertically, 0.04 px laterally and changed 3.2 % of his area, on a 63 px sprite. That
# is at or below the perception floor: the characters were rigid blobs SLIDING along the lanes, and
# that — not the frame rate, not the clip spacing — is what "chunky" was. The old cycle keyed ONE
# sinusoid on the root: a hover, a squash and a 0.4x pitch, all at one beat per cycle.
#
# A walk has TWO footfalls per cycle and it shifts weight. So:
#   BOB    local Z, TWO beats per cycle (one per footfall), WALK_BOB_GAIN x the old amplitude
#   SQUASH two beats, in phase with the bob (the body compresses as the foot lands)
#   PITCH  two beats, the old nod, kept
#   SWAY   local X, ONE per cycle — the weight going onto one foot and then the other
#   SURGE  local Y, two beats — the body speeding up and slowing down through each step. It is what
#          gives an L/R-facing walker any LATERAL screen motion at all: for a character walking left
#          the fore-aft axis IS the screen's horizontal, and the sway axis is depth.
#   ROLL   about the TRAVEL axis (local Y), one per cycle, COUNTER-PHASE to the sway: the shoulders
#          drop toward the trailing side as the hips go the other way.
#   HEM    the shape key driven -1..+1 instead of 0..1, i.e. twice the throw, at two beats.
# Every one of them is a sinusoid in t = (f-1)/frames, so frame `frames`+1 == frame 1 and the loop
# still closes by construction. FRAME 1 IS STILL THE REST POSE — every term is zero at t = 0 — which
# is what the clip rigs read their anchor off (tools/blender-clips*.py) and what the engine's
# `2b parked = only the breath moves` assertion stands on.
WALK_FRAMES = 12          # was 30. More frames of a 1.4 px cycle is still a 1.4 px cycle; the walk
                          # needed AMPLITUDE, not resolution — and 12 at a 128 box is a quarter of
                          # the texture 30 at a 256 box cost.
WALK_BOB_GAIN = 4.0       # x the old hover (thief 0.10 -> 0.40 units of travel). 3.0 was probed
                          # first and measured 3.99 drawn px of centroid travel against A1's 5.0.
WALK_SQUASH_GAIN = 4.0    # x the old squash, and NEGATED: -sin(2ph) is stretch out of the
                          # take-off and squash into the landing, and it is still 0 at ph = 0, which
                          # is what keeps frame 1 the rest pose the clip rigs anchor on
WALK_PITCH_GAIN = 1.6     # x the old 0.4 tilt factor
WALK_SWAY_FRAC = 0.75     # of hover, local X, +/-
WALK_SURGE_FRAC = 0.60    # of hover, local Y, +/-
WALK_ROLL_DEG = 4.0       # about the travel axis, +/-


# ------------------------------------------------------------------ S36 · THE GLIDE (squid pulse)
# Tim, looking at the S35 gait: "elke stap ziet er nu een beetje te derpy uit, te veel bounce up op
# alle characters; kunnen we een soort meer inktvis-achtige in-het-water motion hebben -- beetje
# hetzelfde wat hij nu doet maar slomer en minder vaak."
#
# So: the same CHARACTER of motion, half the frequency, no footfall beats. A squid does not step; it
# PULSES and then GLIDES. One contraction per cycle, then a long eased coast. Concretely:
#   PULSE   one beat per cycle (`ph`, never `2*ph`), and it is ASYMMETRIC: the mantle fires over
#           GLIDE_RISE of the cycle and the body coasts back down over the remaining ~70 %. That
#           asymmetry is the whole read -- a symmetric sinusoid at half the rate is just a slower
#           hop. `_pulse(t, rise, lag)` is the shape: flat 0 until `lag`, a raised-cosine rise to 1
#           at lag+rise, a raised-cosine fall back to 0 at t = 1. Zero AND flat at both ends, so the
#           loop closes and FRAME 1 IS STILL EXACTLY THE REST POSE (the anchor law: walk f0 == every
#           clip f0, and the camera gate's 2b "parked = only the breath moves").
#   SQUASH  the contraction itself, leading the lift slightly (GLIDE_SQ_RISE < GLIDE_RISE), plus a
#           gentle STRETCH in the middle of the glide (`_glide()`, a sin^2 lobe that is zero at both
#           ends of the coast) -- the mantle refilling.
#   SWAY    one lateral drift per cycle, sinusoidal, and SURGE one fore-aft drift: for an L/R-facing
#           walker the fore-aft axis IS the screen's horizontal, so the surge is what gives him any
#           lateral screen motion at all (unchanged reasoning from S35, halved rate).
#   ROLL    +/- GLIDE_ROLL_DEG about the travel axis, counter-phase to the sway. 2 deg, not 4.
#   HEM     the skirt key at 1x and LAGGING the body by GLIDE_HEM_LAG of a cycle -- the mantle
#           trails. For the ghosts that trailing skirt-flare on the pulse IS the "in water" read.
# The acceptance band moved with it (docs/MOTION-QC-S35.md A1 is superseded): vertical 2.5-3.5 px
# peak-to-peak at the drawn size, lateral 1.5-2.5, area 6-10 %, and the vertical profile must be a
# pulse (rise <= 35 % of the cycle). The dead S34 walk was 1.4 px; S35 was 5.4-7.4.
GLIDE_RISE = 0.30         # of a cycle: the jet. <= 0.35 is the acceptance; the fall is the other 70 %
GLIDE_SQ_RISE = 0.16      # the contraction leads the lift -- it is what CAUSES it
GLIDE_HEM_LAG = 0.10      # the skirt trails the body by a tenth of a cycle -- the mantle TRAILS
GLIDE_HEM_AMP = 0.50      # of the shape key's throw, on top of its rest value
GLIDE_BOB_GAIN = 2.15     # x hover. S35 was 4.0 at two beats and measured 5.4-7.4 px
GLIDE_SQUASH_GAIN = 2.00  # x squash. NB the scale below is no longer area-preserving, so this is
                          # a much smaller number than S35's 4.0 and shows MORE: 6 % squash-down, not 22 %
GLIDE_WIDE = 0.25        # how much of the squash the body gives back as width (S35: 1.0)
GLIDE_STRETCH_FRAC = 0.55 # of the squash, as a stretch through the middle of the coast
GLIDE_SWAY_FRAC = 0.62    # of hover, local X, +/-
GLIDE_SURGE_FRAC = 0.52   # of hover, local Y, +/-
GLIDE_ROLL_DEG = 2.0      # about the travel axis, +/-  (S35: 4.0)
GLIDE_PITCH_GAIN = 1.60   # x the old 0.4 tilt factor, and on the PULSE envelope, not a sinusoid
GAIT = os.environ.get('SWOOBAH_GAIT', 'glide')   # SWOOBAH_GAIT=s35 -> the shipped S35 two-beat walk


def _pulse(t, rise, lag=0.0):
    """The squid beat: 0 on [0, lag], a raised-cosine rise to 1 at lag+rise, a raised-cosine fall
    back to 0 at t = 1. Zero and stationary at t = 0 and t = 1, so the cycle loops and frame 1 is
    the rest pose exactly; `rise` sets the asymmetry (0.30 = a jet a third of the cycle long and a
    coast twice that)."""
    if t <= lag: return 0.0
    u = t - lag
    if u < rise: return 0.5 - 0.5 * math.cos(math.pi * u / rise)
    fall = 1.0 - lag - rise
    if fall <= 0: return 0.0
    return 0.5 + 0.5 * math.cos(math.pi * min(1.0, (u - rise) / fall))


def _glide(t, start):
    """A sin^2 lobe over the COAST only -- zero at t = start and at t = 1, peaking halfway between.
    The mantle refilling: a small stretch through the middle of the glide."""
    if t <= start or start >= 1.0: return 0.0
    return math.sin(math.pi * (t - start) / (1.0 - start)) ** 2


def animate(root, spec, frames=None):
    """The GLIDE cycle (S36), or the S35 two-beat walk when SWOOBAH_GAIT=s35.

    See the GLIDE_* block above for what each term is and why. `frames` defaults to WALK_FRAMES."""
    if GAIT == 's35':
        return animate_s35(root, spec, frames)
    sc = bpy.context.scene
    n = frames or WALK_FRAMES
    body, hem, emit = spec['body'], spec['hem'], spec['emit']
    # `glide_k` scales this body's own hover/squash into the glide. The four ghosts were built with
    # hover 0.13 / squash 0.05 against the GLB cast's 0.10 / 0.04, and the ghost is drawn 13 % bigger
    # on top of that, so the SAME gains put them a third over the band. Those two spec numbers cannot
    # move (animate_s35 must keep reproducing the shipped raws off them), so the multiplier lives
    # here instead. Measured, not guessed -- see the S36 table in docs/MOTION-QC-S35.md.
    k = spec.get('glide_k', 1.0)
    hov = spec['hover'] * k
    sqa = spec['squash'] * k * spec.get('glide_sq', 1.0)   # `glide_sq` on top, for a body whose
    # silhouette damps the contraction more than the GLB cast's: the ghost is a smooth dome, so a
    # given z-squash moves 34 % of it into drawn area where the thief moves 50 %. Measured.
    # The skirt pulses AROUND whatever it already reads at frame 1, never from 0: the shipped ghosts'
    # baked hem curve sits at 0.500 there (measured), and the anchor law is "walk f0 == every clip
    # f0" -- keying the hem to 0 at frame 1 changes the rest pose and breaks it. Reading the base off
    # the curve keeps f0 byte-identical AND closes the loop, which the baked curve did not: sampled
    # over 12 frames it ran 0.500 -> 0.997 -> 0.794 and then JUMPED back to 0.500 every cycle.
    hem_base = 0.0
    if hem is not None:
        sc.frame_set(1); hem_base = float(hem.value)
    for f in range(1, n + 2):
        t = (f - 1) / n; ph = 2 * math.pi * t
        sc.frame_set(f)
        p = _pulse(t, GLIDE_RISE)                     # the jet: quick up, long eased fall
        ps = _pulse(t, GLIDE_SQ_RISE)                 # the contraction, leading it
        g = _glide(t, GLIDE_SQ_RISE)                  # the coast's refill stretch
        bob = hov * GLIDE_BOB_GAIN * p
        sway = hov * GLIDE_SWAY_FRAC * math.sin(ph)
        surge = hov * GLIDE_SURGE_FRAC * math.sin(ph)
        root.location = (sway, surge, bob)
        # sq > 0 is the SQUASH (wider, shorter): the pulse. The glide lobe takes it negative = a
        # slight stretch. Both are zero at t = 0, which is what keeps frame 1 the rest pose.
        sq = sqa * GLIDE_SQUASH_GAIN * (ps - GLIDE_STRETCH_FRAC * g)
        # S35 scaled (1+sq, 1+sq, 1-1.4sq) -- a classic squash-and-stretch BULGE, which is very
        # nearly AREA-PRESERVING in projection: measured, a 22 % z-squash moved the drawn silhouette
        # by 6 %, because the xy widening gave back what the height lost. A squid does not bulge; its
        # mantle CONTRACTS. GLIDE_WIDE 0.25 keeps a hint of the bulge and lets the contraction show
        # as area, so a 6 % squash-down reads harder on screen than S35's 22 % did.
        root.scale = (1 + GLIDE_WIDE * sq, 1 + GLIDE_WIDE * sq, 1 - 1.4 * sq)
        pitch = math.radians(spec['tilt']) * (p - 0.5 * g) * 0.4 * GLIDE_PITCH_GAIN
        roll = math.radians(GLIDE_ROLL_DEG) * -math.sin(ph)
        root.rotation_euler = (pitch, roll, root.rotation_euler.z)
        root.keyframe_insert('location', frame=f); root.keyframe_insert('scale', frame=f)
        root.keyframe_insert('rotation_euler', index=0, frame=f)
        root.keyframe_insert('rotation_euler', index=1, frame=f)
        if hem is not None:
            hem.value = hem_base + GLIDE_HEM_AMP * _pulse(t, GLIDE_RISE, GLIDE_HEM_LAG)
            hem.keyframe_insert('value', frame=f)
        if emit:
            n_ = emit.node_tree.nodes['EMIT']
            n_.inputs['Strength'].default_value = spec.get('emit_base', 4.0) * (1 + 0.35 * (0.5 - 0.5 * math.cos(ph + math.pi)))
            n_.inputs['Strength'].keyframe_insert('default_value', frame=f)
    sc.frame_set(1)


def animate_s35(root, spec, frames=None):
    """The SHIPPED S35 walk, kept verbatim as the control: SWOOBAH_GAIT=s35 re-renders it and it
    must reproduce output/blender/{thiefglb_s35,wardenglb_s35,ghost*}/ byte for byte, which is what
    proves a glide render differs by the KEYS and by nothing else."""
    sc = bpy.context.scene
    n = frames or WALK_FRAMES
    body, hem, emit = spec['body'], spec['hem'], spec['emit']
    hov = spec['hover']
    if hem is not None:
        try: hem.slider_min = -1.0     # the hem swings BOTH ways now, so the key needs the range
        except Exception: pass
    for f in range(1, n + 2):
        t = (f - 1) / n; ph = 2 * math.pi * t
        sc.frame_set(f)
        bob = hov * WALK_BOB_GAIN * (0.5 - 0.5 * math.cos(2 * ph))      # two footfalls
        sway = hov * WALK_SWAY_FRAC * math.sin(ph)                       # one weight shift a cycle
        surge = hov * WALK_SURGE_FRAC * math.sin(2 * ph)                 # fore-aft, two a cycle
        root.location = (sway, surge, bob)
        sq = -spec['squash'] * WALK_SQUASH_GAIN * math.sin(2 * ph)
        root.scale = (1 + sq, 1 + sq, 1 - 1.4 * sq)
        pitch = math.radians(spec['tilt']) * math.sin(2 * ph) * 0.4 * WALK_PITCH_GAIN
        roll = math.radians(WALK_ROLL_DEG) * -math.sin(ph)                # counter-phase to the sway
        root.rotation_euler = (pitch, roll, root.rotation_euler.z)
        root.keyframe_insert('location', frame=f); root.keyframe_insert('scale', frame=f)
        root.keyframe_insert('rotation_euler', index=0, frame=f)
        root.keyframe_insert('rotation_euler', index=1, frame=f)
        if hem is not None:
            hem.value = math.sin(2 * ph + math.pi * 0.5); hem.keyframe_insert('value', frame=f)
        if emit:
            n_ = emit.node_tree.nodes['EMIT']
            n_.inputs['Strength'].default_value = spec.get('emit_base', 4.0) * (1 + 0.35 * (0.5 - 0.5 * math.cos(ph + math.pi)))
            n_.inputs['Strength'].keyframe_insert('default_value', frame=f)
    sc.frame_set(1)


def animate_old(root, spec, frames=FRAMES):
    """The PRE-S35 walk cycle, kept verbatim as the control render: re-keyed and rendered it must
    reproduce the shipped raws in output/blender/<tag>/ byte for byte, which is what proves a new
    walk render differs by the KEYS and by nothing else (light, post, camera, model)."""
    sc = bpy.context.scene
    hem, emit = spec['hem'], spec['emit']
    for f in range(1, frames + 2):
        t = (f - 1) / frames; ph = 2 * math.pi * t
        sc.frame_set(f)
        root.location = (0, 0, spec['hover'] * (0.5 - 0.5 * math.cos(ph)))
        sq = spec['squash'] * math.sin(ph)
        root.scale = (1 + sq, 1 + sq, 1 - 1.4 * sq)
        root.rotation_euler = (math.radians(spec['tilt']) * math.sin(ph) * 0.4, 0, root.rotation_euler.z)
        root.keyframe_insert('location', frame=f); root.keyframe_insert('scale', frame=f); root.keyframe_insert('rotation_euler', index=0, frame=f)
        if hem is not None:
            hem.value = 0.5 - 0.5 * math.cos(ph + math.pi * 0.5); hem.keyframe_insert('value', frame=f)
        if emit:
            n_ = emit.node_tree.nodes['EMIT']
            n_.inputs['Strength'].default_value = spec.get('emit_base', 4.0) * (1 + 0.35 * (0.5 - 0.5 * math.cos(ph + math.pi)))
            n_.inputs['Strength'].keyframe_insert('default_value', frame=f)
    sc.frame_set(1)


# ------------------------------------------------------------------ S35 · the 48-fps clip re-key
def _fcurves_of(ad):
    """Every F-curve on an animation_data's action. Blender 5's SLOTTED actions dropped
    `Action.fcurves`; the curves live on layer -> strip -> channelbag(slot). The 4.x attribute is
    still tried first so this file keeps working on an older Blender."""
    if not ad or not ad.action: return []
    act = ad.action
    if hasattr(act, 'fcurves'): return list(act.fcurves)
    slot = getattr(ad, 'action_slot', None)
    out = []
    for layer in act.layers:
        for strip in layer.strips:
            cb = None
            if slot is not None:
                try: cb = strip.channelbag(slot)
                except Exception: cb = None
            if cb is None:
                bags = getattr(strip, 'channelbags', None)
                cb = bags[0] if bags else None
            if cb: out.extend(cb.fcurves)
    return out


def _actions_of(root, visor_mat=None):
    """Every F-curve a clip's keys can live on: the root's own, the visor material's node tree, and
    (S35, the ghosts) every CHILD object's -- the ghost clips key the eye and pupil scales/locations
    on their own objects, so a time_stretch that only walked the root would drop the eye acting and
    leave the pupils frozen at whatever the last key before the stretch left them."""
    out = list(_fcurves_of(root.animation_data))
    for c in root.children_recursive:
        out.extend(_fcurves_of(c.animation_data))
    if visor_mat:
        m = bpy.data.materials.get(visor_mat)
        nt = m.node_tree if m else None
        if nt: out.extend(_fcurves_of(nt.animation_data))
    return out


def time_stretch(root, visor_mat, a, b, frames, base):
    """Re-time the clip keyed on frames [a, b] onto [base, base + frames - 1] and return the new range.

    S35 Option B: the four clips that STROBE (up to 54 % of the silhouette in one 41.7 ms step) are
    re-keyed at 48 fps over the SAME duration. Nothing about the acting changes — the same key VALUES
    are re-inserted at k = (frames - 1) / (b - a) times the spacing, so the curve is the identical
    shape, uniformly time-scaled, and Blender's interpolation supplies the true in-betweens the
    engine then plays at frames/durationMs instead of a global 24. The new range is written into
    frames nothing else uses so it can never collide with the neighbouring clip's own keys (the
    doubled `hit` would have run straight through `celebrate`).
    """
    k = (frames - 1) / float(b - a)
    moved = 0
    for fc in _actions_of(root, visor_mat):
        pts = [(p.co[0], p.co[1]) for p in fc.keyframe_points if a - 0.001 <= p.co[0] <= b + 0.001]
        for x, y in pts:
            fc.keyframe_points.insert(base + (x - a) * k, y)
        moved += len(pts)
        fc.update()
    assert moved, 'time_stretch found no keys in %d..%d — the clip was never keyed' % (a, b)
    print('  time-stretched %d..%d -> %d..%d  (k = %.5f, %d frames)' % (a, b, base, base + frames - 1, k, frames))
    return base, base + frames - 1


# the spec import_glb() hands back, reconstructed for a root that is already in cast.blend — the
# imported meshes carry no rig, so the walk is entirely these four numbers plus the WALK_* gains
GLB_SPEC = {'body': None, 'hem': None, 'emit': None, 'hover': 0.10, 'squash': 0.04, 'tilt': 4.0}
# and the PROCEDURAL ghost's — build_ghost() hands back different numbers, and the shipped ghost
# sheets (assets/ghost-<colour>, tag `ghost`) are the procedural body, not the GLB one. Verified by
# reading ghost_cyan_root's saved fcurves at frames 1/8/16/24: hover 0.13, squash 0.05.
GHOST_SPEC = {'body': None, 'hem': None, 'emit': None, 'hover': 0.13, 'squash': 0.05, 'tilt': 4.0,
              # S36: the ghost's own hover/squash are 30 %/25 % over the GLB cast's and he is drawn
              # 13 % bigger again -- unscaled he measured 4.1 px / 12.5 % against a 2.5-3.5 / 6-10
              # band. 0.70 is the measured landing, not a guess.
              'glide_k': 0.76, 'glide_sq': 1.70}
# The WARDEN is the same GLB rig as the thief and the same hover/squash/tilt -- what differs is
# that he is DRAWN 16 % bigger (73.3 px against 63.2), so the identical keys measure 3.7 px of
# vertical travel against the thief's 3.1 and put him over the band's 3.5 ceiling. His glide_k is
# the only thing in here that is his; every S35/--old control still reads GLB_SPEC's numbers.
WARDEN_SPEC = dict(GLB_SPEC, glide_k=0.90)
SPECS = {'glb': GLB_SPEC, 'warden': WARDEN_SPEC, 'ghost': GHOST_SPEC}


def rewalk(who, dirs='D,U,L', frames=None, pitch=0.0, tag=None, old=False, spec='glb'):
    """Re-key the walk on an ALREADY BUILT root in cast.blend and render it. NEVER saves the .blend.

        blender -b output/blender/cast.blend --python tools/blender-cast.py -- rewalk thiefglb D,U,L
        blender -b output/blender/cast.blend --python tools/blender-cast.py -- rewalk wardenglb D,U,L --pitch 13 --tag wardenglb_loom
        blender -b output/blender/cast.blend --python tools/blender-cast.py -- rewalk ghost_cyan D,U,L --tag ghost_s35
        ... --old --frames 30 --tag <ctrl>      the control: reproduces the shipped raws

    `spec` picks whose hover/squash/tilt the WALK_* gains multiply: 'glb' for the thief and the
    warden, 'ghost' for the four procedural ghost bodies (they were built with different numbers, and
    the --old control proves it: the wrong spec is off by ~1.7/255 mean, the right one by 0).
    """
    n = (frames or (FRAMES if old else WALK_FRAMES))
    root = bpy.data.objects[who + '_root']
    sp = dict(SPECS['glb' if (old or GAIT == 's35') and spec == 'warden' else spec])
    if not old and GAIT != 's35' and spec == 'ghost':
        # S36 · THE SKIRT. build_ghost() gives the body a 'hem_sway' shape key and build_all() keyed
        # it, but rewalk has always rebuilt the spec with hem=None, so every re-rendered ghost walk
        # since S32 has played whatever hem curve was baked into cast.blend at build time. The
        # trailing skirt-flare on the pulse is the whole "in water" read Tim asked for, so the glide
        # path looks the key up on the mesh instead. Only the glide path: the s35/--old controls must
        # keep reproducing the shipped raws, and they do that by leaving the baked curve alone.
        b = bpy.data.objects.get(who + '_body')
        ks = b.data.shape_keys if b and b.data.shape_keys else None
        sp['hem'] = ks.key_blocks.get('hem_sway') if ks else None
        print('  hem_sway', 'keyed' if sp['hem'] else 'NOT FOUND on ' + who + '_body')
    (animate_old if old else animate)(root, sp, n)
    render(who, dirs, n, pitch, tag)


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
    apply_s35_look(); s35_body_exposure(who); s37_body_exposure(who)
    if not S37_LOOK:      # S37 gives every body the SAME sun; s37_body_exposure() has already set it
        warm = bpy.data.objects['under_warm'].data
        if who.startswith('ghost'): warm.energy = S35_E['warm_ghost'] if S35_LOOK else 260; warm.color = (1.0, 0.75, 0.55)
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
    elif a[0] == 'rewalk':
        # rewalk <root> [dirs] [--frames n] [--pitch deg] [--tag outdir] [--old]
        def _o(n, dv):
            return a[a.index(n) + 1] if n in a else dv
        rewalk(a[1], a[2] if len(a) > 2 and not a[2].startswith('--') else 'D,U,L',
               int(_o('--frames', 0)) or None, float(_o('--pitch', 0.0)), _o('--tag', None), '--old' in a,
               _o('--spec', 'ghost' if a[1].startswith('ghost') else 'warden' if a[1].startswith('warden') else 'glb'))
    elif a[0] == 'build':
        build_all()
