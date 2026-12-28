"use client";

import { Suspense, use, useEffect, useMemo, useState } from "react";
import { Canvas, type ThreeEvent } from "@react-three/fiber";
import { NeutralToneMapping } from "three";
import type { Plan } from "@/lib/gallery/plan";
import { useGallery } from "@/lib/gallery/store";
import { Artworks, TAP_PIXELS } from "./scene/artworks";
import { Building } from "./scene/building";
import { ContextGuard } from "./scene/context-guard";
import { Furnishings } from "./scene/furnishings";
import { loadBuilding, Materials } from "./scene/materials";
import { Reflections } from "./scene/reflections";
import { Resolution } from "./scene/resolution";
import { Visitor } from "./scene/visitor";

function walkToFloor(event: ThreeEvent<MouseEvent>) {
  event.stopPropagation();
  if (event.delta >= TAP_PIXELS || !event.object.userData.floor) return;
  const { ask, setHasMoved } = useGallery.getState();
  ask({ walkTo: { x: event.point.x, z: event.point.z } });
  setHasMoved();
}

const viewPiece = (slug: string) => useGallery.getState().send({ type: "PICK", slug });

type SceneProps = { plan: Plan; building: ReturnType<typeof loadBuilding> };

/** Appears all at once, when the building has loaded. */
function Scene({ plan, building }: SceneProps) {
  const assets = use(building);
  const materials = useMemo(() => new Materials(assets), [assets]);
  useEffect(() => () => materials.dispose(), [materials]);
  return (
    <>
      <Building plan={plan} models={assets.models} materials={materials} onSurface={walkToFloor} />
      <Reflections plan={plan} materials={materials} />
      <Furnishings plan={plan} materials={materials} onSurface={walkToFloor} />
      <Artworks plan={plan} materials={materials} onPick={viewPiece} />
      <Visitor plan={plan} />
      <Resolution />
    </>
  );
}

export default function GalleryCanvas({ plan, active }: { plan: Plan; active: boolean }) {
  const [building] = useState(loadBuilding);
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 2]}
      gl={{ powerPreference: "high-performance", toneMapping: NeutralToneMapping }}
      camera={{ near: 0.1, far: 150, fov: 60 }}
      // Canvas takes pointer events unless told otherwise, even inside something that doesn't.
      style={{ pointerEvents: active ? "auto" : "none" }}
    >
      <color attach="background" args={["#f3f0e9"]} />
      <Suspense fallback={null}>
        <Scene plan={plan} building={building} />
      </Suspense>
      <ContextGuard />
    </Canvas>
  );
}
