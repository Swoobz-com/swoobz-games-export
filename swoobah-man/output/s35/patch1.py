import io, os
p = 'tools/blender-cast.py'
s = io.open(p, encoding='utf-8', newline='').read()
assert '\r\n' not in s, 'file has CRLF'

# --- 1 · the hem-emissive comment bug (docs/ART-QC-S35.md A4 / verdict 3) -----------------------
old = """    disc.location = (0, 0, -0.70)   # tucked INSIDE the skirt: only peeks through the fold valleys (Tim: the disc under the hem read as a platform); disc.data.materials.append(mat_emissive(f'ghost_{colour}_hem', hem, 0.7))"""
new = """    # S35 A4 · the bug: until now this `materials.append` sat INSIDE the trailing comment, so the disc
    # was created and parented but never got a material and the ghosts' third colour rung has never
    # rendered once (measured: 1/43/115/130 pixels within dE00 12 of the rim hex, of 13 745).
    disc.location = (0, 0, S35_HEM_Z)   # tucked INSIDE the skirt: only peeks through the fold valleys
                                        # (Tim: the disc under the hem read as a platform)
    disc.data.materials.append(mat_emissive(f'ghost_{colour}_hem', hem, S35_HEM_STRENGTH))"""
assert s.count(old) == 1
s = s.replace(old, new)

# --- 2 · the ghost palette (A1) ----------------------------------------------------------------
old = """    'ghost':  {'cyan': ('#60a0a0', '#3d7a7a', '#b0f0e0'), 'violet': ('#907090', '#5e4a60', '#d0b0f0'),
               'pink': ('#b07080', '#703040', '#ffb0c0'), 'white': ('#a09090', '#7a6a6a', '#fff0d0'),
               'eye': '#f0ece0', 'pupil': '#202020'},
}"""
new = """    # S35 A1: the four ghost triplets (mid = ramp top, dark = ramp bottom, hem = the emissive rung).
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
S35_GHOST_WARM_E = 340                                                   # A5, was 260"""
assert s.count(old) == 1
s = s.replace(old, new)
io.open(p, 'w', encoding='utf-8', newline='\n').write(s)
print('ok')
