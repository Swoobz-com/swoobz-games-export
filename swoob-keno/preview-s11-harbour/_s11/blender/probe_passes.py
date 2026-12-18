# S11 · headless probe: reproduce the S8 boat/chest passes (alpha only matters) to find the exact visibility/holdout setup.
# Run: blender -b tripo-brief/out/keno-models.blend --python this.py   (never saves the .blend)
import bpy, math, os
OUT = r"C:\Users\Erstr\swoobz-archive\keno-s11-objects\test"
sc = bpy.context.scene; sc.camera = bpy.data.objects['S8_cam']
def only(names, holdouts=()):
    for ob in bpy.data.objects:
        if ob.type in ('MESH', 'CURVE'):
            ob.hide_render = ob.name not in names and ob.name not in holdouts
            ob.is_holdout = ob.name in holdouts
def render(name):
    sc.render.filepath = os.path.join(OUT, name); bpy.ops.render.render(write_still=True)
only(('boat_hull',), ('S8_water',)); render('boat_hull_h.png')
only(('boat_hull',)); render('boat_hull_full.png')
only(('boat_rig',), ('S8_water',)); render('boat_rig_h.png')
only(('boat_rig',), ('S8_water', 'boat_hull')); render('boat_rig_hh.png')
only(('boat_hull', 'boat_rig'), ('S8_water',)); render('boat_idle_h.png')
only(('boat_hull', 'boat_rig')); render('boat_full.png')
lid = bpy.data.objects['chest_lid']
for sgn in (-1, 1):
    lid.rotation_euler = (math.radians(50 * sgn), 0, 0)
    only(('chest_body', 'chest_lid', 'chest_gold'), ('S8_water',)); render(f'chest_lid50_{sgn}.png')
lid.rotation_euler = (0, 0, 0)
only(('chest_body', 'chest_lid', 'chest_gold'), ('S8_water',)); render('chest_lid0_h.png')
only(('chest_body', 'chest_lid')); render('chest_lid0_full_nogold.png')
print('PROBE DONE')
