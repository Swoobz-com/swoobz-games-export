import bpy
for on in ('thiefglb_eye0', 'thiefglb_smile', 'rcv1_eye0'):
    o = bpy.data.objects.get(on)
    if not o: print('MAT', on, 'missing'); continue
    for m in o.data.materials:
        print('MAT', on, m.name, [(n.type, n.name) for n in m.node_tree.nodes])
        for n in m.node_tree.nodes:
            if n.type == 'EMISSION': print('MAT   emit', tuple(round(c, 3) for c in n.inputs['Color'].default_value), n.inputs['Strength'].default_value)
    print('MAT   obj scale', tuple(o.scale), 'loc', tuple(round(x, 3) for x in o.location), 'visible_shadow', getattr(o, 'visible_shadow', None))
