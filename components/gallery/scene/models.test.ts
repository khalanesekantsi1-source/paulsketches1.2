import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ROOM_SIZE, SECTION_LENGTH } from "@/lib/gallery/layout";
import { alongCorridor, CORRIDOR_WIDTH, DOOR_WIDTH, ROOM_DISTANCE, ROTUNDA_MOUTH, ROTUNDA_RADIUS } from "@/lib/gallery/plan";
import { MODULES, SURFACES } from "./palette";

type Vec = [number, number, number];

/** The corners of every surface in an exported model, by material. */
function read(name: string): Record<string, { positions: Vec[]; attributes: string[] }> {
  const file = readFileSync(`public/gallery/${name}.glb`);
  const jsonLength = file.readUInt32LE(12);
  const model = JSON.parse(file.subarray(20, 20 + jsonLength).toString());
  const binary = 20 + jsonLength + 8;
  const out: ReturnType<typeof read> = {};
  for (const { attributes, material } of model.meshes[0].primitives) {
    const accessor = model.accessors[attributes.POSITION];
    const start = binary + (model.bufferViews[accessor.bufferView].byteOffset ?? 0) + (accessor.byteOffset ?? 0);
    const positions = Array.from({ length: accessor.count }, (_, i): Vec => {
      const at = start + i * 12;
      return [file.readFloatLE(at), file.readFloatLE(at + 4), file.readFloatLE(at + 8)];
    });
    out[model.materials[material].name] = { positions, attributes: Object.keys(attributes) };
  }
  return out;
}

const has = (positions: Vec[], [x, y, z]: Vec) =>
  positions.some((p) => Math.hypot(p[0] - x, p[1] - y, p[2] - z) < 0.002);

describe("the exported building", () => {
  it.each(MODULES)("%s uses known surfaces, each with a place in the light image", (name) => {
    for (const [surface, { attributes }] of Object.entries(read(name))) {
      expect(SURFACES).toContain(surface);
      expect(attributes).toEqual(expect.arrayContaining(["TEXCOORD_0", "TEXCOORD_1"]));
    }
  });

  it("has corridor sections that start and end where the plan says", () => {
    const { oak } = read("section");
    for (const s of [0, SECTION_LENGTH])
      for (const side of [-1, 1]) {
        const { x, z } = alongCorridor(s, (side * CORRIDOR_WIDTH) / 2);
        expect(has(oak.positions, [x, 0, z])).toBe(true);
      }
  });

  it("has a rotunda as wide as the plan's, open where the corridor and rooms join", () => {
    const { wall } = read("rotunda");
    const low = wall.positions.filter(([, y]) => y < 1);
    for (const [x, , z] of low) expect(Math.hypot(x, z)).toBeCloseTo(ROTUNDA_RADIUS, 2);
    for (const side of [-1, 1]) {
      const near = (x: number, z: number) => low.some((p) => Math.hypot(p[0] - x, p[2] - z) < 0.01);
      expect(near((side * CORRIDOR_WIDTH) / 2, ROTUNDA_MOUTH)).toBe(true);
      const doorway = Math.sqrt(ROTUNDA_RADIUS ** 2 - (DOOR_WIDTH / 2) ** 2);
      expect(near((side * DOOR_WIDTH) / 2, -doorway)).toBe(true);
      expect(near(side * doorway, DOOR_WIDTH / 2)).toBe(true);
    }
  });

  it("ends the rotunda's floor where the corridor's begins, so the two never overlap", () => {
    const floor = read("rotunda").stone.positions.filter(([, y]) => y < 0.01);
    expect(Math.max(...floor.map(([, , z]) => z))).toBeCloseTo(ROTUNDA_MOUTH, 3);
  });

  it("has a room of the planned size whose way in reaches the rotunda", () => {
    const { parquet, stone } = read("room");
    const half = ROOM_SIZE / 2;
    for (const x of [-half, half]) for (const z of [-half, half]) expect(has(parquet.positions, [x, 0, z])).toBe(true);
    const reach = Math.max(...stone.positions.map(([, , z]) => z));
    expect(reach).toBeGreaterThanOrEqual(ROOM_DISTANCE - Math.sqrt(ROTUNDA_RADIUS ** 2 - (DOOR_WIDTH / 2) ** 2));
  });
});
