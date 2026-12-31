import { RAMP } from "./scale";

export function glsl(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255].map((c) => (c / 255).toFixed(4)).join(", ");
}

/** Colours a PM2.5 level inside a shader, with the same ramp as the rest of the page. */
export const RAMP_GLSL = `
  vec3 ramp(float v) {
    vec3 c = vec3(${glsl(RAMP[0][1])});
    ${RAMP.slice(1).map(([to, colour], i) =>
      `c = mix(c, vec3(${glsl(colour)}), smoothstep(${RAMP[i][0].toFixed(1)}, ${to.toFixed(1)}, v));`).join("\n    ")}
    return c;
  }`;
