"use client";

import { Canvas } from "@react-three/fiber";
import { alongCorridor, offsetFrom, type Plan } from "@/lib/gallery/plan";
import { useGallery } from "@/lib/gallery/store";
import { Artworks } from "./scene/artworks";
import { Building } from "./scene/building";

const EYE_HEIGHT = 1.65;

export default function GalleryCanvas({ plan }: { plan: Plan }) {
  const { send, setReady } = useGallery.getState();
  return (
    <Canvas
      flat
      dpr={[1, 2]}
      gl={{ powerPreference: "high-performance" }}
      camera={{ near: 0.1, far: 150, fov: 60 }}
      onCreated={({ camera }) => {
        const start = alongCorridor(0.6);
        const ahead = offsetFrom(start, 5);
        camera.position.set(start.x, EYE_HEIGHT, start.z);
        camera.lookAt(ahead.x, EYE_HEIGHT, ahead.z);
        setReady(true);
      }}
    >
      <color attach="background" args={["#f3efe6"]} />
      <Building plan={plan} />
      <Artworks plan={plan} onPick={(slug) => send({ type: "VIEW", slug })} />
    </Canvas>
  );
}
