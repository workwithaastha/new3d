/** Seeded flower placement for the intro field. Pure, so it can be tested in Node. */

const Z_FRONT = 3.5;
const Z_BACK = -13;

/** Small seeded generator (mulberry32), so the field looks the same every visit. */
function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function layoutField({ count, halfWidth, seed = 7 }) {
  const rand = random(seed);
  const between = (a, b) => a + rand() * (b - a);

  const centre = {
    x: 0, z: 0, height: 2.4, scale: 1.25, delay: 5.6, duration: 3.4,
    phase: 0, yaw: 0, gaze: 0.45, detail: 'high', centre: true,
  };

  const spots = [];
  let spacing = 1.1;
  let misses = 0;
  while (spots.length < count - 1) {
    const x = between(-halfWidth, halfWidth);
    const z = between(Z_BACK, Z_FRONT);
    const blocksCentre = Math.abs(x) < 1.6 && z > -0.8;
    const crowded = spots.some((s) => Math.hypot(s.x - x, s.z - z) < spacing);
    if (blocksCentre || crowded) {
      // Relax the spacing if the field gets too full to place the next flower.
      if (++misses > 200) {
        spacing *= 0.9;
        misses = 0;
      }
      continue;
    }
    misses = 0;
    spots.push({ x, z });
  }

  const others = spots.map(({ x, z }) => {
    const depth = (Z_FRONT - z) / (Z_FRONT - Z_BACK);
    return {
      x,
      z,
      // Short at the front so the centre stays visible, taller toward the back.
      height: 0.7 + depth * 0.9 + between(0, 0.35),
      scale: between(0.75, 1),
      delay: 0.2 + depth * 4.2 + between(0, 0.2),
      duration: between(2, 2.3),
      phase: between(0, Math.PI * 2),
      yaw: between(-0.35, 0.35),
      gaze: Math.max(0, 1 - Math.hypot(x, z) / 6) * 0.45,
      detail: z > -3 ? 'high' : 'low',
      centre: false,
    };
  });
  others.sort((a, b) => a.delay - b.delay);

  return [centre, ...others];
}
