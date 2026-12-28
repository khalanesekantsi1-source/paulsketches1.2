"use client";

import { memo } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import type { BufferGeometry } from "three";
import { alongCorridor, DOOR_WIDTH, ROOM_DISTANCE, ROTUNDA_RADIUS, type Plan, type Pose, type Room } from "@/lib/gallery/plan";
import { SECTION_LENGTH } from "@/lib/gallery/layout";
import { placeName } from "@/lib/gallery/names";
import { Label } from "./label";
import type { Materials } from "./materials";
import type { ModuleName, Space, Surface } from "./palette";
import { reflected } from "./reflections";

const DOOR_HEIGHT = 3;
const FLOORS: Surface[] = ["oak", "parquet", "stone"];

/** Inside, -z is ahead and +x is to the right. */
const at = (pose: Pose) => ({ position: [pose.x, 0, pose.z] as const, rotation: [0, -pose.heading, 0] as const });

type Models = Record<ModuleName, Partial<Record<Surface, BufferGeometry>>>;
type ModuleProps = { name: ModuleName; space: Space; pose: Pose; models: Models; materials: Materials };

function Module({ name, space, pose, models, materials }: ModuleProps) {
  return (
    <group {...at(pose)}>
      {(Object.entries(models[name]) as [Surface, BufferGeometry][]).map(([surface, geometry]) => (
        <mesh
          key={surface}
          geometry={geometry}
          material={materials.surface(name, surface, space)}
          layers={reflected}
          userData={{ floor: FLOORS.includes(surface) }}
        />
      ))}
    </group>
  );
}

const TO_DOORWAY = Math.sqrt(ROTUNDA_RADIUS ** 2 - (DOOR_WIDTH / 2) ** 2);

/** Lines a doorway that is shut, so nothing outside the building shows around its doors. */
const SURROUND: { size: [number, number, number]; position: [number, number, number] }[] = [
  ...[-1, 1].map((side) => ({
    size: [0.1, DOOR_HEIGHT + 0.1, 0.3] as [number, number, number],
    position: [side * (DOOR_WIDTH / 2 + 0.05), DOOR_HEIGHT / 2 + 0.05, -0.15] as [number, number, number],
  })),
  { size: [DOOR_WIDTH, 0.1, 0.3], position: [0, DOOR_HEIGHT + 0.05, -0.15] },
  { size: [DOOR_WIDTH, 0.1, 0.4], position: [0, -0.052, 0] },
];

/** What the rotunda shows of a room: its name, and shut doors when nothing hangs there yet. */
function RoomFront({ room, materials }: { room: Room; materials: Materials }) {
  const wall = ROOM_DISTANCE - ROTUNDA_RADIUS;
  return (
    <group {...at(room.centre)}>
      <Label
        lines={[
          { text: placeName(room.id), size: 92, serif: true },
          ...(room.open ? [] : [{ text: "Opening soon", size: 44, muted: true }]),
        ]}
        width={1.5}
        height={0.52}
        centred
        card={false}
        position={[0, DOOR_HEIGHT + 0.5, wall + 0.03]}
      />
      {!room.open &&
        SURROUND.map(({ size, position: [x, y, z] }) => (
          <mesh key={`${x} ${y}`} position={[x, y, ROOM_DISTANCE - TO_DOORWAY + z]} material={materials.finish("blackOak", "rotunda")}>
            <boxGeometry args={size} />
          </mesh>
        ))}
      {!room.open &&
        [-1, 1].map((side) => (
          <group key={side} position={[(side * DOOR_WIDTH) / 4, 0, ROOM_DISTANCE - TO_DOORWAY - 0.12]}>
            <mesh position={[0, DOOR_HEIGHT / 2, 0]} material={materials.finish("walnut", "rotunda")}>
              <boxGeometry args={[DOOR_WIDTH / 2 - 0.006, DOOR_HEIGHT - 0.01, 0.06]} />
            </mesh>
            <mesh position={[-side * (DOOR_WIDTH / 4 - 0.09), 1.1, 0.07]} material={materials.finish("bronze", "rotunda")}>
              <cylinderGeometry args={[0.012, 0.012, 0.5, 12]} />
            </mesh>
          </group>
        ))}
    </group>
  );
}

type BuildingProps = {
  plan: Plan;
  models: Models;
  materials: Materials;
  /** Called with the nearest surface under a tap, whether or not it is floor. */
  onSurface?: (event: ThreeEvent<MouseEvent>) => void;
};

/** Image shapes change the plan as they load, but never the building. */
export const Building = memo(
  function Building({ plan, models, materials, onSurface }: BuildingProps) {
    const parts = { models, materials };
    return (
      <group onClick={onSurface}>
        <Module name="entrance" space="corridor" pose={{ x: 0, z: 0, heading: 0 }} {...parts} />
        {Array.from({ length: plan.sections }, (_, i) => (
          <Module key={i} name="section" space="corridor" pose={alongCorridor(i * SECTION_LENGTH)} {...parts} />
        ))}
        <Module name="rotunda" space="rotunda" pose={plan.rotunda} {...parts} />
        {plan.rooms.filter((room) => room.open).map((room) => (
          <Module key={room.id} name="room" space={room.id} pose={room.centre} {...parts} />
        ))}
        {plan.rooms.map((room) => <RoomFront key={room.id} room={room} materials={materials} />)}
      </group>
    );
  },
  (a, b) =>
    a.onSurface === b.onSurface &&
    a.models === b.models &&
    a.materials === b.materials &&
    a.plan.sections === b.plan.sections &&
    a.plan.rooms.every((room, i) => room.open === b.plan.rooms[i].open),
);
