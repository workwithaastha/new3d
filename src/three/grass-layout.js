/** Seeded grass blade placement for the intro field. Pure, so it can be tested in Node. */
import { random } from './random.js';

const Z_FRONT = 4;
const Z_BACK = -14;
const PER_TUFT = 6;

export function layoutGrass({ count, halfWidth, seed = 11 }) {
  const rand = random(seed);
  const between = (a, b) => a + rand() * (b - a);
  const blades = [];
  let tuft;
  for (let i = 0; i < count; i++) {
    // Blades grow in tufts, packed more densely toward the camera.
    if (i % PER_TUFT === 0) {
      const depth = rand() ** 1.4;
      tuft = { x: between(-halfWidth * 1.15, halfWidth * 1.15), z: Z_FRONT + (Z_BACK - Z_FRONT) * depth, depth };
    }
    blades.push({
      x: tuft.x + between(-0.18, 0.18),
      z: tuft.z + between(-0.18, 0.18),
      height: between(0.2, 0.55),
      width: between(0.025, 0.05),
      yaw: between(-1.2, 1.2),
      lean: between(-0.25, 0.25),
      shade: rand(),
      delay: tuft.depth * 2.2 + between(0, 0.3),
    });
  }
  return blades;
}
