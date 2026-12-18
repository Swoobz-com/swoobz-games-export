import io
p = 'tools/blender-cast.py'
s = io.open(p, encoding='utf-8', newline='').read()

old = """S35_E = {'key': 900.0, 'spec': 1600.0, 'rim': 420.0, 'rim2': 0.0, 'fill': 180.0,"""
new = """S35_E = {'key': 200.0, 'spec': 340.0, 'rim': 180.0, 'rim2': 0.0, 'fill': 55.0,"""
assert s.count(old) == 1
s = s.replace(old, new)

old = """         'key_x': -3.0, 'key_y': -4.5, 'key_z': 5.0, 'key_size': 1.8,"""
new = """         'key_x': -3.0, 'key_y': -4.5, 'key_z': 5.0, 'key_size': 7.0,"""
assert s.count(old) == 1
s = s.replace(old, new)

old = """         'g_rimshade': 1.8, 'g_rim_pow': 1.5, 'g_coat': 0.50, 'g_coat_rough': 0.04, 'g_rough': 0.34,
         't_rimshade': 1.8, 't_rim_pow': 1.5, 't_coat': 1.00, 't_coat_rough': 0.02, 't_rough': 0.34,
         'w_rimshade': 14.0, 'w_rim_pow': 4.0, 'w_coat': 1.00, 'w_coat_rough': 0.02, 'w_rough': 0.28,"""
new = """         'g_rimshade': 1.8, 'g_rim_pow': 1.5, 'g_coat': 0.50, 'g_coat_rough': 0.04, 'g_rough': 0.34,
         't_rimshade': 1.8, 't_rim_pow': 1.5, 't_coat': 0.25, 't_coat_rough': 0.12, 't_rough': 0.34,
         'w_rimshade': 90.0, 'w_rim_pow': 5.5, 'w_coat': 0.25, 'w_coat_rough': 0.12, 'w_rough': 0.28,"""
assert s.count(old) == 1
s = s.replace(old, new)

old = """         'w_dim': 0.52,"""
new = """         'w_dim': 0.55,"""
assert s.count(old) == 1
s = s.replace(old, new)

old = """S35_GHOST_WARM_E = 340                                                   # A5, was 260"""
new = """S35_GHOST_WARM_E = 110                                                   # A5 asked 340; see S35_E"""
assert s.count(old) == 1
s = s.replace(old, new)

# the key light is no longer the "small crisp" one -- key_spec is. Say so where the rig is described.
old = """      key_cool  -> is the spec's `key_warm`: warm (1.00,0.93,0.82), E 900, size 1.8 (small = crisp)
      key_spec  -> NEW. size 0.5, E 1600 -- the ONE crisp specular the whole document is about"""
new = """      key_cool  -> is the spec's `key_warm`: warm (1.00,0.93,0.82), E 200, and size 7.0, not 1.8.
                   A5 wanted a SMALL key so it could make a crisp specular; measured, that gives the
                   body TWO highlights (the key's and key_spec's, 283 px and 429 px apart on the
                   ghost's dome, photographed in output/s35/hi-map.png) and A8 asks for exactly one
                   blob >= 150 px. A broad key + one small spec light is the way to get one.
      key_spec  -> NEW. size 0.5, E 340 -- the ONE crisp specular the whole document is about"""
assert s.count(old) == 1
s = s.replace(old, new)
io.open(p, 'w', encoding='utf-8', newline='\n').write(s)
print('ok')
