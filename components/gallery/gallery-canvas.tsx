"use client";

import { Suspense, use, useCallback, useEffect, useMemo, useState } from "react";
import { Canvas, useThree, type ThreeEvent } from "@react-three/fiber";
import { DefaultLoadingManager, NeutralToneMapping } from "three";
import type { Plan, Point } from "@/lib/gallery/plan";
import { useGallery } from "@/lib/gallery/store";
import { Arrival } from "./scene/arrival";
import { Artworks, TAP_PIXELS } from "./scene/artworks";
import { Building } from "./scene/building";
import { ContextGuard } from "./scene/context-guard";
import { EntranceDoors } from "./scene/doors";
import { Doorways } from "./scene/doorways";
import { Landmarks } from "./scene/landmarks";
import { Mural } from "./scene/mural";
import { Furnishings } from "./scene/furnishings";
import { loadBuilding, Materials } from "./scene/materials";
import { People } from "./scene/people";
import { Resolution } from "./scene/resolution";
import { Visitor } from "./scene/visitor";

function walkToFloor(event: ThreeEvent<MouseEvent>) {
  event.stopPropagation();
  if (event.delta >= TAP_PIXELS || !event.object.userData.floor) return;
  walkTo(event.point);
}

function walkTo({ x, z }: Point) {
  const { ask, learn } = useGallery.getState();
  ask({ walkTo: { x, z } });
  learn("walk");
}

const viewPiece = (slug: string) => useGallery.getState().send({ type: "PICK", slug });

type SceneProps = { plan: Plan; building: ReturnType<typeof loadBuilding>; prepared: boolean; onPrepared: () => void };

/** Appears all at once, when the building has loaded. */
function Scene({ plan, building, prepared, onPrepared }: SceneProps) {
  const assets = use(building);
  const gl = useThree((state) => state.gl);
  const materials = useMemo(() => new Materials(assets, gl), [assets, gl]);
  useEffect(() => () => materials.dispose(), [materials]);
  return (
    <>
      <Building plan={plan} models={assets.models} materials={materials} onSurface={walkToFloor} />
      <Furnishings plan={plan} materials={materials} onSurface={walkToFloor} />
      <Artworks plan={plan} materials={materials} onPick={viewPiece} />
      <EntranceDoors materials={materials} />
      <Doorways plan={plan} onFloor={walkTo} onPick={viewPiece} />
      <People plan={plan} materials={materials} />
      <Mural />
      <Visitor plan={plan} />
      <Landmarks />
      <Arrival plan={plan} materials={materials} prepared={prepared} onPrepared={onPrepared} />
      <Resolution />
    </>
  );
}

export default function GalleryCanvas({ plan, active }: { plan: Plan; active: boolean }) {
  const [building] = useState(() => {
    DefaultLoadingManager.onProgress = (_, loaded, total) => useGallery.getState().setProgress(loaded / total);
    return loadBuilding();
  });
  const [prepared, setPrepared] = useState(false);
  const onPrepared = useCallback(() => setPrepared(true), []);
  return (
    <Canvas
      // Drawing something new for the first time freezes the page, so it is all made ready first.
      frameloop={prepared ? "demand" : "never"}
      dpr={[1, 2]}
      gl={{ powerPreference: "high-performance", toneMapping: NeutralToneMapping }}
      camera={{ near: 0.1, far: 150, fov: 60 }}
      // Canvas takes pointer events unless told otherwise, even inside something that doesn't.
      style={{ pointerEvents: active ? "auto" : "none" }}
    >
      <color attach="background" args={["#f3f0e9"]} />
      <Suspense fallback={null}>
        <Scene plan={plan} building={building} prepared={prepared} onPrepared={onPrepared} />
      </Suspense>
      <ContextGuard />
    </Canvas>
  );
}
