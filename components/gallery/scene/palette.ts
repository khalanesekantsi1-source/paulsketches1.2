/** The parts of the building that gallery-source/build.py exports. */
export const MODULES = ["entrance", "section", "rotunda", "room"] as const;
export type ModuleName = (typeof MODULES)[number];

/** What the exported models are made of. */
export const SURFACES = ["wall", "ceiling", "outside", "oak", "parquet", "stone", "trim", "relief", "glow", "bronze"] as const;
export type Surface = (typeof SURFACES)[number];

export type Space = "corridor" | "rotunda" | 1 | 2 | 3;

/** Pale outside, like the pages. Deeper inside, and each room its own. */
export const WALL_COLOURS: Record<Space, string> = {
  corridor: "#ac937d",
  rotunda: "#c4b5a1",
  1: "#a58663",
  2: "#5c6c60",
  3: "#5d4d43",
};

export const COLOURS: Record<Exclude<Surface, "wall">, string> = {
  ceiling: "#f5ecde",
  outside: "#e3dac9",
  oak: "#6e5743",
  parquet: "#614a3a",
  stone: "#afa392",
  trim: "#3b2d23",
  relief: "#a98d72",
  glow: "#f6fafc",
  bronze: "#5a4530",
};
