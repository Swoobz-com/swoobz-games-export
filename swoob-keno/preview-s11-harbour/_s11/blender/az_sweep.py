# S11b r2 · key-light azimuth sweep: shadow-catcher + full passes for raft b (rest pose), boat, chest at several sun azimuths.
# Headless, never saves. Args: -- <outdir> <elev_deg> <az1,az2,...>   (az = horizontal TRAVEL direction of the light, deg, x right = 0, +y (away from camera) = 90)
import bpy, math, os, sys, mathutils
a = sys.argv[sys.argv.index('--') + 1:]; OUT, EL, AZS = a[0], float(a[1]), [float(v) for v in a[2].split(',')]
sc = bpy.context.scene; sc.camera = bpy.data.objects['S8_cam']; sun = bpy.data.objects['S8_sun']
sc.render.engine = 'CYCLES'; sc.cycles.samples = 16; sc.cycles.use_denoising = True
for n in [n for n in sc.world.node_tree.nodes if n.type == 'BACKGROUND']: n.inputs[1].default_value = 0.0
bpy.data.objects['S8_bounce'].data.energy = 0
w = bpy.data.objects['S8_water']; w.is_shadow_catcher = True
GROUPS = {'raft': tuple(f'raft_log_{i}' for i in range(5)), 'boat': ('boat_hull', 'boat_rig'), 'chest': ('chest_body', 'chest_lid')}
def only(names):
    for ob in bpy.data.objects:
        if ob.type in ('MESH', 'CURVE'): ob.hide_render = ob.name not in names + ('S8_water',); ob.is_holdout = False
for az in AZS:
    d = mathutils.Vector((math.cos(math.radians(az)) * math.cos(math.radians(EL)), math.sin(math.radians(az)) * math.cos(math.radians(EL)), -math.sin(math.radians(EL))))
    sun.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    for g, names in GROUPS.items():
        only(names)
        for ob in bpy.data.objects:
            if ob.name in names: ob.visible_camera = False
        sc.render.filepath = os.path.join(OUT, f'az{int(az)}_{g}_catch.png'); bpy.ops.render.render(write_still=True)
        for ob in bpy.data.objects:
            if ob.name in names: ob.visible_camera = True
print('SWEEP DONE')
