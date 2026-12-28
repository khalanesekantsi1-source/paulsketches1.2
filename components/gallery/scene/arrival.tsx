"use client";

import { useEffect, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { Scene } from "three";
import type { Plan } from "@/lib/gallery/plan";
import { useGallery } from "@/lib/gallery/store";
import type { Materials } from "./materials";
import { prepare, reflect } from "./reflections";

const FRAMES = 3;

type ArrivalProps = { plan: Plan; materials: Materials; prepared: boolean; onPrepared: () => void };

/**
 * Waits for everything to arrive and gets it ready a little at a time, so the loading screen keeps moving. Nothing is
 * drawn until then. Says the gallery is ready once it has been drawn, so nothing is seen to pop in.
 */
export function Arrival({ plan, materials, prepared, onPrepared }: ArrivalProps) {
  const { gl, camera, invalidate } = useThree();
  const scene = useThree((state) => state.scene) as Scene;
  const { furniture, people, art } = useGallery((state) => state.parts);
  const arrived = furniture && people && art;
  const left = useRef(FRAMES);
  const latest = useRef(plan);
  useEffect(() => {
    latest.current = plan;
  }, [plan]);
  // The shapes of artworks change the plan as they load, but never the building.
  const building = `${plan.sections} ${plan.rooms.filter((room) => room.open).map((room) => room.id).join()}`;

  // The building comes first, so it is made ready while the rest is on its way.
  const [reflectedBuilding, setReflectedBuilding] = useState("");
  useEffect(() => {
    let stopped = false;
    const isStopped = () => stopped;
    (async () => {
      await prepare(gl, scene, camera, isStopped);
      if (!stopped) await reflect(gl, scene, latest.current, materials, isStopped);
      if (stopped) return;
      setReflectedBuilding(building);
      invalidate();
    })();
    return () => {
      stopped = true;
    };
  }, [building, gl, scene, camera, materials, invalidate]);

  useEffect(() => {
    if (!arrived || !reflectedBuilding) return;
    let stopped = false;
    prepare(gl, scene, camera, () => stopped).then(() => !stopped && onPrepared());
    return () => {
      stopped = true;
    };
  }, [arrived, reflectedBuilding, gl, scene, camera, onPrepared]);

  useFrame(() => {
    if (!prepared || left.current <= 0) return;
    left.current--;
    if (left.current === 0) useGallery.getState().setReady(true);
    else invalidate();
  });
  useEffect(() => {
    if (prepared) invalidate();
  }, [prepared, invalidate]);
  return null;
}
