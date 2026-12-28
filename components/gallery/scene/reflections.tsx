"use client";

import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { SECTION_LENGTH } from "@/lib/gallery/layout";
import { alongCorridor, type Plan, type Pose } from "@/lib/gallery/plan";
import type { Materials } from "./materials";
import type { Space } from "./palette";

/** Only the building itself is reflected. */
const REFLECTED_LAYER = 1;
export const reflected = new THREE.Layers();
reflected.enable(REFLECTED_LAYER);

const HEIGHT = 1.6;

/** Looks around each space once from its middle. That picture is what its floor and furniture reflect. */
export function Reflections({ plan, materials }: { plan: Plan; materials: Materials }) {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const invalidate = useThree((state) => state.invalidate);
  const { sections, rotunda, rooms } = plan;
  const open = rooms.filter((room) => room.open).map((room) => room.id).join();

  useEffect(() => {
    const view = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false });
    const camera = new THREE.CubeCamera(0.1, 100, view);
    camera.layers.set(REFLECTED_LAYER);
    const filter = new THREE.PMREMGenerator(gl);
    const kept: THREE.WebGLRenderTarget[] = [];

    const middle = alongCorridor((Math.floor(sections / 2) + 0.5) * SECTION_LENGTH);
    const places: [Space, Pose][] = [
      ["corridor", middle],
      // Beside the plinth rather than inside it.
      ["rotunda", { ...rotunda, x: rotunda.x + 2, z: rotunda.z }],
      ...rooms.filter((room) => open.includes(String(room.id))).map((room): [Space, Pose] => [room.id, room.centre]),
    ];
    for (const [space, { x, z, heading }] of places) {
      camera.position.set(x, HEIGHT, z);
      camera.update(gl, scene);
      const filtered = filter.fromCubemap(view.texture);
      kept.push(filtered);
      materials.reflect(space, filtered.texture, heading);
    }
    filter.dispose();
    view.dispose();
    invalidate();
    return () => kept.forEach((target) => target.dispose());
    // The shapes of artworks change the plan as they load, but never the building.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, scene, invalidate, materials, sections, open]);

  return null;
}
