"use client";

import { memo, useMemo } from "react";
import { DoubleSide } from "three";
import type { ThreeEvent } from "@react-three/fiber";
import {
  DOOR_WIDTH, ROOM_DISTANCE, ROTUNDA_RADIUS, type Plan, type Pose, type Room,
} from "@/lib/gallery/plan";
import { ROOM_SIZE, SECTION_LENGTH } from "@/lib/gallery/layout";
import {
  dome, DOOR_HEIGHT, floorProfile, leftWallProfile, mouthArch, rightWallProfile, ROOM_HEIGHT, rotundaWall, sweep,
  vaultProfile, wallWithDoorway,
} from "./geometry";
import { Label } from "./label";

const NUMERALS = { 1: "I", 2: "II", 3: "III" } as const;
const FACADE_DEPTH = 0.5;
const flat = [-Math.PI / 2, 0, 0] as const;

const Floor = () => <meshLambertMaterial color="#b9b4aa" side={DoubleSide} />;
const Plaster = () => <meshLambertMaterial color="#e6e2da" side={DoubleSide} />;
const Trim = () => <meshLambertMaterial color="#8d877c" side={DoubleSide} />;

/** Inside, -z is ahead and +x is to the right. */
const at = (pose: Pose) => ({ position: [pose.x, 0, pose.z] as const, rotation: [0, -pose.heading, 0] as const });

function Corridor({ length }: { length: number }) {
  const parts = useMemo(() => ({
    floor: sweep(floorProfile, 0, length),
    left: sweep(leftWallProfile, 0, length),
    right: sweep(rightWallProfile, 0, length),
    vault: sweep(vaultProfile(), 0, length),
    ribs: Array.from({ length: Math.round(length / SECTION_LENGTH) - 1 }, (_, i) =>
      sweep(vaultProfile(0.07), (i + 1) * SECTION_LENGTH - 0.15, (i + 1) * SECTION_LENGTH + 0.15)),
    front: wallWithDoorway(60, 24, 3, 3.6, FACADE_DEPTH),
  }), [length]);
  return (
    <>
      <mesh geometry={parts.floor} userData={{ floor: true }}><Floor /></mesh>
      <mesh geometry={parts.left}><Plaster /></mesh>
      <mesh geometry={parts.right}><Plaster /></mesh>
      <mesh geometry={parts.vault}><Plaster /></mesh>
      {parts.ribs.map((rib, i) => <mesh key={i} geometry={rib}><Trim /></mesh>)}
      <mesh geometry={parts.front}><Plaster /></mesh>
      <mesh rotation={flat} position={[0, -0.01, 15]} userData={{ floor: true }}>
        <planeGeometry args={[60, 30]} />
        <Floor />
      </mesh>
    </>
  );
}

function Rotunda({ pose }: { pose: Pose }) {
  const parts = useMemo(() => ({ wall: rotundaWall(), dome: dome(), arch: mouthArch() }), []);
  return (
    <group {...at(pose)}>
      <mesh rotation={flat} position={[0, -0.005, 0]} userData={{ floor: true }}>
        <circleGeometry args={[ROTUNDA_RADIUS, 64]} />
        <Floor />
      </mesh>
      <mesh geometry={parts.wall}><Plaster /></mesh>
      <mesh geometry={parts.dome}><Plaster /></mesh>
      <mesh geometry={parts.arch}><Plaster /></mesh>
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.95, 1, 0.4, 48]} />
        <Trim />
      </mesh>
    </group>
  );
}

function RoomShell({ room }: { room: Room }) {
  const half = ROOM_SIZE / 2;
  const front = useMemo(() => wallWithDoorway(ROOM_SIZE, ROOM_HEIGHT, DOOR_WIDTH, DOOR_HEIGHT, 0), []);
  const name = `Room ${NUMERALS[room.id]}`;
  // The passage runs through the thickness between the rotunda's wall and the room.
  const rotundaWallAt = ROOM_DISTANCE - Math.sqrt(ROTUNDA_RADIUS ** 2 - (DOOR_WIDTH / 2) ** 2);
  const passage = rotundaWallAt - half;
  const middle = half + passage / 2;
  return (
    <group {...at(room.centre)}>
      <Label
        lines={[{ text: name, size: 92, serif: true }, ...(room.open ? [] : [{ text: "Opening soon", size: 44, muted: true }])]}
        width={1.5}
        height={0.52}
        centred
        position={[0, DOOR_HEIGHT + 0.5, ROOM_DISTANCE - ROTUNDA_RADIUS + 0.06]}
      />
      {room.open ? (
        <>
          <mesh rotation={flat} userData={{ floor: true }}>
            <planeGeometry args={[ROOM_SIZE, ROOM_SIZE]} />
            <Floor />
          </mesh>
          <mesh rotation={flat} position={[0, ROOM_HEIGHT, 0]}>
            <planeGeometry args={[ROOM_SIZE, ROOM_SIZE]} />
            <Plaster />
          </mesh>
          {[[0, -half, 0], [half, 0, -Math.PI / 2], [-half, 0, Math.PI / 2]].map(([x, z, turn]) => (
            <mesh key={turn} position={[x, ROOM_HEIGHT / 2, z]} rotation={[0, turn, 0]}>
              <planeGeometry args={[ROOM_SIZE, ROOM_HEIGHT]} />
              <Plaster />
            </mesh>
          ))}
          <mesh geometry={front} position={[0, 0, half]}><Plaster /></mesh>
          <mesh rotation={flat} position={[0, 0, middle]} userData={{ floor: true }}>
            <planeGeometry args={[DOOR_WIDTH, passage]} />
            <Floor />
          </mesh>
          <mesh rotation={flat} position={[0, DOOR_HEIGHT, middle]}>
            <planeGeometry args={[DOOR_WIDTH, passage]} />
            <Trim />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[(side * DOOR_WIDTH) / 2, DOOR_HEIGHT / 2, middle]} rotation={[0, Math.PI / 2, 0]}>
              <planeGeometry args={[passage, DOOR_HEIGHT]} />
              <Trim />
            </mesh>
          ))}
        </>
      ) : (
        <mesh position={[0, DOOR_HEIGHT / 2, rotundaWallAt - 0.04]}>
          <boxGeometry args={[DOOR_WIDTH, DOOR_HEIGHT, 0.08]} />
          <Trim />
        </mesh>
      )}
    </group>
  );
}

type BuildingProps = {
  plan: Plan;
  /** Called with the nearest surface under a tap, whether or not it is floor. */
  onSurface?: (event: ThreeEvent<MouseEvent>) => void;
};

/** The plain building. Image shapes change the plan as they load, but never the building. */
export const Building = memo(
  function Building({ plan, onSurface }: BuildingProps) {
    return (
      <group onClick={onSurface}>
        <hemisphereLight args={["#ffffff", "#e8e2d6", 2.9]} />
        <directionalLight position={[8, 20, 6]} intensity={0.7} />
        <Corridor length={plan.length} />
        <Rotunda pose={plan.rotunda} />
        {plan.rooms.map((room) => <RoomShell key={room.id} room={room} />)}
      </group>
    );
  },
  (a, b) =>
    a.onSurface === b.onSurface &&
    a.plan.sections === b.plan.sections &&
    a.plan.rooms.every((room, i) => room.open === b.plan.rooms[i].open),
);

