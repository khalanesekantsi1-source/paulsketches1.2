import * as THREE from "three";

/** Older Safari and Firefox ignore some of the options, so pictures come out upside down. */
function canUnpackElsewhere() {
  if (typeof createImageBitmap === "undefined") return false;
  const agent = navigator.userAgent;
  const safari = /^((?!chrome|android).)*safari/i.test(agent) && Number(agent.match(/Version\/(\d+)/)?.[1] ?? 0);
  const firefox = Number(agent.match(/Firefox\/(\d+)/)?.[1] ?? Infinity);
  return (safari === false || safari >= 17) && firefox >= 98;
}

/**
 * Loads a picture and unpacks it away from the page's own thread, which would otherwise freeze when it is first drawn.
 * `flip` is for pictures on three's own shapes. Models expect theirs the other way up.
 */
export async function loadPicture(url: string, flip: boolean): Promise<THREE.Texture> {
  if (!canUnpackElsewhere()) {
    const texture = await new THREE.TextureLoader().loadAsync(url);
    texture.flipY = flip;
    return texture;
  }
  const bitmap = await new THREE.ImageBitmapLoader()
    .setOptions({ imageOrientation: flip ? "flipY" : "from-image", premultiplyAlpha: "none", colorSpaceConversion: "none" })
    .loadAsync(url);
  const texture = new THREE.Texture(bitmap);
  texture.flipY = false;
  texture.needsUpdate = true;
  // The graphics chip has its own copy, and the browser keeps the file.
  texture.onUpdate = () => bitmap.close();
  texture.addEventListener("dispose", () => bitmap.close());
  return texture;
}

/** Lets go of a model's unpacked pictures as the graphics chip gets its own copies, which halves the memory they take. */
export function releaseWhenSent(model: THREE.Object3D) {
  const users = new Map<ImageBitmap, Set<THREE.Texture>>();
  model.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    for (const material of [object.material].flat())
      for (const value of Object.values(material))
        if (value instanceof THREE.Texture && typeof (value.image as ImageBitmap | null)?.close === "function") {
          const image = value.image as ImageBitmap;
          users.set(image, (users.get(image) ?? new Set()).add(value));
        }
  });
  users.forEach((waiting, image) => waiting.forEach((texture) => {
    texture.onUpdate = () => {
      waiting.delete(texture);
      if (!waiting.size) image.close();
    };
  }));
}
