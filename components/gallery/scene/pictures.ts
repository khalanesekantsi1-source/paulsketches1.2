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
  // Cached by the browser rather than here, so its memory goes when the texture does.
  texture.addEventListener("dispose", () => bitmap.close());
  return texture;
}
