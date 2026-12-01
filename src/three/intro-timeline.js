/** Timing and input rules for the sunflower intro. Pure, so they can be tested in Node. */

export const DURATION = 10;
export const ENTER_AT = 9.4;
const LAND_FROM = 8;
const MAX_YAW = (20 * Math.PI) / 180;
const MAX_PITCH = (8 * Math.PI) / 180;

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

export function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

export const cameraPush = (t) => smooth(7, 9, t);

export const butterflyProgress = (t) => smooth(LAND_FROM, ENTER_AT, t);

/** Pointer in -1..1 on both axes to camera angles in radians. */
export function orbitAngles({ x, y }) {
  return { yaw: clamp(x, -1, 1) * MAX_YAW, pitch: clamp(y, -1, 1) * MAX_PITCH };
}

export function shouldThin(frames, seconds, slowDevice) {
  return frames / seconds < (slowDevice ? 20 : 30);
}
