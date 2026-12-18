import bpy, math, os, sys
RC = r'C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\output\rig-compare-thief'
exec(open(os.path.join(RC, 'tools', 'rc_probe.py'), encoding='utf-8').read().split("for tag in")[0])
sc = bpy.context.scene; sc.render.engine = 'BLENDER_EEVEE'; sc.render.resolution_x = sc.render.resolution_y = 256
sc.render.film_transparent = True
w = bpy.data.worlds.new('W'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.5
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
for tag in ('v1_tripo', 'v2_meshy'):
    ob = load(os.path.join(RC, 'gen', tag + '_raw.glb'))
    hz = max(v.co.z for v in ob.data.vertices) - min(v.co.z for v in ob.data.vertices); cam.ortho_scale = hz * 1.3
    for name, ang in (('mY', 0), ('pX', 90), ('pY', 180), ('mX', 270)):
        a = math.radians(ang); r = 5
        co.location = (r * math.sin(a), -r * math.cos(a), 0); co.rotation_euler = (math.radians(90), 0, a)
        sc.render.filepath = os.path.join(RC, 'gen', '%s_view_%s.png' % (tag, name)); bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(ob, do_unlink=True)
