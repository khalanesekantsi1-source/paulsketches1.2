"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector3, type Camera } from "three";
import { ENTRANCE_HEIGHT, ENTRANCE_WIDTH } from "@/lib/gallery/plan";
import type { Quad } from "@/lib/gallery/quad";
import { useGallery } from "@/lib/gallery/store";
import { MURAL } from "./mural";

/** The drawing is left out where it would touch the header, the side or the words below it. */
const CLEAR = { top: 60, side: 12, foot: 285 };

/** An upright rectangle facing the visitor, as it appears on the screen. */
function seen(camera: Camera, size: { width: number; height: number }, x: number, y: number, z: number, width: number, height: number): Quad {
  const at = (px: number, py: number) => {
    const v = new Vector3(px, py, z).project(camera);
    return { x: ((v.x + 1) / 2) * size.width, y: ((1 - v.y) / 2) * size.height };
  };
  const left = x - width / 2, right = x + width / 2, top = y + height / 2, foot = y - height / 2;
  return [at(left, top), at(right, top), at(right, foot), at(left, foot)];
}

/** Tells the landing page where the entrance and the wall drawing are, so it can point at them. */
export function Landmarks() {
  const size = useThree((state) => state.size);
  const from = useRef<typeof size | null>(null);
  useEffect(() => () => useGallery.getState().setLandmarks(null), []);
  useFrame(({ camera }) => {
    const { stage, setLandmarks } = useGallery.getState();
    if (stage !== "landing" || from.current === size) return;
    from.current = size;
    camera.updateMatrixWorld();
    const door = seen(camera, size, 0, ENTRANCE_HEIGHT / 2, 0, ENTRANCE_WIDTH, ENTRANCE_HEIGHT);
    const mural = seen(camera, size, MURAL.x, MURAL.y, MURAL.z, MURAL.width, MURAL.height);
    const fits = mural.every(({ x, y }) => x > CLEAR.side && y > CLEAR.top && y < size.height - CLEAR.foot);
    setLandmarks({ door, mural: fits ? mural : null });
  });
  return null;
}
