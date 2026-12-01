import * as THREE from 'three';

/**
 * One sunflower as a single merged geometry. Every vertex knows which part it
 * belongs to and when that part grows, so the vertex shader can animate a whole
 * instanced field from one `uTime` value.
 *
 * Stem vertices use a unit height. Leaf vertices are relative to their point on
 * the stem. Head vertices (petals, seeds, disc) are relative to the head centre,
 * facing +z.
 */

const PART = { stem: 0, leaf: 1, petal: 2, seed: 3, disc: 4 };
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

const DETAIL = {
  high: { petals: 18, rings: 2, seeds: 90, leaves: 3, radial: 7, curve: 6 },
  low: { petals: 11, rings: 1, seeds: 0, leaves: 2, radial: 4, curve: 3 },
};

function bladeShape(length, width) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(width, length * 0.2, width * 0.8, length * 0.75, 0, length);
  s.bezierCurveTo(-width * 0.8, length * 0.75, -width, length * 0.2, 0, 0);
  return s;
}

export function createSunflowerGeometry(detail = 'high') {
  const d = DETAIL[detail];
  const out = { position: [], normal: [], aColor: [], aInfo: [], aPivot: [] };

  const add = (geometry, { part, start, span, pivot = [0, 0, 0], color }) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    const c = new THREE.Color(color);
    const p = g.attributes.position;
    const n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      out.position.push(p.getX(i), p.getY(i), p.getZ(i));
      out.normal.push(n.getX(i), n.getY(i), n.getZ(i));
      out.aColor.push(c.r, c.g, c.b);
      out.aInfo.push(part, start, span);
      out.aPivot.push(...pivot);
    }
    if (g !== geometry) g.dispose();
    geometry.dispose();
  };

  const stem = new THREE.CylinderGeometry(0.035, 0.055, 1, d.radial, 6, true);
  stem.translate(0, 0.5, 0);
  add(stem, { part: PART.stem, start: 0, span: 0.4, color: '#4f7d2c' });

  for (let i = 0; i < d.leaves; i++) {
    const height = 0.25 + i * 0.22;
    const leaf = new THREE.ShapeGeometry(bladeShape(0.55 - i * 0.07, 0.22), d.curve);
    leaf.rotateX(-1.1);
    leaf.rotateY(i * 2.4 + 0.8);
    add(leaf, { part: PART.leaf, start: 0.15 + height * 0.25, span: 0.25, pivot: [0, height, 0], color: '#3f6f26' });
  }

  const calyx = new THREE.CircleGeometry(0.3, 16);
  calyx.translate(0, 0, -0.04);
  add(calyx, { part: PART.disc, start: 0.35, span: 0.2, color: '#3f6f26' });

  const disc = new THREE.CircleGeometry(0.23, d.seeds ? 24 : 12);
  disc.translate(0, 0, 0.025);
  add(disc, { part: PART.disc, start: 0.45, span: 0.2, color: '#4a2a10' });

  for (let ring = 0; ring < d.rings; ring++) {
    for (let i = 0; i < d.petals; i++) {
      const angle = ((i + ring * 0.5) / d.petals) * Math.PI * 2;
      const length = 0.42 - ring * 0.05;
      const petal = new THREE.ShapeGeometry(bladeShape(length, d.rings > 1 ? 0.085 : 0.13), d.curve);
      // Curl the tip back a little.
      const p = petal.attributes.position;
      for (let v = 0; v < p.count; v++) p.setZ(v, -0.12 * (p.getY(v) / length) ** 2);
      petal.computeVertexNormals();
      petal.translate(0, 0.2, ring * 0.012 - 0.01);
      petal.rotateZ(angle);
      add(petal, {
        part: PART.petal,
        start: 0.5 + ring * 0.04 + (i / d.petals) * 0.08,
        span: 0.22,
        pivot: [-Math.sin(angle) * 0.2, Math.cos(angle) * 0.2, 0],
        color: ring ? '#ffd23a' : '#f5a912',
      });
    }
  }

  // Seeds sit on a golden angle spiral and appear from the outer edge inward.
  for (let i = 0; i < d.seeds; i++) {
    const k = Math.sqrt((i + 0.5) / d.seeds);
    const x = Math.cos(i * GOLDEN_ANGLE) * k * 0.21;
    const y = Math.sin(i * GOLDEN_ANGLE) * k * 0.21;
    const z = 0.035 + (1 - k * k) * 0.05;
    const seed = new THREE.OctahedronGeometry(0.019);
    seed.translate(x, y, z);
    add(seed, {
      part: PART.seed,
      start: 0.65 + 0.25 * (1 - i / (d.seeds - 1)),
      span: 0.1,
      pivot: [x, y, z],
      color: k > 0.75 ? '#a8691d' : '#6b3d15',
    });
  }

  const geometry = new THREE.BufferGeometry();
  const sizes = { position: 3, normal: 3, aColor: 3, aInfo: 3, aPivot: 3 };
  Object.entries(sizes).forEach(([name, size]) => {
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(out[name], size));
  });
  return geometry;
}

const vertexShader = /* glsl */ `
uniform float uTime;
uniform float uSway;
uniform vec2 uGaze;

attribute vec3 aColor;
attribute vec3 aInfo;
attribute vec3 aPivot;
attribute vec4 iPlace;  // x, z, height, scale
attribute vec4 iAnim;   // delay, duration, phase, yaw
attribute float iGaze;

varying vec3 vColor;
varying vec3 vNormal;
varying float vDepth;
varying float vHeight;

float ease(float a, float b, float x) {
  return smoothstep(0.0, 1.0, clamp((x - a) / (b - a), 0.0, 1.0));
}

vec3 turn(vec3 v, float pitch, float yaw) {
  float cp = cos(pitch), sp = sin(pitch), cy = cos(yaw), sy = sin(yaw);
  v = vec3(v.x, v.y * cp - v.z * sp, v.y * sp + v.z * cp);
  return vec3(v.x * cy + v.z * sy, v.y, -v.x * sy + v.z * cy);
}

void main() {
  float grow = clamp((uTime - iAnim.x) / iAnim.y, 0.0, 1.0);
  float part = aInfo.x;
  float e = ease(aInfo.y, aInfo.y + aInfo.z, grow);
  float stemGrow = ease(0.0, 0.4, grow);
  float height = iPlace.z;

  vec3 p;
  vec3 n = normal;
  if (part < 0.5) {
    p = vec3(position.x * mix(0.3, 1.0, stemGrow), position.y * stemGrow * height, position.z * mix(0.3, 1.0, stemGrow));
    p *= step(0.001, grow);
  } else if (part < 1.5) {
    p = vec3(0.0, aPivot.y * stemGrow * height, 0.0) + position * e;
  } else {
    vec3 d = position - aPivot;
    vec3 local;
    if (part < 2.5) {
      // Petals start short and cupped forward, then unfold flat.
      vec3 opened = d * e;
      opened.xy *= mix(0.3, 1.0, e);
      opened.z += length(d.xy) * (1.0 - e) * e * 1.6;
      local = aPivot * ease(0.3, 0.5, grow) + opened;
    } else if (part < 3.5) {
      local = aPivot + d * e;
    } else {
      local = position * e;
    }
    float pitch = -0.18 - uGaze.y * iGaze * 0.6;
    float yaw = iAnim.w + uGaze.x * iGaze;
    p = vec3(0.0, stemGrow * height, 0.06) + turn(local, pitch, yaw);
    n = turn(n, pitch, yaw);
  }

  float bend = clamp(p.y / height, 0.0, 1.2);
  p.x += sin(uTime * 0.9 + iAnim.z) * 0.06 * bend * bend * uSway;
  p.z += cos(uTime * 0.7 + iAnim.z) * 0.03 * bend * bend * uSway;

  vec3 world = p * iPlace.w + vec3(iPlace.x, 0.0, iPlace.y);
  vec4 mv = viewMatrix * vec4(world, 1.0);

  vColor = aColor;
  vNormal = n;
  vDepth = -mv.z;
  vHeight = world.y;
  gl_Position = projectionMatrix * mv;
}
`;

const fragmentShader = /* glsl */ `
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;

varying vec3 vColor;
varying vec3 vNormal;
varying float vDepth;
varying float vHeight;

void main() {
  vec3 n = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
  float light = 0.45 + 0.75 * abs(dot(n, normalize(vec3(0.35, 0.65, 0.68))));
  vec3 color = vColor * light;
  // Stem bases and back rows sink into the dark.
  float fog = max(smoothstep(uFogNear, uFogFar, vDepth), 1.0 - smoothstep(-0.1, 0.9, vHeight));
  gl_FragColor = vec4(mix(color, uFogColor, fog), 1.0);
  #include <colorspace_fragment>
}
`;

export function createSunflowerMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uSway: { value: 1 },
      uGaze: { value: new THREE.Vector2() },
      uFogColor: { value: new THREE.Color() },
      uFogNear: { value: 9 },
      uFogFar: { value: 24 },
    },
  });
}
