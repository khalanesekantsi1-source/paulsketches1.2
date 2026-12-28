import * as THREE from "three";
import { SECTION_LENGTH } from "@/lib/gallery/layout";
import { alongCorridor, type Plan, type Pose } from "@/lib/gallery/plan";
import type { Materials } from "./materials";
import type { Space } from "./palette";

/** Only the building itself is reflected. */
const REFLECTED_LAYER = 1;
export const reflected = new THREE.Layers();
reflected.enable(REFLECTED_LAYER);

const HEIGHT = 1.6;
/** Pixels sent to the graphics chip before the page gets a turn. */
const PIXELS_AT_ONCE = 1_500_000;

const makeView = () => new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false });

/** Lets the page draw between one piece of heavy work and the next. */
export const breathe = () => new Promise<void>((done) => requestAnimationFrame(() => setTimeout(done)));

/** A dark stand-in of the same size, so everything is made ready for its reflection before that has been seen. */
export function blankReflection(gl: THREE.WebGLRenderer) {
  const filter = new THREE.PMREMGenerator(gl);
  const view = makeView();
  const blank = filter.fromCubemap(view.texture);
  filter.dispose();
  view.dispose();
  return blank;
}

/**
 * Gets everything in the scene ready to be drawn, both on screen and in reflections, without freezing the page.
 * What is ready already costs nothing the next time.
 */
export async function prepare(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, stopped: () => boolean) {
  const textures = new Set<THREE.Texture>();
  scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    for (const material of [object.material].flat())
      for (const value of Object.values(material)) if (value instanceof THREE.Texture && !value.isRenderTargetTexture) textures.add(value);
  });
  let sent = 0;
  for (const texture of textures) {
    const uploaded = gl.properties.get(texture) as { __version?: number };
    if (uploaded.__version === texture.version) continue;
    gl.initTexture(texture);
    const { width = 0, height = 0 } = (texture.image ?? {}) as { width?: number; height?: number };
    sent += width * height;
    if (sent < PIXELS_AT_ONCE) continue;
    await breathe();
    if (stopped()) return;
    sent = 0;
  }
  const onScreen = gl.compileAsync(scene, camera);
  await breathe();
  const view = makeView();
  gl.setRenderTarget(view);
  const inReflections = gl.compileAsync(scene, camera);
  gl.setRenderTarget(null);
  await Promise.all([onScreen, inReflections]);
  view.dispose();
}

/** Looks around each space once from its middle. That picture is what its floor and furniture reflect. */
export async function reflect(gl: THREE.WebGLRenderer, scene: THREE.Scene, plan: Plan, materials: Materials, stopped: () => boolean) {
  const view = makeView();
  const camera = new THREE.CubeCamera(0.1, 100, view);
  camera.layers.set(REFLECTED_LAYER);
  const filter = new THREE.PMREMGenerator(gl);
  const middle = alongCorridor((Math.floor(plan.sections / 2) + 0.5) * SECTION_LENGTH);
  const places: [Space, Pose][] = [
    ["corridor", middle],
    // Beside the plinth rather than inside it.
    ["rotunda", { ...plan.rotunda, x: plan.rotunda.x + 2, z: plan.rotunda.z }],
    ...plan.rooms.filter((room) => room.open).map((room): [Space, Pose] => [room.id, room.centre]),
  ];
  for (const [space, { x, z, heading }] of places) {
    if (stopped()) break;
    camera.position.set(x, HEIGHT, z);
    camera.update(gl, scene);
    materials.reflect(space, filter.fromCubemap(view.texture), heading);
    await breathe();
  }
  filter.dispose();
  view.dispose();
}
