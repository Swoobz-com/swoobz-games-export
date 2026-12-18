import bpy, os
SM = r'C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man'
os.environ.setdefault('SWOOBAH_S37_E', 'w_band=1,w_band_r=0.60,w_band_deg=45,w_glow=1')
exec(open(os.path.join(SM, 'tools', 'blender-cast.py'), encoding='utf-8').read())
print('YY w_band', S37_E['w_band'], 'w_glow', S37_E['w_glow'])
apply_s35_look()
for n in ('wardenglb_band+', 'wardenglb_band-', 'wardenglb_glow', 'wardenglb_glowlamp'):
    o = bpy.data.objects.get(n)
    print('YY', n, 'exists' if o else 'MISSING',
          (('hide_render=%s loc=%s scale=%s parent=%s' % (o.hide_render, tuple(round(v,3) for v in o.location), tuple(round(v,3) for v in o.scale), o.parent.name if o.parent else None)) if o else ''))
