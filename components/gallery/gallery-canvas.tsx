"use client";

import { Canvas, type ThreeEvent } from "@react-three/fiber";
import type { Plan } from "@/lib/gallery/plan";
import { useGallery } from "@/lib/gallery/store";
import { Artworks, TAP_PIXELS } from "./scene/artworks";
import { Building } from "./scene/building";
import { ContextGuard } from "./scene/context-guard";
import { Visitor } from "./scene/visitor";

function walkToFloor(event: ThreeEvent<MouseEvent>) {
  event.stopPropagation();
  if (event.delta >= TAP_PIXELS || !event.object.userData.floor) return;
  const { ask, setHasMoved } = useGallery.getState();
  ask({ walkTo: { x: event.point.x, z: event.point.z } });
  setHasMoved();
}

const viewPiece = (slug: string) => useGallery.getState().send({ type: "PICK", slug });

export default function GalleryCanvas({ plan, active }: { plan: Plan; active: boolean }) {
  return (
    <Canvas
      flat
      frameloop="demand"
      dpr={[1, 2]}
      gl={{ powerPreference: "high-performance" }}
      camera={{ near: 0.1, far: 150, fov: 60 }}
      // Canvas takes pointer events unless told otherwise, even inside something that doesn't.
      style={{ pointerEvents: active ? "auto" : "none" }}
    >
      <color attach="background" args={["#f3f0e9"]} />
      <Building plan={plan} onSurface={walkToFloor} />
      <Artworks plan={plan} onPick={viewPiece} />
      <Visitor plan={plan} />
      <ContextGuard />
    </Canvas>
  );
}
