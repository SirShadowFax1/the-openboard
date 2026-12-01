"""Re-imports public/models/staunton.glb and prints names, triangles, bounding boxes (Blender Z = glTF Y)."""
import os
import bpy

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
GLB = os.path.join(ROOT, "public", "models", "staunton.glb")
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)
print("FILE", GLB, os.path.getsize(GLB), "bytes")
for o in sorted(bpy.data.objects, key=lambda o: o.name):
    if o.type != "MESH":
        print("NON-MESH", o.name, o.type)
        continue
    me = o.data
    me.calc_loop_triangles()
    xs = [v.co.x for v in me.vertices]
    ys = [v.co.y for v in me.vertices]
    zs = [v.co.z for v in me.vertices]
    print("%-7s tris=%5d verts=%5d  width_x=%.3f depth=%.3f height_y=%.3f  min_y=%.4f  x[%.3f,%.3f]  loc=%s scale=%s" % (
        o.name, len(me.loop_triangles), len(me.vertices), max(xs) - min(xs), max(ys) - min(ys),
        max(zs), min(zs), min(xs), max(xs), tuple(round(c, 4) for c in o.location), tuple(round(c, 3) for c in o.scale)))
