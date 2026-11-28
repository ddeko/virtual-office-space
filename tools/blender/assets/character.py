"""Player character kit, modelled after Animal Crossing: New Horizons villagers (reference: nookipedia.com
player renders). About 2.6 heads tall:

  head   rounded box (wide cheeks, flat face, soft jaw), 0.56 wide × 0.52 tall: ~40% of the height
  face   big eyes (white, iris, pupil, highlight, dark rim), little cone nose, wide smile, soft blush, C ears
  hair   chunky sculpted volume bigger than the skull, clumpy fringe locks
  body   chunky tee + trousers with cuffs, stubby arms ending in big round fists, solid legs, chunky shoes

One object per bone segment with its ORIGIN at the joint; right-side limbs only (the game mirrors them).
Joint positions are exported as empties named J_<joint> (body-space, game units) so the game's rig reads
them from the file instead of hard-coding numbers. Materials the game recolours: Skin, Nose, Shirt,
ShirtLight, Pants, PantsLight, Shoes, ShoesSole, Hair, HairDark, Brow, CapColor.
"""
import math

import bmesh
import bpy
from mathutils import Vector, noise

from _lib import ball, box, brot, cyl, j, mat, mesh_from, part, torus
from . import asset

# ---------- head shape: a superellipsoid (rounded box), narrower at the jaw ----------
HW, HH, HD = 0.31, 0.28, 0.27          # half width / height / depth (head ≈ 1.65× the torso width)
HEAD_Y = 1.1                           # head centre above the floor
P = 3.0                                # roundness: 2 = sphere, higher = boxier


def head_radius(d):
    """Distance from the head centre to its surface along unit direction d (game coords)."""
    x, y, z = d
    jaw = 1.0 - 0.14 * max(0.0, -y) ** 1.5           # taper toward the chin
    cheek = 1.0 + 0.04 * max(0.0, 1 - abs(y + 0.15) * 3)
    sx, sy, sz = HW * jaw * cheek, HH, HD * (1.0 - 0.06 * max(0.0, -y))
    s = (abs(x / sx) ** P + abs(y / sy) ** P + abs(z / sz) ** P) ** (1 / P)
    return 1.0 / s if s > 0 else 0.0


def head_mesh(name, material, grow=1.0, keep=None, lump=0.0, seed=0.0, segs=40):
    """The head (or a hair shell around it): a UV sphere pushed out to the head shape × grow."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=segs // 2, radius=1.0, location=(0, 0, 0))
    ob = bpy.context.active_object
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    if keep:
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not keep(v.co.x, v.co.z, -v.co.y)], context="VERTS")
    off = Vector((seed, seed * 0.5, 0))
    for v in bm.verts:
        d = Vector((v.co.x, v.co.z, -v.co.y)).normalized()          # game direction
        r = head_radius(d) * grow
        if lump:  # big soft clumps, like sculpted hair
            r *= 1 + (noise.noise(d * 2.2 + off) * 0.7 + noise.noise(d * 5.0 + off) * 0.3) * lump
        g = d * r
        v.co = Vector((g.x, -g.z, g.y))                              # back to Blender
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.materials.append(material)
    for p in ob.data.polygons:
        p.use_smooth = True
    ob.name = name
    return ob


def on_face(x, y, out=0.0):
    """Game-space point on the face surface at (x, y) relative to the head centre, pushed `out` metres."""
    d = Vector((x, y, HD)).normalized()
    for _ in range(4):  # refine: aim the ray so it lands at the requested x, y
        r = head_radius(d)
        p = d * r
        d = Vector((x, y, p.z)).normalized()
    p = d * head_radius(d)
    return p + d * out


def thick(ob, t, offset=1):
    bpy.context.view_layer.objects.active = ob
    m = ob.modifiers.new("Solidify", "SOLIDIFY")
    m.thickness, m.offset = t, offset
    bpy.ops.object.modifier_apply(modifier=m.name)
    return ob


def capsule(r, length, x, y, z, material, segs=18, sx=1.0, sz=1.0, taper=0.0):
    """Vertical capsule centred at (x, y, z); taper > 0 makes the bottom narrower."""
    ob = ball(r, x, y, z, material, segs=segs)
    c = Vector(j(x, y, z)) - ob.location  # ball() bakes its location into the mesh
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    for v in bm.verts:
        d = v.co - c
        k = 1.0 - taper * (0.5 - (d.z / r) * 0.5) if taper else 1.0
        v.co.x = c.x + d.x * sx * k
        v.co.y = c.y + d.y * sz * k
        v.co.z += length / 2 if d.z > 1e-6 else (-length / 2 if d.z < -1e-6 else 0)
    bm.to_mesh(ob.data)
    bm.free()
    return ob


def rounded_body(y0, y1, w0, w1, d0, d1, material, segs=28, rings=10, p=2.6):
    """Torso: a rounded-rectangle cross-section lofted from (w0, d0) at y0 to (w1, d1) at y1, domed at the top."""
    verts, faces = [], []
    for i in range(rings + 1):
        t = i / rings
        y = y0 + (y1 - y0) * t
        dome = math.sqrt(max(0.0, 1 - max(0.0, (t - 0.72) / 0.28) ** 2))   # shoulders round off
        w, d = (w0 + (w1 - w0) * t) * dome, (d0 + (d1 - d0) * t) * dome
        for s in range(segs):
            a = s / segs * math.tau
            cx, cz = math.cos(a), math.sin(a)
            k = (abs(cx) ** p + abs(cz) ** p) ** (-1 / p)
            verts.append((cx * k * w, y, cz * k * d))
    # winding: counter-clockwise seen from OUTSIDE, so the game's back-face culling keeps the outside
    # (Blender shows both sides, which is how an inside-out torso once looked fine here and see-through in game)
    for i in range(rings):
        for s in range(segs):
            a, b = i * segs + s, i * segs + (s + 1) % segs
            faces.append((a, a + segs, b + segs, b))
    top = len(verts)
    verts.append((0, y1, 0))
    faces += [(rings * segs + s, rings * segs + (s + 1) % segs, top)[::-1] for s in range(segs)]
    bot = len(verts)
    verts.append((0, y0, 0))
    faces += [((s + 1) % segs, s, bot) for s in range(segs)]
    return mesh_from("body", verts, faces, material)


def empty(name, x, y, z):
    ob = bpy.data.objects.new(name, None)
    ob.location = j(x, y, z)
    bpy.context.collection.objects.link(ob)
    return ob


def fringe_keep(x, y, z):
    """Hair covers crown, sides and back; on the face it stops at a fringe line just above the eyes."""
    if z > 0.25:
        return y > 0.24 + 0.07 * math.cos(x * 8)       # scalloped fringe edge
    if z > -0.1:
        return y > -0.2                                 # sideburns down to ear level
    return y > -0.45                                    # back of the head


@asset("character")
def character():
    skin, nose_m = mat("Skin", "#f6c9a0"), mat("Nose", "#f0a07a")
    shirt, shirt_l = mat("Shirt", "#fff1c9"), mat("ShirtLight", "#ffffff")
    pants, pants_l = mat("Pants", "#8a3b34"), mat("PantsLight", "#a5504a")
    shoes, sole = mat("Shoes", "#3b6fd8"), mat("ShoesSole", "#f2e2c4")
    hair, hair_d, brow = mat("Hair", "#b55a2c"), mat("HairDark", "#96461f"), mat("Brow", "#7a3a1c")
    for m in (hair, hair_d):
        m.use_backface_culling = False
    white, iris, ink = mat("FlatWhite", "#ffffff"), mat("FlatIris", "#6b4a2e"), mat("FlatInk", "#2b2018")
    rim, blush, mouth_m = mat("FlatRim", "#3a2a22"), mat("FlatBlush", "#ffa8a0"), mat("FlatMouth", "#3a2420")
    out = []

    # ---- joints (body space) ----
    J = {
        "hip": (0.085, 0.37, 0), "knee": (0.085, 0.22, 0), "ankle": (0.085, 0.075, 0),
        "shoulder": (0.185, 0.72, 0), "elbow": (0.2, 0.585, 0), "hand": (0.205, 0.465, 0),
        "neck": (0, 0.79, 0), "head": (0, HEAD_Y, 0),
    }
    eye_c = on_face(0.112, -0.005, 0.004)
    J["eye"] = (eye_c.x, HEAD_Y + eye_c.y, eye_c.z)
    m_c = on_face(0.0, -0.13, 0.002)
    J["mouth"] = (0, HEAD_Y + m_c.y, m_c.z)
    J["tail"] = (0, HEAD_Y + 0.16, -0.27)
    for k, (x, y, z) in J.items():
        out.append(empty("J_" + k, x, y, z))

    # ---- torso: chunky tee over trousers ----
    tee = rounded_body(0.4, 0.8, 0.19, 0.165, 0.135, 0.12, shirt)
    hips = rounded_body(0.3, 0.46, 0.17, 0.18, 0.125, 0.13, pants)
    collar = torus(0.075, 0.018, 0, 0.785, 0.0, shirt_l)
    neck = cyl(0.055, 0.06, 0.08, 0, 0.8, 0, skin, verts=18)
    pocket = box(0.07, 0.07, 0.012, -0.08, 0.66, 0.122, shirt_l, bevel=0.012)
    out.append(part([tee, hips, collar, neck, pocket], "torso"))

    # ---- legs (right side; origin at the joint) ----
    hx, hy, _ = J["hip"]
    kx, ky, _ = J["knee"]
    ax, ay, _ = J["ankle"]
    out.append(part([capsule(0.068, (hy - ky) * 0.85, hx, (hy + ky) / 2, 0, pants)], "thigh", hx, hy, 0))
    out.append(part([capsule(0.062, (ky - ay) * 0.7, kx, (ky + ay) / 2 + 0.01, 0, pants, taper=0.05),
                     torus(0.06, 0.016, kx, ay + 0.035, 0, pants_l),                 # rolled cuff
                     cyl(0.04, 0.042, 0.04, kx, ay + 0.01, 0, skin, verts=14)],    # ankle
                    "shin", kx, ky, 0))
    out.append(part([ball(0.075, ax, ay - 0.035, 0.035, shoes, scale=(0.9, 0.62, 1.45), segs=22),
                     cyl(0.07, 0.07, 0.022, ax, ay - 0.07, 0.035, sole, verts=24, rot=(0, 0, 0)),
                     box(0.09, 0.02, 0.05, ax, ay - 0.02, 0.1, shoes, bevel=0.01)], "shoe", ax, ay, 0))

    # ---- arms: short sleeve, stubby arm, big round fist ----
    sx, sy, _ = J["shoulder"]
    ex, ey, _ = J["elbow"]
    wx, wy, _ = J["hand"]
    out.append(part([capsule(0.066, 0.04, sx + 0.005, sy - 0.035, 0, shirt),
                     capsule(0.047, (sy - ey) * 0.6, (sx + ex) / 2 + 0.005, (sy + ey) / 2 - 0.02, 0, skin)], "upperarm", sx, sy, 0))
    out.append(part([capsule(0.044, (ey - wy) * 0.7, (ex + wx) / 2, (ey + wy) / 2, 0, skin, taper=0.1)], "forearm", ex, ey, 0))
    out.append(part([ball(0.068, wx, wy - 0.02, 0.005, skin, scale=(0.95, 1.0, 0.92), segs=20),
                     ball(0.03, wx - 0.045, wy - 0.005, 0.035, skin, segs=12)], "hand", wx, wy, 0))

    # ---- head ----
    head = [head_mesh("skull", skin)]
    # C-shaped ears on the sides
    for s in (-1, 1):
        e = ball(0.06, s * (HW * 0.97), -0.02, -0.01, skin, scale=(0.45, 1.0, 0.75), segs=16)
        head.append(e)
        head.append(ball(0.03, s * (HW * 0.97 + 0.012), -0.02, 0.0, mat("EarInner", "#eaa888"), scale=(0.35, 0.8, 0.6), segs=12))
    # little cone nose, pointing forward and slightly down
    n = on_face(0, -0.055, -0.01)
    head.append(cyl(0.012, 0.034, 0.05, n.x, n.y, n.z + 0.02, nose_m, verts=16, rot=(math.pi / 2 + 0.25, 0, 0)))
    # soft blush, low on the cheeks
    for s in (-1, 1):
        b = on_face(s * 0.17, -0.09, 0.003)
        bpy.ops.mesh.primitive_circle_add(vertices=24, radius=0.045, fill_type="NGON", location=j(b.x, b.y, b.z))
        c = bpy.context.active_object
        c.scale = (1.35, 0.85, 1)
        c.rotation_euler = (math.pi / 2, 0, s * 0.55)
        c.data.materials.append(blush)
        head.append(c)
        # short soft brows, tilted a touch
        bw = on_face(s * 0.115, 0.1, 0.004)
        head.append(ball(0.036, bw.x, bw.y, bw.z, brow, scale=(1.15, 0.24, 0.3), segs=14, rot=(0, s * 0.25, -s * 0.12)))
    out.append(part(head, "head"))

    # eye: dark rim → white → iris → pupil → highlights (one per side, placed by the game)
    out.append(part([ball(0.058, 0, 0, -0.004, rim, scale=(0.85, 1.0, 0.3), segs=24),
                     ball(0.052, 0, 0, 0.0, white, scale=(0.85, 1.0, 0.3), segs=24),
                     ball(0.034, 0.004, -0.004, 0.009, iris, scale=(0.9, 1.0, 0.3), segs=20),
                     ball(0.02, 0.004, -0.004, 0.014, ink, scale=(0.9, 1.0, 0.3), segs=16),
                     ball(0.011, 0.016, 0.016, 0.02, white, segs=10),
                     ball(0.006, -0.01, -0.018, 0.02, white, segs=8)], "eye"))
    # wide simple smile (the game opens it for waves and dances)
    out.append(part([torus(0.05, 0.009, 0, 0, 0, mouth_m, rot=(math.pi / 2, 0, math.pi), arc=math.pi)], "mouth"))

    # ---- hair: chunky sculpted shells ----
    from _lib import cyl as _cyl

    def locks(n, spread, y=0.2, z=0.25, size=0.085):
        """Clumpy fringe locks hanging over the forehead."""
        res = []
        for k in range(n):
            a = (k - (n - 1) / 2) * spread
            p = on_face(math.sin(a) * 0.27, 0.2, 0.012)
            # a flattened teardrop hanging from the fringe line, lying on the forehead
            res.append(ball(size * 0.85, p.x, p.y - 0.01, p.z, hair, scale=(1.05, 0.7, 0.32), segs=14, rot=(-0.25, a * 0.7, 0)))
        return res

    shell = lambda keep, grow=1.12, lump=0.06, seed=1.0, t=0.02: thick(head_mesh("hair", hair, grow, keep, lump, seed), t)
    out.append(part([shell(fringe_keep), *locks(5, 0.33)], "hair_short"))
    spikes = []
    for k in range(9):
        a = (k / 9) * math.tau
        spikes.append(_cyl(0.0, 0.08, 0.2, math.sin(a) * 0.17, 0.27 + 0.03 * math.cos(a), math.cos(a) * 0.15 - 0.02, hair, verts=12,
                           rot=(math.cos(a) * 0.9 - 0.2, 0, -math.sin(a) * 0.9)))
    out.append(part([shell(fringe_keep, lump=0.08, seed=2), *spikes, *locks(3, 0.4)], "hair_spiky"))
    long_back = capsule(0.2, 0.22, 0, -0.2, -0.13, hair, sx=1.45, sz=0.7)
    out.append(part([shell(lambda x, y, z: fringe_keep(x, y, z) or (z < 0.3 and y > -0.7)), long_back,
                     *[capsule(0.065, 0.3, s * 0.27, -0.14, 0.06, hair) for s in (-1, 1)], *locks(5, 0.3)], "hair_long"))
    out.append(part([shell(fringe_keep), ball(0.13, 0, 0.33, -0.13, hair, segs=22), *locks(4, 0.36),
                     torus(0.09, 0.02, 0, 0.27, -0.11, mat("Ribbon", "#ff8fb1"), rot=(-0.9 + math.pi / 2, 0, 0))], "hair_bun"))
    out.append(part([shell(fringe_keep), *locks(5, 0.3),
                     torus(0.05, 0.022, 0, 0.16, -0.27, mat("Band", "#ffd166"), rot=(0.4 + math.pi / 2, 0, 0))], "hair_ponytail"))
    out.append(part([capsule(0.08, 0.26, 0, -0.17, -0.03, hair), ball(0.085, 0, -0.34, -0.01, hair, scale=(0.85, 1, 0.85), segs=16)],
                    "ponytail_tail"))
    out.append(part([shell(lambda x, y, z: (y > 0.18) if z > 0.25 else y > -0.3, grow=1.2, lump=0.14, seed=3, t=0.03)], "hair_curly"))
    ears = []
    for s in (-1, 1):
        ears.append(_cyl(0.0, 0.09, 0.18, s * 0.18, 0.33, -0.02, hair, verts=12, rot=(0, 0, -s * 0.35)))
        ears.append(_cyl(0.0, 0.048, 0.1, s * 0.18, 0.32, 0.03, mat("FlatPink", "#ff9ecf"), verts=12, rot=(0, 0, -s * 0.35)))
    out.append(part([shell(fringe_keep), *ears, *locks(4, 0.36)], "hair_cat"))
    out.append(part([ball(0.045, 0.08, 0.22, 0.13, mat("FlatShine", "#ffffff"), scale=(1.4, 0.55, 0.6), segs=10)], "hair_bald"))

    # ---- extras (sized for this head) ----
    straw, straw_l, band = mat("Straw", "#e9c27a"), mat("StrawLight", "#efcd88"), mat("HatBand", "#2fa7a0")
    hat = [_cyl(0.52, 0.54, 0.035, 0, 0, 0, straw, verts=48), _cyl(0.24, 0.29, 0.19, 0, 0.1, 0, straw_l, verts=32),
           ball(0.24, 0, 0.19, 0, straw_l, scale=(1, 0.35, 1), segs=28), _cyl(0.295, 0.295, 0.055, 0, 0.035, 0, band, verts=32)]
    for i in range(3):
        hat.append(torus(0.4 - i * 0.055, 0.006, 0, 0.02, 0, mat("Weave", "#d6ad62")))
    h = part(hat, "extra_strawhat")
    h.location = j(0, 0.27, -0.01)
    h.rotation_euler = (0.1, -0.05, 0)
    out.append(h)
    capc = mat("CapColor", "#4fa89c")
    out.append(part([thick(head_mesh("cap", capc, 1.13, lambda x, y, z: y > 0.1), 0.02),
                     _cyl(0.2, 0.2, 0.025, 0, 0.12, 0.27, capc, verts=28, rot=(0.2, 0, 0)),
                     ball(0.03, 0, HH * 1.13, 0, mat("CapButton", "#ffffff"), segs=10)], "extra_cap"))
    gl = []
    for s in (-1, 1):
        g = on_face(s * 0.112, -0.005, 0.03)
        gl.append(torus(0.06, 0.009, g.x, g.y, g.z, mat("FlatGlasses", "#2b2340"), rot=(math.pi / 2, 0, 0)))
    gl.append(box(0.06, 0.01, 0.01, 0, -0.0, on_face(0, 0, 0.03).z, mat("FlatGlasses", "#2b2340"), bevel=0.004))
    out.append(part(gl, "extra_glasses"))
    pinkm = mat("Headphones", "#ff8fb1")
    out.append(part([torus(HW + 0.04, 0.026, 0, 0.02, 0, pinkm, rot=(math.pi / 2, 0, 0), arc=math.pi)]
                    + [_cyl(0.075, 0.075, 0.07, s * (HW + 0.035), -0.01, 0, pinkm, verts=20, rot=(0, 0, math.pi / 2)) for s in (-1, 1)],
                    "extra_headphones"))
    fl = [ball(0.045, -0.2 + math.cos(a) * 0.05, 0.2 + math.sin(a) * 0.05, 0.16, mat("FlowerPetal", "#ff8fb1"), scale=(1, 1, 0.5), segs=12)
          for a in [i / 5 * math.tau for i in range(5)]]
    out.append(part(fl + [ball(0.032, -0.2, 0.2, 0.185, mat("FlowerHeart", "#ffd166"), segs=10)], "extra_flower"))
    out.append(part([_cyl(0.0, 0.12, 0.31, 0.07, 0.42, -0.02, mat("PartyHat", "#ff8fb1"), verts=20, rot=(0, 0, -0.25)),
                     ball(0.045, 0.11, 0.58, -0.02, mat("Pompom", "#ffd166"), segs=12)], "extra_partyhat"))
    out.append(part([_cyl(0.011, 0.011, 0.15, 0, 0.36, 0, mat("SproutStem", "#5aa66a"), verts=8)]
                    + [ball(0.055, s * 0.055, 0.44, 0, mat("Sprout", "#7fd18b"), scale=(1.4, 0.5, 0.8), segs=12, rot=(0, 0, s * 0.6)) for s in (-1, 1)],
                    "extra_sprout"))
    gold = mat("Crown", "#ffd166")
    out.append(part([_cyl(0.15, 0.14, 0.075, 0, 0.33, -0.02, gold, verts=12)]
                    + [_cyl(0.0, 0.032, 0.085, math.sin(a) * 0.13, 0.41, math.cos(a) * 0.13 - 0.02, gold, verts=6) for a in [i / 5 * math.tau for i in range(5)]]
                    + [ball(0.02, math.sin(a) * 0.14, 0.33, math.cos(a) * 0.14 - 0.02, mat("Gem", "#ff5a7a"), segs=8) for a in [i / 5 * math.tau + 0.6 for i in range(5)]],
                    "extra_crown"))
    return out
