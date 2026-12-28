"use client";

import { useEffect, useRef } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import { DoubleSide } from "three";
import { DOUBLE_TAP_MS } from "@/lib/gallery/motion";
import type { Doorway, Plan, Point } from "@/lib/gallery/plan";
import { useGallery } from "@/lib/gallery/store";
import { TAP_PIXELS } from "./artworks";

type DoorwaysProps = { plan: Plan; onFloor: (point: Point) => void; onPick: (slug: string) => void };

/** Two quick taps on an opening go through it. One tap still does what it would without the opening there. */
export function Doorways({ plan, onFloor, onPick }: DoorwaysProps) {
  const waiting = useRef<{ id: Doorway["id"]; timer: ReturnType<typeof setTimeout> } | null>(null);
  useEffect(() => () => clearTimeout(waiting.current?.timer), []);

  const tap = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta >= TAP_PIXELS) return;
    // Seen through one another, the farthest opening before anything solid is the one meant.
    const solid = event.intersections.findIndex(({ eventObject }) => !eventObject.userData.doorway);
    const openings = event.intersections.slice(0, solid < 0 ? undefined : solid);
    const meant = openings[openings.length - 1].eventObject.userData.doorway as Doorway;
    const behind = event.intersections[solid];

    const first = waiting.current;
    if (first) clearTimeout(first.timer);
    waiting.current = null;
    if (first?.id === meant.id) {
      useGallery.getState().ask({ through: meant });
      useGallery.getState().learn("through");
      return;
    }
    waiting.current = {
      id: meant.id,
      timer: setTimeout(() => {
        waiting.current = null;
        const slug = behind?.eventObject.userData.slug as string | undefined;
        if (slug) onPick(slug);
        else if (behind?.object.userData.floor) onFloor(behind.point);
      }, DOUBLE_TAP_MS),
    };
  };

  return plan.doorways.map((doorway) => (
    <mesh
      key={doorway.id}
      visible={false}
      position={[doorway.x, doorway.height / 2, doorway.z]}
      rotation={[0, -doorway.heading, 0]}
      userData={{ doorway }}
      onClick={tap}
    >
      <planeGeometry args={[doorway.width, doorway.height]} />
      <meshBasicMaterial side={DoubleSide} />
    </mesh>
  ));
}
