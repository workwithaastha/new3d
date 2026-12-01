import * as THREE from 'three';
import { WIND_GLSL } from './wind.js';

const SEGMENTS = 4;

/** One tapered blade, one unit tall and one unit wide, standing on the origin. */
function bladeGeometry() {
  const position = [];
  const index = [];
  for (let i = 0; i < SEGMENTS; i++) {
    const t = i / SEGMENTS;
    const half = 0.5 * (1 - t * t);
    position.push(-half, t, 0, half, t, 0);
  }
  position.push(0, 1, 0);
  for (let i = 0; i < SEGMENTS - 1; i++) {
    const a = i * 2;
    index.push(a, a + 1, a + 3, a, a + 3, a + 2);
  }
  index.push(SEGMENTS * 2 - 2, SEGMENTS * 2 - 1, SEGMENTS * 2);
  return { position, index };
}

const vertexShader = /* glsl */ `
uniform float uTime;
uniform float uSway;

attribute vec4 iBlade;  // x, z, height, width
attribute vec4 iShape;  // yaw, lean, shade, delay

varying float vUp;
varying float vShade;
varying float vDepth;
${WIND_GLSL}
void main() {
  float grow = smoothstep(0.0, 1.0, clamp((uTime - iShape.w) / 1.2, 0.0, 1.0));
  float up = position.y;
  float height = iBlade.z * grow;
  float side = position.x * iBlade.w * step(0.001, grow);
  vec3 p = vec3(side * cos(iShape.x), up * height, side * sin(iShape.x));
  // Blades curve more toward the tip, and the wind bends them there too.
  float bend = up * up;
  p.x += iShape.y * bend * height;
  p.xz += windOffset(iBlade.xy, uTime, iShape.x * 3.0) * bend * 1.1 * uSway * grow;
  vec4 mv = viewMatrix * vec4(p + vec3(iBlade.x, 0.0, iBlade.y), 1.0);
  vUp = up;
  vShade = iShape.z;
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

const fragmentShader = /* glsl */ `
uniform vec3 uRoot;
uniform vec3 uTip;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;

varying float vUp;
varying float vShade;
varying float vDepth;

void main() {
  vec3 color = mix(uRoot, uTip, vUp) * (0.7 + 0.5 * vShade);
  // Roots and far blades melt into the dark.
  float fog = max(smoothstep(uFogNear, uFogFar, vDepth), 0.6 * (1.0 - smoothstep(0.0, 0.5, vUp)));
  gl_FragColor = vec4(mix(color, uFogColor, fog), 1.0);
  #include <colorspace_fragment>
}
`;

/**
 * Instanced grass drawn in one call. `shared` holds the field's uniforms
 * (time, sway and fog), so grass and flowers move and fade together.
 */
export function createGrass(blades, shared) {
  const { position, index } = bladeGeometry();
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  const instanced = (name, read) => {
    const data = new Float32Array(blades.flatMap(read));
    geometry.setAttribute(name, new THREE.InstancedBufferAttribute(data, 4));
  };
  instanced('iBlade', (b) => [b.x, b.z, b.height, b.width]);
  instanced('iShape', (b) => [b.yaw, b.lean, b.shade, b.delay]);
  geometry.instanceCount = blades.length;

  const { uTime, uSway, uFogColor, uFogNear, uFogFar } = shared;
  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    side: THREE.DoubleSide,
    uniforms: {
      uTime,
      uSway,
      uFogColor,
      uFogNear,
      uFogFar,
      uRoot: { value: new THREE.Color('#1f3d16') },
      uTip: { value: new THREE.Color('#6fa83a') },
    },
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false; // positions are set in the shader
  return {
    mesh,
    /** Drops half the blades. The layout is in random order, so cover stays even. */
    thin() {
      geometry.instanceCount = Math.ceil(geometry.instanceCount / 2);
    },
  };
}
