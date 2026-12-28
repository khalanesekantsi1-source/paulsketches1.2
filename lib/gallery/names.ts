import type { Place } from "./plan";

const NAMES = { 0: "Corridor", 1: "Room I", 2: "Room II", 3: "Room III", rotunda: "Rotunda" } as const;

export const placeName = (place: Place): string => NAMES[place];
