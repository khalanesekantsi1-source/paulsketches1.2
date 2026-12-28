import * as THREE from "three";
import { alongCorridor, CORRIDOR_WIDTH, DOOR_WIDTH, ROTUNDA_MOUTH, ROTUNDA_RADIUS } from "@/lib/gallery/plan";

export const DOOR_HEIGHT = 3;
export const ROOM_HEIGHT = 4.4;
export const ROTUNDA_WALL = 5.2;
const SPRING = 3.2;
const VAULT_RISE = 1.2;
const DOME_RISE = 1.8;
const HALF = CORRIDOR_WIDTH / 2;

/** Across the corridor: metres right of centre, metres up. */
type Profile = [right: number, up: number][];

/** The curve of the vault, from the left wall to the right, optionally set in from it. */
export function vaultProfile(inset = 0, steps = 24): Profile {
  const radius = (HALF ** 2 + VAULT_RISE ** 2) / (2 * VAULT_RISE);
  const half = Math.asin(HALF / radius);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const angle = -half + (2 * half * i) / steps;
    const r = radius - inset;
    return [Math.sin(angle) * r, SPRING + VAULT_RISE - radius + Math.cos(angle) * r];
  });
}

export const floorProfile: Profile = [[HALF, 0], [-HALF, 0]];
export const leftWallProfile: Profile = [[-HALF, 0], [-HALF, SPRING]];
export const rightWallProfile: Profile = [[HALF, SPRING], [HALF, 0]];

/** Carries a profile along the corridor's curve. */
export function sweep(profile: Profile, from: number, to: number): THREE.BufferGeometry {
  const rings = Math.max(1, Math.ceil((to - from) / 0.5));
  const positions: number[] = [];
  const index: number[] = [];
  for (let ring = 0; ring <= rings; ring++) {
    const s = from + ((to - from) * ring) / rings;
    for (const [right, up] of profile) {
      const { x, z } = alongCorridor(s, right);
      positions.push(x, up, z);
    }
  }
  const n = profile.length;
  for (let ring = 0; ring < rings; ring++) {
    for (let i = 0; i < n - 1; i++) {
      const a = ring * n + i;
      index.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
    }
  }
  return build(positions, index);
}

function build(positions: number[], index: number[]): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** The rotunda's round wall, open to the corridor behind and with three doorways. Ahead is -z. */
export function rotundaWall(): THREE.BufferGeometry {
  const mouth = Math.asin(HALF / ROTUNDA_RADIUS);
  const door = Math.asin(DOOR_WIDTH / 2 / ROTUNDA_RADIUS);
  const positions: number[] = [];
  const index: number[] = [];
  const panel = (from: number, to: number, low: number) => {
    const steps = Math.ceil((to - from) / 0.06);
    const first = positions.length / 3;
    for (let i = 0; i <= steps; i++) {
      const angle = from + ((to - from) * i) / steps;
      const x = Math.sin(angle) * ROTUNDA_RADIUS, z = -Math.cos(angle) * ROTUNDA_RADIUS;
      positions.push(x, low, z, x, ROTUNDA_WALL, z);
      if (i) {
        const a = first + (i - 1) * 2;
        index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
  };
  let edge = -Math.PI + mouth;
  for (const centre of [-Math.PI / 2, 0, Math.PI / 2]) {
    panel(edge, centre - door, 0);
    panel(centre - door, centre + door, DOOR_HEIGHT);
    edge = centre + door;
  }
  panel(edge, Math.PI - mouth, 0);
  return build(positions, index);
}

export function dome(): THREE.BufferGeometry {
  const radius = (ROTUNDA_RADIUS ** 2 + DOME_RISE ** 2) / (2 * DOME_RISE);
  const base = ROTUNDA_WALL + DOME_RISE - radius;
  const points = Array.from({ length: 17 }, (_, i) => {
    const r = (ROTUNDA_RADIUS * i) / 16;
    return new THREE.Vector2(r, base + Math.sqrt(radius ** 2 - r ** 2));
  });
  return new THREE.LatheGeometry(points, 64);
}

/** Fills the wall above the vault where the corridor opens into the taller rotunda. */
export function mouthArch(): THREE.BufferGeometry {
  const shape = new THREE.Shape(vaultProfile().map(([x, y]) => new THREE.Vector2(x, y)));
  shape.lineTo(HALF, ROTUNDA_WALL + 1);
  shape.lineTo(-HALF, ROTUNDA_WALL + 1);
  return new THREE.ShapeGeometry(shape).translate(0, 0, ROTUNDA_MOUTH);
}

/** An upright wall in the xy plane with a doorway in the middle. */
export function wallWithDoorway(width: number, height: number, doorWidth: number, doorHeight: number, depth: number) {
  const w = width / 2, d = doorWidth / 2;
  const shape = new THREE.Shape(
    [[-w, 0], [-d, 0], [-d, doorHeight], [d, doorHeight], [d, 0], [w, 0], [w, height], [-w, height]].map(
      ([x, y]) => new THREE.Vector2(x, y),
    ),
  );
  return depth
    ? new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false })
    : new THREE.ShapeGeometry(shape);
}
