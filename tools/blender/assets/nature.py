"""Plants, rocks and beach deco, in the soft painterly style of the reference video."""
import math

import bmesh
import bpy
from mathutils import Vector, noise

from _lib import ball, blob, box, cyl, j, join, leaf_mats, leafy, mat, mesh_from, rng
from . import asset


# ---------- palm ----------

def frond(length, droop, angle, tilt, seed, base, m_leaf, m_spine):
    """One palm frond: an arched spine with folded leaflets down both sides (serrated, like the video)."""
    r = rng(seed)
    n = 16
    ca, sa = math.cos(angle), math.sin(angle)
    def P(u, side=0.0, down=0.0):
        # local frame: forward f along the frond, side s, up
        y = 0.42 * u - droop * u * u - down
        f = length * u
        s = side
        # tilt the whole frond up/down around its base
        y, f = y * math.cos(tilt) + f * math.sin(tilt) * 0.25, f
        return (base[0] + ca * s + sa * f, base[1] + y, base[2] - sa * s + ca * f)
    verts, faces = [], []
    for i in range(n):
        u0, u1 = i / n, (i + 1) / n
        um = (u0 + u1) / 2
        w = 0.46 * math.sin(math.pi * min(1.0, um * 1.04)) ** 0.6 + 0.02
        for s in (-1, 1):
            k = len(verts)
            jitter = (r.random() - 0.5) * 0.05
            verts += [P(u0, 0.0), P(u1 + 0.02, 0.0), P(um + 0.05 + jitter, s * w, w * 0.45)]
            faces.append((k, k + 1, k + 2) if s > 0 else (k, k + 2, k + 1))
    leaf = mesh_from("frond", verts, faces, m_leaf, smooth=False)
    # spine: a thin tube along the arch
    from _lib import tube
    spine = tube([P(i / 8) for i in range(9)], 0.018, m_spine, sides=4)
    return [leaf, spine]


@asset("palm")
def palm():
    trunk_a, trunk_b, trunk_ring = mat("TrunkA", "#c99a62"), mat("TrunkB", "#b5854f"), mat("TrunkRing", "#8f6638")
    m_leaf = mat("PalmLeaf", "#5cbf5a")
    m_leaf.use_backface_culling = False
    m_leaf2 = mat("PalmLeafDark", "#3f9e4c")
    m_leaf2.use_backface_culling = False
    m_spine = mat("PalmSpine", "#4f8f3a")
    parts = []
    lean, x, y = 0.22, 0.0, 0.0
    for i in range(8):
        rad = 0.135 - i * 0.008
        parts.append(cyl(rad, rad + 0.022, 0.4, x, y + 0.2, 0, trunk_a if i % 2 else trunk_b, verts=12, rot=(0, 0, -lean * 0.45)))
        parts.append(cyl(rad + 0.03, rad + 0.03, 0.05, x, y + 0.02, 0, trunk_ring, verts=12, rot=(0, 0, -lean * 0.45)))
        x += math.sin(lean) * 0.4 * (0.35 + i * 0.12)
        y += 0.38
    top = (x, y, 0.0)
    for i in range(11):
        a = i / 11 * math.pi * 2 + 0.3
        ln = 1.3 + (i * 37 % 10) / 10 * 0.45
        parts += frond(ln, 1.05 if i % 2 else 0.75, a, -0.2 + (i % 3) * 0.15, i, top, m_leaf if i % 3 else m_leaf2, m_spine)
    parts.append(ball(0.17, x, y + 0.02, 0, mat("Crown", "#6a9a3a"), scale=(1, 0.6, 1)))
    for dx, dz in ((0.12, 0.08), (-0.11, 0.07), (0.0, -0.12), (0.07, -0.06)):
        parts.append(ball(0.085, x + dx, y - 0.1, dz, mat("Coconut", "#7a5232"), segs=12))
    return [join(parts, "palm")]


# ---------- broadleaf tree ----------

@asset("tree")
def tree():
    bark, bark_dark = mat("Bark", "#9a6a44"), mat("BarkDark", "#7a5234")
    lm = leaf_mats("#2f7a45", "#57b35a", "#9fdc6e", "TreeLeaf")
    parts = [cyl(0.13, 0.22, 1.5, 0, 0.75, 0, bark, verts=12), cyl(0.24, 0.32, 0.2, 0, 0.1, 0, bark_dark, verts=12)]
    for rz, rx, ln in ((0.55, 0.1, 0.9), (-0.5, -0.15, 0.8), (0.1, 0.6, 0.7), (-0.2, -0.6, 0.65)):
        parts.append(cyl(0.05, 0.1, ln, math.sin(rz) * 0.3, 1.55, math.sin(rx) * 0.3, bark, verts=8, rot=(rx, 0, -rz)))
    clumps = [(0, 2.35, 0, 0.95), (0.78, 2.0, 0.2, 0.62), (-0.72, 2.05, -0.15, 0.66), (0.15, 2.05, 0.72, 0.6),
              (-0.15, 2.1, -0.74, 0.6), (0.35, 2.92, -0.1, 0.6), (-0.42, 2.78, 0.3, 0.52), (0.55, 2.55, 0.55, 0.45)]
    for i, (x, y, z, r) in enumerate(clumps):
        parts.append(leafy(blob(r * 0.92, x, y, z, i * 3.7, lm, subdiv=2), int(170 * r), 0.2, seed=i))
    return [join(parts, "tree")]


@asset("pine")
def pine():
    """Layered fir like the dense conifers in the reference: drooping leafy tiers up a slim trunk."""
    lm = leaf_mats("#24563a", "#3d7f4c", "#6aa95c", "PineLeaf")
    parts = [cyl(0.07, 0.14, 2.2, 0, 1.1, 0, mat("Bark", "#9a6a44"), verts=10)]
    tiers = [(0.55, 1.05, 0.62), (0.95, 0.9, 0.52), (1.4, 0.74, 0.44), (1.85, 0.56, 0.36), (2.3, 0.38, 0.28), (2.68, 0.22, 0.2)]
    for i, (y, r, h) in enumerate(tiers):
        bpy.ops.mesh.primitive_cone_add(vertices=14, radius1=r, radius2=r * 0.15, depth=h, location=j(0, y, 0))
        ob = bpy.context.active_object
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=2, use_grid_fill=True)
        off = Vector((i * 3.1, 1.7, 0))
        for v in bm.verts:
            k = noise.noise(v.co * 3.0 + off)
            v.co.x *= 1 + k * 0.18
            v.co.y *= 1 + k * 0.18
        ob.data.materials.clear()
        for m in lm:
            ob.data.materials.append(m)
        for f in bm.faces:
            c = f.calc_center_median()
            t = 0.5 + (c.z / h) * 0.8 + noise.noise(c * 4.0 + off) * 0.4
            f.material_index = 0 if t < 0.3 else (1 if t < 0.75 else 2)
            f.smooth = True
        bm.to_mesh(ob.data)
        bm.free()
        parts.append(leafy(ob, int(260 * r), 0.17, seed=40 + i, tip_lift=0.1, droop=0.6))
    return [join(parts, "pine")]


# ---------- bushes ----------

def _bush(seed, tones, blossom=None):
    lm = leaf_mats(*tones, prefix=f"Bush{seed}")
    r = rng(seed)
    parts = [leafy(blob(0.4, 0, 0.34, 0, seed, lm, subdiv=2), 90, 0.13, seed=seed)]
    for k in range(3 + seed % 2):
        a = r.random() * math.pi * 2
        rr = 0.25 + r.random() * 0.1
        parts.append(leafy(blob(rr, math.cos(a) * 0.28, 0.24 + r.random() * 0.12, math.sin(a) * 0.28, seed + k * 4.1, lm, subdiv=2),
                           int(160 * rr), 0.12, seed=seed * 10 + k))
    parts.append(leafy(blob(0.27, 0.05, 0.62, -0.03, seed + 9, lm, subdiv=2), 45, 0.12, seed=seed + 99))
    if blossom:
        bm = mat(f"Blossom{seed}", blossom)
        for k in range(9):
            a = r.random() * math.pi * 2
            rr = 0.3 + r.random() * 0.18
            parts.append(ball(0.045, math.cos(a) * rr, 0.4 + r.random() * 0.32, math.sin(a) * rr, bm, segs=8))
    return [join(parts, "bush")]


@asset("bush_a")
def bush_a():
    return _bush(1, ("#2f7a45", "#4fae58", "#8fdc6e"))


@asset("bush_b")
def bush_b():  # the yellow-green flowering shrub from the video
    return _bush(2, ("#7a8a2a", "#b7b83a", "#e8d867"), blossom="#fff3a8")


@asset("bush_c")
def bush_c():
    return _bush(3, ("#2a6e52", "#46a679", "#86d9a2"), blossom="#ffb3d1")


# ---------- rocks ----------

def _rock(name, r, seed, tones, squash=0.68, lump=0.3, moss=None):
    m = leaf_mats(*tones, prefix=name)
    parts = [blob(r, 0, r * squash * 0.55, 0, seed, m, lump=lump, squash=squash, subdiv=3, flat_bottom=0.35)]
    if moss:
        parts.append(blob(r * 0.82, r * 0.06, r * squash * 1.05, -r * 0.05, seed + 2, leaf_mats(*moss, prefix=name + "Moss"),
                          lump=0.25, squash=0.32, subdiv=2))
    return [join(parts, name)]


@asset("boulder")
def boulder():
    return _rock("boulder", 0.5, 4, ("#7d778e", "#a9a3b8", "#cfcadb"), moss=("#3f8a4a", "#6bbf5f", "#a8e07a"))


@asset("rock_a")
def rock_a():  # rounded grey shore rock
    return _rock("rock_a", 0.6, 7, ("#7f7a92", "#a7a2b7", "#d3cfe0"), squash=0.62)


@asset("rock_b")
def rock_b():  # warm sandstone rock, like the big pink one in the video
    return _rock("rock_b", 0.6, 11, ("#c08a72", "#e2b39a", "#f6d6c2"), squash=0.8, lump=0.22)


@asset("stones")
def stones():
    """Three flat stepping stones as separate objects stone0..stone2."""
    out = []
    for i in range(3):
        r = rng(20 + i)
        bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.26, depth=0.06, location=j(0, 0.02, 0))
        ob = bpy.context.active_object
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        for v in bm.verts:
            a = math.atan2(v.co.y, v.co.x)
            k = 1 + 0.12 * math.sin(a * 3 + i) + (r.random() - 0.5) * 0.08
            v.co.x *= k * (1.0 + 0.15 * i)
            v.co.y *= k * (0.85 - 0.05 * i)
            if v.co.z > 0:
                v.co.x *= 0.9
                v.co.y *= 0.9
        bm.to_mesh(ob.data)
        bm.free()
        ob.data.materials.append(mat("Stone", "#e3d9c6"))
        for p in ob.data.polygons:
            p.use_smooth = True
        ob.name = f"stone{i}"
        out.append(ob)
    return out


# ---------- grass + flower (the game instances these thousands of times) ----------

@asset("grass_tuft")
def grass_tuft():
    r = rng(5)
    verts, faces = [], []
    for i in range(9):
        a = i / 9 * math.pi * 2 + r.random() * 0.6
        h = 0.2 + r.random() * 0.22
        lean = 0.1 + r.random() * 0.2
        cx, cz = math.cos(a), math.sin(a)
        w = 0.032
        px, pz = -cz * w, cx * w
        ox, oz = cx * 0.05, cz * 0.05
        mx, mz = ox + cx * lean * 0.45, oz + cz * lean * 0.45
        tx, tz = ox + cx * lean, oz + cz * lean
        k = len(verts)
        # two segments per blade so the wind bend reads as a curve
        verts += [(ox - px, 0, oz - pz), (ox + px, 0, oz + pz), (mx - px * 0.6, h * 0.55, mz - pz * 0.6),
                  (mx + px * 0.6, h * 0.55, mz + pz * 0.6), (tx, h, tz)]
        faces += [(k, k + 1, k + 3, k + 2), (k + 2, k + 3, k + 4)]
    g = mesh_from("grass_tuft", verts, faces, mat("Grass", "#6fbf4f"), smooth=False)
    g.data.materials[0].use_backface_culling = False
    return [g]


@asset("flower")
def flower():
    parts = [cyl(0.008, 0.01, 0.2, 0, 0.1, 0, mat("Stem", "#5aa65a"), verts=5)]
    petal = mat("Petal", "#ffffff")
    for k in range(5):
        a = k / 5 * math.pi * 2
        parts.append(ball(0.035, math.cos(a) * 0.04, 0.2, math.sin(a) * 0.04, petal, scale=(1.5, 0.35, 1.0), segs=8,
                          rot=(0, -a, 0)))
    parts.append(ball(0.026, 0, 0.212, 0, mat("Center", "#ffcf4a"), segs=8))
    return [join(parts, "flower")]


# ---------- beach deco ----------

@asset("seaweed")
def seaweed():
    m = (mat("Kelp", "#3fae7a"), mat("KelpLight", "#5cc98a"), mat("KelpDark", "#2f9a6c"))
    r = rng(8)
    parts = []
    for k in range(5):
        x, z = (r.random() - 0.5) * 0.5, (r.random() - 0.5) * 0.5
        h = 0.6 + r.random() * 0.6
        pts = [(x + math.sin(t * 2.5 + k) * 0.06, t * h, z) for t in [i / 6 for i in range(7)]]
        from _lib import tube
        parts.append(tube(pts, 0.05 - k * 0.004, m[k % 3], sides=6))
    return [join(parts, "seaweed")]


@asset("coral")
def coral():
    parts = []
    for c, ox in (("#ff8a7a", 0.0), ("#ff9ecf", 0.35), ("#ffb366", -0.3)):
        m = mat("Coral" + c[1:], c)
        for k in range(4):
            a = k / 4 * math.pi * 2 + ox
            parts.append(cyl(0.05, 0.07, 0.55, ox + math.cos(a) * 0.12, 0.27, math.sin(a) * 0.12, m, verts=8,
                             rot=(math.sin(a) * 0.4, 0, -math.cos(a) * 0.4)))
            parts.append(ball(0.08, ox + math.cos(a) * 0.24, 0.53, math.sin(a) * 0.24, m, segs=10))
    return [join(parts, "coral")]


@asset("lily")
def lily():
    pad = cyl(0.42, 0.42, 0.03, 0, 0, 0, mat("Lily", "#6cc070"), verts=24)
    bm = bmesh.new()
    bm.from_mesh(pad.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if -0.25 < math.atan2(v.co.y, v.co.x) < 0.25 and v.co.length > 0.1],
                     context="VERTS")  # the notch
    bm.to_mesh(pad.data)
    bm.free()
    parts = [pad]
    pm = mat("LilyPetal", "#ffb3d1")
    for k in range(7):
        a = k / 7 * math.pi * 2
        parts.append(ball(0.08, math.cos(a) * 0.08, 0.07, math.sin(a) * 0.08, pm, scale=(1.6, 0.6, 1.0), segs=10, rot=(0, -a, 0)))
    parts.append(ball(0.05, 0, 0.1, 0, mat("LilyHeart", "#ffd166"), segs=8))
    return [join(parts, "lily")]


@asset("starfish")
def starfish():
    verts, faces = [(0, 0.04, 0)], []
    for k in range(10):
        a = k / 10 * math.pi * 2
        rr = 0.21 if k % 2 == 0 else 0.085
        verts.append((math.cos(a) * rr, 0.0 if k % 2 == 0 else 0.02, math.sin(a) * rr))
    for k in range(10):
        faces.append((0, 1 + (k + 1) % 10, 1 + k))
    s = mesh_from("starfish", verts, faces, mat("Starfish", "#ff8a7a"))
    return [s]


@asset("shell")
def shell():
    parts = [ball(0.1, 0, 0.03, 0, mat("Shell", "#fff0e0"), scale=(1, 0.45, 0.8), segs=14)]
    for k in range(5):
        a = -0.8 + k * 0.4
        parts.append(cyl(0.008, 0.008, 0.16, math.sin(a) * 0.05, 0.065, math.cos(a) * 0.02, mat("ShellRib", "#f2c9b5"),
                         verts=4, rot=(math.pi / 2, a, 0)))
    return [join(parts, "shell")]
