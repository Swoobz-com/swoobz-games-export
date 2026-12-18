import io
p = 'tools/blender-cast.py'
s = io.open(p, encoding='utf-8', newline='').read()

old = """S35_GHOST_WARM_E = 340                                                   # A5, was 260"""
new = """S35_GHOST_WARM_E = 340                                                   # A5, was 260

# A5's five lights. The DIRECTIONS, sizes and colours are the spec's verbatim; the ENERGIES were
# re-solved against A8's acceptance bands, because the spec's own numbers (900/1600/420/180 on top of
# the unchanged 650 magma bounce) are 2.6x the pre-S35 total and blow straight past them -- measured
# on the first probe render: ghost body L 0.848 against the 0.50-0.75 band, hiBody 0.495 against
# 0.006-0.020 (half the body over L 0.85 is not a specular, it is an over-exposure), the thief 0.739
# and dE00 39 off his own colour, the warden 0.531 against 0.29. The RATIO between them is what makes
# the look; the absolute level is exposure. Override for a sweep with
# SWOOBAH_S35_E="key=420,spec=700,rim=240,fill=90,warm_ghost=200".
S35_E = {'key': 900.0, 'spec': 1600.0, 'rim': 420.0, 'fill': 180.0, 'warm_ghost': float(S35_GHOST_WARM_E)}
for _kv in os.environ.get('SWOOBAH_S35_E', '').split(','):
    if '=' in _kv:
        _k, _v = _kv.split('='); S35_E[_k.strip()] = float(_v)
S35_GHOST_WARM_E = S35_E['warm_ghost']"""
assert s.count(old) == 1
s = s.replace(old, new)

old = """    k = ensure('key_cool', 1.8);  k.data.color = (1.00, 0.93, 0.82); k.data.energy = 900
    k.location = (-3.0, -4.5, 5.0); _aim(k)
    ks = ensure('key_spec', 0.5); ks.data.color = (1.00, 0.97, 0.92); ks.data.energy = 1600
    ks.location = (-2.2, -3.6, 4.2); _aim(ks)
    r = ensure('rim_cool', 4.0);  r.data.color = (1.00, 0.62, 0.30); r.data.energy = 420
    r.location = (0.0, 2.6, -0.8); _aim(r)
    f = ensure('fill_cool', 6.0); f.data.color = (0.62, 0.72, 1.00); f.data.energy = 180
    f.location = (2.8, -4.0, 1.2); _aim(f)"""
new = """    k = ensure('key_cool', 1.8);  k.data.color = (1.00, 0.93, 0.82); k.data.energy = S35_E['key']
    k.location = (-3.0, -4.5, 5.0); _aim(k)
    ks = ensure('key_spec', 0.5); ks.data.color = (1.00, 0.97, 0.92); ks.data.energy = S35_E['spec']
    ks.location = (-2.2, -3.6, 4.2); _aim(ks)
    r = ensure('rim_cool', 4.0);  r.data.color = (1.00, 0.62, 0.30); r.data.energy = S35_E['rim']
    r.location = (0.0, 2.6, -0.8); _aim(r)
    f = ensure('fill_cool', 6.0); f.data.color = (0.62, 0.72, 1.00); f.data.energy = S35_E['fill']
    f.location = (2.8, -4.0, 1.2); _aim(f)"""
assert s.count(old) == 1
s = s.replace(old, new)

old = """    if who.startswith('ghost'): warm.energy = S35_GHOST_WARM_E if S35_LOOK else 260; warm.color = (1.0, 0.75, 0.55)"""
new = """    if who.startswith('ghost'): warm.energy = S35_E['warm_ghost'] if S35_LOOK else 260; warm.color = (1.0, 0.75, 0.55)"""
assert s.count(old) == 1
s = s.replace(old, new)
io.open(p, 'w', encoding='utf-8', newline='\n').write(s)

p = 'tools/blender-clips-ghost.py'
s = io.open(p, encoding='utf-8', newline='').read()
old = """    warm.energy = S35_GHOST_WARM_E if S35_LOOK else 260    # blender-cast.render's ghost lighting, verbatim"""
new = """    warm.energy = S35_E['warm_ghost'] if S35_LOOK else 260  # blender-cast.render's ghost lighting, verbatim"""
assert s.count(old) == 1
s = s.replace(old, new)
io.open(p, 'w', encoding='utf-8', newline='\n').write(s)
print('ok')
