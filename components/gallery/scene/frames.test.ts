import { expect, test } from "vitest";
import { frameFor, frameGeometry } from "./frames";

const categories = ["Painting", "Drawing", "Sculpture", "Ceramics & pottery", "Textiles & weaving", "Crafts & applied art",
  "Photography", "Digital art", "Printmaking", "Mixed media", "Installation", "Other"];

test("work on paper is matted in black oak", () => {
  for (const category of ["Drawing", "Printmaking"]) {
    expect(frameFor(category).finish).toBe("blackOak");
    expect(frameFor(category).mat).toBeGreaterThan(0);
  }
});

test("paintings go in white oak, straight to the edge", () => {
  expect(frameFor("Painting")).toMatchObject({ finish: "whiteOak", mat: 0 });
  expect(frameFor("Mixed media")).toMatchObject({ finish: "whiteOak", mat: 0 });
});

test("photographs and digital art get a slim black frame", () => {
  expect(frameFor("Photography").finish).toBe("black");
  expect(frameFor("Photography").width).toBeLessThan(frameFor("Painting").width);
});

test("anything else, known or not, is framed in walnut", () => {
  for (const category of [null, "", "Something new", "Textiles & weaving"]) expect(frameFor(category).finish).toBe("walnut");
});

// Artworks hang at least 30 cm apart.
test("no frame reaches its neighbour", () => {
  for (const category of categories) {
    const { width, mat } = frameFor(category);
    expect(width + mat).toBeLessThanOrEqual(0.1);
  }
});

test("the moulding surrounds the opening and nothing covers it", () => {
  const geometry = frameGeometry(1.2, 0.8, 0.03);
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  expect([max.x, max.y, min.x, min.y].map((v) => +v.toFixed(4))).toEqual([0.63, 0.43, -0.63, -0.43]);
  const { array } = geometry.getAttribute("position");
  for (let i = 0; i < array.length; i += 3) {
    const covers = Math.abs(array[i]) < 0.5999 && Math.abs(array[i + 1]) < 0.3999;
    expect(covers).toBe(false);
  }
});

test("the face of the moulding looks out from the wall", () => {
  const geometry = frameGeometry(1, 1, 0.03);
  const normals = geometry.getAttribute("normal").array;
  for (let i = 2; i < normals.length; i += 3) expect(normals[i]).toBeGreaterThan(-1e-6);
  expect(Math.max(...normals.filter((_, i) => i % 3 === 2))).toBeCloseTo(1);
});
