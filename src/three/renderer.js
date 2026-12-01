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
