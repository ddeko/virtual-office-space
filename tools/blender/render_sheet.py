"""Render every public/models/*.glb on one contact sheet (EEVEE), for a quick visual check:

  blender -b --factory-startup -P tools/blender/render_sheet.py -- out.png [name ...]
"""
import glob
import math
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.join(HERE, "..", "..", "public", "models")
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
out = args[0] if args else os.path.join(HERE, "sheet.png")
names = args[1:] or sorted(os.path.splitext(os.path.basename(p))[0] for p in glob.glob(os.path.join(MODELS, "*.glb")))

for ob in list(bpy.data.objects):
    bpy.data.objects.remove(ob, do_unlink=True)

cols = math.ceil(math.sqrt(len(names) * 1.4))
cell = 4.0
for i, n in enumerate(names):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS, n + ".glb"))
    new = [o for o in bpy.data.objects if o not in before]
    gx, gy = i % cols, i // cols
    # spread kit parts (the character) in a little row so they don't overlap
    roots = [o for o in new if o.parent is None]
    for k, o in enumerate(roots):
        o.location.x += gx * cell + (k % 6) * 0.55 * (len(roots) > 3)
        o.location.y -= gy * cell + (k // 6) * 0.7 * (len(roots) > 3)
    bpy.ops.object.text_add(location=(gx * cell - 1.5, -gy * cell - 1.6, 0))
    t = bpy.context.active_object
    t.data.body = n
    t.data.size = 0.35

scene = bpy.context.scene
scene.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items] else "BLENDER_EEVEE_NEXT"
rows = math.ceil(len(names) / cols)
scene.render.resolution_x, scene.render.resolution_y = 2400, int(2400 * rows / cols * 0.8) + 200
world = scene.world or bpy.data.worlds.new("W")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.75, 0.88, 0.95, 1)
sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
sun.data.energy = 3.5
sun.rotation_euler = (math.radians(50), 0, math.radians(30))
scene.collection.objects.link(sun)
cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
cam.data.type = "ORTHO"
cam.data.ortho_scale = max(cols, rows / 0.8) * cell * 1.05
cx, cy = (cols - 1) * cell / 2, -(rows - 1) * cell / 2
cam.location = (cx, cy - 30, 30)
cam.rotation_euler = (math.radians(45), 0, 0)
scene.collection.objects.link(cam)
scene.camera = cam
scene.render.filepath = out
bpy.ops.render.render(write_still=True)
print("Rendered", out)
