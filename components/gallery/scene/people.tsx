"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { asset } from "@/lib/gallery/asset";
import { companyIn, Stroller, type Company } from "@/lib/gallery/people";
import type { Plan, Point, Pose } from "@/lib/gallery/plan";
import { useGallery } from "@/lib/gallery/store";
import type { Materials } from "./materials";
import type { Space } from "./palette";
import { releaseWhenSent } from "./pictures";
import { Shade } from "./shade";

const NAMES = ["walker-1", "walker-2", "sitter-1", "sitter-2", "viewer-1", "viewer-2"] as const;
type Name = (typeof NAMES)[number];

/** Those looking at easels. All four can be in the same room, so nobody meets their double. */
const LOOKERS: Name[] = ["viewer-1", "walker-2", "viewer-2", "walker-1"];
/** Beyond this nobody can be seen moving, and beyond that nobody can be seen, in metres. */
const TOO_FAR_TO_MOVE = 15, OUT_OF_SIGHT = 27;

/** How fast each walks in their recording, in metres a second. */
const RECORDED: Partial<Record<Name, number>> = { "walker-1": 0.697, "walker-2": 0.926 };
/** The corridor's light is dim and warm on skin and cloth, so they are lifted and cooled to look natural. */
const LIFT = [1.4, 1.55, 1.85] as const;

/** From the middle of the bench back to where a sitter's hips are. */
const SEAT = { back: 0.02, height: 0 };

/** People fade as the visitor comes this close, rather than block the way. */
const GONE = 0.6, WHOLE = 1.25;
/** Anyone this close to the line between the visitor and the piece in view steps aside. */
const IN_THE_WAY = 0.75;

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** On the landing page people only move while the entrance is on screen. */
const watched = () => {
  const { stage, revealed } = useGallery.getState();
  return revealed && (stage !== "landing" || window.scrollY < window.innerHeight * 0.7);
};

function usePeople() {
  const [people, setPeople] = useState<Partial<Record<Name, GLTF>>>({});
  useEffect(() => {
    let current = true;
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    // Someone who fails to load simply isn't there today.
    Promise.all(NAMES.map((name) => loader.loadAsync(asset(`people/${name}.glb`)).then((file) => {
      releaseWhenSent(file.scene);
      return [name, file] as const;
    }, () => null)))
      .then((files) => {
        if (!current) return;
        setPeople(Object.fromEntries(files.filter((file) => file !== null)));
        // The next drawing has them in it.
        requestAnimationFrame(() => useGallery.getState().setArrived("people"));
      });
    return () => {
      current = false;
    };
  }, []);
  return people;
}

/** A phone, held in the right hand. */
function givePhone(body: THREE.Object3D, materials: Materials) {
  const hand = body.getObjectByName("Bip01_R_Hand");
  if (!hand || hand.getObjectByName("phone")) return;
  const phone = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.008, 0.068), materials.finish("black", "corridor"));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.06).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#b9c4cc" }));
  screen.position.y = 0.0045;
  phone.name = screen.name = "phone";
  phone.add(screen);
  // Bones are measured in centimetres.
  const { x } = hand.getWorldScale(new THREE.Vector3());
  phone.scale.setScalar(1 / x);
  phone.position.set(0.09, 0.033, 0).divideScalar(x);
  hand.add(phone);
}

type Actor = {
  group: THREE.Group;
  strolls: boolean;
  /** Brings the body up to date and says where it stands. */
  move: (dt: number) => void;
  materials: THREE.Material[];
  seen: number;
  stop: () => void;
};

type Performance = {
  pose?: Pose;
  /** How fast they walked when recorded. */
  recorded?: number;
  sitting?: boolean;
};

/** Sets a body moving. */
function perform(file: GLTF, body: THREE.Object3D, group: THREE.Group, stroller: Stroller | null, { recorded = 1, sitting, pose }: Performance): Actor {
  const mixer = new THREE.AnimationMixer(body);
  const play = (name: string) => {
    const clip = file.animations.find((animation) => animation.name === name);
    return clip && mixer.clipAction(clip).play();
  };
  const walk = stroller && play("walk"), stand = play(sitting ? "sit" : "look");
  if (walk) walk.timeScale = Stroller.speed / recorded;
  // Not everyone breathes in time.
  mixer.setTime(((pose?.x ?? 0) * 7.3 + 100) % 5);
  const materials = new Set<THREE.Material>();
  body.traverse((object) => {
    if (object instanceof THREE.Mesh && object.name !== "phone") materials.add(object.material as THREE.Material);
  });
  const move = (dt: number) => {
    if (stroller) {
      stroller.update(dt);
      const { x, z, heading } = stroller.pose;
      group.position.set(x, 0, z);
      group.rotation.y = -heading;
      walk?.setEffectiveWeight(stroller.pace);
      stand?.setEffectiveWeight(1 - stroller.pace);
    }
    mixer.update(dt);
  };
  move(0);
  return { group, strolls: !!stroller, materials: [...materials], seen: 1, move, stop: () => mixer.stopAllAction() };
}

type PersonProps = Performance & {
  /** Whose light falls on them. */
  space?: Space;
  file: GLTF;
  materials: Materials;
  /** Walks about among these people, instead of keeping to a pose. */
  strolls?: { company: Company; who: 0 | 1 };
  actors: React.RefObject<Set<Actor>>;
};

function Person({ file, materials, space = "corridor", pose, strolls, recorded, sitting, actors }: PersonProps) {
  const group = useRef<THREE.Group>(null);
  const { company, who = 0 } = strolls ?? {};
  const body = useMemo(() => {
    const scene = clone(file.scene);
    scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh) || object.name === "phone") return;
      const material = materials.furniture(object.material as THREE.MeshStandardMaterial, space);
      // Hair and lashes are cut out of their pictures rather than blended, so they never sort wrongly.
      if (material.name.endsWith("_opacity")) {
        material.transparent = false;
        material.depthWrite = true;
        material.alphaTest = 0.35;
        material.side = THREE.DoubleSide;
      }
      (material as THREE.MeshStandardMaterial).color.setRGB(...LIFT);
      object.material = material;
    });
    scene.updateMatrixWorld(true);
    if (sitting) givePhone(scene, materials);
    return scene;
  }, [file, materials, space, sitting]);

  useEffect(() => {
    const stroller = company ? new Stroller(company, who) : null;
    const actor = perform(file, body, group.current!, stroller, { recorded, sitting, pose });
    const all = actors.current;
    all.add(actor);
    return () => {
      all.delete(actor);
      actor.stop();
    };
  }, [file, body, company, who, recorded, sitting, pose, actors]);

  return (
    <group ref={group} position={[pose?.x ?? 0, 0, pose?.z ?? 0]} rotation={[0, -(pose?.heading ?? 0), 0]}>
      <group rotation={[0, Math.PI, 0]} position={sitting ? [0, SEAT.height, SEAT.back] : [0, 0, 0]}>
        <primitive object={body} />
      </group>
      <Shade
        width={sitting ? 0.4 : 0.3}
        height={sitting ? 0.6 : 0.24}
        spread={0.24}
        strength={0.5}
        position={[0, 0.007, sitting ? -0.35 : 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      />
    </group>
  );
}

function shareAlong(from: Point, to: Point, p: Point) {
  const dx = to.x - from.x, dz = to.z - from.z;
  const t = ((p.x - from.x) * dx + (p.z - from.z) * dz) / (dx * dx + dz * dz || 1);
  return { t, away: Math.hypot(from.x + dx * t - p.x, from.z + dz * t - p.z) };
}

/** Other visitors: two strolling, two on benches with their phones, two looking at a piece together, and some at the easels. */
export function People({ plan, materials }: { plan: Plan; materials: Materials }) {
  const people = usePeople();
  const invalidate = useThree((state) => state.invalidate);
  const actors = useRef(new Set<Actor>());
  // Image shapes change the plan as they load, but not where anyone stands.
  const latest = useRef(plan);
  useEffect(() => {
    latest.current = plan;
  }, [plan]);
  const layout = `${plan.sections} ${plan.hung.map((h) => h.work.id).join()}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const company = useMemo(() => companyIn(plan), [layout]);
  const strolls = useMemo(() => [{ company, who: 0 }, { company, who: 1 }] as const, [company]);

  useEffect(() => {
    const wake = () => watched() && invalidate();
    wake();
    window.addEventListener("scroll", wake, { passive: true });
    const stop = useGallery.subscribe(wake);
    return () => {
      window.removeEventListener("scroll", wake);
      stop();
    };
  }, [people, invalidate]);

  useFrame(({ camera }, delta) => {
    if (!actors.current.size) return;
    const dt = Math.min(delta, 0.05);
    const { stage, slug } = useGallery.getState();
    const piece = stage === "viewing" ? latest.current.hung.find((h) => h.work.slug === slug) : undefined;
    const still = reducedMotion();
    for (const actor of actors.current) {
      const { position } = actor.group;
      const near = Math.hypot(position.x - camera.position.x, position.z - camera.position.z);
      // Strollers keep going unseen, so they are never found where they were left.
      if (!still && (actor.strolls || near < TOO_FAR_TO_MOVE)) actor.move(dt);
      const between = piece && shareAlong(camera.position, piece.at, position);
      const blocks = between && between.t > 0 && between.t < 1 && between.away < IN_THE_WAY;
      const aim = blocks ? 0 : Math.min(1, Math.max(0, (near - GONE) / (WHOLE - GONE)));
      actor.seen += (aim - actor.seen) * (1 - Math.exp(-dt / 0.15));
      const seen = actor.seen > 0.985 ? 1 : actor.seen;
      actor.group.visible = seen > 0.02 && near < OUT_OF_SIGHT;
      for (const material of actor.materials) {
        const faded = seen < 1;
        if (material.transparent !== faded) {
          material.transparent = faded;
          material.needsUpdate = true;
        }
        material.opacity = seen;
      }
    }
    if (!still && watched()) invalidate();
  });

  const { seated, viewing, gathered } = company;
  const roomOf = new Map(plan.hung.map((h) => [h.work.slug, h.work.room]));
  const place = (name: Name, pose: Pose | undefined, more?: Partial<PersonProps>) => {
    const file = people[name];
    return file && (pose || more?.strolls) && (
      <Person key={name} file={file} materials={materials} pose={pose} actors={actors} {...more} />
    );
  };
  return (
    <>
      {place("sitter-1", seated[0], { sitting: true })}
      {place("sitter-2", seated[1], { sitting: true })}
      {place("viewer-1", viewing?.poses[0])}
      {place("viewer-2", viewing?.poses[1])}
      {place("walker-1", undefined, { strolls: strolls[0], recorded: RECORDED["walker-1"] })}
      {place("walker-2", undefined, { strolls: strolls[1], recorded: RECORDED["walker-2"] })}
      {gathered.flatMap(({ slug, people: lookers }) => lookers.map(({ who, pose }) => {
        const file = people[LOOKERS[who]];
        return file && (
          <Person key={`${slug} ${who}`} file={file} materials={materials} space={roomOf.get(slug) || "corridor"} pose={pose} actors={actors} />
        );
      }))}
    </>
  );
}
