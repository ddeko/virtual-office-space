"""Walls, doors and office furniture. Positions match the game's footprints (furniture.js CATALOG)."""
import math

from _lib import ball, blob, box, cyl, join, leaf_mats, mat, part, plane, torus
from . import asset

METAL = "#8a7a9e"


def glass():
    m = mat("Glass", "#bfe6ff")
    m.use_backface_culling = False
    return m


# ---------- structure ----------

@asset("wall")
def wall():
    c = mat("Main", "#fffaf2")
    return [join([box(1, 2.4, 0.2, 0, 1.2, 0.4, c, bevel=0.015),
                  box(1, 0.14, 0.23, 0, 0.07, 0.4, mat("Skirting", "#7fcfc9"), bevel=0.015),
                  box(1, 0.07, 0.25, 0, 2.42, 0.4, mat("MainDark", "#f0e9dc"), bevel=0.015)], "wall")]


@asset("window")
def window():
    c, white = mat("Main", "#fffaf2"), mat("Frame", "#ffffff")
    parts = [box(1, 0.9, 0.2, 0, 0.45, 0.4, c, bevel=0.015), box(1, 0.5, 0.2, 0, 2.15, 0.4, c, bevel=0.015),
             box(1, 0.14, 0.23, 0, 0.07, 0.4, mat("Skirting", "#7fcfc9"), bevel=0.015),
             box(1, 0.07, 0.25, 0, 2.42, 0.4, mat("MainDark", "#f0e9dc"), bevel=0.015),
             plane(0.94, 1.0, 0, 1.4, 0.4, glass()),
             box(0.98, 0.07, 0.3, 0, 0.92, 0.42, white, bevel=0.015)]
    for x in (-0.47, 0.0, 0.47):
        parts.append(box(0.06, 1.0, 0.22, x, 1.4, 0.4, white, bevel=0.01))
    parts.append(box(0.94, 0.04, 0.21, 0, 1.4, 0.4, white, bevel=0.01))  # transom bar
    return [join(parts, "window")]


@asset("post")
def post():
    c = mat("Main", "#fffaf2")
    return [join([box(0.2, 2.4, 0.2, 0.4, 1.2, 0.4, c, bevel=0.015),
                  box(0.23, 0.14, 0.23, 0.4, 0.07, 0.4, mat("Skirting", "#7fcfc9"), bevel=0.015),
                  box(0.25, 0.07, 0.25, 0.4, 2.42, 0.4, mat("MainDark", "#f0e9dc"), bevel=0.015)], "post")]


@asset("double_door")
def double_door():
    white, z = mat("Frame", "#ffffff"), 0.4
    frame = join([box(0.06, 2.3, 0.24, -0.97, 1.15, z, white, bevel=0.01), box(0.06, 2.3, 0.24, 0.97, 1.15, z, white, bevel=0.01),
                  box(2, 0.18, 0.24, 0, 2.31, z, white, bevel=0.01),
                  box(2, 0.07, 0.25, 0, 2.42, z, mat("Lintel", "#f0e9dc"), bevel=0.01),
                  box(2.0, 0.02, 0.3, 0, 0.01, z, mat("Threshold", "#d6dbe8"), bevel=0.006)], "door_frame")
    leaves = []
    for s, nm in ((-1, "leaf_l"), (1, "leaf_r")):
        hx = s * 0.94
        lx = hx - s * 0.46
        c, handle = mat("Main", "#3a3350"), mat("Handle", "#d6dbe8")
        p = [box(0.05, 2.12, 0.06, lx - 0.43, 1.08, z, c, bevel=0.012), box(0.05, 2.12, 0.06, lx + 0.43, 1.08, z, c, bevel=0.012),
             box(0.9, 0.05, 0.06, lx, 2.12, z, c, bevel=0.012), box(0.9, 0.12, 0.06, lx, 0.08, z, c, bevel=0.012),
             plane(0.82, 1.98, lx, 1.13, z + 0.005, glass()), plane(0.82, 1.98, lx, 1.13, z - 0.005, glass(), facing=math.pi)]
        for f in (-1, 1):
            p.append(cyl(0.018, 0.018, 0.8, lx - s * 0.33, 1.05, z + f * 0.07, handle, verts=8))
            for y in (0.7, 1.4):
                p.append(box(0.02, 0.02, 0.05, lx - s * 0.33, y, z + f * 0.045, handle, bevel=0.005))
        leaves.append(part(p, nm, hx, 0, z))
    return [frame, *leaves]


@asset("sign")
def sign():
    c = mat("Main", "#ffd166")
    parts = [cyl(0.04, 0.04, 1.3, x, 0.65, 0, mat("Metal", METAL), verts=10) for x in (-0.8, 0.8)]
    parts += [box(1.9, 0.6, 0.08, 0, 1.5, 0, c, bevel=0.03), box(1.96, 0.05, 0.1, 0, 1.82, 0, mat("MainDark", "#e0b040"), bevel=0.02)]
    for x in (-0.8, 0.8):
        parts.append(ball(0.05, x, 1.32, 0, mat("Metal", METAL), segs=10))
    return [join(parts, "sign")]


# ---------- office ----------

@asset("desk")
def desk():
    top, metal, dark = mat("Main", "#f4c989"), mat("Metal", METAL), mat("Monitor", "#3a3350")
    parts = [box(1.8, 0.08, 0.8, 0, 0.72, 0, top, bevel=0.025), box(1.7, 0.4, 0.04, 0, 0.5, -0.36, mat("MainDark", "#d9ac6c"), bevel=0.012)]
    for x, z in ((-0.82, -0.32), (0.82, -0.32), (-0.82, 0.32), (0.82, 0.32)):
        parts.append(cyl(0.035, 0.035, 0.7, x, 0.35, z, metal, verts=10))
    parts += [box(0.72, 0.46, 0.05, 0, 1.1, -0.2, dark, bevel=0.02), cyl(0.03, 0.03, 0.2, 0, 0.85, -0.22, dark, verts=8),
              box(0.25, 0.02, 0.15, 0, 0.77, -0.22, dark, bevel=0.008),
              box(0.5, 0.03, 0.16, 0, 0.775, 0.1, mat("Keyboard", "#f4f1ea"), bevel=0.01),
              cyl(0.05, 0.045, 0.11, 0.6, 0.815, 0.1, mat("Mug", "#ff8a7a"), verts=12),
              torus(0.03, 0.01, 0.655, 0.82, 0.1, mat("Mug", "#ff8a7a"), rot=(math.pi / 2, 0, 0)),
              box(0.18, 0.02, 0.24, -0.6, 0.77, 0.05, mat("Notebook", "#7fd18b"), bevel=0.006, rot=(0, 0.3, 0)),
              box(0.08, 0.02, 0.06, 0.25, 0.775, 0.12, mat("Mouse", "#f4f1ea"), bevel=0.01)]
    return [join(parts, "desk")]


@asset("chair")
def chair():
    c, metal = mat("Main", "#7b8cff"), mat("Metal", METAL)
    parts = [cyl(0.22, 0.22, 0.04, 0, 0.03, 0, metal, verts=16), cyl(0.03, 0.03, 0.4, 0, 0.23, 0, metal, verts=8),
             box(0.5, 0.08, 0.5, 0, 0.46, 0, c, bevel=0.04), box(0.5, 0.5, 0.08, 0, 0.76, -0.22, c, bevel=0.04)]
    for k in range(5):
        a = k / 5 * math.pi * 2
        parts.append(ball(0.03, math.cos(a) * 0.2, 0.03, math.sin(a) * 0.2, mat("Wheel", "#3a3350"), segs=8))
    return [join(parts, "chair")]


@asset("whiteboard")
def whiteboard():
    c = mat("Main", "#b38cff")
    parts = [cyl(0.04, 0.04, 1.8, x, 0.9, -0.25, c, verts=10) for x in (-0.85, 0.85)]
    parts += [box(1.8, 1.1, 0.06, 0, 1.25, -0.25, mat("BoardFrame", "#ffffff"), bevel=0.02), box(1.2, 0.04, 0.1, 0, 0.68, -0.2, c, bevel=0.01)]
    for x in (-0.85, 0.85):
        parts.append(box(0.3, 0.04, 0.06, x, 0.02, -0.25, c, bevel=0.01))
    return [join(parts, "whiteboard")]


@asset("bookshelf")
def bookshelf():
    c, z = mat("Main", "#c98b5e"), -0.22
    parts = [box(0.06, 1.8, 0.45, x, 0.9, z, c, bevel=0.012) for x in (-0.92, 0.92)]
    parts += [box(1.9, 0.05, 0.45, 0, y, z, c, bevel=0.012) for y in (0.03, 0.6, 1.2, 1.78)]
    parts.append(box(1.84, 1.76, 0.03, 0, 0.9, z - 0.2, mat("MainLight", "#e0b48e"), bevel=0.006))
    cols = ["#ff8a7a", "#ffd166", "#7b8cff", "#7fd18b", "#ff9ecf", "#6ec6b8", "#f4f1ea"]
    i = 0
    for y in (0.06, 0.63, 1.23):
        x = -0.85
        while x < 0.78:
            bw = 0.06 + ((i * 37) % 10) / 10 * 0.07
            bh = 0.3 + ((i * 53) % 10) / 10 * 0.18
            tilt = 0.25 if (i * 71) % 10 > 8 else 0.0
            parts.append(box(bw, bh, 0.3, x + bw / 2, y + bh / 2, z, mat("Book" + cols[i % 7][1:], cols[i % 7]), bevel=0.01, rot=(0, 0, tilt)))
            x += bw + 0.012 + tilt * 0.2
            i += 1
    return [join(parts, "bookshelf")]


@asset("lamp")
def lamp():
    shade = mat("Main", "#ffd166")
    shade.use_backface_culling = False
    metal = mat("Metal", METAL)
    sh = cyl(0.13, 0.26, 0.3, 0, 1.5, 0, shade, verts=20)
    # open the shade top and bottom
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(sh.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if abs(f.normal.z) > 0.9], context="FACES")
    bm.to_mesh(sh.data)
    bm.free()
    parts = [cyl(0.16, 0.19, 0.05, 0, 0.025, 0, metal, verts=16), cyl(0.025, 0.025, 1.4, 0, 0.72, 0, metal, verts=8), sh,
             ball(0.08, 0, 1.42, 0, mat("Bulb", "#fff3b0", emission="#fff3b0", strength=3), segs=12)]
    return [join(parts, "lamp")]


# ---------- lounge ----------

@asset("sofa")
def sofa():
    c, light = mat("Main", "#ff9ecf"), mat("MainLight", "#ffc4e0")
    parts = [box(2.8, 0.3, 0.85, 0, 0.25, 0, c, bevel=0.08)]
    parts += [box(0.86, 0.14, 0.62, x, 0.46, 0.08, light, bevel=0.06) for x in (-0.9, 0.0, 0.9)]
    parts += [box(2.8, 0.55, 0.24, 0, 0.62, -0.31, c, bevel=0.08)]
    parts += [box(0.2, 0.45, 0.85, s * 1.32, 0.4, 0, c, bevel=0.08) for s in (-1, 1)]
    parts += [box(0.34, 0.3, 0.1, -0.9, 0.66, -0.12, mat("Cushion", "#ffd166"), bevel=0.06, rot=(-0.2, 0, 0.2))]
    parts += [cyl(0.03, 0.04, 0.1, s * 1.25, 0.05, z, mat("Feet", "#8a5a32"), verts=8) for s in (-1, 1) for z in (-0.3, 0.3)]
    return [join(parts, "sofa")]


@asset("beanbag")
def beanbag():
    c = mat("Main", "#6ec6b8")
    return [join([ball(0.42, 0, 0.26, 0, c, scale=(1, 0.62, 1), segs=24), ball(0.28, 0, 0.42, -0.2, c, scale=(1.1, 0.8, 0.6), segs=20)], "beanbag")]


@asset("coffee_table")
def coffee_table():
    metal = mat("Metal", METAL)
    parts = [cyl(0.25, 0.25, 0.03, 0, 0.015, 0, metal, verts=16), cyl(0.05, 0.05, 0.4, 0, 0.2, 0, metal, verts=10),
             cyl(0.45, 0.45, 0.06, 0, 0.42, 0, mat("Main", "#f4c989"), verts=28),
             torus(0.08, 0.04, 0.1, 0.49, 0, mat("Donut", "#ff9ecf")),
             cyl(0.05, 0.045, 0.11, -0.15, 0.5, 0.1, mat("Cup", "#f4f1ea"), verts=12)]
    return [join(parts, "coffee_table")]


@asset("rug")
def rug():
    c = mat("Main", "#b8c1ff")
    return [join([cyl(1.4, 1.4, 0.02, 0, 0.01, 0, c, verts=48), cyl(1.05, 1.05, 0.022, 0, 0.012, 0, mat("MainLight", "#d6dcff"), verts=48),
                  cyl(0.6, 0.6, 0.024, 0, 0.014, 0, c, verts=48)], "rug")]


@asset("plant")
def plant():
    pot = mat("Main", "#e98a6b")
    lm = leaf_mats("#3f8f4f", "#5cbf73", "#8fdc8a", "PlantLeaf")
    parts = [cyl(0.21, 0.15, 0.36, 0, 0.18, 0, pot, verts=16), cyl(0.225, 0.225, 0.05, 0, 0.35, 0, mat("MainDark", "#c96f52"), verts=16),
             cyl(0.19, 0.19, 0.02, 0, 0.36, 0, mat("Soil", "#6e4527"), verts=16),
             box(0.44, 0.05, 0.44, 0, 0.03, 0, mat("MainDark", "#c96f52"), bevel=0.02)]
    for i in range(8):
        a = i / 8 * math.pi * 2 + 0.3
        up = 0.5 if i % 2 else 0.85
        x, z = math.sin(a) * (0.18 + (1 - up) * 0.1), math.cos(a) * (0.18 + (1 - up) * 0.1)
        parts.append(cyl(0.012, 0.012, 0.32, math.sin(a) * 0.06, 0.5, math.cos(a) * 0.06, mat("PlantStem", "#4f9a5e"), verts=5, rot=(up * 0.5 * math.cos(a), 0, -up * 0.5 * math.sin(a))))
        leaf = ball(0.17, x, 0.62 + up * 0.08, z, lm[i % 3], scale=(0.75, 0.12, 1.1), segs=12, rot=(-up * 0.6, a, 0))
        parts.append(leaf)
    return [join(parts, "plant")]


@asset("coffee")
def coffee():
    c = mat("Main", "#b38cff")
    parts = [box(0.9, 0.9, 0.8, 0, 0.45, 0, c, bevel=0.035), box(0.96, 0.05, 0.86, 0, 0.92, 0, mat("Counter", "#f4f1ea"), bevel=0.02),
             box(0.45, 0.5, 0.4, -0.1, 1.2, -0.12, mat("Machine", "#3a3350"), bevel=0.04),
             box(0.3, 0.05, 0.12, -0.1, 1.05, 0.12, mat("Machine", "#3a3350"), bevel=0.015),
             ball(0.03, -0.1, 1.35, 0.09, mat("Led", "#ff5a5a", emission="#ff5a5a", strength=2), segs=8),
             cyl(0.06, 0.05, 0.12, 0.3, 1.0, 0.2, mat("Cup", "#ffffff"), verts=12),
             cyl(0.06, 0.05, 0.12, 0.3, 1.13, 0.2, mat("Cup", "#ffffff"), verts=12)]
    return [join(parts, "coffee")]


@asset("arcade")
def arcade():
    c, dark = mat("Main", "#ff8a7a"), mat("MainDark", "#cc6e62")
    parts = [box(0.75, 1.6, 0.7, 0, 0.8, -0.05, c, bevel=0.035), box(0.75, 0.1, 0.3, 0, 0.95, 0.38, dark, bevel=0.03, rot=(0.3, 0, 0)),
             box(0.62, 0.52, 0.02, 0, 1.22, 0.3, mat("Bezel", "#1c1630"), bevel=0.01, rot=(-0.15, 0, 0)),
             ball(0.05, -0.15, 1.05, 0.4, mat("Stick", "#ff5a5a"), segs=10), cyl(0.012, 0.012, 0.08, -0.15, 1.0, 0.4, mat("Metal", METAL), verts=6)]
    for x, col in ((0.08, "#7b8cff"), (0.2, "#ffd166")):
        parts.append(ball(0.035, x, 1.0, 0.44, mat("Btn" + col[1:], col), segs=8))
    parts.append(box(0.75, 0.22, 0.04, 0, 1.5, 0.29, dark, bevel=0.01))
    return [join(parts, "arcade")]


# ---------- portfolio stations ----------

@asset("projects_board")
def projects_board():
    c, z = mat("Main", "#ff9ecf"), -0.3
    parts = [cyl(0.04, 0.04, 2.1, x, 1.05, z, c, verts=10) for x in (-0.85, 0.85)]
    parts += [box(1.8, 1.2, 0.06, 0, 1.25, z, mat("Cork", "#d9a066"), bevel=0.02),
              box(1.86, 0.06, 0.08, 0, 1.87, z, c, bevel=0.015), box(1.86, 0.06, 0.08, 0, 0.63, z, c, bevel=0.015)]
    return [join(parts, "projects_board")]


@asset("trophy_shelf")
def trophy_shelf():
    c, z = mat("Main", "#7b8cff"), -0.2
    gold, silver, bronze, ink = mat("Gold", "#ffd166"), mat("Silver", "#d6dbe8"), mat("Bronze", "#e0a070"), mat("Plinth", "#2b2340")
    parts = [box(2.8, 0.9, 0.5, 0, 0.45, z, c, bevel=0.03), box(2.8, 1.1, 0.06, 0, 1.45, z - 0.22, mat("MainLight", "#b8c1ff"), bevel=0.015),
             box(2.7, 0.05, 0.3, 0, 1.45, z - 0.07, mat("MainDark", "#5a6bd8"), bevel=0.012)]

    def cup(x, y, s, m):
        parts.extend([box(0.16 * s, 0.06 * s, 0.16 * s, x, y + 0.03 * s, z, ink, bevel=0.01),
                      cyl(0.03 * s, 0.03 * s, 0.1 * s, x, y + 0.11 * s, z, m, verts=8),
                      cyl(0.11 * s, 0.05 * s, 0.2 * s, x, y + 0.26 * s, z, m, verts=14)])
        for k in (-1, 1):
            parts.append(torus(0.05 * s, 0.015 * s, x + k * 0.11 * s, y + 0.28 * s, z, m, rot=(math.pi / 2, 0, 0)))

    cup(-0.9, 0.9, 1.2, gold); cup(0, 0.9, 1.5, gold); cup(0.9, 0.9, 1.1, silver)
    cup(-0.6, 1.475, 0.8, bronze); cup(0.6, 1.475, 0.8, gold)
    return [join(parts, "trophy_shelf")]


@asset("about_desk")
def about_desk():
    c = mat("Main", "#6ec6b8")
    parts = [box(1.9, 1.0, 0.7, 0, 0.5, 0, c, bevel=0.08), box(2.0, 0.06, 0.8, 0, 1.03, 0, mat("MainLight", "#c5ece6"), bevel=0.025),
             cyl(0.1, 0.12, 0.03, 0.6, 1.07, 0.1, mat("Bell", "#ffd166"), verts=14),
             ball(0.08, 0.6, 1.1, 0.1, mat("Bell", "#ffd166"), scale=(1, 0.8, 1), segs=12),
             box(0.5, 0.03, 0.34, -0.4, 1.07, 0, mat("Laptop", "#d6dbe8"), bevel=0.01),
             box(0.5, 0.32, 0.03, -0.4, 1.23, -0.17, mat("Laptop", "#d6dbe8"), bevel=0.01, rot=(-0.25, 0, 0))]
    return [join(parts, "about_desk")]
