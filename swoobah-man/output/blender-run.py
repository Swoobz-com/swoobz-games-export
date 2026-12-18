exec(open(r'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/tools/blender-cast.py', encoding='utf-8').read())
for colour in ('violet', 'pink', 'white'):
    for o in [o for o in bpy.data.objects if o.name.startswith('ghost_' + colour)]: bpy.data.objects.remove(o, do_unlink=True)
    r, spec = build_ghost(colour); animate(r, spec)
    r.delta_location = (99, 99, 0)
    print('built ghost', colour)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'cast.blend'))
print('GHOSTS BUILT')
