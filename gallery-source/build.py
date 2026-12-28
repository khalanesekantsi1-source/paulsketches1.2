"""Builds the gallery, lights it with daylight, and exports what the site needs.

Run from the repo root:
  blender -b -P gallery-source/build.py -- [--samples 96] [--only section,room] [--no-bake]

Measurements match lib/gallery/plan.ts and layout.ts. Blender is z-up with +y ahead; the site is
y-up with -z ahead, which is what the glTF exporter converts to.
"""
import argparse, math, pathlib, sys
import bpy
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parent
sys.path.append(str(ROOT))
from denoise import denoise
WORK, OUT = ROOT / "work", ROOT.parent / "public" / "gallery"

options = argparse.ArgumentParser()
options.add_argument("--samples", type=int, default=96)
options.add_argument("--only", default="entrance,section,rotunda,room")
options.add_argument("--no-bake", action="store_true")
args = options.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])

# From lib/gallery/plan.ts and layout.ts
SECTION = 7.0
RADIUS = SECTION / (math.pi / 20)
HALF = 3.5
ROTUNDA = 7.0
MOUTH = math.sqrt(ROTUNDA**2 - HALF**2)
DOOR, DOOR_HEIGHT = 1.2, 3.0  # half width
ROOM, ROOM_HEIGHT, ROOM_DISTANCE = 6.0, 4.4, 14.5
SPRING, CROWN = 3.2, 4.4
ENTRANCE, ENTRANCE_HEIGHT = 1.5, 3.6
# Ours
SLOT, SLOT_TOP = 0.75, 4.95
WALL_TOP, DOME_TOP, OCULUS, OCULUS_TOP = 5.2, 7.0, 1.7, 7.6
SKIRTING, SKIRTING_DEPTH = 0.14, 0.025

# How much light each surface gives back while the daylight is worked out.
ALBEDO = {
    "wall": (0.33, 0.28, 0.23), "ceiling": (0.74, 0.71, 0.66), "outside": (0.72, 0.68, 0.61), "oak": (0.20, 0.14, 0.09),
    "parquet": (0.20, 0.14, 0.09), "stone": (0.42, 0.34, 0.24), "trim": (0.05, 0.04, 0.03), "relief": (0.4, 0.31, 0.23),
    "glow": (0.8, 0.8, 0.8), "bronze": (0.1, 0.07, 0.04),
}

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def material(name):
    found = bpy.data.materials.get(name)
    if found:
        return found
    made = bpy.data.materials.new(name)
    made.use_nodes = True
    shader = next(n for n in made.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    shader.inputs["Base Color"].default_value = (*ALBEDO[name], 1)
    shader.inputs["Roughness"].default_value = 1
    shader.inputs["Specular IOR Level"].default_value = 0
    return made


class Module:
    """A set of surfaces that share one light image."""

    def __init__(self, name):
        self.name, self.parts = name, []

    def surface(self, mat, us, vs, place, keep=lambda u, v: True, uv=None):
        """A sheet of quads. `place(u, v)` gives the position and `uv(u, v)` the texture position in metres.
        Seen from the front, u runs right and v runs up."""
        uv = uv or (lambda u, v: (u, v))
        verts = [place(u, v) for v in vs for u in us]
        n, faces = len(us), []
        for j in range(len(vs) - 1):
            for i in range(n - 1):
                if keep((us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2):
                    faces.append((j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i))
        mesh = bpy.data.meshes.new(mat)
        mesh.from_pydata(verts, [], faces)
        texture = mesh.uv_layers.new(name="UVMap")
        for loop in mesh.loops:
            texture.data[loop.index].uv = uv(us[loop.vertex_index % n], vs[loop.vertex_index // n])
        mesh.materials.append(material(mat))
        for polygon in mesh.polygons:
            polygon.use_smooth = True
        made = bpy.data.objects.new(mat, mesh)
        scene.collection.objects.link(made)
        self.parts.append(made)
        return made

    def join(self):
        bpy.ops.object.select_all(action="DESELECT")
        for part in self.parts:
            part.select_set(True)
        bpy.context.view_layer.objects.active = self.parts[0]
        bpy.ops.object.join()
        whole = bpy.context.object
        whole.name = whole.data.name = self.name
        light = whole.data.uv_layers.new(name="Light", do_init=True)
        whole.data.uv_layers.active = light
        # Skylights shine by themselves, so they need no room in the light image.
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.select_all(action="SELECT")
        bpy.ops.uv.average_islands_scale()
        bpy.ops.uv.pack_islands(rotate=True, rotate_method="AXIS_ALIGNED", margin_method="FRACTION", margin=0.004)
        bpy.ops.object.mode_set(mode="OBJECT")
        self.object = whole
        return whole


def steps(a, b, size):
    n = max(1, math.ceil(abs(b - a) / size - 1e-6))
    return [a + (b - a) * i / n for i in range(n + 1)]


def cuts(a, b, size, *at):
    """Steps from a to b that always include the given values."""
    marks = sorted({a, b, *at})
    out = [marks[0]]
    for lo, hi in zip(marks, marks[1:]):
        out += steps(lo, hi, size)[1:]
    return out


def along(s, right, up):
    turn, r = s / RADIUS, RADIUS - right
    return RADIUS - r * math.cos(turn), r * math.sin(turn), up


VAULT_R = (HALF**2 + (CROWN - SPRING) ** 2) / (2 * (CROWN - SPRING))


def vault(right, inset=0.0):
    r = VAULT_R - inset
    return CROWN - VAULT_R + math.sqrt(max(0, r * r - right * right))


def dome(r):
    big = (ROTUNDA**2 + (DOME_TOP - WALL_TOP) ** 2) / (2 * (DOME_TOP - WALL_TOP))
    return DOME_TOP - big + math.sqrt(max(0, big * big - r * r))


# ---------------------------------------------------------------- corridor section
def build_section():
    m = Module("section")
    s = steps(0, SECTION, 0.5)
    m.surface("oak", steps(-HALF, HALF, 1.75), s, lambda u, v: along(v, u, 0), uv=lambda u, v: (v, u))
    for side in (-1, 1):
        # Facing the left wall, the corridor runs to the right.
        order = s if side < 0 else s[::-1]
        flip = 1 if side < 0 else -1
        w = side * HALF
        face = side * (HALF - SKIRTING_DEPTH)
        m.surface("wall", order, steps(SKIRTING, SPRING - 0.06, 0.8), lambda u, v: along(u, w, v), uv=lambda u, v: (flip * u, v))
        m.surface("trim", order, [0, SKIRTING], lambda u, v: along(u, face, v), uv=lambda u, v: (flip * u, v))
        m.surface("trim", order, [0, SKIRTING_DEPTH], lambda u, v: along(u, face + side * v, SKIRTING), uv=lambda u, v: (flip * u, v))
        # A slim ledge where the vault begins.
        ledge = [(HALF, SPRING - 0.06), (HALF - 0.09, SPRING - 0.06), (HALF - 0.09, SPRING), (HALF - 0.001, SPRING)]
        lengths = [0, 0.09, 0.15, 0.24]
        m.surface("ceiling", order, [0, 1], lambda u, v: along(u, side * ledge[int(v)][0], ledge[int(v)][1]), uv=lambda u, v: (flip * u, lengths[int(v)]))
        m.surface("ceiling", order, [1, 2], lambda u, v: along(u, side * ledge[int(v)][0], ledge[int(v)][1]), uv=lambda u, v: (flip * u, 1 + lengths[int(v)]))
        m.surface("ceiling", order, [2, 3], lambda u, v: along(u, side * ledge[int(v)][0], ledge[int(v)][1]), uv=lambda u, v: (flip * u, 2 + lengths[int(v)]))
        # The vault, from the wall up to the skylight, then the skylight's side.
        arc = steps(HALF, SLOT, 0.3)
        travelled = [0]
        for a, b in zip(arc, arc[1:]):
            travelled.append(travelled[-1] + math.hypot(b - a, vault(b) - vault(a)))
        m.surface("ceiling", order, list(range(len(arc))), lambda u, v: along(u, side * arc[int(v)], vault(arc[int(v)])),
                  uv=lambda u, v: (flip * u, travelled[int(v)]), keep=lambda u, v: 0.15 < u < SECTION - 0.15)
        m.surface("ceiling", order, steps(vault(SLOT) - 0.05, SLOT_TOP, 0.3), lambda u, v: along(u, side * SLOT, v), uv=lambda u, v: (flip * u, v))
        # Half a rib at each end, so ribs hide where sections meet.
        for a, b, cheek in ((0, 0.15, 0.15), (SECTION - 0.15, SECTION, SECTION - 0.15)):
            span = [a, b] if side < 0 else [b, a]
            m.surface("ceiling", span, list(range(len(arc))), lambda u, v: along(u, side * arc[int(v)], vault(arc[int(v)], 0.09)),
                      uv=lambda u, v: (flip * u, travelled[int(v)]))
            facing = 1 if cheek < 1 else -1
            m.surface("ceiling", [0, 0.09] if side == facing else [0.09, 0], list(range(len(arc))), lambda u, v: along(cheek, side * arc[int(v)], vault(arc[int(v)], u)),
                      uv=lambda u, v: (u, travelled[int(v)]))
    m.surface("glow", [SLOT, -SLOT], [0, SECTION], lambda u, v: along(v, u, SLOT_TOP))
    # Glazing bars across the skylight.
    for bar in (SECTION * (i + 0.5) / 4 for i in range(4)):
        box(m, "trim", lambda x, y, z, bar=bar: along(bar + y, x, z), (-SLOT, SLOT), (-0.025, 0.025), (SLOT_TOP - 0.12, SLOT_TOP - 0.01))
    return m


def box(m, mat, place, xs, ys, zs):
    (x0, x1), (y0, y1), (z0, z1) = xs, ys, zs
    m.surface(mat, [x0, x1], [z0, z1], lambda u, v: place(u, y0, v))
    m.surface(mat, [x1, x0], [z0, z1], lambda u, v: place(u, y1, v))
    m.surface(mat, [y1, y0], [z0, z1], lambda u, v: place(x0, u, v))
    m.surface(mat, [y0, y1], [z0, z1], lambda u, v: place(x1, u, v))
    m.surface(mat, [x0, x1], [y0, y1], lambda u, v: place(u, v, z1))
    m.surface(mat, [x1, x0], [y0, y1], lambda u, v: place(u, v, z0))


# ---------------------------------------------------------------- rotunda
BAND = (4.02, 4.82)


def build_rotunda():
    m = Module("rotunda")
    ring = lambda angle, r, up: (math.sin(angle) * r, math.cos(angle) * r, up)
    turns = steps(-math.pi, math.pi, math.pi / 48)
    # The round floor is cut straight where the corridor's floor begins.
    cut = lambda u, v: (math.sin(u) * v, max(math.cos(u) * v, -MOUTH))
    m.surface("stone", turns, [0.0001, 1, 2, 3, 4, 5, 6, ROTUNDA], lambda u, v: (*cut(u, v), 0), uv=cut,
              keep=lambda u, v: math.cos(abs(u) - math.pi / 96) * (v - 0.5) > -MOUTH + 1e-4)
    # Bearings are clockwise from ahead; the corridor arrives from behind, so the wall starts and ends there.
    mouth, door = math.asin(HALF / ROTUNDA), math.asin(DOOR / ROTUNDA)
    quarter = math.pi / 2
    angles = cuts(-math.pi + mouth, math.pi - mouth, math.pi / 60, *(c + d for c in (-quarter, 0, quarter) for d in (-door, door)))
    in_door = lambda u, v: any(abs(u - c) < door for c in (-quarter, 0, quarter)) and v < DOOR_HEIGHT
    arc = lambda u, v: (u * ROTUNDA, v)
    levels = cuts(SKIRTING, BAND[0], 0.8, DOOR_HEIGHT)
    m.surface("wall", angles, levels, lambda u, v: ring(u, ROTUNDA, v), keep=lambda u, v: not in_door(u, v), uv=arc)
    m.surface("wall", angles, [BAND[1], WALL_TOP], lambda u, v: ring(u, ROTUNDA, v), uv=arc)
    # The litema band sits a little back from the wall.
    m.surface("relief", angles, list(BAND), lambda u, v: ring(u, ROTUNDA + 0.04, v), uv=lambda u, v: (u * ROTUNDA, v - BAND[0]))
    m.surface("wall", angles, [0.04, 0], lambda u, v: ring(u, ROTUNDA + v, BAND[1]), uv=arc)
    m.surface("wall", angles, [0, 0.04], lambda u, v: ring(u, ROTUNDA + v, BAND[0]), uv=arc)
    skirt = ROTUNDA - SKIRTING_DEPTH
    m.surface("trim", angles, [0, SKIRTING], lambda u, v: ring(u, skirt, v), keep=lambda u, v: not in_door(u, v), uv=arc)
    m.surface("trim", angles, [0, SKIRTING_DEPTH], lambda u, v: ring(u, skirt + v, SKIRTING), keep=lambda u, v: not in_door(u, 0), uv=arc)
    # Square ends where the skirting stops beside a doorway.
    for c in (-quarter, 0, quarter):
        for d in (-door, door):
            ends = [skirt, ROTUNDA + 0.05] if d < 0 else [ROTUNDA + 0.05, skirt]
            m.surface("trim", ends, [0, SKIRTING], lambda u, v: ring(c + d, u, v))
    # The same where the corridor arrives: its skirting and this one both stop.
    for side in (-1, 1):
        inner, outer = side * (HALF - 0.08), side * (HALF + 0.03)
        m.surface("trim", sorted((inner, outer), reverse=True), [0, SKIRTING], lambda u, v: (u, 0.012 - MOUTH, v), uv=lambda u, v: (-u, v))
    # Above the corridor's vault, up to the dome.
    across = steps(-HALF - 0.03, HALF + 0.03, 0.25)
    # It comes down to the underside of the last rib, hiding the rib's end.
    m.surface("wall", across[::-1], steps(0, 1, 0.25), lambda u, v: (u, 0.012 - MOUTH, vault(u, 0.09) * (1 - v) + v * (dome(math.hypot(u, MOUTH)) + 0.05)),
              uv=lambda u, v: (-u, vault(u, 0.09) * (1 - v) + v * dome(math.hypot(u, MOUTH))))
    # Closes the end of the corridor's skylight, seen from the corridor.
    m.surface("ceiling", steps(-SLOT, SLOT, 0.25), [0, 1], lambda u, v: (u, -MOUTH - 0.002, vault(u, 0.09) * (1 - v) + v * SLOT_TOP), uv=lambda u, v: (u, v))
    # Dome, then the skylight's side.
    rs = [ROTUNDA + 0.05, *steps(ROTUNDA - 0.4, OCULUS, 0.6)]
    m.surface("ceiling", turns, rs, lambda u, v: ring(u, v, dome(v)), uv=lambda u, v: (math.sin(u) * v, math.cos(u) * v),
              keep=lambda u, v: math.cos(u) * v > -MOUTH - 0.45)
    m.surface("ceiling", turns, steps(dome(OCULUS), OCULUS_TOP, 0.3), lambda u, v: ring(u, OCULUS, v), uv=lambda u, v: (u * OCULUS, v))
    m.surface("glow", turns, [OCULUS, 0.0001], lambda u, v: ring(u, v, OCULUS_TOP), uv=lambda u, v: (math.sin(u) * v, math.cos(u) * v))
    for turn in (0, math.pi / 3, 2 * math.pi / 3):
        c, sn = math.cos(turn), math.sin(turn)
        box(m, "trim", lambda x, y, z, c=c, sn=sn: (x * c - y * sn, x * sn + y * c, z), (-OCULUS, OCULUS), (-0.03, 0.03), (OCULUS_TOP - 0.14, OCULUS_TOP - 0.02))
    # Plinth.
    m.surface("stone", turns, [0, 0.4], lambda u, v: ring(-u, 0.95, v), uv=lambda u, v: (u * 0.95, v))
    m.surface("stone", turns, [0.95, 0.0001], lambda u, v: ring(-u, v, 0.4), uv=lambda u, v: (math.sin(u) * v, math.cos(u) * v))
    return m


# ---------------------------------------------------------------- rooms
def build_room():
    m = Module("room")
    grid = steps(-ROOM, ROOM, 1.0)
    m.surface("parquet", grid, grid, lambda u, v: (u, v, 0))
    walls = [  # out from the room's centre: ahead, right, left
        lambda u, v, d=0: (u, ROOM - d, v),
        lambda u, v, d=0: (ROOM - d, -u, v),
        lambda u, v, d=0: (-ROOM + d, u, v),
    ]
    up = steps(SKIRTING, ROOM_HEIGHT, 0.8)
    for wall in walls:
        m.surface("wall", grid, up, wall)
        m.surface("trim", [-ROOM, ROOM], [0, SKIRTING], lambda u, v: wall(u, v, SKIRTING_DEPTH))
        m.surface("trim", [-ROOM, ROOM], [0, SKIRTING_DEPTH], lambda u, v: wall(u, SKIRTING, SKIRTING_DEPTH - v))
    front = lambda u, v, d=0: (-u, -ROOM + d, v)
    doorway = lambda u, v: not (abs(u) < DOOR and v < DOOR_HEIGHT)
    m.surface("wall", cuts(-ROOM, ROOM, 1, -DOOR, DOOR), cuts(SKIRTING, ROOM_HEIGHT, 0.8, DOOR_HEIGHT), front, keep=doorway)
    for a, b in ((-ROOM, -DOOR), (DOOR, ROOM)):
        m.surface("trim", [a, b], [0, SKIRTING], lambda u, v: front(u, v, SKIRTING_DEPTH))
        m.surface("trim", [a, b], [0, SKIRTING_DEPTH], lambda u, v: front(u, SKIRTING, SKIRTING_DEPTH - v))
    # Lining of the way in, from the rotunda's wall.
    outer = -(ROOM_DISTANCE - math.sqrt(ROTUNDA**2 - DOOR**2))
    # It lies just over the edge of the round floor.
    m.surface("stone", [-DOOR, DOOR], steps(outer - 0.02, -ROOM, 0.5), lambda u, v: (u, v, 0.004))
    m.surface("trim", [DOOR, -DOOR], steps(outer, -ROOM, 0.5), lambda u, v: (u, v, DOOR_HEIGHT), uv=lambda u, v: (v, u))
    m.surface("trim", steps(outer, -ROOM, 0.5), steps(0, DOOR_HEIGHT, 1), lambda u, v: (-DOOR, u, v), uv=lambda u, v: (v, u))
    m.surface("trim", steps(-ROOM, outer, 0.5), steps(0, DOOR_HEIGHT, 1), lambda u, v: (DOOR, u, v), uv=lambda u, v: (v, u))
    # Ceiling with a deep square skylight.
    light, top = 2.6, ROOM_HEIGHT + 0.7
    m.surface("ceiling", cuts(-ROOM, ROOM, 1, -light, light), cuts(-ROOM, ROOM, 1, -light, light)[::-1], lambda u, v: (u, v, ROOM_HEIGHT),
              keep=lambda u, v: max(abs(u), abs(v)) > light)
    side = steps(-light, light, 0.65)
    sides = [lambda u, v: (u, light, v), lambda u, v: (light, -u, v), lambda u, v: (-u, -light, v), lambda u, v: (-light, u, v)]
    for wall in sides:
        m.surface("ceiling", side, steps(ROOM_HEIGHT, top, 0.35), wall)
    m.surface("glow", [light, -light], [-light, light], lambda u, v: (u, v, top))
    for at in (-light / 3, light / 3):
        box(m, "trim", lambda x, y, z: (x, y, z), (-light, light), (at - 0.03, at + 0.03), (top - 0.14, top - 0.02))
        box(m, "trim", lambda x, y, z: (x, y, z), (at - 0.03, at + 0.03), (-light, light), (top - 0.14, top - 0.02))
    return m


# ---------------------------------------------------------------- entrance
PORTAL, PORTAL_HEIGHT, PORTAL_DEPTH, THICK = 2.3, 5.0, 0.45, 0.5


def build_entrance():
    m = Module("entrance")
    # The front is seen from outside, looking ahead (+y). Its face is THICK out from the corridor's start.
    face, back = -THICK - PORTAL_DEPTH, -THICK
    m.surface("outside", cuts(-14, 14, 1.4, -PORTAL, PORTAL), cuts(-0.05, 14, 1.4, 0, PORTAL_HEIGHT), lambda u, v: (u, face, v),
              keep=lambda u, v: not (abs(u) < PORTAL and v < PORTAL_HEIGHT))
    m.surface("outside", cuts(-PORTAL, PORTAL, 0.8, -ENTRANCE, ENTRANCE), cuts(0, PORTAL_HEIGHT, 0.8, ENTRANCE_HEIGHT), lambda u, v: (u, back, v),
              keep=lambda u, v: not (abs(u) < ENTRANCE and v < ENTRANCE_HEIGHT))
    # Sides and top of the recess, then of the doorway, which is lined in dark oak.
    for w, h, a, b, mat in ((PORTAL, PORTAL_HEIGHT, face, back, "outside"), (ENTRANCE, ENTRANCE_HEIGHT, back, 0.0, "trim")):
        m.surface(mat, steps(a, b, 0.25), steps(0, h, 0.8), lambda u, v: (-w, u, v))
        m.surface(mat, steps(b, a, 0.25), steps(0, h, 0.8), lambda u, v: (w, u, v))
        m.surface(mat, steps(w, -w, 0.8), steps(a, b, 0.25), lambda u, v: (u, v, h))
    m.surface("stone", steps(-14, 14, 1.4), steps(-13, face, 1.0), lambda u, v: (u, v, -0.02), uv=lambda u, v: (u, v))
    m.surface("stone", steps(-PORTAL, PORTAL, 0.8), [face, back, 0.0], lambda u, v: (u, v, 0))
    m.surface("stone", [-PORTAL, PORTAL], [-0.05, 0], lambda u, v: (u, face, v))
    # The same wall from inside the corridor.
    m.surface("wall", cuts(HALF, -HALF, 0.5, -ENTRANCE, ENTRANCE)[::-1], cuts(0, 5, 0.5, ENTRANCE_HEIGHT), lambda u, v: (u, 0.002, v),
              keep=lambda u, v: not (abs(u) < ENTRANCE and v < ENTRANCE_HEIGHT))
    for a, b in ((-HALF, -ENTRANCE), (ENTRANCE, HALF)):
        m.surface("trim", [b, a], [0, SKIRTING], lambda u, v: (u, SKIRTING_DEPTH, v), uv=lambda u, v: (-u, v))
        m.surface("trim", [b, a], [0, SKIRTING_DEPTH], lambda u, v: (u, SKIRTING_DEPTH - v, SKIRTING), uv=lambda u, v: (-u, v))
    return m


# ---------------------------------------------------------------- put together, light, bake
def copy(of, matrix):
    made = bpy.data.objects.new(of.name + "-copy", of.data)
    made.matrix_world = matrix
    scene.collection.objects.link(made)
    return made


def pose(x, y, heading):
    from mathutils import Matrix
    return Matrix.Translation((x, y, 0)) @ Matrix.Rotation(-heading, 4, "Z")


def daylight(shape, size, place, watts_per_metre, height, color=(1.0, 0.985, 0.96)):
    data = bpy.data.lights.new("Sky", "AREA")
    data.shape = shape
    data.size, data.size_y = size
    area = size[0] * size[1] * (math.pi / 4 if shape == "DISK" else 1)
    data.energy, data.color = watts_per_metre * area, color
    lamp = bpy.data.objects.new("Sky", data)
    from mathutils import Matrix
    lamp.matrix_world = place @ Matrix.Translation((0, 0, height))
    scene.collection.objects.link(lamp)


def main():
    modules = {name: build().join() for name, build in
               (("entrance", build_entrance), ("section", build_section), ("rotunda", build_rotunda), ("room", build_room))}
    from mathutils import Matrix
    # A corridor of three sections, with the rotunda and all three rooms at the end, so light spills between them.
    sections = [pose(*along(i * SECTION, 0, 0)[:2], i * SECTION / RADIUS) for i in range(3)]
    end = 3 * SECTION
    x, y, _ = along(end, 0, 0)
    heading = end / RADIUS
    rotunda = pose(x, y, heading) @ Matrix.Translation((0, MOUTH, 0))
    rooms = [rotunda @ pose(math.sin(a) * ROOM_DISTANCE, math.cos(a) * ROOM_DISTANCE, a) for a in (-math.pi / 2, 0, math.pi / 2)]
    modules["section"].matrix_world = sections[1]
    copies = [copy(modules["section"], sections[0]), copy(modules["section"], sections[2])]
    modules["rotunda"].matrix_world = rotunda
    modules["room"].matrix_world = rooms[1]
    copies += [copy(modules["room"], rooms[0]), copy(modules["room"], rooms[2])]

    OUT.mkdir(parents=True, exist_ok=True)
    WORK.mkdir(exist_ok=True)
    wanted = args.only.split(",")
    if not args.no_bake:
        glass = material("glow")
        shader = next(n for n in glass.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        # Daylight comes from lamps just below the glass; the glass itself lets the sun through.
        nodes, links = glass.node_tree.nodes, glass.node_tree.links
        clear = nodes.new("ShaderNodeBsdfTransparent")
        links.new(clear.outputs[0], next(n for n in nodes if n.type == "OUTPUT_MATERIAL").inputs["Surface"])
        for place in sections:
            for i in range(4):
                s = SECTION * (i + 0.5) / 4
                px, py, _ = along(s, 0, 0)
                daylight("RECTANGLE", (SLOT * 1.9, SECTION / 4), place @ pose(px, py, s / RADIUS), 26, SLOT_TOP - 0.15)
        daylight("DISK", (OCULUS * 1.95,) * 2, rotunda, 95, OCULUS_TOP - 0.16)
        for place in rooms:
            daylight("SQUARE", (5.1, 5.1), place, 34, ROOM_HEIGHT + 0.5)
        sun = bpy.data.lights.new("Sun", "SUN")
        sun.energy, sun.color, sun.angle = 10, (1.0, 0.88, 0.7), math.radians(1.6)
        lamp = bpy.data.objects.new("Sun", sun)
        # Falls ahead and to the left of someone coming in from the corridor.
        lamp.matrix_world = rotunda @ Matrix.Rotation(math.radians(40), 4, "Z") @ Matrix.Rotation(math.radians(31), 4, "X") @ Matrix.Translation((0, 0, 20))
        lamp.rotation_mode = "XYZ"
        scene.collection.objects.link(lamp)
        # Another for the front of the building, from high on the visitor's left.
        front = bpy.data.lights.new("Front sun", "SUN")
        front.energy, front.color, front.angle = 2.2, (1.0, 0.93, 0.82), math.radians(2.5)
        front_lamp = bpy.data.objects.new("Front sun", front)
        front_lamp.matrix_world = Matrix.Rotation(math.radians(-38), 4, "Z") @ Matrix.Rotation(math.radians(52), 4, "X") @ Matrix.Translation((0, 0, 20))
        scene.collection.objects.link(front_lamp)
        # And one that lays the shape of the skylight along the corridor floor, clear of the artworks.
        strip = bpy.data.lights.new("Corridor sun", "SUN")
        strip.energy, strip.color, strip.angle = 7, (1.0, 0.9, 0.74), math.radians(2)
        strip_lamp = bpy.data.objects.new("Corridor sun", strip)
        # Square to the middle of the section, so the light leaves one section where it enters the next.
        middle = pose(*along(SECTION / 2, 0, 0)[:2], SECTION / 2 / RADIUS)
        strip_lamp.matrix_world = sections[1] @ middle @ Matrix.Rotation(math.radians(13), 4, "Y") @ Matrix.Translation((0, 0, 20))
        scene.collection.objects.link(strip_lamp)
        suns = {"rotunda": lamp, "entrance": front_lamp, "section": strip_lamp}
        world = bpy.data.worlds.new("Sky")
        scene.world = world
        world.use_nodes = True
        world.node_tree.nodes["Background"].inputs[0].default_value = (0.86, 0.93, 1.0, 1)
        world.node_tree.nodes["Background"].inputs[1].default_value = 0.8

        scene.render.engine = "CYCLES"
        scene.cycles.device = "CPU"
        scene.cycles.samples = args.samples
        scene.cycles.max_bounces = scene.cycles.diffuse_bounces = 8
        scene.cycles.sample_clamp_indirect = 8
        scene.render.bake.use_pass_color = False
        sizes = {"entrance": 1024, "section": 2048, "rotunda": 2048, "room": 1024}
        for name in wanted:
            for place, one in suns.items():
                one.hide_render = place != name
            bake(modules[name], sizes[name])

    for thing in copies:
        bpy.data.objects.remove(thing)
    for name in wanted:
        thing = modules[name]
        thing.matrix_world = Matrix.Identity(4)
        bpy.ops.object.select_all(action="DESELECT")
        thing.select_set(True)
        bpy.context.view_layer.objects.active = thing
        bpy.ops.export_scene.gltf(
            filepath=str(OUT / f"{name}.glb"), export_format="GLB", use_selection=True, export_materials="EXPORT",
            export_image_format="NONE", export_apply=True, export_yup=True, export_tangents=False)
        print("EXPORTED", name, len(thing.data.polygons), "faces")


def bake(thing, size):
    image = bpy.data.images.new(thing.name + "-light", size, size, float_buffer=True, is_data=True)
    for slot in thing.material_slots:
        nodes = slot.material.node_tree.nodes
        target = nodes.get("Bake") or nodes.new("ShaderNodeTexImage")
        target.name, target.image = "Bake", image
        nodes.active = target
    bpy.ops.object.select_all(action="DESELECT")
    thing.select_set(True)
    bpy.context.view_layer.objects.active = thing
    thing.data.uv_layers.active = thing.data.uv_layers["Light"]
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=6, margin_type="EXTEND")
    pixels = np.empty(size * size * 4, np.float32)
    image.pixels.foreach_get(pixels)
    light = pixels.reshape(size, size, 4)[::-1].copy()
    light[..., :3] = denoise(light[..., :3])
    np.save(WORK / f"{thing.name}-light.npy", light)
    print("BAKED", thing.name, "mean", pixels.reshape(-1, 4)[:, :3].mean(0), "max", pixels.max())


main()
