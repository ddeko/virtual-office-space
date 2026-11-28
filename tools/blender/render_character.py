"""Preview the character kit the way the game shows it: assembled on the J_* joints from character.glb,
rendered from the game's iso camera (next to a desk for scale), the 3rd-person camera, and a close front view.

  blender -b --factory-startup -P tools/blender/render_character.py -- outdir [hair] [extra]
Writes outdir/char_iso.png, char_third.png, char_front.png.
"""
import math
import os
import sys

import bpy
from mathutils import Euler, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.join(HERE, "..", "..", "public", "models")
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
outdir = args[0] if args else HERE
hair = args[1] if len(args) > 1 else "short"
extra = args[2] if len(args) > 2 else "none"

for ob in list(bpy.data.objects):
    bpy.data.objects.remove(ob, do_unlink=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS, "character.glb"))
kit = {o.name: o for o in bpy.data.objects}
J = {n[2:]: o.location.copy() for n, o in kit.items() if n.startswith("J_")}


def place(name, at, mirror=False, keep_offset=False, rot_z=0.0):
    src = kit.get(name)
    if src is None:
        print("missing", name)
        return
    ob = src.copy()
    if src.data:
        ob.data = src.data
    bpy.context.collection.objects.link(ob)
    for c in src.children:  # multi-material parts come in as a parent with child meshes
        cc = c.copy()
        bpy.context.collection.objects.link(cc)
        cc.parent = ob
    base = Vector(at)
    if mirror:
        base.x = -base.x
    ob.location = base + (src.location if keep_offset else Vector())
    if mirror:
        ob.scale.x = -1
    ob.rotation_euler.z += rot_z
    return ob


figure = []
figure.append(place("torso", (0, 0, 0)))
for side in (False, True):
    for nm, jn in (("thigh", "hip"), ("shin", "knee"), ("shoe", "ankle"), ("upperarm", "shoulder"), ("forearm", "elbow"), ("hand", "hand")):
        figure.append(place(nm, J[jn], mirror=side))
    figure.append(place("eye", J["eye"], mirror=side, rot_z=(0.3 if side else -0.3)))
figure.append(place("head", J["head"]))
figure.append(place("mouth", J["mouth"]))
figure.append(place(f"hair_{hair}", J["head"], keep_offset=False))
if hair == "ponytail":
    figure.append(place("ponytail_tail", J["tail"]))
if extra != "none":
    figure.append(place(f"extra_{extra}", J["head"], keep_offset=True))
for n, o in kit.items():  # drop the originals
    bpy.data.objects.remove(o, do_unlink=True)

# a desk beside it, for scale (the iso view)
bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS, "desk.glb"))
for o in bpy.context.selected_objects:
    if o.parent is None:
        o.location = (1.3, 0.2, 0)

scene = bpy.context.scene
scene.render.engine = "BLENDER_EEVEE"
scene.view_settings.view_transform = "Standard"
world = scene.world or bpy.data.worlds.new("W")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs["Color"].default_value = (0.86, 0.92, 0.96, 1)
bg.inputs["Strength"].default_value = 0.85
sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
sun.data.energy = 3.2
sun.data.angle = math.radians(8)
sun.rotation_euler = (math.radians(42), 0, math.radians(35))
scene.collection.objects.link(sun)
floor = bpy.data.meshes.new("floor")
floor.from_pydata([(-4, -4, 0), (4, -4, 0), (4, 4, 0), (-4, 4, 0)], [], [(0, 1, 2, 3)])
fo = bpy.data.objects.new("floor", floor)
fm = bpy.data.materials.new("FloorMat")
fm.use_nodes = True
fm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.95, 0.9, 0.8, 1)
floor.materials.append(fm)
scene.collection.objects.link(fo)


def shot(name, cam_loc, target, ortho=None, lens=50, res=(900, 900)):
    cam = bpy.data.objects.new(name, bpy.data.cameras.new(name))
    scene.collection.objects.link(cam)
    cam.location = cam_loc
    cam.rotation_euler = (Vector(target) - Vector(cam_loc)).to_track_quat("-Z", "Y").to_euler()
    if ortho:
        cam.data.type = "ORTHO"
        cam.data.ortho_scale = ortho
    else:
        cam.data.lens = lens
    scene.camera = cam
    scene.render.resolution_x, scene.render.resolution_y = res
    scene.render.filepath = os.path.join(outdir, name + ".png")
    bpy.ops.render.render(write_still=True)
    print("Rendered", scene.render.filepath)


# game iso: yaw 45°, elevation 0.615 rad, orthographic (Blender: front is -Y, so the camera sits at -Y)
el, az = 0.615, math.radians(45)
d = 20
shot("char_iso", (math.sin(az) * math.cos(el) * d, -math.cos(az) * math.cos(el) * d, math.sin(el) * d + 0.6), (0.6, 0, 0.6), ortho=3.6)
# game 3rd person: perspective, pitch 0.42, distance 6.5 behind/above, slight yaw so the face shows
el, az, d = 0.42, math.radians(25), 4.0
shot("char_third", (math.sin(az) * math.cos(el) * d, -math.cos(az) * math.cos(el) * d, 1.1 + math.sin(el) * d), (0, 0, 0.75), lens=40)
shot("char_front", (0.0, -3.2, 0.95), (0, 0, 0.72), lens=45)
