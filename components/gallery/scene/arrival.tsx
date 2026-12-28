"use client";

import { useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import { useGallery } from "@/lib/gallery/store";

const FRAMES = 3;

/** Says when everything has arrived, been prepared for drawing and been drawn, so nothing is seen to pop in. */
export function Arrival() {
  const { gl, scene, camera, invalidate } = useThree();
  const { furniture, people, art } = useGallery((state) => state.parts);
  const arrived = furniture && people && art;
  const left = useRef(Infinity);

  useEffect(() => {
    if (!arrived) return;
    let current = true;
    const draw = () => {
      if (!current) return;
      left.current = FRAMES;
      invalidate();
    };
    gl.compileAsync(scene, camera).then(draw, draw);
    return () => {
      current = false;
    };
  }, [arrived, gl, scene, camera, invalidate]);

  useFrame(() => {
    if (left.current === Infinity || left.current <= 0) return;
    left.current--;
    if (left.current === 0) useGallery.getState().setReady(true);
    else invalidate();
  });
  return null;
}
