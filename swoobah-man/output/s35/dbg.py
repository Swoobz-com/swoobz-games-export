import bpy, os
exec(open(r'C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\tools\blender-cast.py',encoding='utf-8').read())
apply_s35_look()
ob=bpy.data.objects['wardenglb_mesh']
for m in ob.data.materials:
    print('MAT',m.name)
    for n in m.node_tree.nodes:
        print('   node',n.name,n.type, [ (i.name, i.is_linked, (tuple(round(v,3) for v in i.default_value) if hasattr(i.default_value,'__len__') else round(i.default_value,3)) if hasattr(i,'default_value') else None) for i in n.inputs])
