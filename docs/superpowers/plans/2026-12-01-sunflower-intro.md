# Sunflower Field Intro Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A 10 second, mouse-movable 3D sunflower field that grows on the home page and ends with an Enter button.

**Architecture:** Timing and layout are pure modules with `node:test` tests. Each sunflower is one merged geometry, instanced twice (high and low detail), with all growth done in a vertex shader, so the field is two draw calls. A small controller (`src/ui/intro.js`) owns the overlay and reuses the site's `#webgl` canvas and renderer before the home scene starts.

**Tech Stack:** Vite, vanilla ES modules, Three.js, CSS, Node 22 `node:test`. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-01-sunflower-intro-design.md`

## Global Constraints

- No new npm dependencies, no model or texture files.
- Dark theme only. Coral is the only UI accent; yellow, brown, and green appear only in the 3D scene.
- No inline `<style>` blocks and no inline `style=""` in markup.
- No em dashes or en dashes in visible copy.
- Buttons are full pill (`.btn`).
- Device pixel ratio capped at 2 (1.5 on mobile and low power), about 30 fps there.
- `prefers-reduced-motion: reduce` shows a still, grown field.
- No page may depend on the canvas for content.
- Mobile Lighthouse Performance 85 or higher.
- Commit on `main`. **No `Co-Authored-By` or other attribution trailers.** Do not push (a push deploys the site) unless the owner asks.

## Files

| File | Responsibility |
| --- | --- |
| `src/three/intro-timeline.js` (new) | Pure timing, camera angle, and frame rate rules |
| `src/three/sunfield-layout.js` (new) | Pure, seeded flower placement and delays |
| `src/three/sunflower.js` (new) | One flower's merged geometry and growth shader |
| `src/three/sunfield.js` (new) | Instanced meshes built from the layout |
| `src/three/renderer.js` (new) | Shared renderer for intro and page scenes |
| `src/three/scenes/intro.js` (new) | Camera, butterfly, one frame of the intro |
| `src/ui/intro.js` (new) | Overlay, input, loop, fallbacks, cleanup |
| `src/styles/intro.css` (new) | Overlay layers and buttons |
| `tests/*.test.js` (new) | Tests for the two pure modules |
| `index.html`, `partials/head.html`, `src/main.js`, `src/three/engine.js`, `src/styles/main.css`, `package.json`, `README.md`, `AGENTS.md` | Wiring and docs |

---

### Task 1: Timeline rules

**Files:**
- Create: `src/three/intro-timeline.js`, `tests/intro-timeline.test.js`
- Modify: `package.json` (scripts)

**Interfaces:**
- Produces: `DURATION`, `ENTER_AT`, `smooth(a, b, x)`, `cameraPush(t) -> 0..1`, `butterflyProgress(t) -> 0..1`, `orbitAngles({x, y}) -> {yaw, pitch}` in radians, `shouldThin(frames, seconds, slowDevice) -> boolean`.

- [ ] **Step 1: Add the test script**

In `package.json`, add to `scripts`:

```json
"test": "node --test"
```

- [ ] **Step 2: Write the failing test**

`tests/intro-timeline.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DURATION,
  ENTER_AT,
  smooth,
  cameraPush,
  butterflyProgress,
  orbitAngles,
  shouldThin,
} from '../src/three/intro-timeline.js';

const deg = (r) => (r * 180) / Math.PI;

test('runs for ten seconds and shows Enter in the last second', () => {
  assert.equal(DURATION, 10);
  assert.ok(ENTER_AT >= 9 && ENTER_AT <= DURATION);
});

test('smooth clamps outside the range and eases inside it', () => {
  assert.equal(smooth(2, 4, 1), 0);
  assert.equal(smooth(2, 4, 3), 0.5);
  assert.equal(smooth(2, 4, 9), 1);
});

test('camera moves in between 7 and 9 seconds', () => {
  assert.equal(cameraPush(7), 0);
  assert.equal(cameraPush(9), 1);
});

test('butterfly has landed when Enter appears', () => {
  assert.equal(butterflyProgress(8), 0);
  assert.equal(butterflyProgress(ENTER_AT), 1);
});

test('orbit is limited to 20 degrees sideways and 8 up or down', () => {
  const far = orbitAngles({ x: 5, y: -5 });
  assert.ok(Math.abs(deg(far.yaw) - 20) < 1e-9);
  assert.ok(Math.abs(deg(far.pitch) + 8) < 1e-9);
  assert.deepEqual(orbitAngles({ x: 0, y: 0 }), { yaw: 0, pitch: 0 });
});

test('thins the field only when the frame rate is low', () => {
  assert.equal(shouldThin(180, 3, false), false);
  assert.equal(shouldThin(60, 3, false), true);
  // Slow devices are capped near 30 fps, so their limit is lower.
  assert.equal(shouldThin(72, 3, true), false);
  assert.equal(shouldThin(45, 3, true), true);
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npm test`
Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `intro-timeline.js`.

- [ ] **Step 4: Write the implementation**

`src/three/intro-timeline.js`:

```js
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
```

- [ ] **Step 5: Run tests**

Run: `npm test`
Expected: 6 tests pass.

- [ ] **Step 6: Commit**

```bash
git add package.json src/three/intro-timeline.js tests/intro-timeline.test.js
git commit -m "feat(intro): add timeline rules"
```

---

### Task 2: Field layout

**Files:**
- Create: `src/three/sunfield-layout.js`, `tests/sunfield-layout.test.js`

**Interfaces:**
- Produces: `layoutField({ count, halfWidth, seed }) -> Flower[]`, where `Flower = { x, z, height, scale, delay, duration, phase, yaw, gaze, detail: 'high'|'low', centre: boolean }`. Index 0 is the centre flower. The rest are ordered by `delay`, nearest first, so trimming the end removes the farthest.

- [ ] **Step 1: Write the failing test**

`tests/sunfield-layout.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutField } from '../src/three/sunfield-layout.js';

const desktop = () => layoutField({ count: 60, halfWidth: 9 });

test('places the requested number of flowers with one tall centre flower', () => {
  const field = desktop();
  assert.equal(field.length, 60);
  assert.equal(field.filter((f) => f.centre).length, 1);
  assert.ok(field[0].centre);
  assert.ok(field.slice(1).every((f) => f.height * f.scale < field[0].height * field[0].scale));
});

test('works for the phone count too', () => {
  assert.equal(layoutField({ count: 25, halfWidth: 4.5 }).length, 25);
});

test('is the same on every load', () => {
  assert.deepEqual(desktop(), desktop());
});

test('keeps the space in front of the centre flower clear', () => {
  assert.ok(desktop().slice(1).every((f) => !(Math.abs(f.x) < 1.6 && f.z > -0.8)));
});

test('stays inside the field width', () => {
  assert.ok(desktop().every((f) => Math.abs(f.x) <= 9));
});

test('grows front to back and finishes by 7 seconds', () => {
  const others = desktop().slice(1);
  assert.ok(others[0].delay < 1);
  assert.ok(others[0].z > others.at(-1).z);
  assert.ok(others.every((f, i) => i === 0 || f.delay >= others[i - 1].delay));
  assert.ok(others.every((f) => f.delay + f.duration <= 7));
});

test('centre flower blooms last, ending at 9 seconds', () => {
  const [centre] = desktop();
  assert.ok(Math.abs(centre.delay + centre.duration - 9) < 1e-9);
});

test('uses high detail near the front only', () => {
  const field = desktop();
  assert.ok(field.every((f) => f.detail === (f.centre || f.z > -3 ? 'high' : 'low')));
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `sunfield-layout.js`.

- [ ] **Step 3: Write the implementation**

`src/three/sunfield-layout.js`:

```js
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
```

- [ ] **Step 4: Run tests**

Run: `npm test`
Expected: 14 tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/three/sunfield-layout.js tests/sunfield-layout.test.js
git commit -m "feat(intro): add seeded sunflower field layout"
```

---

### Task 3: Flower geometry, shader, and field

**Files:**
- Create: `src/three/sunflower.js`, `src/three/sunfield.js`

**Interfaces:**
- Consumes: `Flower[]` from Task 2.
- Produces: `createSunflowerGeometry(detail) -> BufferGeometry`, `createSunflowerMaterial() -> ShaderMaterial` with uniforms `uTime, uSway, uGaze, uFogColor, uFogNear, uFogFar`; `createSunfield(flowers) -> { group, uniforms, thin() }`.

- [ ] **Step 1: Write `src/three/sunflower.js`**

```js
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
```

- [ ] **Step 2: Write `src/three/sunfield.js`**

```js
import * as THREE from 'three';
import { createSunflowerGeometry, createSunflowerMaterial } from './sunflower.js';

/** Turns a layout into two instanced meshes (high and low detail) sharing one material. */
export function createSunfield(flowers) {
  const material = createSunflowerMaterial();
  const group = new THREE.Group();
  const meshes = {};

  ['high', 'low'].forEach((detail) => {
    const list = flowers.filter((f) => f.detail === detail);
    if (!list.length) return;
    const base = createSunflowerGeometry(detail);
    const geometry = new THREE.InstancedBufferGeometry();
    Object.entries(base.attributes).forEach(([name, attr]) => geometry.setAttribute(name, attr));
    const instanced = (name, size, read) => {
      const data = new Float32Array(list.flatMap(read));
      geometry.setAttribute(name, new THREE.InstancedBufferAttribute(data, size));
    };
    instanced('iPlace', 4, (f) => [f.x, f.z, f.height, f.scale]);
    instanced('iAnim', 4, (f) => [f.delay, f.duration, f.phase, f.yaw]);
    instanced('iGaze', 1, (f) => [f.gaze]);
    geometry.instanceCount = list.length;

    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false; // positions are set in the shader
    group.add(mesh);
    meshes[detail] = mesh;
  });

  return {
    group,
    uniforms: material.uniforms,
    /** Drops the farthest half of the back flowers. The layout is ordered nearest first. */
    thin() {
      const low = meshes.low?.geometry;
      if (low) low.instanceCount = Math.ceil(low.instanceCount / 2);
    },
  };
}
```

- [ ] **Step 3: Check the build**

Run: `npm test && npm run build`
Expected: 14 tests pass, build succeeds.

- [ ] **Step 4: Commit**

```bash
git add src/three/sunflower.js src/three/sunfield.js
git commit -m "feat(intro): add procedural sunflower and instanced field"
```

---

### Task 4: Shared renderer and intro scene

**Files:**
- Create: `src/three/renderer.js`, `src/three/scenes/intro.js`
- Modify: `src/three/engine.js`

**Interfaces:**
- Consumes: `layoutField`, `createSunfield`, timeline functions, `createButterfly`.
- Produces: `getRenderer(canvas, env) -> WebGLRenderer` (throws if WebGL fails); `createIntro({ canvas, env }) -> Promise<{ resize(), render({ time, dt, pointer, leaving }), thin(), dispose() }>`.

- [ ] **Step 1: Write `src/three/renderer.js`**

```js
import * as THREE from 'three';

let renderer = null;

/** One renderer per page, shared by the intro and the page scene. Throws if WebGL fails. */
export function getRenderer(canvas, env) {
  if (renderer) return renderer;
  renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: !env.lowPower,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0x000000, 0);
  const maxDpr = env.mobile || env.lowPower ? 1.5 : 2;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  return renderer;
}
```

- [ ] **Step 2: Use it in `src/three/engine.js`**

Replace `import * as THREE from 'three';` with:

```js
import { getRenderer } from './renderer.js';
```

Replace everything from `let renderer;` through `renderer.setPixelRatio(...)` (the `try` block, `setClearColor`, and `maxDpr` lines) with:

```js
  let renderer;
  try {
    renderer = getRenderer(canvas, env);
  } catch {
    return null;
  }
```

- [ ] **Step 3: Write `src/three/scenes/intro.js`**

```js
import * as THREE from 'three';
import { getRenderer } from '../renderer.js';
import { createButterfly } from '../butterfly.js';
import { createSunfield } from '../sunfield.js';
import { layoutField } from '../sunfield-layout.js';
import { butterflyProgress, cameraPush, orbitAngles } from '../intro-timeline.js';
import { palette } from '../palette.js';

const TARGET = new THREE.Vector3(0, 2.1, 0);
const BASE_PITCH = 0.14;

/** The sunflower intro: field, butterfly and camera. The caller owns the clock. */
export async function createIntro({ canvas, env }) {
  const renderer = getRenderer(canvas, env);
  const small = env.mobile || env.lowPower;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);

  const field = createSunfield(layoutField({ count: small ? 25 : 60, halfWidth: env.mobile ? 4.5 : 9 }));
  field.uniforms.uFogColor.value.set(palette.fog);
  field.uniforms.uSway.value = env.reducedMotion ? 0 : 1;
  scene.add(field.group);

  const butterfly = createButterfly({ radius: 0.42, amp: 0.2, palette });
  scene.add(butterfly.mesh);
  const from = new THREE.Vector3(4.5, 5.2, 3);
  const landing = new THREE.Vector3(0.3, 3.4, 0.55);
  const away = new THREE.Vector3(-1.5, 2.5, 3);

  let radius = 8.5;
  const resize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    radius = camera.aspect < 0.8 ? 11 : 8.5;
    field.uniforms.uFogNear.value = radius + 1;
    field.uniforms.uFogFar.value = radius + 15;
  };

  const render = ({ time, pointer, leaving = 0 }) => {
    field.uniforms.uTime.value = time;
    field.uniforms.uGaze.value.set(pointer.x, pointer.y);

    const { yaw, pitch } = orbitAngles(pointer);
    const distance = radius * (1 - 0.18 * cameraPush(time));
    const elevation = BASE_PITCH + pitch;
    camera.position.set(
      TARGET.x + Math.sin(yaw) * Math.cos(elevation) * distance,
      TARGET.y + Math.sin(elevation) * distance,
      TARGET.z + Math.cos(yaw) * Math.cos(elevation) * distance
    );
    camera.lookAt(TARGET);

    const flight = butterflyProgress(time);
    butterfly.mesh.visible = flight > 0;
    butterfly.mesh.position.lerpVectors(from, landing, flight);
    butterfly.mesh.position.y += Math.sin(flight * Math.PI) * 0.6;
    butterfly.mesh.position.addScaledVector(away, leaving * leaving);
    // Wings slow down once it has landed and speed up again on take off.
    butterfly.uniforms.uFreq.value = flight < 1 || leaving ? 0.9 : 0.05;
    butterfly.uniforms.uTime.value = time;
    butterfly.flap(time + leaving, leaving);

    renderer.render(scene, camera);
  };

  resize();
  try {
    await renderer.compileAsync(scene, camera);
  } catch {
    /* falls back to compiling on the first render */
  }

  return {
    resize,
    render,
    thin: field.thin,
    /** Frees the intro's GPU memory. The renderer stays for the page scene. */
    dispose() {
      scene.traverse((obj) => {
        obj.geometry?.dispose();
        obj.material?.dispose();
      });
      renderer.clear();
    },
  };
}
```

- [ ] **Step 4: Check the build and an existing page**

Run: `npm run build`, then `npm run dev` and open `http://localhost:5173/about.html`.
Expected: build succeeds; the About butterfly renders as before; no console errors.

- [ ] **Step 5: Commit**

```bash
git add src/three/renderer.js src/three/scenes/intro.js src/three/engine.js
git commit -m "feat(intro): add intro scene on a shared renderer"
```

---

### Task 5: Overlay, controller, and boot order

**Files:**
- Create: `src/ui/intro.js`, `src/styles/intro.css`
- Modify: `index.html`, `partials/head.html`, `src/styles/main.css`, `src/main.js`

**Interfaces:**
- Consumes: `createIntro` (Task 4), `ENTER_AT`, `DURATION`, `shouldThin` (Task 1), `scroll.lock()` / `scroll.unlock()`.
- Produces: `runIntro({ env, scroll }) -> Promise<boolean>`, resolving when the page is revealed; `true` if the overlay was shown. Class names on `<html>`: `intro-open`, `intro-started`, `intro-ready`, `intro-leaving`.

- [ ] **Step 1: Mark up the home page**

In `index.html`, change `<html lang="en">` to `<html lang="en" data-intro>`.

Directly after `<body data-page="home">`, add:

```html
<div class="intro-gate" role="dialog" aria-modal="true" aria-label="Welcome" data-intro-gate>
  <div class="intro-gate__backdrop"></div>
  <p class="visually-hidden">A field of sunflowers is growing.</p>
  <button class="btn btn--ghost intro-gate__skip" type="button" data-intro-skip>Skip</button>
  <button class="btn btn--primary intro-gate__enter" type="button" data-intro-enter hidden>Enter</button>
</div>
```

The class is `intro-gate` because `.intro` is already a home page section.

- [ ] **Step 2: Decide early in `partials/head.html`**

Replace the whole inline `<script>` with:

```html
<script>
  (function () {
    var root = document.documentElement;
    root.classList.add('js');
    var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    try {
      if (root.hasAttribute('data-intro') && !sessionStorage.getItem('astha-intro')) root.classList.add('intro-open');
      else if (!still && !sessionStorage.getItem('astha-visited')) root.classList.add('is-loading');
      if (!still && sessionStorage.getItem('astha-curtain') === '1') root.classList.add('curtain-in');
    } catch (e) {}
    setTimeout(function () {
      if (root.classList.contains('app-ready') || root.classList.contains('intro-started')) return;
      root.classList.remove('intro-open');
      root.classList.add('reveal-fallback');
    }, 3500);
  })();
</script>
```

- [ ] **Step 3: Write `src/styles/intro.css`**

```css
/* Sunflower intro. Layers: backdrop, then the shared canvas, then the buttons. */

.intro-gate {
  display: none;
}

.intro-open .intro-gate {
  display: block;
}

.intro-gate__backdrop {
  position: fixed;
  inset: 0;
  z-index: var(--z-intro);
  background: var(--bg);
  touch-action: none;
}

.intro-open #webgl {
  z-index: calc(var(--z-intro) + 1);
  opacity: 0;
  transition: opacity 600ms var(--ease-out);
}

.intro-open.intro-ready #webgl {
  opacity: 1;
}

.intro-gate__skip,
.intro-gate__enter {
  position: fixed;
  z-index: calc(var(--z-intro) + 2);
}

.intro-gate__skip {
  top: var(--space-4);
  right: var(--gutter);
}

.intro-gate__enter {
  bottom: max(var(--space-7), env(safe-area-inset-bottom));
  left: 50%;
  min-width: 180px;
  transform: translateX(-50%);
  animation: intro-rise 500ms var(--ease-out) both;
}

.intro-gate__enter[hidden] {
  display: none;
}

.intro-gate__enter:active {
  transform: translateX(-50%) scale(0.97);
}

.intro-gate__backdrop,
.intro-gate__skip,
.intro-gate__enter {
  transition: opacity 600ms var(--ease-out);
}

.intro-open.intro-leaving #webgl,
.intro-leaving .intro-gate__backdrop,
.intro-leaving .intro-gate__skip,
.intro-leaving .intro-gate__enter {
  opacity: 0;
  pointer-events: none;
}

@keyframes intro-rise {
  from {
    opacity: 0;
    translate: 0 16px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .intro-gate__enter {
    animation: none;
  }

  .intro-open #webgl,
  .intro-gate__backdrop,
  .intro-gate__skip,
  .intro-gate__enter {
    transition: none;
  }
}
```

In `src/styles/tokens.css`, after `--z-transition: 80;` add `--z-intro: 90;`.

In `src/styles/main.css`, add after the `transitions.css` import:

```css
@import './intro.css';
```

- [ ] **Step 4: Write `src/ui/intro.js`**

```js
import { DURATION, ENTER_AT, shouldThin } from '../three/intro-timeline.js';

const READY_LIMIT = 3000;
const LEAVE_MS = 700;
const CHECK_AFTER = 3;

function remember() {
  try {
    sessionStorage.setItem('astha-intro', '1');
    sessionStorage.setItem('astha-visited', '1');
  } catch {
    /* storage blocked: the head script will not open the intro next time */
  }
}

/**
 * Runs the home page intro. Resolves once the page behind it is revealed:
 * true if the intro was shown, false if this visit has none.
 */
export function runIntro({ env, scroll }) {
  const root = document.documentElement;
  const gate = document.querySelector('[data-intro-gate]');
  const canvas = document.getElementById('webgl');
  if (!gate || !root.classList.contains('intro-open')) return Promise.resolve(false);
  if (!env.webgl || !canvas) {
    root.classList.remove('intro-open');
    return Promise.resolve(false);
  }

  root.classList.add('intro-started');
  const skip = gate.querySelector('[data-intro-skip]');
  const enter = gate.querySelector('[data-intro-enter]');
  const behind = document.querySelectorAll('.skip-link, .site-nav, main, .site-footer');
  behind.forEach((el) => (el.inert = true));
  scroll.lock();
  skip.focus({ preventScroll: true });

  return new Promise((resolve) => {
    const listeners = new AbortController();
    const on = (target, type, fn) => target.addEventListener(type, fn, { signal: listeners.signal });
    const pointer = { x: 0, y: 0 };
    const target = { x: 0, y: 0 };
    let scene = null;
    let frame = 0;
    let last = 0;
    let time = env.reducedMotion ? DURATION : 0;
    let leaveStart = 0;
    let frames = 0;
    let checked = false;
    let done = false;
    let leaving = false;

    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timeout);
      cancelAnimationFrame(frame);
      listeners.abort();
      scene?.dispose();
      remember();
      behind.forEach((el) => (el.inert = false));
      root.classList.remove('intro-open', 'intro-ready', 'intro-leaving');
      scroll.unlock();
      const main = document.getElementById('main');
      main?.setAttribute('tabindex', '-1');
      main?.focus({ preventScroll: true });
      resolve(true);
    };

    const leave = () => {
      if (leaving || done) return;
      leaving = true;
      if (!scene || env.reducedMotion) return finish();
      leaveStart = performance.now();
      root.classList.add('intro-leaving');
      setTimeout(finish, LEAVE_MS);
    };

    const showEnter = () => {
      if (!enter.hidden) return;
      enter.hidden = false;
      enter.focus({ preventScroll: true });
    };

    const draw = (dt) => {
      const gone = leaveStart ? Math.min(1, (performance.now() - leaveStart) / LEAVE_MS) : 0;
      scene.render({ time, dt, pointer, leaving: gone });
    };

    const slow = env.mobile || env.lowPower;
    const tick = (now) => {
      if (done) return;
      frame = requestAnimationFrame(tick);
      const elapsed = (now - last) / 1000;
      // Slow devices render at about 30 fps.
      if (slow && elapsed < 1 / 32) return;
      last = now;
      if (document.hidden) return;
      const dt = Math.max(0, Math.min(elapsed, 0.25));
      time += dt;
      frames += 1;
      if (!checked && time >= CHECK_AFTER) {
        checked = true;
        if (shouldThin(frames, time, slow)) scene.thin();
      }
      const k = 1 - Math.pow(0.01, dt);
      pointer.x += (target.x - pointer.x) * k;
      pointer.y += (target.y - pointer.y) * k;
      if (time >= ENTER_AT) showEnter();
      try {
        draw(dt);
      } catch (err) {
        console.warn('Intro stopped:', err);
        finish();
      }
    };

    // Mouse position steers directly; touch steers by dragging.
    let drag = null;
    const clamp = (v) => Math.max(-1, Math.min(1, v));
    on(window, 'pointerdown', (e) => {
      if (e.pointerType !== 'mouse') drag = { x: e.clientX, y: e.clientY };
    });
    on(window, 'pointermove', (e) => {
      if (env.reducedMotion) return;
      if (e.pointerType === 'mouse') {
        target.x = (e.clientX / window.innerWidth) * 2 - 1;
        target.y = -((e.clientY / window.innerHeight) * 2 - 1);
      } else if (drag) {
        target.x = clamp(target.x - ((e.clientX - drag.x) / window.innerWidth) * 2);
        target.y = clamp(target.y + ((e.clientY - drag.y) / window.innerHeight) * 2);
        drag = { x: e.clientX, y: e.clientY };
      }
    });
    on(window, 'pointerup', () => (drag = null));
    on(window, 'pointercancel', () => (drag = null));
    on(window, 'keydown', (e) => {
      if (e.key === 'Escape') leave();
    });
    on(window, 'resize', () => {
      if (!scene) return;
      scene.resize();
      if (env.reducedMotion) draw(0);
    });
    on(canvas, 'webglcontextlost', finish);
    on(skip, 'click', leave);
    on(enter, 'click', leave);

    const timeout = setTimeout(finish, READY_LIMIT);

    import('../three/scenes/intro.js')
      .then(({ createIntro }) => createIntro({ canvas, env }))
      .then((created) => {
        if (done) return created.dispose();
        scene = created;
        clearTimeout(timeout);
        draw(0);
        root.classList.add('intro-ready');
        if (env.reducedMotion) {
          showEnter();
        } else {
          last = performance.now();
          frame = requestAnimationFrame(tick);
        }
      })
      .catch((err) => {
        console.warn('Intro disabled:', err);
        finish();
      });
  });
}
```

- [ ] **Step 5: Change the boot order in `src/main.js`**

Add the import:

```js
import { runIntro } from './ui/intro.js';
```

Replace the `const engine = env.webgl ? idle()...` statement with:

```js
// The page scene waits for the intro, which uses the same canvas.
const intro = runIntro({ env, scroll });
const engine = env.webgl
  ? intro
      .then(idle)
      .then(() => import('./three/engine.js'))
      .then(({ startEngine }) => startEngine({ page, env, scroll }))
      .catch((err) => {
        console.warn('3D scene disabled:', err);
        return null;
      })
  : Promise.resolve(null);
```

Directly before `const loading = ...`, add:

```js
await intro;
```

- [ ] **Step 6: Test and build**

Run: `npm test && npm run build`
Expected: 14 tests pass; build succeeds with a separate chunk for the intro scene.

- [ ] **Step 7: Check in a browser**

Run `npm run dev`, open `http://localhost:5173/` in a new tab.
Expected: dark screen with Skip, flowers grow front to back, tall centre flower last, butterfly lands, Enter at mid bottom at about 9.4 s, Enter reveals the home page, no console errors. Reload: no intro. Run `sessionStorage.clear()` and reload to replay.

- [ ] **Step 8: Commit**

```bash
git add index.html partials/head.html src/main.js src/ui/intro.js src/styles/intro.css src/styles/main.css src/styles/tokens.css
git commit -m "feat(intro): show sunflower intro on first home visit"
```

---

### Task 6: Verify, tune, document

**Files:**
- Modify: `README.md`, `AGENTS.md`; tuning values in `src/three/sunflower.js`, `src/three/sunfield-layout.js`, `src/three/scenes/intro.js` if needed.

- [ ] **Step 1: Check every case**

Run `npm run build && npm run preview`. Clear session storage before each row.

| Case | Expected |
| --- | --- |
| Desktop, mouse moving | View swings within limits, centre flowers turn to the pointer |
| 390 px wide, touch emulation | Centre flower fully visible, Enter not covering its head, drag moves view |
| Skip at 3 s | Fades to home page, home butterfly works on scroll |
| Escape | Same as Skip |
| Keyboard only | Skip focused first, Enter focused when it appears, Tab never reaches the page behind |
| Second visit | No intro, no loader |
| Reduced motion emulation | Still grown field, Enter at once |
| Hardware acceleration off | No intro, home page as before |
| Request blocking on the intro scene chunk, or offline throttle | Home page appears within about 3 s |
| JavaScript off | Content visible, no overlay |
| `about.html` direct | No intro |

Fix any failure at its cause before continuing.

- [ ] **Step 2: Lighthouse**

Run Lighthouse (mobile) on the preview home page.
Expected: Performance 85 or higher, Accessibility 100. If Performance is below 85, lower the small-device count in `src/three/scenes/intro.js` from 25 to 18 and measure again. Record the score; if still below 85, report it to the owner.

- [ ] **Step 3: Document**

In `README.md`, replace the start of the `index.html` table cell with: `Opens with a 10 second 3D sunflower field that follows the mouse (first visit per session, with Skip). Then a 3D butterfly ...`. Add under Develop: `npm test        # timeline and field layout tests`.

In `AGENTS.md`, add before `## Content source`:

```markdown
## Sunflower intro

`src/ui/intro.js` opens it on the first home visit of a session (`<html data-intro>`, session key `astha-intro`), then hands the shared canvas and renderer (`src/three/renderer.js`) to the home scene. Timing: `src/three/intro-timeline.js`. Placement: `src/three/sunfield-layout.js`. Both have tests (`npm test`). Growth runs in the vertex shader in `src/three/sunflower.js`. Skipped without WebGL or if not ready in 3 s; still image under reduced motion.
```

- [ ] **Step 4: Final run and commit**

Run: `npm test && npm run build`
Expected: both succeed.

```bash
git add README.md AGENTS.md src
git commit -m "docs(intro): document sunflower intro and tune"
```

## Changes made during implementation

The code blocks above are the plan as written. Where they differ, the code in the repository is current.

- **Front flowers moved forward, front row added** (`src/three/sunfield-layout.js`): `Z_FRONT` went from 3.5 to 1.5 because nearer ground is below the camera frame. Four front row flowers are placed first, just beside the centre corridor, with delays of 0 to 0.15 s, so the opening seconds show sprouts on desktop and phone.
- **Fog colour:** `#130d0b`, the CSS `--bg` value, so fogged parts melt into the page. It lives in `palette.fog`.
- **Seed depth:** the seed dome in `src/three/sunflower.js` is `0.035 + (1 - k * k) * 0.015` (planned factor 0.05).
- **Nav fix** (`src/core/nav.js`): closing an already closed menu no longer releases a scroll lock held by the intro.
- **Review fixes:** content is revealed if the app fails to start after the intro closes, a cleanup error cannot leave the overlay up, the 3 s ready limit runs only while the tab is visible, and the tests cover more mid-range values, the depth order of the wave, and the low-power field.
- **Software WebGL check** (`src/core/env.js`): the Windows software renderer ("Microsoft Basic Render Driver") now counts as software, so those machines get no intro and no 3D.
