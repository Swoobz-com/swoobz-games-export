import io
p = 'tools/blender-cast.py'
s = io.open(p, encoding='utf-8', newline='').read()

old = """S35_E = {'key': 900.0, 'spec': 1600.0, 'rim': 420.0, 'fill': 180.0, 'warm_ghost': float(S35_GHOST_WARM_E)}
for _kv in os.environ.get('SWOOBAH_S35_E', '').split(','):
    if '=' in _kv:
        _k, _v = _kv.split('='); S35_E[_k.strip()] = float(_v)
S35_GHOST_WARM_E = S35_E['warm_ghost']"""
new = """S35_E = {'key': 900.0, 'spec': 1600.0, 'rim': 420.0, 'rim2': 0.0, 'fill': 180.0,
         'warm_ghost': float(S35_GHOST_WARM_E),
         # positions, flattened so a sweep can move a light without an edit
         'key_x': -3.0, 'key_y': -4.5, 'key_z': 5.0,
         'spec_x': -2.2, 'spec_y': -3.6, 'spec_z': 4.2,
         'rim_x': 0.0, 'rim_y': 2.6, 'rim_z': -0.8, 'rim_size': 4.0,
         'rim2_x': 0.0, 'rim2_y': 2.6, 'rim2_z': 2.6, 'rim2_size': 4.0,
         'fill_x': 2.8, 'fill_y': -4.0, 'fill_z': 1.2}
for _kv in os.environ.get('SWOOBAH_S35_E', '').split(','):
    if '=' in _kv:
        _k, _v = _kv.split('='); S35_E[_k.strip()] = float(_v)
S35_GHOST_WARM_E = S35_E['warm_ghost']"""
assert s.count(old) == 1
s = s.replace(old, new)

old = """    k = ensure('key_cool', 1.8);  k.data.color = (1.00, 0.93, 0.82); k.data.energy = S35_E['key']
    k.location = (-3.0, -4.5, 5.0); _aim(k)
    ks = ensure('key_spec', 0.5); ks.data.color = (1.00, 0.97, 0.92); ks.data.energy = S35_E['spec']
    ks.location = (-2.2, -3.6, 4.2); _aim(ks)
    r = ensure('rim_cool', 4.0);  r.data.color = (1.00, 0.62, 0.30); r.data.energy = S35_E['rim']
    r.location = (0.0, 2.6, -0.8); _aim(r)
    f = ensure('fill_cool', 6.0); f.data.color = (0.62, 0.72, 1.00); f.data.energy = S35_E['fill']
    f.location = (2.8, -4.0, 1.2); _aim(f)"""
new = """    E = S35_E
    k = ensure('key_cool', 1.8);  k.data.color = (1.00, 0.93, 0.82); k.data.energy = E['key']
    k.location = (E['key_x'], E['key_y'], E['key_z']); _aim(k)
    ks = ensure('key_spec', 0.5); ks.data.color = (1.00, 0.97, 0.92); ks.data.energy = E['spec']
    ks.location = (E['spec_x'], E['spec_y'], E['spec_z']); _aim(ks)
    r = ensure('rim_cool', E['rim_size']); r.data.color = (1.00, 0.62, 0.30); r.data.energy = E['rim']
    r.location = (E['rim_x'], E['rim_y'], E['rim_z']); _aim(r)
    r2 = ensure('rim_high', E['rim2_size']); r2.data.color = (1.00, 0.72, 0.42); r2.data.energy = E['rim2']
    r2.location = (E['rim2_x'], E['rim2_y'], E['rim2_z']); _aim(r2)
    f = ensure('fill_cool', 6.0); f.data.color = (0.62, 0.72, 1.00); f.data.energy = E['fill']
    f.location = (E['fill_x'], E['fill_y'], E['fill_z']); _aim(f)"""
assert s.count(old) == 1
s = s.replace(old, new)
io.open(p, 'w', encoding='utf-8', newline='\n').write(s)
print('ok')
