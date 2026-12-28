import * as THREE from "three";
import type { Finish } from "./materials";

/** Metres. The mat is the strip of card between an artwork and its frame. */
export type Frame = { finish: Finish; width: number; mat: number };

const ON_PAPER: Frame = { finish: "blackOak", width: 0.022, mat: 0.06 };
const PAINTED: Frame = { finish: "whiteOak", width: 0.034, mat: 0 };
const SLIM: Frame = { finish: "black", width: 0.016, mat: 0 };
const WALNUT: Frame = { finish: "walnut", width: 0.034, mat: 0 };

const FRAMES: Record<string, Frame> = {
  Drawing: ON_PAPER,
  Printmaking: ON_PAPER,
  Painting: PAINTED,
  "Mixed media": PAINTED,
  Photography: SLIM,
  "Digital art": SLIM,
};

export const frameFor = (category: string | null): Frame => FRAMES[category ?? ""] ?? WALNUT;

export const FRAME_DEPTH = 0.045;
const BEVEL = 0.004;

/** Four mitred lengths of moulding around an opening. The grain runs along each length. */
export function frameGeometry(width: number, height: number, frame: number): THREE.BufferGeometry {
  // Across the moulding from the outside in: how far in, and how far out from the wall.
  const profile = [[0, 0], [0, FRAME_DEPTH - BEVEL], [BEVEL, FRAME_DEPTH], [frame - BEVEL, FRAME_DEPTH], [frame, FRAME_DEPTH - BEVEL], [frame, 0]];
  const positions: number[] = [];
  const uvs: number[] = [];
  for (let side = 0; side < 4; side++) {
    const upright = side % 2 === 1;
    const length = (upright ? height : width) / 2 + frame;
    const out = (upright ? width : height) / 2 + frame;
    const cos = Math.round(Math.cos((side * Math.PI) / 2)), sin = Math.round(Math.sin((side * Math.PI) / 2));
    let across = 0;
    for (let i = 1; i < profile.length; i++) {
      const [[inA, zA], [inB, zB]] = [profile[i - 1], profile[i]];
      const next = across + Math.hypot(inB - inA, zB - zA);
      // The bottom length runs left to right; the others are it turned.
      const corner = (end: number, inward: number, z: number, v: number) => {
        const x = end * (length - inward), y = inward - out;
        return { at: [x * cos - y * sin, x * sin + y * cos, z], uv: [v + side * 0.23, x] };
      };
      const a = corner(-1, inA, zA, across), b = corner(1, inA, zA, across);
      const c = corner(1, inB, zB, next), d = corner(-1, inB, zB, next);
      for (const { at, uv } of [a, b, c, a, c, d]) {
        positions.push(...at);
        uvs.push(...uv);
      }
      across = next;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}
