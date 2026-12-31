import { scaleThreshold } from "d3-scale";

// Five steps of one hue. The first ends at the WHO guideline for a day.
export const LIMITS = [15, 50, 100, 200];
export const STEPS = ["var(--s1)", "var(--s2)", "var(--s3)", "var(--s4)", "var(--s5)"];
export const STEP_NAMES = ["0–15", "16–50", "51–100", "101–200", "over 200"];
export const colour = scaleThreshold<number, string>().domain(LIMITS.map((l) => l + 0.5)).range(STEPS);
