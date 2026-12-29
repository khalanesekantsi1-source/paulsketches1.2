"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import { useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { sizeLabel } from "@/lib/artwork";
import { onPhone } from "@/lib/gallery/phone";
import { EASEL_LEAN, type Hung, type Plan } from "@/lib/gallery/plan";
import { useGallery } from "@/lib/gallery/store";
import { imageUrl, originalUrl } from "@/lib/gallery/works";
import { Easel } from "./easel";
import { FRAME_DEPTH, frameFor, frameGeometry } from "./frames";
import { Label, type LabelLine } from "./label";
import type { Materials } from "./materials";
import { loadPicture } from "./pictures";
import { Shade } from "./shade";

const SHADE = 0.45;
const RECESS = 0.012;
const AT_ONCE = 6;
/** Failures are tried again, the last time with the original in case it can't be resized. That can be too large for a phone. */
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
    const started = new Set<string>();
    const loaded: THREE.Texture[] = [];
    const waiting = new Set<ReturnType<typeof setTimeout>>();
    let stopped = false;

    const inCorridor = new Set(latest.current.flatMap((h) => (h.work.room === 0 && h.work.imagePath) || []));
    const settle = (path?: string) => {
      if (path) inCorridor.delete(path);
      if (!stopped && !inCorridor.size) useGallery.getState().setArrived("art");
    };
    settle();

    const next = () => {
      // The corridor is hung before the gallery is shown. The rooms wait until someone goes in.
      if (stopped || (!inCorridor.size && useGallery.getState().stage === "landing")) return;
      const distance = (h: Hung) => Math.hypot(h.at.x - camera.position.x, h.at.z - camera.position.z);
      const nearest = latest.current
        .filter((h) => h.work.imagePath && !started.has(h.work.imagePath))
        .sort((a, b) => Number(a.work.room !== 0) - Number(b.work.room !== 0) || distance(a) - distance(b))
        .find((h) => h.work.room === 0 || !inCorridor.size || useGallery.getState().stage !== "landing");
      const path = nearest?.work.imagePath;
      if (!path) return;
      started.add(path);
      load(path, 0);
    };

    const load = (path: string, attempt: number) => {
      const phone = onPhone();
      const original = !phone && attempt === RETRY_AFTER.length;
      loadPicture(original ? originalUrl(path) : imageUrl(path, phone ? 640 : 1080), true).then(
        (texture) => {
          if (stopped) return texture.dispose();
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.anisotropy = 8;
          loaded.push(texture);
          const { width, height } = texture.image as { width: number; height: number };
          const { setAspect } = useGallery.getState();
          latest.current.filter((h) => h.work.imagePath === path).forEach((h) => setAspect(h.work.id, width / height));
          setTextures((all) => ({ ...all, [path]: texture }));
          settle(path);
          next();
        },
        () => {
          if (stopped) return;
          // Nobody is kept waiting for a picture that is slow to come.
          settle(path);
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

/** While a piece is looked at closely, a sharper picture replaces the one on the wall. */
function useSharper(slug: string | null, hung: Hung[]) {
  const invalidate = useThree((state) => state.invalidate);
  const [sharp, setSharp] = useState<{ path: string; texture: THREE.Texture } | null>(null);
  const path = hung.find((h) => h.work.slug === slug)?.work.imagePath ?? null;
  useEffect(() => {
    if (!path) return;
    let texture: THREE.Texture | null = null;
    let current = true;
    loadPicture(imageUrl(path, onPhone() ? 1080 : 2048), true).then((loaded) => {
      if (!current) return loaded.dispose();
      loaded.colorSpace = THREE.SRGBColorSpace;
      loaded.anisotropy = 8;
      texture = loaded;
      setSharp({ path, texture: loaded });
      invalidate();
    }, () => {});
    return () => {
      current = false;
      setSharp(null);
      texture?.dispose();
    };
  }, [path, invalidate]);
  return sharp;
}

/** Galleries mark work that is spoken for with a coloured dot. */
const DOTS: Record<string, string> = { reserved: "#c08a3e", sold: "#b3372b" };

function placard({ work }: Hung): LabelLine[] {
  const size = sizeLabel(work.widthCm, work.heightCm);
  const details = [work.medium, size].filter((line): line is string => Boolean(line));
  return [
    { text: work.title, size: 50, serif: true, dot: DOTS[work.status] },
    { text: work.artistName, size: 34 },
    ...details.map((text) => ({ text, size: 30, muted: true })),
  ];
}

type ArtworkProps = { hung: Hung; texture: THREE.Texture | undefined; materials: Materials; onPick?: (slug: string) => void };

const Artwork = memo(function Artwork({ hung, texture, materials, onPick }: ArtworkProps) {
  const { width, height } = hung.size;
  const { finish, width: moulding, mat } = frameFor(hung.work.category);
  const frame = useMemo(() => frameGeometry(width + mat * 2, height + mat * 2, moulding), [width, height, mat, moulding]);
  useEffect(() => () => frame.dispose(), [frame]);
  const border = mat + moulding;
  const outer = [width + border * 2, height + border * 2] as const;
  const space = hung.work.room || "corridor";
  // The corridor's outer wall curves towards the visitor, so the shade starts clear of it.
  const clear = 0.004 + (hung.work.room === 0 ? (width / 2 + border + SHADE) ** 2 / 88 : 0);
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
      userData={{ slug: hung.work.slug }}
      onPointerOver={(event) => cursor(event, true)}
      onPointerOut={(event) => cursor(event, false)}
    >
      {hung.easel ? (
        <Easel width={outer[0]} height={outer[1]} centre={hung.y} space={space} materials={materials} />
      ) : (
        <Shade width={outer[0]} height={outer[1]} spread={SHADE} strength={0.34} drop={0.05} glow={0.1} position={[0, 0, clear]} />
      )}
      <group rotation={[hung.easel ? -EASEL_LEAN : 0, 0, 0]}>
      <mesh geometry={frame} material={materials.finish(finish, space)} />
      {hung.easel && (
        <mesh rotation={[0, Math.PI, 0]} material={materials.finish("blackOak", space)}>
          <planeGeometry args={[...outer]} />
        </mesh>
      )}
      {mat > 0 && (
        <mesh position={[0, 0, FRAME_DEPTH - RECESS - 0.003]}>
          <planeGeometry args={[width + mat * 2, height + mat * 2]} />
          <meshBasicMaterial color="#ece6da" toneMapped={false} />
        </mesh>
      )}
      <mesh position={[0, 0, FRAME_DEPTH - RECESS]}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial
          key={texture ? "image" : "mat"}
          map={texture ?? null}
          color={texture ? "#ffffff" : "#e9e3d6"}
          toneMapped={false}
        />
      </mesh>
      <Label lines={placard(hung)} width={0.36} height={0.17} position={[0, -height / 2 - border - 0.17, 0.03]} />
      </group>
    </group>
  );
});

type ArtworksProps = { plan: Plan; materials: Materials; onPick?: (slug: string) => void };

export function Artworks({ plan, materials, onPick }: ArtworksProps) {
  const textures = useImages(plan.hung);
  const sharp = useSharper(useGallery((state) => state.slug), plan.hung);
  return plan.hung.map((hung) => (
    <Artwork
      key={hung.work.id}
      hung={hung}
      texture={hung.work.imagePath ? (sharp?.path === hung.work.imagePath ? sharp.texture : textures[hung.work.imagePath]) : undefined}
      materials={materials}
      onPick={onPick}
    />
  ));
}
