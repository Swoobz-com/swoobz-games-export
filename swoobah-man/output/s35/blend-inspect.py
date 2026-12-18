import bpy
print("=== OBJECTS ===")
for o in sorted(bpy.data.objects, key=lambda x: x.name):
    print("%-34s %-8s parent=%s" % (o.name, o.type, o.parent.name if o.parent else '-'))
print("=== MATERIALS ===")
for m in sorted(bpy.data.materials, key=lambda x: x.name):
    users = [o.name for o in bpy.data.objects if o.type=='MESH' and m.name in [mm.name for mm in o.data.materials if mm]]
    print("%-32s users=%s" % (m.name, users))
print("=== LIGHTS ===")
for o in bpy.data.objects:
    if o.type=='LIGHT':
        l=o.data
        print(o.name, l.type, "col",tuple(round(c,3) for c in l.color),"E",l.energy,"size",getattr(l,'size',None),"loc",tuple(round(v,2) for v in o.location),"rot",tuple(round(v,3) for v in o.rotation_euler))
