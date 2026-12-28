"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { EASEL_LEAN as LEAN } from "@/lib/gallery/plan";
import type { Materials } from "./materials";
import type { Space } from "./palette";
import { Shade } from "./shade";

const POST = 0.034;
const LEDGE = 0.036;

type At = [x: number, y: number, z: number];

/** A square post between two points. */
function post([ax, ay, az]: At, [bx, by, bz]: At, thick = POST) {
  const from = new THREE.Vector3(ax, ay, az), way = new THREE.Vector3(bx, by, bz).sub(from);
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize());
  return new THREE.BoxGeometry(thick, way.length(), thick * 0.7)
    .applyQuaternion(turn)
    .translate(...from.addScaledVector(way, 0.5).toArray());
}

const box = (width: number, height: number, depth: number, [x, y, z]: At) =>
  new THREE.BoxGeometry(width, height, depth).rotateX(-LEAN).translate(x, y, z);

/** Standing on the floor, with the middle of the picture's back at `centre` metres up. */
function easel(width: number, height: number, centre: number) {
  // Everything but the back leg lies along the picture's back, which leans.
  const back = (y: number, behind: number) => (centre - y) * Math.tan(LEAN) - behind;
  const foot = centre - (height / 2) * Math.cos(LEAN), head = centre + (height / 2) * Math.cos(LEAN);
  const top = head + 0.16;
  const spread = Math.max(0.34, width * 0.4);
  const behind = POST / 2 + 0.006;
  const across = foot * 0.5;
  const reach = (y: number) => spread + (0.05 - spread) * (y / top);
  return mergeGeometries([
    ...[-1, 1].map((side) => post([side * spread, 0, back(0, behind)], [side * 0.05, top, back(top, behind)])),
    post([0, 0, back(0, behind) - 0.95], [0, top - 0.05, back(top, behind + 0.03)]),
    post([-reach(across), across, back(across, behind)], [reach(across), across, back(across, behind)], POST * 0.8),
    post([0, across, back(across, behind + 0.01)], [0, top + 0.05, back(top + 0.05, behind + 0.01)]),
    // The ledge the picture rests on, its lip, and the block that holds the top.
    box(Math.max(0.5, width * 0.86), LEDGE, 0.1, [0, foot - LEDGE / 2, back(foot, 0) + 0.03]),
    box(Math.max(0.5, width * 0.86), LEDGE + 0.014, 0.012, [0, foot - LEDGE / 2 + 0.007, back(foot, 0) + 0.085]),
    box(0.09, 0.05, 0.09, [0, head + 0.025, back(head, 0) + 0.02]),
  ]);
}

/** Holds a framed picture `width` by `height` over all. */
export function Easel({ width, height, centre, space, materials }: { width: number; height: number; centre: number; space: Space; materials: Materials }) {
  const geometry = useMemo(() => easel(width, height, centre), [width, height, centre]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <group position={[0, -centre, 0]}>
      <mesh geometry={geometry} material={materials.finish("walnut", space)} />
      <Shade width={0.5} height={0.75} spread={0.4} strength={0.42} position={[0, 0.006, -0.2]} rotation={[-Math.PI / 2, 0, 0]} />
    </group>
  );
}
