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
