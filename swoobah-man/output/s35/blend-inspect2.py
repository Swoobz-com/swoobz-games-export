import bpy
for on in ('thiefglb_mesh','wardenglb_mesh','ghost_cyan_body','ghost_cyan_innerhem','ghost_cyan_eye+0','ghost_cyan_pupil+0','wardenglb_slit','thiefglb_eye0','ghost_violet_body','ghost_pink_body','ghost_white_body'):
    o = bpy.data.objects.get(on)
    if not o: print(on,'MISSING'); continue
    print('---',on,'loc',tuple(round(v,3) for v in o.location),'slots',[m.name if m else None for m in o.data.materials])
    for m in o.data.materials:
        if not m or not m.use_nodes: continue
        for n in m.node_tree.nodes:
            if n.type=='BSDF_PRINCIPLED':
                print('    ',m.name,'PRIN base',tuple(round(v,4) for v in n.inputs['Base Color'].default_value),
                      'rough',round(n.inputs['Roughness'].default_value,3),
                      'spec',round(n.inputs['Specular IOR Level'].default_value,3) if 'Specular IOR Level' in n.inputs else '-',
                      'metal',round(n.inputs['Metallic'].default_value,3),
                      'coatW', round(n.inputs['Coat Weight'].default_value,3) if 'Coat Weight' in n.inputs else '-',
                      'baseLinked', n.inputs['Base Color'].is_linked)
            if n.type=='EMISSION':
                print('    ',m.name,'EMIT col',tuple(round(v,4) for v in n.inputs['Color'].default_value),'str',n.inputs['Strength'].default_value)
            if n.type=='VALTORGB':
                print('    ',m.name,'RAMP', [(round(e.position,3), tuple(round(v,4) for v in e.color)) for e in n.color_ramp.elements])
