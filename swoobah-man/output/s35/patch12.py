import io
p = 'tools/blender-clips-ghost.py'
s = io.open(p, encoding='utf-8', newline='').read()

old = """STRIKE = [
    (0,   0.00, 0.00,  0,   0, 1.00, 1.00, 1.00, 1.00, 1.00, 0.00,  0.00),
    (1,   0.00, 0.22, 42,   0, 0.80, 1.16, 1.32, 1.20, 1.30, 0.00, -0.03),   # the dive, still stretched
    (2,   0.00,-0.12,  0,   0, 1.44, 1.44, 0.58, 0.10, 0.08, 0.00,  0.00),   # IMPACT: eyes squeezed shut
    (3,   0.00,-0.08,  0,   0, 1.36, 1.36, 0.62, 0.10, 0.08, 0.00,  0.00),   # held one frame (the hit-stop)
    (4,   0.00, 0.32,  0,   0, 0.82, 0.82, 1.28, 0.60, 0.70, 0.00,  0.02),   # bounce off the blow
    (5,   0.06, 0.08,  0,  14, 1.22, 1.22, 0.80, 1.25, 1.18, 0.00,  0.00),   # eyes pop back open
    (6,  -0.05, 0.18,  0, -12, 0.92, 0.92, 1.12, 1.12, 1.06, 0.00,  0.00),
    (7,   0.04, 0.02,  0,   9, 1.14, 1.14, 0.88, 1.05, 1.02, 0.00,  0.00),
    (8,  -0.02, 0.04,  0,  -5, 0.96, 0.96, 1.05, 1.00, 1.00, 0.00,  0.00),
    (9,   0.01, 0.00,  0,   3, 1.05, 1.05, 0.97, 1.00, 1.00, 0.00,  0.00),
    (10,  0.00, 0.00,  0,   0, 1.00, 1.00, 1.00, 1.00, 1.00, 0.00,  0.00),
    (11,  0.00, 0.00,  0,   0, 1.00, 1.00, 1.00, 1.00, 1.00, 0.00,  0.00),   # == frame 0
]"""

new = """# S35. `strike` was the worst sheet in the product: 53.97 % of the silhouette and 12 % of the sprite's
# width changed between two adjacent frames (docs/MOTION-QC-S35.md H3), against A2's 12 % / 4 %. The
# hand-off (5b, item 3) says 12 -> 24 frames only halves that to ~27 %, so the KEY VALUES have to come
# down too, and these are them: every extreme is pulled roughly halfway back toward rest. The ACTING
# is unchanged -- dive, impact, hit-stop, bounce, wobble home, f11 == f0 -- and it is still by a wide
# margin the biggest thing any ghost does. What is gone is the frame-to-frame jump that read as a
# glitch rather than as a blow.
#            was ->  now
#   f1 dive   pitch 42 / z 1.32           ->  pitch 28 / z 1.20
#   f2 IMPACT 1.44 / 0.58, eyes 0.10      ->  1.26 / 0.74, eyes 0.28
#   f4 bounce 0.82 / 1.28, loc_z 0.32     ->  0.88 / 1.17, loc_z 0.20
#   f5..f9    the settle amplitudes       ->  x ~0.6
STRIKE = [
    (0,   0.00, 0.00,  0,   0, 1.00, 1.00, 1.00, 1.00, 1.00, 0.00,  0.00),
    (1,   0.00, 0.14, 28,   0, 0.88, 1.10, 1.20, 1.14, 1.20, 0.00, -0.02),   # the dive, still stretched
    (2,   0.00,-0.08,  0,   0, 1.26, 1.26, 0.74, 0.28, 0.22, 0.00,  0.00),   # IMPACT: eyes squeezed shut
    (3,   0.00,-0.06,  0,   0, 1.21, 1.21, 0.78, 0.28, 0.22, 0.00,  0.00),   # held one frame (the hit-stop)
    (4,   0.00, 0.20,  0,   0, 0.88, 0.88, 1.17, 0.70, 0.78, 0.00,  0.01),   # bounce off the blow
    (5,   0.04, 0.06,  0,   9, 1.14, 1.14, 0.87, 1.16, 1.11, 0.00,  0.00),   # eyes pop back open
    (6,  -0.03, 0.12,  0,  -8, 0.95, 0.95, 1.07, 1.08, 1.04, 0.00,  0.00),
    (7,   0.03, 0.02,  0,   6, 1.09, 1.09, 0.93, 1.03, 1.01, 0.00,  0.00),
    (8,  -0.01, 0.03,  0,  -3, 0.98, 0.98, 1.03, 1.00, 1.00, 0.00,  0.00),
    (9,   0.01, 0.00,  0,   2, 1.03, 1.03, 0.98, 1.00, 1.00, 0.00,  0.00),
    (10,  0.00, 0.00,  0,   0, 1.00, 1.00, 1.00, 1.00, 1.00, 0.00,  0.00),
    (11,  0.00, 0.00,  0,   0, 1.00, 1.00, 1.00, 1.00, 1.00, 0.00,  0.00),   # == frame 0
]"""
assert s.count(old) == 1
s = s.replace(old, new)
io.open(p, 'w', encoding='utf-8', newline='\n').write(s)
print('ok')
