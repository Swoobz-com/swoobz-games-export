import bpy, os
exec(open(r'C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\tools\blender-cast.py',encoding='utf-8').read())
apply_s35_look()
m = bpy.data.objects['wardenglb_mesh'].data.materials[0]
nt = m.node_tree
print('LINKS:')
for l in nt.links:
    print('  %s.%s -> %s.%s' % (l.from_node.name, l.from_socket.name, l.to_node.name, l.to_socket.name))
tex = [n for n in nt.nodes if n.type=='TEX_IMAGE']
for t in tex:
    print('TEX', t.name, t.image.name if t.image else None, t.image.size[:] if t.image else None)
