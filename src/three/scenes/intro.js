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
  // Matches the CSS --bg token, so fogged parts melt into the page instead of showing as silhouettes.
  field.uniforms.uFogColor.value.set(palette.fog);
  field.uniforms.uSway.value = env.reducedMotion ? 0 : 1;
  scene.add(field.group);

  const butterfly = createButterfly({ radius: 0.42, amp: 0.2, palette });
  scene.add(butterfly.mesh);
  const from = new THREE.Vector3(4.5, 5.2, 3);
  const landing = new THREE.Vector3(0.3, 3.4, 0.55);
  const away = new THREE.Vector3(-1.5, 2.5, 3);

  let radius = 8.5;
  let drawn = false;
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
    drawn = true;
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
      // A scene that finished too late never drew; clearing would wipe the page scene.
      if (drawn) renderer.clear();
    },
  };
}
