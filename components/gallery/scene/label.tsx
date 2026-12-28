"use client";

import { useEffect, useState } from "react";
import * as THREE from "three";
import type { ThreeElements } from "@react-three/fiber";

export type LabelLine = {
  text: string;
  size: number;
  serif?: boolean;
  muted?: boolean;
  /** A small coloured dot after the text. */
  dot?: string;
};

const INK = "#1f1d19";
const MUTED = "#625c51";
const PAPER = "#f7f3ea";

/** The site's own fonts, which next/font exposes under generated names. */
export function siteFont(serif: boolean | undefined) {
  const name = getComputedStyle(document.documentElement).getPropertyValue(serif ? "--font-playfair" : "--font-dm-sans");
  return name.trim() || (serif ? "Georgia, serif" : "sans-serif");
}

function shorten(context: CanvasRenderingContext2D, text: string, width: number) {
  if (context.measureText(text).width <= width) return text;
  let short = text;
  while (short.length > 1 && context.measureText(short + "…").width > width) short = short.slice(0, -1);
  return short.trimEnd() + "…";
}

async function draw(lines: LabelLine[], width: number, height: number, centred: boolean, card: boolean) {
  const fonts = lines.map((line) => `500 ${line.size}px ${siteFont(line.serif)}`);
  await Promise.allSettled(fonts.map((font) => document.fonts.load(font)));
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = Math.round((512 * height) / width);
  const context = canvas.getContext("2d");
  if (!context) return null;
  if (card) {
    context.fillStyle = PAPER;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.textBaseline = "middle";
  context.textAlign = centred ? "center" : "left";
  const total = lines.reduce((sum, line) => sum + line.size * 1.3, 0);
  let y = (canvas.height - total) / 2;
  lines.forEach((line, i) => {
    context.font = fonts[i];
    context.fillStyle = line.muted ? MUTED : INK;
    const words = shorten(context, line.text, canvas.width - 56 - (line.dot ? line.size : 0));
    context.fillText(words, centred ? canvas.width / 2 : 28, y + line.size * 0.65);
    if (line.dot) {
      context.fillStyle = line.dot;
      context.beginPath();
      context.arc(28 + context.measureText(words).width + line.size * 0.55, y + line.size * 0.65, line.size * 0.24, 0, Math.PI * 2);
      context.fill();
    }
    y += line.size * 1.3;
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

type LabelProps = Omit<ThreeElements["mesh"], "args"> & {
  lines: LabelLine[];
  width: number;
  height: number;
  centred?: boolean;
  /** False prints straight onto the wall behind. */
  card?: boolean;
};

/** A printed card, or lettering on a wall. Line sizes are out of a width of 512. */
export function Label({ lines, width, height, centred = false, card = true, ...mesh }: LabelProps) {
  const [texture, setTexture] = useState<THREE.Texture | null>(null);
  const content = JSON.stringify(lines);
  useEffect(() => {
    let current = true;
    let drawn: THREE.Texture | null = null;
    draw(JSON.parse(content), width, height, centred, card).then((result) => {
      drawn = result;
      if (current) setTexture(result);
      else result?.dispose();
    });
    return () => {
      current = false;
      drawn?.dispose();
    };
  }, [content, width, height, centred, card]);

  return (
    <mesh {...mesh}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial
        key={texture ? "drawn" : "blank"}
        map={texture}
        color={texture ? "#ffffff" : PAPER}
        toneMapped={false}
        transparent={!card}
        opacity={card || texture ? 1 : 0}
      />
    </mesh>
  );
}
