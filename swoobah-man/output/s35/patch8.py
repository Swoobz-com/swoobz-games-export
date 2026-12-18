import io
p = 'tools/blender-cast.py'
s = io.open(p, encoding='utf-8', newline='').read()

old = """         'w_rimshade': 14.0, 'w_rim_pow': 4.0, 'w_coat': 1.00, 'w_coat_rough': 0.02, 'w_rough': 0.28,"""
new = """         'w_rimshade': 14.0, 'w_rim_pow': 4.0, 'w_coat': 1.00, 'w_coat_rough': 0.02, 'w_rough': 0.28,
         # A7 says the warden stays the darkest thing on the board (L 0.29) AND carries a rim that
         # clears 3.0:1 against the graded lane (#ff9a52, 5.14:1). Those two cannot both come out of
         # blender-post: his `--lift` multiplies EVERY channel, so a lift low enough to hold him at
         # L 0.29 also caps his emissive rim at 0.6 of full red and it can never reach #ff9a52. So
         # his darkness moves into the SHADER (w_dim multiplies his base colour) and his post lift
         # goes back to 1.0, which is what lets the rim clip to its own hex.
         'w_dim': 0.52,"""
assert s.count(old) == 1
s = s.replace(old, new)

old = """def _base_col(mat, hex_col):"""
new = """def _dim(mat, k):
    \"\"\"Multiply a material's Base Color by k, whether it is a constant or a linked texture.\"\"\"
    n = _principled(mat)
    nt = getattr(mat, 'node_tree', None)
    if not n or not nt or k >= 0.999: return False
    inp = n.inputs['Base Color']
    mix = nt.nodes.get('S35_DIM')
    if mix is None:
        mix = nt.nodes.new('ShaderNodeMixRGB'); mix.name = mix.label = 'S35_DIM'
        mix.blend_type = 'MULTIPLY'; mix.inputs['Fac'].default_value = 1.0
        if inp.is_linked:
            src = inp.links[0].from_socket
            nt.links.new(src, mix.inputs['Color1'])
        else:
            mix.inputs['Color1'].default_value = tuple(inp.default_value)
        nt.links.new(mix.outputs['Color'], inp)
    mix.inputs['Color2'].default_value = (k, k, k, 1.0)
    return True


def _base_col(mat, hex_col):"""
assert s.count(old) == 1
s = s.replace(old, new)

old = """            if m: _gloss(m, k[0], k[1], k[2], k[3]); _rim_shader(m, '#ff9a52', k[4], k[5])"""
new = """            if m:
                _gloss(m, k[0], k[1], k[2], k[3]); _rim_shader(m, '#ff9a52', k[4], k[5])
                if k is W: _dim(m, S35_E['w_dim'])"""
assert s.count(old) == 1
s = s.replace(old, new)
io.open(p, 'w', encoding='utf-8', newline='\n').write(s)
print('ok')
