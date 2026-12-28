"""Builds the people in the gallery: each with only the movements they need, looped, small enough for the web.

Run from the repo root, after people_fetch.py:
  blender -b -P gallery-source/people.py -- [--only walker-1] [--preview]
"""
import argparse, math, pathlib, sys
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

ROOT = pathlib.Path(__file__).resolve().parent
RAW, WORK, OUT = ROOT / "raw" / "people", ROOT / "work", ROOT.parent / "public" / "gallery" / "people"
options = argparse.ArgumentParser()
options.add_argument("--only")
options.add_argument("--preview", action="store_true")
args = options.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])

FPS, STEP = 30, 2  # Clips are recorded at 30 frames a second and kept at 15.
SEATED = ("Bip01 Pelvis", "Bip01 Spine", "Bip01 L Thigh", "Bip01 L Calf", "Bip01 L Foot", "Bip01 L Toe0",
          "Bip01 R Thigh", "Bip01 R Calf", "Bip01 R Foot", "Bip01 R Toe0")
FACE = ("Eye", "Jaw", "Lip", "Tongue", "Mouth", "Masseter", "Caninus", "Cheek", "Nose", "lip", "Nub", "eyebrow")

# File name: (model, {movement: clip, or (seated clip, clip for the head and phone hand)})
PEOPLE = {
    "walker-1": ("Male_Adult_12", {"walk": "m_walk_stroll_01", "look": "m_idle_neutral_02"}),
    "walker-2": ("Female_Party_02", {"walk": "f_walk_stroll_01", "look": "f_idle_neutral_02"}),
    "sitter-1": ("Male_Adult_04", {"sit": ("m_sit_chair_idle_neutral_01", "m_cell_phone_textmessage")}),
    "sitter-2": ("Business_Female_01", {"sit": ("f_sit_chair_idle_neutral_01", "f_cell_phone_textmessage")}),
    "viewer-1": ("Business_Male_05", {"look": "m_idle_neutral_01"}),
    "viewer-2": ("Female_Adult_11", {"look": "f_gestic_talk_relaxed_01"}),
}
LONGEST = 9.0


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = FPS


def load(file):
    bpy.ops.import_scene.fbx(filepath=str(RAW / file))
    return next(o for o in bpy.context.scene.objects if o.type == "ARMATURE")


def record(clip):
    """Which way every bone points, and where the hips are, in each kept frame."""
    clear()
    rig = load(f"{clip}.max.fbx")
    first, last = (int(v) for v in rig.animation_data.action.frame_range)
    names = [b.name for b in rig.data.bones if not any(part in b.name for part in FACE)]
    frames = []
    for frame in range(first, last + 1, STEP):
        bpy.context.scene.frame_set(frame)
        world = {n: rig.matrix_world @ rig.pose.bones[n].matrix for n in names}
        frames.append(({n: m.to_quaternion() for n, m in world.items()}, world["Bip01 Pelvis"].to_translation()))
    rest = rig.data.bones["Bip01 Pelvis"]
    leg = sum(rig.data.bones[n].length for n in ("Bip01 L Thigh", "Bip01 L Calf")) * rig.matrix_world.to_scale().x
    return frames, leg


def difference(a, b):
    return sum(a[0][n].rotation_difference(b[0][n]).angle for n in a[0]) / len(a[0]) + abs(a[1].z - b[1].z) * 4


def heading(turns, name):
    """Which way, seen from above, a bone's side faces."""
    side = turns[name] @ Vector((0, 0, 1))
    return math.atan2(side.y, side.x)


def loop(frames, blend=6, between=(0, 1)):
    """The stretch whose end is most like its beginning, eased so nothing jumps."""
    longest = int(LONGEST * FPS / STEP)
    if len(frames) <= 60:
        return frames[:-1] if difference(frames[0], frames[-1]) < 0.05 else frames
    frames = frames[int(len(frames) * between[0]):int(len(frames) * between[1])]
    best = min(((difference(frames[i], frames[j]), i, j) for i in range(0, len(frames) - 60, 3)
                for j in range(i + 60, min(len(frames) - blend, i + longest), 3)), key=lambda b: b[0])
    _, start, end = best
    kept = [({n: q.copy() for n, q in f[0].items()}, f[1].copy()) for f in frames[start:end]]
    for k in range(blend):
        t = (k + 1) / (blend + 1)
        # What would have come next fades out as the beginning fades in.
        after, now = frames[end + k], kept[k]
        kept[k] = ({n: after[0][n].slerp(now[0][n], t) for n in now[0]}, after[1].lerp(now[1], t))
    print("LOOP", len(kept) * STEP / FPS, "s, mismatch", round(best[0], 3))
    return kept


def movement(what):
    if isinstance(what, tuple):
        lower, leg = record(what[0])
        upper, _ = record(what[1])
        # The phone comes out at the start of the clip and goes away at the end.
        lower, upper = loop(lower), loop(upper, between=(0.25, 0.85))
        # The seated body barely moves, so it holds still while the head and the hand with the phone move.
        still = lower[0]
        straight = Quaternion((0, 0, 1), heading(still[0], "Bip01 Spine2") - heading(upper[0][0], "Bip01 Spine2"))
        held = [n for n in still[0] if n in SEATED or n.startswith("Bip01 L ")]
        return [({**{n: straight @ q for n, q in f[0].items()}, **{n: still[0][n] for n in held}}, still[1]) for f in upper], leg, 0.0
    frames, leg = record(what)
    travel = frames[-1][1] - frames[0][1]
    travel.z = 0
    speed = travel.length / ((len(frames) - 1) * STEP / FPS)
    if travel.length > 0.5:
        count = len(frames) - 1
        frames = [(f[0], f[1] - travel * (i / count)) for i, f in enumerate(frames)]
        return frames[:-1], leg, speed
    return loop(frames), leg, 0.0


def picture(name, size):
    path = RAW / name
    if not path.exists():
        return None
    data = path.read_bytes()
    width, height, depth = int.from_bytes(data[12:14], "little"), int.from_bytes(data[14:16], "little"), data[16] // 8
    pixels = np.frombuffer(data, np.uint8, width * height * depth, 18 + data[0]).reshape(height, width, depth).astype(np.float32) / 255
    pixels = np.dstack([pixels[..., 2::-1], pixels[..., 3] if depth == 4 else np.ones((height, width), np.float32)])
    if depth == 4:
        # Behind the see-through parts, the colour of the hair rather than black, so edges stay clean.
        seen = pixels[..., 3] > 0.5
        pixels[..., :3] = np.where(seen[..., None], pixels[..., :3], pixels[..., :3][seen].mean(0))
    k = width // size
    pixels = pixels.reshape(size, k, size, k, 4).mean((1, 3))
    image = bpy.data.images.new(name.removesuffix(".tga"), size, size, alpha=depth == 4)
    image.alpha_mode = "CHANNEL_PACKED" if depth == 4 else "NONE"
    image.pixels.foreach_set(pixels.astype(np.float32).ravel())
    image.file_format = "PNG"
    image.pack()
    return image


def dress(mesh):
    for slot in mesh.material_slots:
        material = slot.material
        prefix, part = material.name.split(".")[0].rsplit("_", 1)
        material.use_nodes = True
        tree = material.node_tree
        tree.nodes.clear()
        shader = tree.nodes.new("ShaderNodeBsdfPrincipled")
        out = tree.nodes.new("ShaderNodeOutputMaterial")
        tree.links.new(shader.outputs[0], out.inputs[0])
        shader.inputs["Roughness"].default_value = 0.62 if part == "head" else 0.85
        image = tree.nodes.new("ShaderNodeTexImage")
        image.image = picture(f"{prefix}_{part}_color.tga", 1024 if part == "body" else 512)
        tree.links.new(image.outputs["Color"], shader.inputs["Base Color"])
        if part == "opacity":
            tree.links.new(image.outputs["Alpha"], shader.inputs["Alpha"])
        elif part in ("body", "head"):
            bumps = tree.nodes.new("ShaderNodeTexImage")
            bumps.image = picture(f"{prefix}_{part}_normal.tga", 512)
            if bumps.image:
                bumps.image.colorspace_settings.name = "Non-Color"
                normal = tree.nodes.new("ShaderNodeNormalMap")
                tree.links.new(bumps.outputs[0], normal.inputs["Color"])
                tree.links.new(normal.outputs[0], shader.inputs["Normal"])


def build(name):
    model, moves = PEOPLE[name]
    recorded = {move: movement(what) for move, what in moves.items()}
    clear()
    rig = load(f"{model}.fbx")
    rig.animation_data_clear()
    for bone in rig.pose.bones:
        bone.matrix_basis = Matrix.Identity(4)
        bone.rotation_mode = "QUATERNION"
    bpy.context.view_layer.update()
    mesh = next(o for o in bpy.context.scene.objects if o.type == "MESH" and "hipoly" in o.name)
    for other in [o for o in bpy.context.scene.objects if o not in (rig, mesh)]:
        bpy.data.objects.remove(other)
    dress(mesh)

    place = rig.matrix_world.copy()
    spin = place.to_quaternion()
    scale = place.to_scale().x
    bones = [b for b in rig.data.bones]
    rest = {b.name: (b.parent.matrix_local.inverted() @ b.matrix_local if b.parent else b.matrix_local) for b in bones}
    leg = sum(rig.data.bones[n].length for n in ("Bip01 L Thigh", "Bip01 L Calf")) * scale
    rig.animation_data_create()
    for move, (frames, their_leg, speed) in recorded.items():
        action = bpy.data.actions.new(move)
        rig.animation_data.action = action
        middle = frames[0][1].copy()
        for i, (turns, hips) in enumerate(frames + [frames[0]]):
            whole = {}
            for b in bones:
                parent = whole[b.parent.name] if b.parent else Quaternion()
                local = rest[b.name].to_quaternion()
                bone = rig.pose.bones[b.name]
                if b.name in turns:
                    aim = spin.inverted() @ turns[b.name]
                    whole[b.name] = aim
                    turn = (parent @ local).inverted() @ aim
                    if i and turn.dot(bone.rotation_quaternion) < 0:
                        turn.negate()
                    bone.rotation_quaternion = turn
                    bone.keyframe_insert("rotation_quaternion", frame=i * STEP)
                else:
                    whole[b.name] = parent @ local
            root = rig.pose.bones["Bip01 Pelvis"]
            at = Vector((hips.x - middle.x, hips.y - middle.y, hips.z)) * (leg / their_leg)
            root.location = rest["Bip01 Pelvis"].inverted() @ (place.inverted() @ at)
            root.keyframe_insert("location", frame=i * STEP)
        track = rig.animation_data.nla_tracks.new()
        track.name = move
        track.strips.new(move, 0, action)
        rig.animation_data.action = None
        print("MOVE", name, move, "frames", len(frames), "speed", round(speed * leg / their_leg, 3), "hips", round(frames[0][1].z * leg / their_leg, 3))
    return rig, mesh


def preview(name, rig):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 12
    scene.cycles.transparent_max_bounces = 32
    scene.render.resolution_x, scene.render.resolution_y = 420, 560
    world = bpy.data.worlds.new("w")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.8, 0.78, 0.74, 1)
    scene.world = world
    camera = bpy.data.objects.new("c", bpy.data.cameras.new("c"))
    scene.collection.objects.link(camera)
    scene.camera = camera
    for angle in (0, 90):
        a = math.radians(angle + 20)
        camera.location = (math.sin(a) * 3.1, -math.cos(a) * 3.1, 1.25)
        camera.rotation_euler = (math.radians(84), 0, a)
        for track in rig.animation_data.nla_tracks:
            for other in rig.animation_data.nla_tracks:
                other.mute = other != track
            scene.frame_set(8)
            scene.render.filepath = str(WORK / f"p-{name}-{track.name}-{angle}.png")
            bpy.ops.render.render(write_still=True)
    for track in rig.animation_data.nla_tracks:
        track.mute = False


OUT.mkdir(parents=True, exist_ok=True)
for name in [args.only] if args.only else PEOPLE:
    rig, mesh = build(name)
    if args.preview:
        preview(name, rig)
    bpy.ops.export_scene.gltf(
        filepath=str(WORK / f"{name}.glb"), export_format="GLB", export_animation_mode="NLA_TRACKS", export_force_sampling=False,
        export_optimize_animation_size=True, export_image_format="WEBP", export_image_quality=80, export_yup=True,
        export_def_bones=False, export_morph=False, export_skins=True)
    print("EXPORTED", name, (WORK / f"{name}.glb").stat().st_size // 1024, "KB", len(mesh.data.polygons), "faces")
