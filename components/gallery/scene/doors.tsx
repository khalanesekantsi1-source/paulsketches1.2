"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { ENTRANCE_HEIGHT, ENTRANCE_WIDTH } from "@/lib/gallery/plan";
import { useGallery } from "@/lib/gallery/store";
import type { Materials } from "./materials";

const LEAF = ENTRANCE_WIDTH / 2;
const THICK = 0.07;
const GAP = 0.002;
const EDGE = 0.17;
const OPEN_ANGLE = (93 * Math.PI) / 180;
const OPEN_SECONDS = 2.4;
/** Seen for a moment before they move. */
const PAUSE = 0.35;
/** Wide enough to walk through without touching them. */
const PASSABLE = 0.45;

const ease = (t: number) => t * t * t * (t * (6 * t - 15) + 10);

/** A box whose texture keeps its real size, whatever the shape of the box. */
function board(width: number, height: number, depth: number) {
  const box = new THREE.BoxGeometry(width, height, depth);
  const { position, normal, uv } = box.attributes;
  for (let i = 0; i < uv.count; i++) {
    const side = Math.abs(normal.getX(i)) > 0.5;
    const flat = Math.abs(normal.getY(i)) > 0.5;
    uv.setXY(i, side ? position.getZ(i) : position.getX(i), flat ? position.getZ(i) : position.getY(i));
  }
  return box;
}

/** The entrance doors: walnut, with a carved litema panel. They open into the corridor once the gallery is shown. */
export function EntranceDoors({ materials }: { materials: Materials }) {
  const invalidate = useThree((state) => state.invalidate);
  const leaves = useRef<(THREE.Group | null)[]>([]);
  const swing = useRef({ seconds: 0, done: false });
  const shapes = useMemo(() => {
    const height = ENTRANCE_HEIGHT - 0.02;
    return {
      leaf: board(LEAF - GAP * 2, height, THICK),
      panel: board(LEAF - EDGE * 2, height - EDGE * 3, THICK + 0.012),
      pull: new THREE.CylinderGeometry(0.016, 0.016, 1.1, 16),
      stay: new THREE.CylinderGeometry(0.01, 0.01, 0.07, 10),
    };
  }, []);
  useEffect(() => () => Object.values(shapes).forEach((shape) => shape.dispose()), [shapes]);

  useEffect(() => {
    // Shown before everything had arrived, or without movement: the doors are simply open.
    const { ready, revealed, resting } = useGallery.getState();
    if ((revealed && !ready && !resting) || matchMedia("(prefers-reduced-motion: reduce)").matches) swing.current.seconds = Infinity;
    invalidate();
    return useGallery.subscribe((state, before) => {
      if (state.revealed !== before.revealed || state.resting !== before.resting) invalidate();
    });
  }, [invalidate]);

  useFrame((_, delta) => {
    const now = swing.current;
    const { revealed, resting, setDoorsOpen } = useGallery.getState();
    if (now.done || ((!revealed || resting) && now.seconds !== Infinity)) return;
    now.seconds += Math.min(delta, 0.05);
    const open = ease(Math.min(1, Math.max(0, (now.seconds - PAUSE) / OPEN_SECONDS)));
    leaves.current.forEach((leaf, i) => leaf?.rotation.set(0, (i ? -1 : 1) * open * OPEN_ANGLE, 0));
    if (open > PASSABLE) setDoorsOpen(true);
    if (open >= 1) now.done = true;
    else invalidate();
  });

  return [-1, 1].map((side, i) => (
    <group key={side} position={[side * LEAF, ENTRANCE_HEIGHT / 2, 0.05]} ref={(leaf) => { leaves.current[i] = leaf; }}>
      <group position={[(-side * LEAF) / 2, 0, 0]}>
        <mesh geometry={shapes.leaf} material={materials.finish("walnut", "corridor")} />
        <mesh geometry={shapes.panel} material={materials.finish("carved", "corridor")} />
        {[-1, 1].map((face) => (
          <group key={face} position={[-side * (LEAF / 2 - 0.085), -0.45, face * (THICK / 2 + 0.06)]}>
            <mesh geometry={shapes.pull} material={materials.finish("bronze", "corridor")} />
            {[-0.42, 0.42].map((y) => (
              <mesh key={y} geometry={shapes.stay} position={[0, y, -face * 0.03]} rotation={[Math.PI / 2, 0, 0]} material={materials.finish("bronze", "corridor")} />
            ))}
          </group>
        ))}
      </group>
    </group>
  ));
}
