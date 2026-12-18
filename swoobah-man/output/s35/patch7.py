import io
p = 'tools/blender-cast.py'
s = io.open(p, encoding='utf-8', newline='').read()

old = """         'rimshade': 1.0, 'rimshade_w': 1.0, 'rim_pow': 3.0, 'rim_blend': 0.30,
         'coat': -1.0, 'rough': -1.0, 'coat_rough': -1.0}"""
new = """         # per body: g_ = the four ghosts, t_ = the thief, w_ = the warden. ONE light rig lights the
         # whole cast (that is the cohesion); what differs per body is its own SURFACE and its own
         # post grade, exactly as `under_warm` and blender-post's lift/gamma already differed.
         'g_rimshade': 1.8, 'g_rim_pow': 1.5, 'g_coat': 0.50, 'g_coat_rough': 0.04, 'g_rough': 0.34,
         't_rimshade': 1.8, 't_rim_pow': 1.5, 't_coat': 1.00, 't_coat_rough': 0.02, 't_rough': 0.34,
         'w_rimshade': 14.0, 'w_rim_pow': 4.0, 'w_coat': 1.00, 'w_coat_rough': 0.02, 'w_rough': 0.28,
         'rim_blend': 0.30}"""
assert s.count(old) == 1
s = s.replace(old, new)

old = """    if rough is None and S35_E['rough'] >= 0: rough = S35_E['rough']
    if coat is None and S35_E['coat'] >= 0: coat = S35_E['coat']
    if coat_r is None and S35_E['coat_rough'] >= 0: coat_r = S35_E['coat_rough']
    n.inputs['Roughness'].default_value = S35_ROUGH if rough is None else rough"""
new = """    n.inputs['Roughness'].default_value = S35_ROUGH if rough is None else rough"""
assert s.count(old) == 1
s = s.replace(old, new)

old = """    power = S35_E['rim_pow'] if power is None else power"""
new = """    power = S35_E['g_rim_pow'] if power is None else power"""
assert s.count(old) == 1
s = s.replace(old, new)

old = """            for m in body.data.materials:
                if m: _ramp(m, mid, dark); _gloss(m); _rim_shader(m, hem, S35_E['rimshade'])"""
new = """            for m in body.data.materials:
                if m:
                    _ramp(m, mid, dark)
                    _gloss(m, S35_E['g_rough'], None, S35_E['g_coat'], S35_E['g_coat_rough'])
                    _rim_shader(m, hem, S35_E['g_rimshade'], S35_E['g_rim_pow'])"""
assert s.count(old) == 1
s = s.replace(old, new)

old = """    for on, shader, rimc, rims in (('thiefglb_mesh', None, '#ff9a52', S35_E['rimshade']),
                                   ('wardenglb_mesh', S35_WARDEN, '#ff9a52', S35_E['rimshade_w']),
                                   ('thief_cloak', None, '#ff9a52', S35_E['rimshade']),
                                   ('thief_hoodrim', None, '#ff9a52', S35_E['rimshade']),
                                   ('warden_body', S35_WARDEN, '#ff9a52', S35_E['rimshade_w'])):
        ob = O.get(on)
        if not ob or ob.type != 'MESH': continue
        for m in ob.data.materials:
            if m: _gloss(m, *(shader or ())); _rim_shader(m, rimc, rims)"""
new = """    T = (S35_E['t_rough'], None, S35_E['t_coat'], S35_E['t_coat_rough'], S35_E['t_rimshade'], S35_E['t_rim_pow'])
    W = (S35_E['w_rough'], 0.55, S35_E['w_coat'], S35_E['w_coat_rough'], S35_E['w_rimshade'], S35_E['w_rim_pow'])
    for on, k in (('thiefglb_mesh', T), ('wardenglb_mesh', W),
                  ('thief_cloak', T), ('thief_hoodrim', T), ('warden_body', W)):
        ob = O.get(on)
        if not ob or ob.type != 'MESH': continue
        for m in ob.data.materials:
            if m: _gloss(m, k[0], k[1], k[2], k[3]); _rim_shader(m, '#ff9a52', k[4], k[5])"""
assert s.count(old) == 1
s = s.replace(old, new)
io.open(p, 'w', encoding='utf-8', newline='\n').write(s)
print('ok')
