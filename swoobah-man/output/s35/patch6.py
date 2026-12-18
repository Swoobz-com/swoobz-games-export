import io
p = 'tools/blender-cast.py'
s = io.open(p, encoding='utf-8', newline='').read()

old = """         'fill_x': 2.8, 'fill_y': -4.0, 'fill_z': 1.2}"""
new = """         'fill_x': 2.8, 'fill_y': -4.0, 'fill_z': 1.2,
         # A5 asks for a RIM. A rim built out of LIGHTS cannot deliver one on these bodies: they are
         # bodies of revolution, so their silhouette normals sweep through every direction in the
         # plane perpendicular to the camera, and any single light only ever grazes one arc of that
         # outline. Measured, on the ghost, with the spec's rim light behind and below: -0.098 at
         # 240 W, -0.040 at 900 W, -0.043 with a second rim moved high. The band is >= +0.06.
         # So the rim is a VIEW-SPACE FRESNEL on the material -- Layer Weight (Facing) ^ p, scaled,
         # into the Principled's Emission Strength, with the ghost's own third rung (A1 calls that
         # hex "rim / hem emissive") as the colour. It lights the WHOLE outline by construction and
         # it is still "detail as shapes": no texture, no noise, one term.
         'rimshade': 1.0, 'rimshade_w': 1.0, 'rim_pow': 3.0, 'rim_blend': 0.30}"""
assert s.count(old) == 1
s = s.replace(old, new)

old = """def _base_col(mat, hex_col):"""
new = """def _rim_shader(mat, hex_col, strength, power=None, blend=None):
    \"\"\"A view-space Fresnel rim baked into the material's own emission (see S35_E['rimshade']).\"\"\"
    n = _principled(mat)
    nt = getattr(mat, 'node_tree', None)
    if not n or not nt or 'Emission Strength' not in n.inputs: return False
    power = S35_E['rim_pow'] if power is None else power
    blend = S35_E['rim_blend'] if blend is None else blend

    def node(name, kind):
        x = nt.nodes.get(name)
        if x is None:
            x = nt.nodes.new(kind); x.name = x.label = name
        return x
    lw = node('S35_LW', 'ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = blend
    pw = node('S35_POW', 'ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = power
    ml = node('S35_MUL', 'ShaderNodeMath'); ml.operation = 'MULTIPLY'; ml.inputs[1].default_value = strength
    nt.links.new(lw.outputs['Facing'], pw.inputs[0])
    nt.links.new(pw.outputs[0], ml.inputs[0])
    nt.links.new(ml.outputs[0], n.inputs['Emission Strength'])
    n.inputs['Emission Color'].default_value = srgb_to_linear(hexrgb(hex_col))
    return True


def _base_col(mat, hex_col):"""
assert s.count(old) == 1
s = s.replace(old, new)

old = """            for m in body.data.materials:
                if m: _ramp(m, mid, dark); _gloss(m)"""
new = """            for m in body.data.materials:
                if m: _ramp(m, mid, dark); _gloss(m); _rim_shader(m, hem, S35_E['rimshade'])"""
assert s.count(old) == 1
s = s.replace(old, new)

old = """    for on, shader in (('thiefglb_mesh', None), ('wardenglb_mesh', S35_WARDEN),
                       ('thief_cloak', None), ('thief_hoodrim', None), ('warden_body', S35_WARDEN)):
        ob = O.get(on)
        if not ob or ob.type != 'MESH': continue
        for m in ob.data.materials:
            if m: _gloss(m, *(shader or ()))"""
new = """    # A7 gives the warden's rim colour as #ff9a52 (5.14:1 against the graded lane); the thief takes
    # the same warm lava rim, which is where the world's only warm light comes from.
    for on, shader, rimc, rims in (('thiefglb_mesh', None, '#ff9a52', S35_E['rimshade']),
                                   ('wardenglb_mesh', S35_WARDEN, '#ff9a52', S35_E['rimshade_w']),
                                   ('thief_cloak', None, '#ff9a52', S35_E['rimshade']),
                                   ('thief_hoodrim', None, '#ff9a52', S35_E['rimshade']),
                                   ('warden_body', S35_WARDEN, '#ff9a52', S35_E['rimshade_w'])):
        ob = O.get(on)
        if not ob or ob.type != 'MESH': continue
        for m in ob.data.materials:
            if m: _gloss(m, *(shader or ())); _rim_shader(m, rimc, rims)"""
assert s.count(old) == 1
s = s.replace(old, new)
io.open(p, 'w', encoding='utf-8', newline='\n').write(s)
print('ok')
