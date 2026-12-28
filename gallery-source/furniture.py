"""Prepares the furniture: lighter models, smaller pictures, standing on the floor and centred.

Run from the repo root: blender -b -P gallery-source/furniture.py
"""
import math, pathlib
import bpy
from mathutils import Matrix, Vector

ROOT = pathlib.Path(__file__).resolve().parent
RAW, OUT = ROOT / "raw", ROOT.parent / "public" / "gallery"

# The most triangles to keep, and the size of each picture.
MODELS = {
    "horse_statue_01": ("horse", 9000, 512),
    "modern_arm_chair_01": ("armchair", 6000, 512),
    "potted_plant_01": ("plant-tall", 16000, 512),
    "potted_plant_02": ("plant-low", 14000, 512),
}


def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def save(name):
    bpy.ops.object.select_all(action="SELECT")
    path = OUT / f"{name}.glb"
    bpy.ops.export_scene.gltf(filepath=str(path), export_format="GLB", use_selection=True, export_image_format="WEBP",
                              export_image_quality=80, export_apply=True, export_yup=True)
    triangles = sum(len(p.vertices) - 2 for o in bpy.context.scene.objects if o.type == "MESH" for p in o.data.polygons)
    print("SAVED", name, triangles, "triangles", path.stat().st_size // 1024, "KB")


for source, (name, most, pixels) in MODELS.items():
    fresh()
    bpy.ops.import_scene.gltf(filepath=str(RAW / source / f"{source}.gltf"))
    for o in bpy.context.scene.objects:
        if o.type == "MESH" and o.data.shape_keys:
            o.shape_key_clear()
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    whole = bpy.context.object
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for o in [o for o in bpy.context.scene.objects if o != whole]:
        bpy.data.objects.remove(o)
    corners = [Vector(c) for c in whole.bound_box]
    low = Vector(min(c[i] for c in corners) for i in range(3))
    high = Vector(max(c[i] for c in corners) for i in range(3))
    whole.data.transform(Matrix.Translation(-Vector(((low.x + high.x) / 2, (low.y + high.y) / 2, low.z))))
    whole.data.calc_loop_triangles()
    count = len(whole.data.loop_triangles)
    if count > most:
        lighter = whole.modifiers.new("Lighter", "DECIMATE")
        lighter.ratio = most / count
        bpy.ops.object.modifier_apply(modifier="Lighter")
    for image in bpy.data.images:
        if image.size[0] > pixels:
            image.scale(pixels, pixels * image.size[1] // image.size[0])
    for made in whole.data.materials:
        if made.name == "horse_statue_01":
            made.name = "bronze"  # The site has its own.
    print(source, count, "triangles, size", [round(v, 2) for v in (high - low)], [m.name for m in whole.data.materials])
    save(name)

# A long upholstered bench on a timber base.
fresh()


def block(mat, size, at, bevel):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at)
    made = bpy.context.object
    made.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    rounded = made.modifiers.new("Rounded", "BEVEL")
    rounded.width, rounded.segments = bevel, 3
    bpy.ops.object.modifier_apply(modifier="Rounded")
    bpy.ops.object.shade_smooth()
    made.modifiers.new("Flat faces", "WEIGHTED_NORMAL")
    bpy.ops.object.modifier_apply(modifier="Flat faces")
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.cube_project(cube_size=1, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    made.data.materials.append(bpy.data.materials.get(mat) or bpy.data.materials.new(mat))
    return made


parts = [block("leather", (0.592, 0.44, 0.1), (x, 0, 0.41), 0.022) for x in (-0.6, 0, 0.6)]
parts.append(block("walnut", (1.8, 0.42, 0.05), (0, 0, 0.335), 0.006))
parts += [block("walnut", (0.05, 0.38, 0.31), (x, 0, 0.155), 0.006) for x in (-0.78, 0.78)]
bpy.ops.object.select_all(action="DESELECT")
for part in parts:
    part.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.join()
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
save("bench")
