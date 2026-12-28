"use client";

import { useMemo } from "react";
import * as THREE from "three";
import type { ThreeElements } from "@react-three/fiber";

const vertexShader = /* glsl */ `
varying vec2 vPoint;
uniform vec2 size;
void main() {
  vPoint = position.xy * size;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy * size, 0.0, 1.0);
}`;

const fragmentShader = /* glsl */ `
varying vec2 vPoint;
uniform vec2 size;
uniform float spread, strength, drop, glow;
float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453) - 0.5; }
void main() {
  vec2 edge = size * 0.5 - spread;
  vec2 past = abs(vPoint + vec2(0.0, drop)) - (edge - drop);
  float away = length(max(past, 0.0)) + min(max(past.x, past.y), 0.0);
  float shadow = strength * pow(1.0 - smoothstep(0.0, spread - 2.0 * drop, away), 2.0);
  float fade = length(vPoint / (size * 0.5));
  float light = glow * pow(max(0.0, 1.0 - fade * fade), 1.5);
  gl_FragColor = vec4(max(vec3(0.0), vec3(1.0, 0.92, 0.8) * light + grain(gl_FragCoord.xy) / 128.0 * step(0.001, light)), shadow);
}`;

const PLANE = new THREE.PlaneGeometry(1, 1);

type ShadeProps = Omit<ThreeElements["mesh"], "args"> & {
  /** The size of what casts the shadow. The shadow reaches `spread` farther on every side. */
  width: number;
  height: number;
  spread: number;
  strength: number;
  /** How far the shadow falls below what casts it. */
  drop?: number;
  /** A pool of light around the shadow. */
  glow?: number;
};

/** A soft shadow, painted on the surface behind or beneath something. */
export function Shade({ width, height, spread, strength, drop = 0, glow = 0, ...mesh }: ShadeProps) {
  const uniforms = useMemo(() => ({
    size: { value: new THREE.Vector2(width + spread * 2, height + spread * 2) },
    spread: { value: spread },
    strength: { value: strength },
    drop: { value: drop },
    glow: { value: glow },
  }), [width, height, spread, strength, drop, glow]);
  return (
    <mesh geometry={PLANE} frustumCulled={false} raycast={() => null} {...mesh}>
      <shaderMaterial
        key={`${width} ${height}`}
        uniforms={uniforms}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        transparent
        depthWrite={false}
        blending={THREE.CustomBlending}
        blendSrc={THREE.OneFactor}
        blendDst={THREE.OneMinusSrcAlphaFactor}
      />
    </mesh>
  );
}
