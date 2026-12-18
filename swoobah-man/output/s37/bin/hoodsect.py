import bpy, os, math
SM = r'C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man'
exec(open(os.path.join(SM, 'tools', 'blender-cast.py'), encoding='utf-8').read())
apply_s35_look()
ob = bpy.data.objects['wardenglb_mesh']
for z in (0.45, 0.576, 0.70):
    band = [(v.co.x, v.co.y) for v in ob.data.vertices if abs(v.co.z - z) < 0.03]
    if not band: continue
    for lo, hi in ((0, 20), (35, 55), (70, 90)):
        sel = [(x, y) for x, y in band if lo <= math.degrees(math.atan2(abs(x), -y)) <= hi]
        if sel:
            r = max(math.hypot(x, y) for x, y in sel)
            xm = max(abs(x) for x, y in sel); ym = max(-y for x, y in sel)
            print('ZZ z %.3f  theta %2d-%2d  n %3d  rmax %.3f  |x|max %.3f  -ymax %.3f' % (z, lo, hi, len(sel), r, xm, ym))
s = bpy.data.objects.get('wardenglb_slit')
print('ZZ slit loc', tuple(round(v, 3) for v in s.location), 'scale', tuple(round(v, 3) for v in s.scale))
