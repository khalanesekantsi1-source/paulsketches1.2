"use client";

import { memo, useEffect, useMemo, useState } from "react";
import { useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { asset } from "@/lib/gallery/asset";
import type { Furniture, FurnitureKind } from "@/lib/gallery/furniture";
import { placeAt, type Plan } from "@/lib/gallery/plan";
import { useGallery } from "@/lib/gallery/store";
import type { Materials } from "./materials";
import type { Space } from "./palette";
import { releaseWhenSent } from "./pictures";
import { Shade } from "./shade";

const PLINTH_HEIGHT = 0.4;

/** `turn` faces each model the way its user would face. `foot` is the size of its shadow on the floor. */
const KINDS: Record<FurnitureKind, { turn: number; scale: number; foot: [number, number] }> = {
  bench: { turn: 0, scale: 1, foot: [1.7, 0.36] },
  armchair: { turn: Math.PI, scale: 1, foot: [0.66, 0.66] },
  horse: { turn: 0, scale: 6.4, foot: [0.9, 0.45] },
  "plant-tall": { turn: 0, scale: 1.35, foot: [0.4, 0.4] },
  "plant-low": { turn: 0.6, scale: 1.25, foot: [0.4, 0.4] },
};

/** Furniture arrives after the building. A piece that fails to load is left out. */
function useModels(kinds: string) {
  const invalidate = useThree((state) => state.invalidate);
  const [models, setModels] = useState<Partial<Record<FurnitureKind, THREE.Group>>>({});
  useEffect(() => {
    let current = true;
    const loader = new GLTFLoader();
    const all = (kinds.split(",") as FurnitureKind[]).map((kind) =>
      loader.loadAsync(asset(`${kind}.glb`)).then(({ scene }) => {
        if (!current) return;
        releaseWhenSent(scene);
        setModels((others) => ({ ...others, [kind]: scene }));
        invalidate();
      }, () => {}));
    Promise.all(all).then(() => current && useGallery.getState().setArrived("furniture"));
    return () => {
      current = false;
    };
  }, [kinds, invalidate]);
  return models;
}

type PieceProps = { piece: Furniture; model: THREE.Group; space: Space; materials: Materials };

function Piece({ piece, model, space, materials }: PieceProps) {
  const { turn, scale, foot } = KINDS[piece.kind];
  const copy = useMemo(() => {
    const made = model.clone();
    made.traverse((object) => {
      if (object instanceof THREE.Mesh) object.material = materials.furniture(object.material as THREE.MeshStandardMaterial, space);
      object.userData = { floor: true };
    });
    return made;
  }, [model, materials, space]);
  const y = piece.kind === "horse" ? PLINTH_HEIGHT : 0;
  return (
    <group position={[piece.x, y, piece.z]} rotation={[0, -piece.heading, 0]}>
      <primitive object={copy} rotation={[0, turn, 0]} scale={scale} />
      <Shade width={foot[0]} height={foot[1]} spread={0.28} strength={0.5} position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]} />
    </group>
  );
}

type FurnishingsProps = { plan: Plan; materials: Materials; onSurface?: (event: ThreeEvent<MouseEvent>) => void };

export const Furnishings = memo(
  function Furnishings({ plan, materials, onSurface }: FurnishingsProps) {
    const models = useModels([...new Set(plan.furniture.map((piece) => piece.kind))].sort().join());
    return (
      <group onClick={onSurface}>
        {plan.furniture.map((piece, i) => {
          const model = models[piece.kind];
          const place = placeAt(plan, piece);
          return model && (
            <Piece
              key={i}
              piece={piece}
              model={model}
              space={piece.kind === "horse" || place === "rotunda" ? "rotunda" : place || "corridor"}
              materials={materials}
            />
          );
        })}
      </group>
    );
  },
  // Furniture stands where it is as long as the building stays the same.
  (a, b) =>
    a.materials === b.materials &&
    a.onSurface === b.onSurface &&
    a.plan.furniture.length === b.plan.furniture.length &&
    a.plan.furniture.every((piece, i) => piece.x === b.plan.furniture[i].x && piece.z === b.plan.furniture[i].z),
);
