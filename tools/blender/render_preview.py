"""
Preview renders of public/models/staunton.glb (imports the exported file, so it checks the export too).

blender --background --factory-startup --python tools/blender/render_preview.py -- <outdir> [glb] [views]
views: comma list of: lineup, each, knight, pawn, rook, bishop, queen, king, nlow
"""
import math
import os
import sys

import bpy
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1:]
OUTDIR = args[0]
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
GLB = args[1] if len(args) > 1 and args[1] != "-" else os.path.join(ROOT, "public", "models", "staunton.glb")
VIEWS = (args[2] if len(args) > 2 else "lineup,knight").split(",")
SAMPLES = 40
os.makedirs(OUTDIR, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)
pieces = {o.name: o for o in bpy.data.objects if o.type == "MESH"}
ORDER = ["pawn", "knight", "bishop", "rook", "queen", "king"]


def mat(name, col, rough, coat=0.0, sheen=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*col, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = 0.15
    return m


ivory = mat("ivory", (0.80, 0.68, 0.48), 0.38, 0.25)
ebony = mat("ebony", (0.025, 0.02, 0.018), 0.28, 0.45)

sc = bpy.context.scene
sc.render.engine = "CYCLES"
sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = False
sc.cycles.device = "CPU"
sc.render.film_transparent = False
sc.world = bpy.data.worlds.new("w")
sc.world.use_nodes = True
sc.world.node_tree.nodes["Background"].inputs[0].default_value = (0.035, 0.037, 0.045, 1)
sc.world.node_tree.nodes["Background"].inputs[1].default_value = 0.8
sc.view_settings.view_transform = "Standard"

# floor
bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, -0.001))
fl = bpy.context.object
fm = mat("floor", (0.04, 0.04, 0.045), 0.7)
fl.data.materials.append(fm)


def light(name, loc, energy, size, target=(0, 0, 0.4), color=(1, 1, 1)):
    d = bpy.data.lights.new(name, "AREA")
    d.energy = energy
    d.size = size
    d.color = color
    o = bpy.data.objects.new(name, d)
    sc.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o


def rig(cx=0.0):
    # three-point rig centred around x = cx
    light("key", (cx - 2.2, -3.0, 3.2), 180, 2.2, (cx, 0, 0.4), (1.0, 0.93, 0.85))
    light("fill", (cx + 3.2, -2.0, 1.6), 50, 3.0, (cx, 0, 0.4), (0.85, 0.9, 1.0))
    light("rim", (cx + 0.5, 3.2, 2.4), 160, 2.0, (cx, 0, 0.5), (1, 1, 1))


def camera(loc, target, lens=70):
    cd = bpy.data.cameras.new("c")
    cd.lens = lens
    co = bpy.data.objects.new("c", cd)
    sc.collection.objects.link(co)
    co.location = loc
    co.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    sc.camera = co
    return co


def clone(name, m, loc, rotz=0.0):
    o = pieces[name].copy()
    o.data = pieces[name].data.copy()
    o.location = loc
    o.rotation_euler = (0, 0, rotz)
    o.hide_render = False
    o.hide_viewport = False
    sc.collection.objects.link(o)
    o.data.materials.clear()
    o.data.materials.append(m)
    return o


for o in pieces.values():
    o.hide_render = True
    o.hide_viewport = True


def render(path, w, h):
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


def clear_dynamic(keep):
    for o in list(bpy.data.objects):
        if o not in keep and o.type in {"LIGHT", "CAMERA"}:
            bpy.data.objects.remove(o)
        elif o.name.endswith(".001") or o.get("dyn"):
            bpy.data.objects.remove(o)


def mark(o):
    o["dyn"] = 1
    return o


for v in VIEWS:
    for o in list(bpy.data.objects):
        if o.get("dyn") or o.type in {"LIGHT", "CAMERA"}:
            bpy.data.objects.remove(o)
    if v == "lineup":
        # ivory row in front, ebony row behind, camera a little above and in front
        for i, n in enumerate(ORDER):
            x = (i - 2.5) * 0.9
            mark(clone(n, ivory, (x, 0, 0), -0.5 if n == "knight" else 0))
            mark(clone(n, ebony, (x + 0.45, 1.5, 0), -0.5 if n == "knight" else 0))
        rig(0)
        camera((0.0, -7.2, 3.0), (0, 0.6, 0.45), 48)
        render(os.path.join(OUTDIR, "lineup.png"), 1800, 700)
    elif v in ORDER:
        for i, (m, dx) in enumerate(((ivory, -0.0),)):
            mark(clone(v, m, (0, 0, 0), 0))
        rig(0)
        camera((1.6, -2.6, 0.9 if v != "knight" else 0.75), (0, 0, 0.5 if v != "king" else 0.6), 62)
        render(os.path.join(OUTDIR, v + ".png"), 800, 900)
    elif v.startswith("side_"):
        n = v[5:]
        mark(clone(n, ivory, (0, 0, 0), 0))
        rig(0)
        camera((0.0, -3.2, 0.5), (0, 0, 0.42), 60)
        render(os.path.join(OUTDIR, "side_" + n + ".png"), 800, 800)
    elif v.startswith("ebony_"):
        n = v[6:]
        mark(clone(n, ebony, (0, 0, 0), 0))
        rig(0)
        camera((1.4, -2.4, 0.9), (0, 0, 0.5), 60)
        render(os.path.join(OUTDIR, "ebony_" + n + ".png"), 800, 900)
    elif v == "head":
        mark(clone("knight", ivory, (0, 0, 0), -0.35))
        rig(0)
        camera((0.55, -1.15, 0.78), (0.1, 0, 0.55), 85)
        render(os.path.join(OUTDIR, "head.png"), 900, 900)
