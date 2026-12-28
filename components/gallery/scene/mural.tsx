"use client";

import { useEffect, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { AFRICA } from "@/lib/gallery/africa";
import { useGallery } from "@/lib/gallery/store";
import { Sketch } from "../sketch";
import { siteFont } from "./label";

const HEIGHT = 3.15;
/** On the front of the building, left of the entrance. */
export const MURAL = { x: -4.95, y: 3.14, z: 0.956, width: (HEIGHT * AFRICA.width) / AFRICA.height, height: HEIGHT };

/** Where the name is written, as shares of the drawing's width and height. The loading screen's matches. */
export const NAME = { left: 0.395, top: 0.23, size: 0.116 };
const SHADED = 0.4;
const INK = 2.8;
const FADE_SECONDS = 0.35;

async function draw() {
  const fonts = [400, 0].map((_, i) => `${i ? "italic " : ""}400 100px ${siteFont(true)}`);
  await Promise.allSettled(fonts.map((font) => document.fonts.load(font)));
  const canvas = document.createElement("canvas");
  canvas.height = 1024;
  canvas.width = Math.round((canvas.height * AFRICA.width) / AFRICA.height);
  const context = canvas.getContext("2d")!;
  // Drawn small and enlarged, which thickens the lines enough to read from across the forecourt.
  context.scale(INK, INK);
  const width = canvas.width / INK, height = canvas.height / INK;
  new Sketch(context, height / AFRICA.height).draw({ outline: 1, shading: SHADED, lesotho: 1 });
  const size = width * NAME.size;
  context.textBaseline = "middle";
  context.letterSpacing = `${-0.025 * size}px`;
  const parts = [["Pauls", fonts[0], "#191916"], ["sketches", fonts[1], "#7d5a2c"]] as const;
  const widths = parts.map(([text, font]) => {
    context.font = font.replace("100px", `${size}px`);
    return context.measureText(text).width;
  });
  let x = width * NAME.left - (widths[0] + widths[1]) / 2;
  parts.forEach(([text, font, ink], i) => {
    context.font = font.replace("100px", `${size}px`);
    context.fillStyle = ink;
    context.fillText(text, x, height * NAME.top + size / 2);
    x += widths[i];
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Africa and the gallery's name, drawn in charcoal straight onto the plaster beside the entrance. */
export function Mural() {
  const invalidate = useThree((state) => state.invalidate);
  const [texture, setTexture] = useState<THREE.Texture | null>(null);
  const shown = useGallery((state) => state.muralUp && Boolean(state.landmarks?.mural));
  const material = useRef<THREE.MeshBasicMaterial>(null);
  useEffect(() => {
    let current = true;
    let drawn: THREE.Texture | undefined;
    draw().then((result) => {
      drawn = result;
      if (current) setTexture(result);
      else result.dispose();
    });
    return () => {
      current = false;
      drawn?.dispose();
    };
  }, []);
  useEffect(() => invalidate(), [shown, texture, invalidate]);
  useFrame((_, delta) => {
    const now = material.current;
    if (!now) return;
    const aim = shown ? 1 : 0;
    if (now.opacity === aim) return;
    const step = Math.min(delta, 0.05) / FADE_SECONDS;
    now.opacity = aim ? Math.min(1, now.opacity + step) : Math.max(0, now.opacity - step);
    invalidate();
  });
  return texture && (
    <mesh position={[MURAL.x, MURAL.y, MURAL.z]} raycast={() => null}>
      <planeGeometry args={[MURAL.width, MURAL.height]} />
      <meshBasicMaterial ref={material} map={texture} transparent opacity={0} toneMapped={false} depthWrite={false} />
    </mesh>
  );
}
