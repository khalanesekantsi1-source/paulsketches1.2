import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { asset } from "@/lib/gallery/asset";
import { onPhone } from "@/lib/gallery/phone";
import { CORRIDOR_RADIUS } from "@/lib/gallery/plan";
import { loadPicture } from "./pictures";
import { blankReflection } from "./reflections";
import { COLOURS, MODULES, WALL_COLOURS, type ModuleName, type Space, type Surface } from "./palette";

/** The brightest light an image can hold. Must match gallery-source/prepare.py. */
const LIGHT_RANGE = 4;
/** Every colour texture is evened out to this average, so tinting it gives exactly the colour asked for. */
const TEXTURE_AVERAGE = 0.5;
const EXPOSURE = 1.3;

/** How wide one repeat of each texture is, in metres. Divides the section length, so sections meet without a seam. */
const TEXTURES = {
  plastered_wall_04: 3.5,
  laminate_floor_02: 1.75,
  "laminate_floor_02-rough": 1.75,
  herringbone_parquet: 3.4,
  "herringbone_parquet-rough": 3.4,
  marble_01: 1.5,
  "marble_01-rough": 1.5,
  black_oak_veneer: 1,
  white_oak_veneer: 0.5,
  walnut_veneer: 1.8,
  brown_leather: 0.4,
  litema: 0.8,
};
type TextureName = keyof typeof TEXTURES;

/** The largest light pictures, which also come at half the size. */
const HALVED: ModuleName[] = ["rotunda", "section"];

type Assets = {
  models: Record<ModuleName, Partial<Record<Surface, THREE.BufferGeometry>>>;
  lights: Record<ModuleName, THREE.Texture>;
  textures: Record<TextureName, THREE.Texture>;
};

async function named<K extends string, V>(keys: readonly K[], load: (key: K) => Promise<V>) {
  return Object.fromEntries(await Promise.all(keys.map(async (key) => [key, await load(key)]))) as Record<K, V>;
}

async function load(): Promise<Assets> {
  const models = new GLTFLoader();
  const small = onPhone();
  const picture = async (file: string, colour: boolean) => {
    const texture = await loadPicture(asset(file), false);
    texture.anisotropy = 8;
    if (colour) texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  };
  const [model, light, texture] = await Promise.all([
    named(MODULES, async (name) => {
      const parts: Partial<Record<Surface, THREE.BufferGeometry>> = {};
      (await models.loadAsync(asset(`${name}.glb`))).scene.traverse((object) => {
        if (object instanceof THREE.Mesh) parts[(object.material as THREE.Material).name as Surface] = object.geometry;
      });
      return parts;
    }),
    named(MODULES, async (name) => {
      const baked = await picture(`${name}-light${small && HALVED.includes(name) ? "-small" : ""}.webp`, true);
      baked.channel = 1;
      return baked;
    }),
    named(Object.keys(TEXTURES) as TextureName[], async (name) => {
      const tile = await picture(`${name}.webp`, !name.endsWith("-rough"));
      tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
      tile.repeat.setScalar(1 / TEXTURES[name]);
      return tile;
    }),
  ]);
  // Lines the pattern up with the foot of the band.
  texture.litema.offset.y = -0.25;
  return { models: model, lights: light, textures: texture };
}

let loading: Promise<Assets> | undefined;

/** Loads the building once, however often it is asked for. After a failure, the next call tries again. */
export function loadBuilding(): Promise<Assets> {
  loading ??= load().catch((error) => {
    loading = undefined;
    throw error;
  });
  return loading;
}

/** Its pictures were let go once drawn, so the next view needs them afresh. */
export function forgetBuilding() {
  loading = undefined;
}

const LOOKS: Partial<Record<Surface, { texture: TextureName; rough?: TextureName; roughness?: number }>> = {
  wall: { texture: "plastered_wall_04" },
  ceiling: { texture: "plastered_wall_04" },
  outside: { texture: "plastered_wall_04" },
  relief: { texture: "litema" },
  trim: { texture: "black_oak_veneer" },
  oak: { texture: "laminate_floor_02", rough: "laminate_floor_02-rough", roughness: 0.75 },
  parquet: { texture: "herringbone_parquet", rough: "herringbone_parquet-rough", roughness: 0.75 },
  stone: { texture: "marble_01", rough: "marble_01-rough", roughness: 0.7 },
};

type Shader = THREE.WebGLProgramParametersWithUniforms;

/** The baked light already includes everything a reflection would add to a matt surface, so only the shine is kept. */
function keepOnlyShine(shader: Shader) {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <lights_fragment_maps>",
    THREE.ShaderChunk.lights_fragment_maps.replace("iblIrradiance += getIBLIrradiance( geometryNormal );", ""),
  );
}

/** The corridor bends, so its one reflection is turned to suit each point along it. */
function followCorridor(shader: Shader, turn: { value: number }) {
  keepOnlyShine(shader);
  shader.uniforms.reflectionTurn = turn;
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <envmap_physical_pars_fragment>",
    /* glsl */ `
    uniform float reflectionTurn;
    vec3 alongCorridor(vec3 direction) {
      vec3 here = cameraPosition - vViewPosition * mat3(viewMatrix);
      float a = reflectionTurn - atan(-here.z, ${CORRIDOR_RADIUS.toFixed(5)} - here.x);
      return vec3(direction.x * cos(a) - direction.z * sin(a), direction.y, direction.z * cos(a) + direction.x * sin(a));
    }
    ` + THREE.ShaderChunk.envmap_physical_pars_fragment.replaceAll("envMapRotation * reflectVec", "alongCorridor(reflectVec)"),
  );
}

const FINISHES = {
  blackOak: { texture: "black_oak_veneer", color: "#211d1a", roughness: 0.55 },
  whiteOak: { texture: "white_oak_veneer", color: "#b39a78", roughness: 0.6 },
  walnut: { texture: "walnut_veneer", color: "#5e4029", roughness: 0.5 },
  black: { texture: undefined, color: "#1d1b19", roughness: 0.45 },
  leather: { texture: "brown_leather", color: "#6b4a33", roughness: 0.6 },
  carved: { texture: "litema", color: "#4d3422", roughness: 0.6 },
  bronze: { texture: undefined, color: "#66523f", roughness: 0.3, metalness: 1 },
} satisfies Record<string, { texture?: TextureName; color: string; roughness: number; metalness?: number }>;
export type Finish = keyof typeof FINISHES;

type Shiny = { space: Space; material: THREE.MeshStandardMaterial };

/** Makes each material the first time it is needed, and gives it its reflections once those are known. */
export class Materials {
  private made = new Map<string, THREE.Material>();
  private shiny: Shiny[] = [];
  private blank: THREE.WebGLRenderTarget;
  private reflections = new Map<Space, THREE.WebGLRenderTarget>();
  private corridorTurn = { value: 0 };

  constructor(private assets: Assets, gl: THREE.WebGLRenderer) {
    this.blank = blankReflection(gl);
  }

  surface(module: ModuleName, surface: Surface, space: Space): THREE.Material {
    const look = LOOKS[surface];
    const key = `${module} ${surface} ${space}`;
    const known = this.made.get(key);
    if (known) return known;

    const { textures, lights } = this.assets;
    const color = new THREE.Color(surface === "wall" ? WALL_COLOURS[space] : COLOURS[surface]);
    if (look) color.multiplyScalar(1 / TEXTURE_AVERAGE);
    const lit = {
      color,
      map: look ? textures[look.texture] : null,
      lightMap: lights[module],
      lightMapIntensity: Math.PI * LIGHT_RANGE * EXPOSURE,
      dithering: true,
    };
    let material: THREE.Material;
    if (surface === "glow") {
      material = new THREE.MeshBasicMaterial({ color });
    } else if (look?.rough) {
      const floor = new THREE.MeshStandardMaterial({ ...lit, roughnessMap: textures[look.rough], roughness: look.roughness });
      floor.onBeforeCompile = module === "section" ? (shader) => followCorridor(shader, this.corridorTurn) : keepOnlyShine;
      floor.customProgramCacheKey = () => (module === "section" ? "corridor floor" : "floor");
      const shiny = { space, material: floor };
      this.shiny.push(shiny);
      material = this.withReflection(shiny);
    } else {
      material = new THREE.MeshBasicMaterial(lit);
    }
    this.made.set(key, material);
    return material;
  }

  /** For things standing or hanging in a space, which are lit by what surrounds them. */
  finish(finish: Finish, space: Space): THREE.Material {
    const key = `${finish} ${space}`;
    const known = this.made.get(key);
    if (known) return known;
    const { texture, color, ...rest } = FINISHES[finish];
    const material = new THREE.MeshStandardMaterial({
      ...rest,
      color: new THREE.Color(color).multiplyScalar(texture ? 1 / TEXTURE_AVERAGE : 1),
      map: texture ? this.assets.textures[texture] : null,
      dithering: true,
    });
    this.made.set(key, material);
    this.shiny.push({ space, material });
    return this.withReflection({ space, material });
  }

  /** Lights a model's own material, or swaps it for one of ours when it is named after a finish. */
  furniture(own: THREE.MeshStandardMaterial, space: Space): THREE.Material {
    if (own.name in FINISHES) return this.finish(own.name as Finish, space);
    const key = `${own.uuid} ${space}`;
    const known = this.made.get(key);
    if (known) return known;
    const material = own.clone();
    this.made.set(key, material);
    this.shiny.push({ space, material });
    return this.withReflection({ space, material });
  }

  /** `turn` is which way the corridor ran where its reflection was seen. */
  reflect(space: Space, reflection: THREE.WebGLRenderTarget, turn: number) {
    this.reflections.get(space)?.dispose();
    this.reflections.set(space, reflection);
    if (space === "corridor") this.corridorTurn.value = turn;
    this.shiny.filter((each) => each.space === space).forEach((each) => this.withReflection(each));
  }

  private withReflection({ space, material }: Shiny) {
    material.envMap = (this.reflections.get(space) ?? this.blank).texture;
    return material;
  }

  dispose() {
    this.made.forEach((material) => material.dispose());
    this.reflections.forEach((reflection) => reflection.dispose());
    this.blank.dispose();
  }
}
