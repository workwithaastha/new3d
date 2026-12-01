/**
 * Slow wind: gusts that travel across the field plus a small sway per plant.
 * `windOffset` mirrors the GLSL below, so the butterfly can ride the centre flower.
 * Offsets are for the top of a plant, in the plant's own units.
 */

export function windOffset(x, z, time, phase) {
  const gust = 0.5 + 0.5 * Math.sin(time * 0.55 - x * 0.35 - z * 0.2);
  return {
    x: gust * 0.11 + Math.sin(time * 0.9 + phase) * 0.035,
    z: Math.cos(time * 0.7 + phase) * 0.03 + gust * 0.02,
  };
}

export const WIND_GLSL = /* glsl */ `
vec2 windOffset(vec2 at, float time, float phase) {
  float gust = 0.5 + 0.5 * sin(time * 0.55 - at.x * 0.35 - at.y * 0.2);
  return vec2(
    gust * 0.11 + sin(time * 0.9 + phase) * 0.035,
    cos(time * 0.7 + phase) * 0.03 + gust * 0.02
  );
}
`;
