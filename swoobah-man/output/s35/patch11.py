import io
p = 'tools/blender-cast.py'
s = io.open(p, encoding='utf-8', newline='').read()

old = """def _rim_shader(mat, hex_col, strength, power=None, blend=None):
    \"\"\"A view-space Fresnel rim baked into the material's own emission (see S35_E['rimshade']).\"\"\"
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
    pw = node('S35_POW', 'ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = power
    ml = node('S35_MUL', 'ShaderNodeMath'); ml.operation = 'MULTIPLY'; ml.inputs[1].default_value = strength
    nt.links.new(lw.outputs['Facing'], pw.inputs[0])
    nt.links.new(pw.outputs[0], ml.inputs[0])
    nt.links.new(ml.outputs[0], n.inputs['Emission Strength'])
    n.inputs['Emission Color'].default_value = srgb_to_linear(hexrgb(hex_col))
    return True"""

new = """def _rim_shader(mat, hex_col, strength, power=None, blend=None, lo=0.0):
    \"\"\"A view-space rim baked into the material's own emission (see S35_E['rimshade']).

    Facing -> MapRange(lo..1 -> 0..1, clamped) -> ^power -> xstrength -> Emission Strength.

    The MAP RANGE is the load-bearing part and it was added after looking at the warden: a bare
    Facing^p term is NOT zero over the body -- a curved cloak sits at Facing ~0.5 everywhere, so
    0.5^6 x 90 is still 1.4 of emission over the whole character, and he rendered golden-brown at
    every setting (output/s35/warden-look.png, warden-look3.png, six variants). Clamping the term to
    zero below `lo` makes the rim a BAND at the silhouette instead of a wash.\"\"\"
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
    return True"""
assert s.count(old) == 1
s = s.replace(old, new)

old = """         'g_rimshade': 1.8, 'g_rim_pow': 1.5, 'g_coat': 0.50, 'g_coat_rough': 0.04, 'g_rough': 0.34,
         't_rimshade': 1.8, 't_rim_pow': 1.5, 't_coat': 0.25, 't_coat_rough': 0.12, 't_rough': 0.34,"""
new = """         'g_rimshade': 1.8, 'g_rim_pow': 1.5, 'g_coat': 0.50, 'g_coat_rough': 0.04, 'g_rough': 0.34,
         'g_rim_lo': 0.0, 't_rim_lo': 0.0, 'w_rim_lo': 0.72,
         't_rimshade': 1.8, 't_rim_pow': 1.5, 't_coat': 0.25, 't_coat_rough': 0.12, 't_rough': 0.34,"""
assert s.count(old) == 1
s = s.replace(old, new)

old = """                    _rim_shader(m, hem, S35_E['g_rimshade'], S35_E['g_rim_pow'])"""
new = """                    _rim_shader(m, hem, S35_E['g_rimshade'], S35_E['g_rim_pow'], lo=S35_E['g_rim_lo'])"""
assert s.count(old) == 1
s = s.replace(old, new)

old = """    T = (S35_E['t_rough'], None, S35_E['t_coat'], S35_E['t_coat_rough'], S35_E['t_rimshade'], S35_E['t_rim_pow'])
    W = (S35_E['w_rough'], S35_E['w_spec'], S35_E['w_coat'], S35_E['w_coat_rough'], S35_E['w_rimshade'], S35_E['w_rim_pow'])"""
new = """    T = (S35_E['t_rough'], None, S35_E['t_coat'], S35_E['t_coat_rough'], S35_E['t_rimshade'], S35_E['t_rim_pow'], S35_E['t_rim_lo'])
    W = (S35_E['w_rough'], S35_E['w_spec'], S35_E['w_coat'], S35_E['w_coat_rough'], S35_E['w_rimshade'], S35_E['w_rim_pow'], S35_E['w_rim_lo'])"""
assert s.count(old) == 1
s = s.replace(old, new)

old = """                _gloss(m, k[0], k[1], k[2], k[3]); _rim_shader(m, '#ff9a52', k[4], k[5])"""
new = """                _gloss(m, k[0], k[1], k[2], k[3]); _rim_shader(m, '#ff9a52', k[4], k[5], lo=k[6])"""
assert s.count(old) == 1
s = s.replace(old, new)
io.open(p, 'w', encoding='utf-8', newline='\n').write(s)
print('ok')
