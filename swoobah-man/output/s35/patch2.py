import io
p = 'tools/blender-cast.py'
s = io.open(p, encoding='utf-8', newline='').read()

anchor = "\n\n# ------------------------------------------------------------------ S35 · THE WALK CYCLE"
assert s.count(anchor) == 1

block = '''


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

      key_cool  -> is the spec's `key_warm`: warm (1.00,0.93,0.82), E 900, size 1.8 (small = crisp)
      key_spec  -> NEW. size 0.5, E 1600 -- the ONE crisp specular the whole document is about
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
    k = ensure('key_cool', 1.8);  k.data.color = (1.00, 0.93, 0.82); k.data.energy = 900
    k.location = (-3.0, -4.5, 5.0); _aim(k)
    ks = ensure('key_spec', 0.5); ks.data.color = (1.00, 0.97, 0.92); ks.data.energy = 1600
    ks.location = (-2.2, -3.6, 4.2); _aim(ks)
    r = ensure('rim_cool', 4.0);  r.data.color = (1.00, 0.62, 0.30); r.data.energy = 420
    r.location = (0.0, 2.6, -0.8); _aim(r)
    f = ensure('fill_cool', 6.0); f.data.color = (0.62, 0.72, 1.00); f.data.energy = 180
    f.location = (2.8, -4.0, 1.2); _aim(f)


_S35_APPLIED = [False]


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
                if m: _ramp(m, mid, dark); _gloss(m)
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
    for on, shader in (('thiefglb_mesh', None), ('wardenglb_mesh', S35_WARDEN),
                       ('thief_cloak', None), ('thief_hoodrim', None), ('warden_body', S35_WARDEN)):
        ob = O.get(on)
        if not ob or ob.type != 'MESH': continue
        for m in ob.data.materials:
            if m: _gloss(m, *(shader or ()))
    s35_lights()
    print('S35 look applied: ghost palette + gloss + hem emissive + the five-light rig')
    return True

'''
s = s.replace(anchor, block + anchor.lstrip('\n'), 1)

old = """    warm = bpy.data.objects['under_warm'].data
    if who.startswith('ghost'): warm.energy = 260; warm.color = (1.0, 0.75, 0.55)
    else: warm.energy = 650; warm.color = (1.0, 0.52, 0.22)"""
new = """    apply_s35_look()
    warm = bpy.data.objects['under_warm'].data
    if who.startswith('ghost'): warm.energy = S35_GHOST_WARM_E if S35_LOOK else 260; warm.color = (1.0, 0.75, 0.55)
    else: warm.energy = 650; warm.color = (1.0, 0.52, 0.22)"""
assert s.count(old) == 1
s = s.replace(old, new)
io.open(p, 'w', encoding='utf-8', newline='\n').write(s)
print('ok')
