import bpy
m = bpy.data.materials['thiefglb_visor']; n = m.node_tree.nodes['EMIT']
sc = bpy.context.scene; vals = []
for f in list(range(1, 14)) + [101, 107]:
    sc.frame_set(f); vals.append((f, round(n.inputs['Strength'].default_value, 4)))
print('VISOR', vals, 'colour', tuple(round(c, 3) for c in n.inputs['Color'].default_value))
