import { scaleThreshold } from "d3-scale";

// Dusk colours that get lighter as the air gets worse. The first step ends at the WHO guideline for a day.
export const LIMITS = [15, 50, 100, 200];
export const STEPS = ["#2b7f98", "#6f66cc", "#c4589f", "#fb7f68", "#ffd694"];
export const STEP_NAMES = ["0–15", "16–50", "51–100", "101–200", "over 200"];
export const colour = scaleThreshold<number, string>().domain(LIMITS.map((l) => l + 0.5)).range(STEPS);

/** The same colours as a smooth ramp: each one is reached at this many µg/m³. */
export const RAMP: [number, string][] = [
  [0, "#22647a"], [15, "#2b7f98"], [45, "#6f66cc"], [95, "#c4589f"], [180, "#fb7f68"], [340, "#ffd694"], [630, "#fff6e0"],
];
