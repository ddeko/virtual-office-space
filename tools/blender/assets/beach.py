"""Beach props: torch, umbrella, surfboard, dock, rowboat, mailbox."""
import math

import bmesh
import bpy

from _lib import ball, box, cyl, j, join, mat, mesh_from, part, torus, tube
from . import asset


@asset("tiki_torch")
def tiki_torch():
    pole, band = mat("Main", "#b5854f"), mat("MainDark", "#7a5a34")
    parts = [cyl(0.04, 0.055, 1.5, 0, 0.75, 0, pole, verts=8)]
    for y in (0.4, 0.9, 1.3):
        parts.append(cyl(0.062, 0.062, 0.04, 0, y, 0, band, verts=8))
    # woven basket head
    parts.append(cyl(0.11, 0.07, 0.22, 0, 1.58, 0, mat("Basket", "#8a5a32"), verts=10))
    for k in range(6):
        a = k / 6 * math.pi * 2
        parts.append(cyl(0.008, 0.008, 0.22, math.cos(a) * 0.095, 1.58, math.sin(a) * 0.095, mat("BasketDark", "#5e3b1e"), verts=4))
    parts.append(cyl(0.115, 0.115, 0.03, 0, 1.69, 0, mat("Wick", "#3a3350"), verts=10))
    body = join(parts, "torch")
    outer = cyl(0.0, 0.085, 0.3, 0, 1.87, 0, mat("Flame", "#ff9a3c", emission="#ff9a3c", strength=3), verts=8)
    inner = cyl(0.0, 0.05, 0.2, 0, 1.82, 0.01, mat("FlameCore", "#ffe08a", emission="#ffe08a", strength=4), verts=8)
    flame = part([outer, inner], "flame", 0, 1.72, 0)
    return [body, flame]


@asset("umbrella")
def umbrella():
    canopy_a, canopy_b = mat("Main", "#ff8a7a"), mat("Canopy", "#ffffff")
    for m in (canopy_a, canopy_b):
        m.use_backface_culling = False
    parts = [cyl(0.03, 0.03, 2.1, 0, 1.05, -0.2, mat("Pole", "#ffffff"), verts=8, rot=(0, 0, -0.08))]
    cx, cy, cz = 0.08, 2.1, -0.2
    # 8 scalloped canopy panels
    for i in range(8):
        a0, a1 = i / 8 * math.pi * 2, (i + 1) / 8 * math.pi * 2
        verts = [(cx, cy + 0.24, cz)]
        for k in range(7):
            a = a0 + (a1 - a0) * k / 6
            sag = 0.05 * math.sin(math.pi * k / 6)
            verts.append((cx + math.cos(a) * 1.05, cy - 0.2 + sag, cz + math.sin(a) * 1.05))
        faces = [(0, k + 2, k + 1) for k in range(6)]
        parts.append(mesh_from(f"panel{i}", verts, faces, canopy_a if i % 2 else canopy_b))
    parts.append(ball(0.06, cx, cy + 0.27, cz, canopy_a, segs=10))
    # towel + pillow
    parts.append(box(0.75, 0.03, 1.5, -0.15, 0.02, 0.15, mat("Towel", "#7fcfc9"), bevel=0.012))
    for z in (-0.35, 0.15, 0.65):
        parts.append(box(0.76, 0.032, 0.14, -0.15, 0.024, z, mat("TowelStripe", "#ffffff"), bevel=0.01))
    parts.append(box(0.4, 0.1, 0.22, -0.15, 0.07, -0.42, mat("Pillow", "#ffffff"), bevel=0.045))
    return [join(parts, "umbrella")]


@asset("surfboard")
def surfboard():
    b = ball(0.5, 0, 0.85, -0.1, mat("Main", "#7b8cff"), scale=(0.42, 1.7, 0.08), segs=28, rot=(-0.12, 0, 0))
    stripe = box(0.05, 1.5, 0.02, 0, 0.85, -0.055, mat("Stripe", "#ffffff"), bevel=0.008, rot=(-0.12, 0, 0))
    fin = cyl(0.0, 0.08, 0.2, 0, 0.15, 0.01, mat("Stripe", "#ffffff"), verts=3, rot=(-0.12, 0, 0))
    return [join([b, stripe, fin], "surfboard")]


@asset("dock")
def dock():
    plank, plank2, post = mat("Main", "#c99a62"), mat("MainLight", "#d8ad78"), mat("MainDark", "#8f6a42")
    parts = []
    for i in range(12):
        off = ((i * 7) % 5 - 2) * 0.008
        parts.append(box(1.9, 0.07, 0.44, off, -0.035, -2.75 + i * 0.5, plank if i % 3 else plank2, bevel=0.015))
        for nx in (-0.75, 0.75):  # nail heads
            parts.append(ball(0.012, nx, 0.001, -2.75 + i * 0.5, mat("Nail", "#5a4a3a"), segs=6))
    for z in (-2.8, -0.9, 1.0, 2.85):
        for x in (-0.92, 0.92):
            parts.append(cyl(0.07, 0.08, 1.5, x, -0.55, z, post, verts=8))
    parts.append(box(0.08, 0.06, 5.8, -0.92, -0.1, 0, post, bevel=0.01))  # stringers
    parts.append(box(0.08, 0.06, 5.8, 0.92, -0.1, 0, post, bevel=0.01))
    for x in (-0.92, 0.92):
        parts.append(cyl(0.07, 0.07, 0.4, x, 0.2, 2.85, post, verts=8))
        parts.append(torus(0.09, 0.025, x, 0.32, 2.85, mat("Rope", "#f4f1ea")))
    # rope rail along the far half
    for x in (-0.92, 0.92):
        parts.append(cyl(0.05, 0.05, 0.7, x, 0.35, 1.0, post, verts=8))
        parts.append(tube([(x, 0.6, 1.0), (x, 0.52, 1.9), (x, 0.6, 2.85)], 0.018, mat("Rope", "#f4f1ea")))
    parts.append(cyl(0.15, 0.12, 0.25, 0.65, 0.125, 2.1, mat("Bucket", "#7b8cff"), verts=12))
    parts.append(ball(0.06, 0.65, 0.27, 2.1, mat("FishTail", "#ffb366"), scale=(1.6, 0.6, 0.8), segs=8))
    # entrance arch (the sign board is drawn by the game on top)
    for x in (-0.92, 0.92):
        parts.append(cyl(0.06, 0.07, 2.0, x, 1.0, -2.8, post, verts=8))
    parts.append(box(1.95, 0.08, 0.1, 0, 1.98, -2.8, post, bevel=0.01))
    parts.append(box(1.4, 0.4, 0.08, 0, 1.72, -2.8, mat("SignBoard", "#ffd166"), bevel=0.03))
    return [join(parts, "dock")]


def hull_shape(k, n=28):
    """Top view outline of the rowboat (bow at +z), k = scale."""
    pts = []
    for i in range(n):
        t = i / n * math.pi * 2
        x = math.sin(t) * 0.5 * k
        z = math.cos(t)
        z = (z * 1.0 if z > 0 else z * 0.8) * k
        x *= 1 - max(0.0, z / k) ** 2 * 0.95  # pointed bow
        pts.append((x, z))
    return pts


@asset("boat")
def boat():
    """Rowboat, local y = 0 is the waterline. Oars are separate objects (oar_l, oar_r) the game levers."""
    paint, inside, rim = mat("Main", "#ff8a7a"), mat("BoatFloor", "#c99a62"), mat("Rim", "#f4f1ea")
    # hull: loft between a narrow keel ring and the wide gunwale ring
    keel, top = hull_shape(0.78), hull_shape(1.0)
    n = len(top)
    verts = [(x, -0.18, z) for x, z in keel] + [(x, 0.26, z) for x, z in top] + [(0, -0.2, 0)]
    faces = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [(2 * n, (i + 1) % n, i) for i in range(n)]
    hull = mesh_from("hull", verts, faces, paint)
    hull.data.polygons.foreach_set("use_smooth", [True] * len(hull.data.polygons))
    select(hull)
    sol = hull.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = 0.035
    bpy.ops.object.modifier_apply(modifier=sol.name)
    fl = hull_shape(0.86)
    floor = mesh_from("floor", [(x, 0.02, z) for x, z in fl] + [(0, 0.02, 0)], [(len(fl), i, (i + 1) % len(fl)) for i in range(len(fl))], inside)
    parts = [hull, floor]
    rimpts = [(x, 0.27, z) for x, z in top] + [(top[0][0], 0.27, top[0][1])]
    parts.append(tube(rimpts, 0.022, rim, sides=6))
    parts.append(box(0.86, 0.05, 0.22, 0, 0.2, 0.05, mat("Seat", "#e0b07a"), bevel=0.015))
    parts.append(box(0.62, 0.05, 0.2, 0, 0.2, -0.5, mat("Seat", "#e0b07a"), bevel=0.015))
    for s in (-1, 1):
        parts.append(cyl(0.03, 0.03, 0.08, s * 0.5, 0.3, 0.1, mat("Oarlock", "#3a3350"), verts=6))
    body = join(parts, "boat")
    oars = []
    for s, nm in ((-1, "oar_l"), (1, "oar_r")):
        # modelled along +Y (game up), centred on the origin: the game aims it from hand to oarlock
        shaft = cyl(0.022, 0.022, 1.6, 0, 0, 0, mat("Oar", "#c99a62"), verts=6)
        grip = cyl(0.03, 0.03, 0.14, 0, -0.73, 0, mat("Grip", "#8a5a32"), verts=6)
        blade = box(0.03, 0.34, 0.13, 0, 0.65, 0, mat("Oar", "#c99a62"), bevel=0.012)
        oars.append(part([shaft, grip, blade], nm, 0, 0, 0))
    return [body, *oars]


def select(ob):
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob


@asset("mailbox")
def mailbox():
    post = cyl(0.05, 0.05, 1.0, 0, 0.5, 0, mat("Post", "#a8703f"), verts=8)
    # rounded-top box
    body = box(0.4, 0.26, 0.55, 0, 1.06, 0, mat("Main", "#7b8cff"), bevel=0.04)
    roof = cyl(0.2, 0.2, 0.55, 0, 1.19, 0, mat("Main", "#7b8cff"), verts=16, rot=(math.pi / 2, 0, 0))
    door = box(0.36, 0.3, 0.02, 0, 1.1, 0.28, mat("MainDark", "#5a6bd8"), bevel=0.01)
    base = join([post, body, roof, door], "mailbox")
    flag = part([box(0.03, 0.34, 0.03, 0, 0.12, 0, mat("Flag", "#ff5a5a"), bevel=0.008),
                 box(0.03, 0.12, 0.16, 0, 0.24, 0.07, mat("Flag", "#ff5a5a"), bevel=0.008)], "flag", 0, 0, 0)
    flag.location = j(0.22, 1.1, -0.1)
    return [base, flag]
