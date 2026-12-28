"use client";

import { memo, useEffect, useRef, useState } from "react";
import { useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import type { Hung, Plan } from "@/lib/gallery/plan";
import { useGallery } from "@/lib/gallery/store";
import { imageUrl } from "@/lib/gallery/works";
import { Label, type LabelLine } from "./label";

const FRAME = 0.04;
const DEPTH = 0.05;
const AT_ONCE = 6;
/** Large originals can time out the first time they are resized, so failures are tried again. */
const RETRY_AFTER = [2000, 6000];
/** Farther than this between press and release is a drag, not a tap. */
export const TAP_PIXELS = 6;

/** Loads each image once, nearest to the visitor first. Images that fail are left out. */
function useImages(hung: Hung[]) {
  const camera = useThree((state) => state.camera);
  const [textures, setTextures] = useState<Record<string, THREE.Texture>>({});
  const latest = useRef(hung);
  useEffect(() => {
    latest.current = hung;
  }, [hung]);

  useEffect(() => {
    const loader = new THREE.TextureLoader();
    const started = new Set<string>();
    const loaded: THREE.Texture[] = [];
    const waiting = new Set<ReturnType<typeof setTimeout>>();
    let stopped = false;

    const next = () => {
      // Seen through the entrance, the first few are plenty. The rest wait until someone goes in.
      if (stopped || (started.size >= AT_ONCE && useGallery.getState().stage === "landing")) return;
      const distance = (h: Hung) => Math.hypot(h.at.x - camera.position.x, h.at.z - camera.position.z);
      const nearest = latest.current
        .filter((h) => h.work.imagePath && !started.has(h.work.imagePath))
        .sort((a, b) => distance(a) - distance(b))[0];
      const path = nearest?.work.imagePath;
      if (!path) return;
      started.add(path);
      load(path, 0);
    };

    const load = (path: string, attempt: number) => {
      loader.load(
        imageUrl(path, 1080),
        (texture) => {
          if (stopped) return texture.dispose();
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.anisotropy = 8;
          loaded.push(texture);
          const { width, height } = texture.image as HTMLImageElement;
          const { setAspect } = useGallery.getState();
          latest.current.filter((h) => h.work.imagePath === path).forEach((h) => setAspect(h.work.id, width / height));
          setTextures((all) => ({ ...all, [path]: texture }));
          next();
        },
        undefined,
        () => {
          if (stopped) return;
          if (attempt >= RETRY_AFTER.length) return next();
          const timer = setTimeout(() => {
            waiting.delete(timer);
            load(path, attempt + 1);
          }, RETRY_AFTER[attempt]);
          waiting.add(timer);
        },
      );
    };
    const fill = () => {
      for (let i = 0; i < AT_ONCE; i++) next();
    };
    fill();
    const unsubscribe = useGallery.subscribe((state, previous) => {
      if (previous.stage === "landing" && state.stage !== "landing") fill();
    });
    return () => {
      stopped = true;
      unsubscribe();
      waiting.forEach(clearTimeout);
      loaded.forEach((texture) => texture.dispose());
    };
  }, [camera]);

  return textures;
}

const centimetres = (n: number) => String(Math.round(n * 10) / 10);

function placard({ work }: Hung): LabelLine[] {
  const size = work.widthCm && work.heightCm ? `${centimetres(work.widthCm)} × ${centimetres(work.heightCm)} cm` : null;
  const details = [work.medium, size].filter((line): line is string => Boolean(line));
  return [
    { text: work.title, size: 50, serif: true },
    { text: work.artistName, size: 34 },
    ...details.map((text) => ({ text, size: 30, muted: true })),
  ];
}

type ArtworkProps = { hung: Hung; texture: THREE.Texture | undefined; onPick?: (slug: string) => void };

const Artwork = memo(function Artwork({ hung, texture, onPick }: ArtworkProps) {
  const { width, height } = hung.size;
  const pick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta < TAP_PIXELS) onPick?.(hung.work.slug);
  };
  const cursor = (event: ThreeEvent<PointerEvent>, over: boolean) => {
    (event.nativeEvent.target as HTMLElement).style.cursor = over ? "pointer" : "";
  };
  return (
    <group
      position={[hung.at.x, hung.y, hung.at.z]}
      rotation={[0, Math.PI - hung.facing, 0]}
      onClick={pick}
      onPointerOver={(event) => cursor(event, true)}
      onPointerOut={(event) => cursor(event, false)}
    >
      <mesh position={[0, 0, DEPTH / 2]}>
        <boxGeometry args={[width + FRAME * 2, height + FRAME * 2, DEPTH]} />
        <meshLambertMaterial color="#2b2925" />
      </mesh>
      <mesh position={[0, 0, DEPTH + 0.004]}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial
          key={texture ? "image" : "mat"}
          map={texture ?? null}
          color={texture ? "#ffffff" : "#e9e3d6"}
          toneMapped={false}
        />
      </mesh>
      <Label lines={placard(hung)} width={0.36} height={0.17} position={[0, -height / 2 - FRAME - 0.17, 0.03]} />
    </group>
  );
});

export function Artworks({ plan, onPick }: { plan: Plan; onPick?: (slug: string) => void }) {
  const textures = useImages(plan.hung);
  return plan.hung.map((hung) => (
    <Artwork
      key={hung.work.id}
      hung={hung}
      texture={hung.work.imagePath ? textures[hung.work.imagePath] : undefined}
      onPick={onPick}
    />
  ));
}
