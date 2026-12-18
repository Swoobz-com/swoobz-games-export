# the r10 light rig (subset of render_s11_objects.py) for side scripts; expects LIGHT = path of a light json
import bpy, json, math, mathutils
CFG = json.load(open(LIGHT)); sc = bpy.context.scene; sun = bpy.data.objects['S8_sun']
if 'key_az' in CFG:
    az, el = math.radians(CFG['key_az']), math.radians(CFG['key_el']); CFG['key_dir'] = [math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), -math.sin(el)]
sun.rotation_euler = mathutils.Vector(CFG['key_dir']).normalized().to_track_quat('-Z', 'Y').to_euler()
sun.data.color = CFG['key_col']; sun.data.energy = CFG['key_E']; sun.data.angle = CFG['key_ang']
bpy.data.objects['S8_bounce'].data.energy = CFG['bounce_E']
bg = [n for n in sc.world.node_tree.nodes if n.type == 'BACKGROUND'][0]; bg.inputs[0].default_value = CFG['world_col'] + [1.0]; bg.inputs[1].default_value = CFG['world_E']
