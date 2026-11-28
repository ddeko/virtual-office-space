"""Animals: crab, gull, fish, office cat."""
import math

from _lib import ball, box, cyl, j, join, mat, part, torus
from . import asset


@asset("crab")
def crab():
    shell, leg, ink = mat("CrabShell", "#ff6b57"), mat("CrabLeg", "#e0503e"), mat("FlatInk", "#2b2340")
    parts = [ball(0.09, 0, 0.07, 0, shell, scale=(1.35, 0.6, 1.0), segs=16)]
    for s in (-1, 1):
        parts.append(ball(0.04, s * 0.14, 0.08, 0.07, shell, scale=(1.2, 0.8, 1), segs=10))   # claws
        parts.append(ball(0.022, s * 0.155, 0.09, 0.105, shell, segs=8))
        parts.append(cyl(0.007, 0.007, 0.05, s * 0.035, 0.12, 0.06, leg, verts=5))             # eye stalks
        parts.append(ball(0.018, s * 0.035, 0.15, 0.06, ink, segs=8))
        for k in (-0.045, 0.0, 0.045):
            parts.append(cyl(0.011, 0.014, 0.1, s * 0.11, 0.04, k, leg, verts=5, rot=(0, 0, s * 1.05)))
    return [join(parts, "crab")]


@asset("gull")
def gull():
    white, grey, beak = mat("Gull", "#ffffff"), mat("GullWing", "#4a4a5a"), mat("Beak", "#ffb347")
    body = join([ball(0.12, 0, 0, 0, white, scale=(0.7, 0.62, 1.6), segs=14),
                 ball(0.07, 0, 0.05, 0.16, white, segs=10),
                 cyl(0.0, 0.035, 0.11, 0, 0.04, 0.27, beak, verts=6, rot=(math.pi / 2, 0, 0)),
                 cyl(0.0, 0.06, 0.12, 0, 0.0, -0.24, white, verts=4, rot=(-math.pi / 2, 0, 0))], "gull")
    wings = []
    for s, nm in ((-1, "wing_l"), (1, "wing_r")):
        w = box(0.5, 0.02, 0.17, s * 0.25, 0, 0, white, bevel=0.008)
        tip = box(0.16, 0.022, 0.13, s * 0.48, 0, -0.01, grey, bevel=0.008)
        wings.append(part([w, tip], nm, 0, 0, 0))
        wings[-1].location = j(s * 0.06, 0.03, 0)
    return [body, *wings]


@asset("fish")
def fish():
    b = ball(0.12, 0, 0, 0, mat("Fish", "#ffffff"), scale=(0.45, 0.38, 1.0), segs=10)
    t = cyl(0.0, 0.07, 0.13, 0, 0, -0.16, mat("Fish", "#ffffff"), verts=4, rot=(-math.pi / 2, 0, 0))
    return [join([b, t], "fish")]


@asset("cat")
def cat():
    fur, ink, pink = mat("Main", "#ffb366"), mat("FlatInk", "#2b2340"), mat("FlatPink", "#ff9ecf")
    parts = [ball(0.22, 0, 0.17, 0, fur, scale=(1.3, 0.75, 1.0), segs=18), ball(0.16, 0, 0.3, 0.22, fur, segs=16)]
    for s in (-1, 1):
        parts.append(cyl(0.0, 0.065, 0.11, s * 0.085, 0.44, 0.22, fur, verts=4, rot=(0, math.pi / 4, -s * 0.3)))
        parts.append(cyl(0.0, 0.03, 0.06, s * 0.085, 0.43, 0.245, pink, verts=4, rot=(0, math.pi / 4, -s * 0.3)))
        parts.append(box(0.055, 0.012, 0.01, s * 0.06, 0.32, 0.37, ink, bevel=0.004))  # sleepy eyes
        for dz in (0.12, -0.12):
            parts.append(ball(0.05, s * 0.13, 0.04, dz, fur, segs=8))                     # paws
    parts.append(ball(0.02, 0, 0.28, 0.375, pink, segs=6))
    body = join(parts, "cat")
    tail = part([torus(0.15, 0.035, 0, 0, 0, fur, rot=(math.pi / 2, 0, 0), arc=math.pi)], "tail", 0, 0, 0)
    tail.location = j(0.1, 0.12, -0.24)
    return [body, tail]
