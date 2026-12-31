import { dayNumber } from "./air";

// The scene's geometry. Time winds outwards clockwise, one turn a year, so every winter lines up.
export const YEAR = 365.25;
export const INNER = 3.6;
export const SPACING = 1.42;
export const HEIGHT_PER_UNIT = 0.0125; // scene units for 1 µg/m³
const FAR_SIDE = dayNumber("2019-12-25"); // the smoggiest time of year sits at the back

export const FIRST = dayNumber("2019-07-01");

export const angleOf = (day: number) => ((day - FAR_SIDE) / YEAR) * 2 * Math.PI;
export const radiusOf = (day: number) => INNER + (SPACING * (day - FIRST)) / YEAR;

export function place(day: number, radius = radiusOf(day)) {
  const angle = angleOf(day);
  return { x: Math.sin(angle) * radius, z: -Math.cos(angle) * radius };
}

/** Which day's column stands on this spot of the floor, if any. */
export function dayAt(x: number, z: number, count: number): number | null {
  const radius = Math.hypot(x, z);
  const turn = Math.atan2(x, -z) / (2 * Math.PI);
  // The day of that direction in the first year, then the year whose ring is nearest.
  const base = FAR_SIDE + turn * YEAR;
  const day = Math.round(base + Math.round((radius - radiusOf(base)) / SPACING) * YEAR);
  const inside = Math.abs(radius - radiusOf(day)) < SPACING * 0.36;
  return inside && day >= FIRST && day < FIRST + count ? day - FIRST : null;
}
