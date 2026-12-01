"""
Builds the OpenBoard Staunton chess set and exports public/models/staunton.glb.

Run:  blender --background --factory-startup --python tools/blender/build_chess_set.py [-- --out path.glb]

Conventions
-----------
* Modelled in Blender coordinates (Z up). The glTF exporter turns that into Y-up,
  so a piece's height ends up on glTF Y. The knight faces +X in both systems.
* Units: one board square = 1. Every piece's origin is the centre of its base
  and the base sits on z = 0. No transforms are left on the objects.
* Lathed parts are revolved from hand-written (radius, height) profiles.
  Corners get a tiny fillet (`soften`) so edges catch light; edges sharper than
  `SHARP_DEG` are split in the export, everything else is smooth shaded.
* The knight's head and neck are lofted from elliptical cross sections along a
  spline spine (with mane crest, jaw, eye sockets, nostrils), plus two ears.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

SHARP_DEG = 48.0
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(ROOT, "public", "models", "staunton.glb")
if "--" in sys.argv:
    a = sys.argv[sys.argv.index("--") + 1:]
    if "--out" in a:
        OUT = a[a.index("--out") + 1]


# --------------------------------------------------------------------------- profile helpers
def arc(cx, cy, rx, ry, a0, a1, n=8):
    """Points (radius, height) on an ellipse arc; angles in degrees from the +radius axis."""
    pts = []
    for i in range(n + 1):
        t = math.radians(a0 + (a1 - a0) * i / n)
        pts.append((max(0.0, cx + rx * math.cos(t)), cy + ry * math.sin(t)))
    return pts


def bez(a, b, c, n=10):
    """Quadratic bezier a -> c pulled towards b (used for the long concave stems)."""
    out = []
    for i in range(n + 1):
        t = i / n
        u = 1 - t
        out.append((u * u * a[0] + 2 * u * t * b[0] + t * t * c[0],
                    u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]))
    return out


def soften(pts, rad=0.006, thr=26.0):
    """Replace hard profile corners by a 2-segment fillet so highlights roll over them."""
    out = [pts[0]]
    for i in range(1, len(pts) - 1):
        p0, p1, p2 = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[i + 1])
        d1, d2 = p1 - p0, p2 - p1
        l1, l2 = d1.length, d2.length
        if l1 < 1e-9 or l2 < 1e-9:
            continue
        turn = math.degrees(d1.angle(d2))
        if turn > thr:
            r = min(rad, l1 * 0.45, l2 * 0.45)
            a = p1 - d1 / l1 * r
            c = p1 + d2 / l2 * r
            out += [tuple(a), tuple(c)]
        else:
            out.append(pts[i])
    out.append(pts[-1])
    return out


def base(R):
    """Felt-pad step, rounded foot, cove and a second plinth tier. Ends near (R-0.07, 0.116)."""
    p = [(0, 0), (R - 0.045, 0), (R - 0.045, 0.011), (R - 0.01, 0.011), (R, 0.02), (R, 0.048)]
    p += arc(R - 0.028, 0.048, 0.028, 0.028, 0, 90, 5)[1:]            # rounded foot edge
    p += [(R - 0.045, 0.082), (R - 0.062, 0.088), (R - 0.062, 0.1)]    # small step
    p += [(R - 0.07, 0.116)]
    return p


def flange(r_in, y, r_out, h=0.02, ch=0.008):
    """A turned collar disc with chamfered top and bottom."""
    return [(r_in, y), (r_out - ch, y), (r_out, y + ch), (r_out, y + h - ch), (r_out - ch, y + h), (r_in, y + h)]


def bead(stem, y, rx, ry, n=7):
    """Half-round bead standing out of a stem of radius `stem`."""
    return arc(stem, y, rx, ry, -90, 90, n)


# --------------------------------------------------------------------------- mesh builders
def new_object(name, bm):
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def lathe_bm(profile, seg):
    """Revolve a profile about Z. Points with r == 0 become single pole vertices."""
    prof = []
    for p in profile:
        if not prof or abs(p[0] - prof[-1][0]) + abs(p[1] - prof[-1][1]) > 1e-5:
            prof.append(p)
    bm = bmesh.new()
    rings = []
    for r, z in prof:
        if r < 1e-6:
            v = bm.verts.new((0, 0, z))
            rings.append([v] * seg)
        else:
            rings.append([bm.verts.new((r * math.cos(2 * math.pi * j / seg),
                                        r * math.sin(2 * math.pi * j / seg), z)) for j in range(seg)])
    for i in range(len(prof) - 1):
        for j in range(seg):
            k = (j + 1) % seg
            vs = [rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j]]
            uniq = []
            for v in vs:
                if v not in uniq:
                    uniq.append(v)
            if len(uniq) >= 3:
                bm.faces.new(uniq)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def lathe(name, profile, seg=40):
    return new_object(name, lathe_bm(soften(profile), seg))


def apply_mod(obj, mod):
    with bpy.context.temp_override(object=obj, active_object=obj, selected_objects=[obj]):
        bpy.ops.object.modifier_apply(modifier=mod.name)


def box(name, size, loc, rot=(0, 0, 0), bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    bmesh.ops.transform(bm, matrix=Matrix.Translation(loc) @ Euler(rot).to_matrix().to_4x4(), verts=bm.verts)
    obj = new_object(name, bm)
    if bevel:
        m = obj.modifiers.new("bevel", "BEVEL")
        m.width = bevel
        m.segments = 2
        m.limit_method = "ANGLE"
        apply_mod(obj, m)
    return obj


def sphere(name, r, loc, u=12, v=8, scale=(1, 1, 1)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=r)
    for vt in bm.verts:
        vt.co = Vector((vt.co.x * scale[0], vt.co.y * scale[1], vt.co.z * scale[2])) + Vector(loc)
    return new_object(name, bm)


def subtract(obj, cutters):
    for c in cutters:
        m = obj.modifiers.new("cut", "BOOLEAN")
        m.operation = "DIFFERENCE"
        m.solver = "EXACT"
        m.object = c
        apply_mod(obj, m)
        bpy.data.objects.remove(c)


def join(name, objs):
    for o in bpy.context.selected_objects:
        o.select_set(False)
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    objs[0].name = name
    objs[0].data.name = name
    return objs[0]


def finish(obj, angle=SHARP_DEG):
    """Weld, orient normals outward, sharp edges above `angle`, everything else smooth."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    lim = math.radians(angle)
    for e in bm.edges:
        e.smooth = not (len(e.link_faces) == 2 and e.calc_face_angle(0.0) > lim)
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()
    return obj


# --------------------------------------------------------------------------- lofting (knight)
def catmull(vals, t):
    """Uniform Catmull-Rom through a list of floats/Vectors at t in [0, len-1]."""
    n = len(vals)
    i = min(int(t), n - 2)
    u = t - i
    p0, p1, p2, p3 = vals[max(i - 1, 0)], vals[i], vals[i + 1], vals[min(i + 2, n - 1)]
    return 0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u
                  + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u)


def gauss(d, s):
    return math.exp(-0.5 * (d / s) ** 2)


def loft(bm, st, samples, ring=28, expo=2.4, crest=None, dents=None, cap_end=True, cap_start=True,
         cap_len=0.6, cap_steps=4):
    """
    Loft elliptical rings along a spline spine and append them to `bm`.
    st: list of (centre Vector, w, du, dv); w = half width (Y), du/dv = half extent
    towards the dorsal / ventral side (N axis, in the spine's plane).
    crest(u, theta) -> extra dorsal offset (mane); dents(u, theta) -> radial scale factor.
    """
    n = len(st)
    cs = [s[0] for s in st]
    ws, dus, dvs = [s[1] for s in st], [s[2] for s in st], [s[3] for s in st]
    rings = []

    def frame(t):
        e = 1e-3
        T = (catmull(cs, min(t + e, n - 1)) - catmull(cs, max(t - e, 0))).normalized()
        yref = Vector((0, 1, 0))
        B = (yref - yref.dot(T) * T).normalized()
        N = T.cross(B)
        return T, N, B

    def make_ring(P, N, B, w, du, dv, u, k_scale=1.0, pole=False):
        if pole:
            return [bm.verts.new(P)] * ring
        vs = []
        for k in range(ring):
            th = 2 * math.pi * k / ring
            c, s = math.cos(th), math.sin(th)
            cx = math.copysign(abs(c) ** (2 / expo), c)
            sy = math.copysign(abs(s) ** (2 / expo), s)
            d = du if sy > 0 else dv
            nn = d * sy
            if crest and sy > 0:
                nn += crest(u, th)
            ww = w * cx
            f = dents(u, th) if dents else 1.0
            vs.append(bm.verts.new(P + B * (ww * f * k_scale) + N * (nn * f * k_scale)))
        return vs

    for i in range(samples):
        t = (n - 1) * i / (samples - 1)
        u = i / (samples - 1)
        P = catmull(cs, t)
        T, N, B = frame(t)
        rings.append(make_ring(P, N, B, catmull(ws, t), catmull(dus, t), catmull(dvs, t), u))
    if cap_end:
        T, N, B = frame(n - 1)
        P0 = cs[-1]
        for j in range(1, cap_steps + 1):
            a = j / cap_steps * math.pi / 2
            sc = math.cos(a)
            rings.append(make_ring(P0 + T * math.sin(a) * cap_len * max(ws[-1], dus[-1]), N, B,
                                   ws[-1], dus[-1], dvs[-1], 1.0, sc, pole=(j == cap_steps)))
    for i in range(len(rings) - 1):
        for k in range(ring):
            kk = (k + 1) % ring
            vs = [rings[i][k], rings[i][kk], rings[i + 1][kk], rings[i + 1][k]]
            uniq = []
            for v in vs:
                if v not in uniq:
                    uniq.append(v)
            if len(uniq) >= 3:
                try:
                    bm.faces.new(uniq)
                except ValueError:
                    pass
    if cap_start:  # close the bottom (hidden inside the lathed plinth)
        c = bm.verts.new(cs[0])
        for k in range(ring):
            try:
                bm.faces.new([c, rings[0][(k + 1) % ring], rings[0][k]])
            except ValueError:
                pass


# --------------------------------------------------------------------------- pieces
def pawn():
    p = base(0.26)
    p += bez(p[-1], (0.072, 0.14), (0.066, 0.29), 10)[1:]
    p += flange(0.066, 0.29, 0.13, 0.03, 0.009)
    p += [(0.07, 0.335), (0.064, 0.36), (0.062, 0.385)]
    p += bead(0.062, 0.405, 0.04, 0.02, 6)
    p += [(0.092, 0.435)]
    p += arc(0, 0.50, 0.118, 0.118, -33, 90, 16)[:-1] + [(0, 0.618)]
    return finish(lathe("pawn", p, 40))


def rook():
    p = base(0.29)
    p += bez(p[-1], (0.14, 0.14), (0.128, 0.33), 10)[1:]
    p += bead(0.128, 0.352, 0.034, 0.02, 6)
    p += [(0.126, 0.385), (0.122, 0.42)]
    p += bez((0.122, 0.42), (0.126, 0.5), (0.215, 0.545), 9)[1:]
    p += [(0.255, 0.552), (0.268, 0.566), (0.268, 0.585), (0.262, 0.592)]   # corbel flare
    p += [(0.254, 0.70), (0.2, 0.70), (0.2, 0.625), (0, 0.625)]            # parapet wall + well
    o = lathe("rook", p, 40)
    cutters = []
    for i in range(6):                                                        # six crenel notches
        a = math.radians(i * 60 + 30)
        cutters.append(box("cut", (0.2, 0.082, 0.12), (math.cos(a) * 0.255, math.sin(a) * 0.255, 0.69),
                           (0, 0, a)))
    subtract(o, cutters)
    return finish(o)


def bishop():
    p = base(0.30)
    p += bez(p[-1], (0.082, 0.14), (0.07, 0.35), 10)[1:]
    p += flange(0.07, 0.35, 0.135, 0.032, 0.01)
    p += [(0.08, 0.4), (0.07, 0.425), (0.068, 0.445)]
    p += bead(0.068, 0.468, 0.036, 0.022, 6)
    p += [(0.074, 0.51), (0.088, 0.535)]
    # mitre: an ovoid, slimmer at the top
    p += arc(0, 0.69, 0.146, 0.185, -45, 68, 18)
    p += [(0.026, 0.866), (0.022, 0.874)]
    p += arc(0, 0.905, 0.038, 0.038, -50, 90, 8)[:-1] + [(0, 0.943)]
    o = lathe("bishop", p, 40)
    # the diagonal slit across the front of the mitre
    cut = box("cut", (0.2, 0.5, 0.028), (0.115, 0, 0.775), (0, math.radians(-38), 0))
    subtract(o, [cut])
    return finish(o)


def crown_body(top, rim_r):
    p = base(0.33)
    p += bez(p[-1], (0.09, 0.15), (0.082, 0.45), 11)[1:]
    p += flange(0.082, 0.45, 0.15, 0.034, 0.011)
    p += [(0.09, 0.5), (0.084, 0.52), (0.082, 0.54)]
    p += bead(0.082, 0.562, 0.042, 0.024, 6)
    p += [(0.09, 0.6)]
    p += bez((0.09, 0.6), (0.115, top - 0.28), (rim_r - 0.04, top - 0.14), 11)[1:]
    p += flange(rim_r - 0.04, top - 0.14, rim_r + 0.012, 0.03, 0.01)
    p += [(rim_r - 0.012, top - 0.095), (rim_r - 0.004, top - 0.07)]
    return p


def queen():
    top = 0.975
    p = crown_body(top, 0.222)
    p += [(0.232, top - 0.05), (0.238, top - 0.02), (0.226, top), (0.2, top + 0.004),
          (0.08, top - 0.03), (0, top - 0.04)]
    o = lathe("queen", p, 36)
    parts = [o, sphere("fin", 0.052, (0, 0, top + 0.024), 14, 10)]
    for i in range(8):                                                       # coronet of balls
        a = 2 * math.pi * (i + 0.5) / 8
        parts.append(sphere("b", 0.033, (math.cos(a) * 0.205, math.sin(a) * 0.205, top + 0.012), 10, 6))
    return finish(join("queen", parts))


def king():
    top = 0.9
    p = crown_body(top, 0.22)
    p += [(0.232, top - 0.05), (0.238, top - 0.02), (0.224, top + 0.004)]
    p += bez((0.224, top + 0.004), (0.18, top + 0.04), (0.09, top + 0.065), 6)[1:]
    p += [(0.062, top + 0.07), (0.056, top + 0.085), (0.04, top + 0.092), (0, top + 0.092)]
    o = lathe("king", p, 36)
    v = box("cv", (0.052, 0.052, 0.20), (0, 0, 1.05), bevel=0.007)             # cross: upright
    h = box("ch", (0.052, 0.20, 0.052), (0, 0, 1.095), bevel=0.007)            # cross: arm
    return finish(join("king", [o, v, h]))


def knight():
    # base plinth (lathe), then the horse loft on top of it
    p = base(0.30)
    p += [(0.225, 0.13), (0.222, 0.15), (0.21, 0.172), (0.19, 0.182), (0.0, 0.182)]
    o = lathe("kbase", p, 40)

    # (spine point in the XZ plane, half width, dorsal depth, ventral depth)
    st = [
        (Vector((-0.010, 0, 0.14)), 0.170, 0.170, 0.190),   # chest at the plinth
        (Vector((-0.025, 0, 0.26)), 0.150, 0.150, 0.215),   # chest pushes forward
        (Vector((-0.045, 0, 0.39)), 0.120, 0.140, 0.170),
        (Vector((-0.060, 0, 0.50)), 0.092, 0.135, 0.112),   # neck, mane thick behind, throat hollow
        (Vector((-0.045, 0, 0.58)), 0.078, 0.118, 0.090),
        (Vector((0.005, 0, 0.640)), 0.078, 0.100, 0.095),   # poll
        (Vector((0.090, 0, 0.655)), 0.074, 0.078, 0.105),   # forehead
        (Vector((0.165, 0, 0.605)), 0.082, 0.074, 0.150),   # cheek / jaw
        (Vector((0.230, 0, 0.525)), 0.050, 0.052, 0.074),
        (Vector((0.272, 0, 0.455)), 0.044, 0.050, 0.060),   # muzzle
        (Vector((0.288, 0, 0.420)), 0.044, 0.052, 0.058),
    ]

    def crest(u, th):
        # mane: a raised ridge down the back of the neck, notched into tufts, fading out on the head
        win = max(0.0, math.sin(math.pi * min(1, max(0, (u - 0.03) / 0.60)))) ** 0.7 if u < 0.63 else 0.0
        tuft = 0.5 + 0.5 * ((u * 9.0) % 1.0) ** 0.8
        dth = math.atan2(math.sin(th - math.pi / 2), math.cos(th - math.pi / 2))
        return 0.07 * win * tuft * gauss(dth, 0.3)

    def dents(u, th):
        f = 1.0
        side = abs(math.cos(th))
        dth = th if math.cos(th) > 0 else abs(th - math.pi)
        # eye sockets (with a brow ridge above)
        f -= 0.0 * side
        f += 0.07 * gauss(u - 0.66, 0.04) * gauss(dth - 0.95, 0.3) * side
        # nostrils, just behind the muzzle tip
        f -= 0.30 * gauss(u - 0.955, 0.026) * gauss(math.sin(th) - 0.1, 0.4) * side
        # mouth line
        f -= 0.07 * gauss(u - 0.93, 0.07) * gauss(math.sin(th) + 0.35, 0.12) * side
        # cheek bone ridge
        f += 0.06 * gauss(u - 0.72, 0.05) * side
        return f

    bm = bmesh.new()
    loft(bm, st, 72, ring=40, expo=2.3, crest=crest, dents=dents, cap_steps=4, cap_len=0.9)
    # ears: leaf shaped, leaning back and out
    for sgn in (1, -1):
        ear = [
            (Vector((0.050, sgn * 0.040, 0.640)), 0.036, 0.020, 0.020),
            (Vector((0.032, sgn * 0.046, 0.720)), 0.034, 0.021, 0.016),
            (Vector((0.012, sgn * 0.051, 0.780)), 0.022, 0.015, 0.011),
            (Vector((0.000, sgn * 0.053, 0.818)), 0.009, 0.008, 0.006),
        ]
        loft(bm, ear, 10, ring=10, expo=2.0, cap_start=False, cap_steps=3, cap_len=1.2)
    # eye sockets and nostrils: 3D dimples pressed into the loft (mirrored in y)
    for v in bm.verts:
        for sgn in (1, -1):
            for (E, depth, sig) in (((0.112, sgn * 0.078, 0.648), 0.020, 0.024), ((0.283, sgn * 0.036, 0.438), 0.011, 0.012)):
                d = (v.co - Vector(E)).length
                if d < 4 * sig and v.co.y * sgn > 0.015:
                    v.co.y -= sgn * depth * gauss(d, sig)
    eyes = [sphere("eye", 0.021, (0.112, s * 0.064, 0.648), 12, 8, (1.0, 0.6, 0.8)) for s in (1, -1)]
    head = join("khead", [new_object("khead", bm)] + eyes)
    return finish(join("knight", [o, head]))


# --------------------------------------------------------------------------- main
def tri_count(obj):
    return sum(len(p.vertices) - 2 for p in obj.data.polygons)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    objs = [pawn(), knight(), bishop(), rook(), queen(), king()]
    for o in objs:
        o.location = (0, 0, 0)
        print("BUILT %-7s tris=%d" % (o.name, tri_count(o)))
    for o in bpy.context.selected_objects:
        o.select_set(False)
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUT, export_format="GLB", use_selection=True, export_yup=True, export_apply=True,
        export_materials="NONE", export_normals=True, export_texcoords=False, export_cameras=False,
        export_lights=False, export_draco_mesh_compression_enable=False,
    )
    print("EXPORTED", OUT, os.path.getsize(OUT), "bytes")


main()
