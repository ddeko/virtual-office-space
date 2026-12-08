"""Shared helpers for the Doodle Office Blender assets (adapted from night-market/tools/assets/_lib.py).

Run everything headless:
  "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" -b --factory-startup -P tools/blender/build.py
  ... -P tools/blender/build.py -- palm tree      (only some assets)

Conventions
- Arguments are in GAME coordinates: metres, Y up, the front of an asset faces +Z, origin on the floor at
  the footprint centre. j(x, y, z) converts to Blender (Z up, front -Y); glTF export (+Y up) turns it back,
  so a model lands exactly where the game's old procedural builder drew it.
- Flat stylised Principled materials; the game swaps them for its toon materials by NAME:
    Main / MainDark / MainLight   take the item's (recolourable) colour
    Skin, Shirt, ShirtLight, Pants, Shoes, Hair, HairDark   take the character's look
    Flat*                         unlit (eyes, highlights, blush)
    anything with emission        glows at night
  everything else keeps its Blender colour.
- No baked outline: the game's OutlineEffect inks every toon mesh.
- Moving parts are separate objects whose ORIGIN is the pivot (flame, flag, tail, door leaf, oar, wing);
  the game finds them by name.
"""
import math
import os
import random

import bmesh
import bpy
from mathutils import Vector, noise

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
MODELS = os.path.join(ROOT, "public", "models")


def j(x, y, z):
    """Game (Y up, front +Z) → Blender (Z up, front -Y)."""
    return (x, -z, y)


def jsize(w, h, d):
    return (w, d, h)


# ---------- scene ----------

def clear_scene():
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.curves):
        for block in list(coll):
            if block.users == 0:
                coll.remove(block)
    _MATS.clear()


# ---------- materials ----------

_MATS = {}


def srgb(hexstr):
    """'#rrggbb' (sRGB, like the game's palette) → linear RGB tuple."""
    h = hexstr.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return tuple(out)


def mat(name, hexcolor="#ffffff", roughness=0.8, emission=None, strength=0.0):
    m = _MATS.get(name)
    if m is not None and m.name in bpy.data.materials:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*srgb(hexcolor), 1.0)
    b.inputs["Roughness"].default_value = roughness
    if emission:
        b.inputs["Emission Color"].default_value = (*srgb(emission), 1.0)
        b.inputs["Emission Strength"].default_value = strength
    _MATS[name] = m
    return m


# ---------- primitives (game coordinates) ----------

def _finish(ob, material, smooth=True, name=None):
    if material is not None:
        ob.data.materials.clear()
        ob.data.materials.append(material)
    for p in ob.data.polygons:
        p.use_smooth = smooth
    if name:
        ob.name = name
    return ob


def _active():
    return bpy.context.active_object


def _bevel(ob, width, segs=2):
    if width <= 0:
        return
    mod = ob.modifiers.new("Bevel", "BEVEL")
    mod.width, mod.segments, mod.limit_method = width, segs, "ANGLE"
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.modifier_apply(modifier=mod.name)


def box(w, h, d, x=0, y=0, z=0, material=None, bevel=0.02, rot=(0, 0, 0), name=None):
    """Rounded box, full extents (w along X, h up, d along the game's Z), centred at (x, y, z)."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=j(x, y, z))
    ob = _active()
    ob.scale = jsize(w, h, d)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)  # bake scale only: rotate about its own centre
    _bevel(ob, min(bevel, w / 2.2, h / 2.2, d / 2.2))
    ob.rotation_euler = brot(rot)
    _finish(ob, material, smooth=bevel > 0, name=name)
    if bevel > 0:
        smooth_by_angle(ob)
    return ob


def brot(rot):
    """Game Euler (rx, ry, rz) → Blender Euler, for the small tilts the assets use."""
    rx, ry, rz = rot
    return (rx, -rz, ry)


def cyl(r_top, r_bot, h, x=0, y=0, z=0, material=None, verts=18, rot=(0, 0, 0), name=None, smooth=True):
    """Upright cylinder / frustum (game Y axis), centred at (x, y, z)."""
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r_bot, radius2=r_top, depth=h, location=j(x, y, z))
    ob = _active()
    ob.rotation_euler = brot(rot)
    _finish(ob, material, smooth, name)
    smooth_by_angle(ob)
    return ob


def ball(r, x=0, y=0, z=0, material=None, scale=(1, 1, 1), segs=20, rot=(0, 0, 0), name=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=max(6, segs // 2), radius=r, location=j(x, y, z))
    ob = _active()
    ob.scale = jsize(*scale)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    ob.rotation_euler = brot(rot)
    return _finish(ob, material, True, name)


def torus(major, minor, x=0, y=0, z=0, material=None, rot=(0, 0, 0), arc=None, name=None):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=28, minor_segments=8,
                                     location=j(x, y, z))
    ob = _active()
    if arc is not None:  # keep only part of the ring (ahoge, handles)
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        kill = [v for v in bm.verts if math.atan2(v.co.y, v.co.x) % (2 * math.pi) > arc]
        bmesh.ops.delete(bm, geom=kill, context="VERTS")
        bm.to_mesh(ob.data)
        bm.free()
    ob.rotation_euler = brot(rot)
    return _finish(ob, material, True, name)


def tube(points, radius, material=None, sides=8, name=None):
    """Mesh tube along game-space points (ropes, branches)."""
    cu = bpy.data.curves.new("tube", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = radius
    cu.bevel_resolution = max(1, sides // 4)
    cu.use_fill_caps = True
    sp = cu.splines.new("POLY")
    sp.points.add(len(points) - 1)
    for p, co in zip(sp.points, points):
        p.co = (*j(*co), 1.0)
    ob = bpy.data.objects.new(name or "tube", cu)
    bpy.context.collection.objects.link(ob)
    select(ob)
    bpy.ops.object.convert(target="MESH")
    return _finish(_active(), material, True, name)


def plane(w, h, x=0, y=0, z=0, material=None, facing=0.0, tilt=0.0, name=None):
    """Upright w×h plane facing the game's +Z (UVs span 0..1, for the game's canvas textures)."""
    bpy.ops.mesh.primitive_plane_add(size=1, location=j(x, y, z))
    ob = _active()
    ob.scale = (w, h, 1)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    ob.rotation_euler = (math.pi / 2 - tilt, 0, facing)
    return _finish(ob, material, False, name)


def smooth_by_angle(ob, angle=40):
    try:
        select(ob)
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle))
    except Exception:
        pass


def select(ob):
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob


def mesh_from(name, verts, faces, material=None, smooth=True):
    """Mesh from game-space verts."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([j(*v) for v in verts], [], faces)
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    return _finish(ob, material, smooth, name)


# ---------- painterly foliage ----------

def blob(r, x, y, z, seed, mats, lump=0.22, squash=0.82, subdiv=3, flat_bottom=0.6):
    """Lumpy leaf clump: noise-displaced icosphere, flattened underneath, faces painted dark → light by
    height and noise using mats = (dark, mid, light)."""
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdiv, radius=r, location=(0, 0, 0))
    ob = _active()
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    off = Vector((seed * 1.7, seed * 0.3, -seed))
    for v in bm.verts:
        n = v.co.normalized()
        k = noise.noise(n * 2.6 + off) * 0.7 + noise.noise(n * 6.0 + off) * 0.3
        v.co *= 1 + k * lump
        if v.co.z < 0:
            v.co.z *= flat_bottom
        v.co.z *= squash
    ob.data.materials.clear()
    for m in mats:
        ob.data.materials.append(m)
    for f in bm.faces:
        c = f.calc_center_median()
        t = 0.45 + (c.z / r) * 0.6 + noise.noise(c * 3.0 + off) * 0.35
        f.material_index = 0 if t < 0.35 else (1 if t < 0.75 else 2)
        f.smooth = True
    bm.to_mesh(ob.data)
    bm.free()
    ob.location = j(x, y, z)
    return ob


def leafy(ob, count, size, seed=0, tip_lift=0.35, droop=0.0):
    """Scatter small folded leaf cards over ob's surface (in place), facing outward with a random twist, each
    taking the material of the face it grows from. Turns a smooth clump into dense, leafy foliage."""
    r = random.Random(seed)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    faces = list(bm.faces)
    weights = [f.calc_area() for f in faces]
    total = sum(weights)
    picks = []
    for _ in range(count):
        x, acc = r.random() * total, 0.0
        for f, w in zip(faces, weights):
            acc += w
            if acc >= x:
                picks.append(f)
                break
    for f in picks:
        n = f.normal.copy()
        n.z -= droop
        n.normalize()
        c = f.calc_center_median() + n * size * 0.08
        t = n.orthogonal().normalized()
        t.rotate(__import__("mathutils").Quaternion(n, r.random() * math.tau))
        b = n.cross(t).normalized()
        L = size * (0.7 + r.random() * 0.6)
        W = L * 0.42
        tip = c + t * L + n * L * tip_lift
        mid = c + t * L * 0.45 + n * L * tip_lift * 0.25
        vs = [bm.verts.new(p) for p in (c, mid + b * W, tip, mid - b * W, mid + n * W * 0.25)]
        for tri in ((0, 4, 1), (1, 4, 2), (2, 4, 3), (3, 4, 0)):
            nf = bm.faces.new([vs[i] for i in tri])
            nf.material_index = f.material_index
            nf.smooth = False
    bm.to_mesh(ob.data)
    bm.free()
    for m in ob.data.materials:
        if m:
            m.use_backface_culling = False
    return ob


def leaf_mats(dark="#2f7a45", mid="#5cb85f", light="#9fdc6e", prefix="Leaf"):
    return (mat(prefix + "Dark", dark), mat(prefix + "Mid", mid), mat(prefix + "Light", light))


# ---------- assembly / export ----------

def join(parts, name):
    """Join meshes into one object (transforms applied), origin at world 0."""
    parts = [p for p in parts if p is not None]
    bpy.ops.object.select_all(action="DESELECT")
    for ob in parts:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if len(parts) > 1:
        bpy.ops.object.join()
    ob = _active()
    ob.name = ob.data.name = name
    return ob


def pivot(ob, x, y, z):
    """Move ob's origin to a game-space point (the part's hinge) without moving its mesh."""
    bpy.context.scene.cursor.location = j(x, y, z)
    select(ob)
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    bpy.context.scene.cursor.location = (0, 0, 0)
    return ob


def part(parts, name, x=0, y=0, z=0):
    """Join into a named moving part with its origin at the pivot."""
    return pivot(join(parts, name), x, y, z)


def export(name, objects=None):
    """Export the given objects (default: every mesh in the scene) to public/models/<name>.glb."""
    os.makedirs(MODELS, exist_ok=True)
    out = os.path.join(MODELS, f"{name}.glb")
    objects = objects or [o for o in bpy.data.objects if o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for ob in objects:
        ob.select_set(True)
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=True, export_yup=True,
                              export_apply=True, export_lights=False, export_cameras=False,
                              export_animations=False, export_materials="EXPORT")
    faces = sum(len(o.data.polygons) for o in objects if o.type == "MESH")
    print(f"  {name}.glb  {os.path.getsize(out) // 1024} KB  {faces} faces  {len(objects)} object(s)")
    return out


def rng(seed):
    return random.Random(seed)
