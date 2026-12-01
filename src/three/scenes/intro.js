import * as THREE from 'three';
import { getRenderer } from '../renderer.js';
import { createButterfly } from '../butterfly.js';
import { createSunfield } from '../sunfield.js';
import { layoutField } from '../sunfield-layout.js';
import { createGrass } from '../grass.js';
import { layoutGrass } from '../grass-layout.js';
import { windOffset } from '../wind.js';
import { butterflyProgress, cameraPush, orbitAngles, smooth } from '../intro-timeline.js';
import { palette } from '../palette.js';

const TARGET = new THREE.Vector3(0, 2.1, 0);
const BASE_PITCH = 0.14;
// Scale of the centre flower, where the butterfly sits (see the field layout).
const CENTRE_SCALE = 1.25;

/** The sunflower intro: field, grass, butterfly and camera. The caller owns the clock. */
export async function createIntro({ canvas, env }) {
  const renderer = getRenderer(canvas, env);
  const small = env.mobile || env.lowPower;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);

  const halfWidth = env.mobile ? 4.5 : 9;
  const field = createSunfield(layoutField({ count: small ? 50 : 120, halfWidth }));
  // Matches the CSS --bg token, so fogged parts melt into the page instead of showing as silhouettes.
  field.uniforms.uFogColor.value.set(palette.fog);
  field.uniforms.uSway.value = env.reducedMotion ? 0 : 1;
  scene.add(field.group);
  const grass = createGrass(layoutGrass({ count: small ? 1800 : 5400, halfWidth }), field.uniforms);
  scene.add(grass.mesh);

  const butterfly = createButterfly({ radius: 0.42, amp: 0.2, palette });
  scene.add(butterfly.mesh);
  const from = new THREE.Vector3(4.5, 5.2, 3);
  const landing = new THREE.Vector3(0.3, 3.4, 0.55);
  const away = new THREE.Vector3(-1.5, 2.5, 3);
  const perch = new THREE.Vector3();
  const goal = new THREE.Vector3();
  const ray = new THREE.Vector3();
  const chased = new THREE.Vector3();
  const screen = new THREE.Vector3();

  /** The point under the cursor, just in front of the flower the butterfly sits on. */
  const underCursor = (cursor, out) => {
    ray.set(cursor.x, cursor.y, 0.5).unproject(camera).sub(camera.position);
    const along = (landing.z + 0.4 - camera.position.z) / ray.z;
    return out.copy(camera.position).addScaledVector(ray, along);
  };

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

  const render = ({ time, dt = 0, pointer, cursor, chase, leaving = 0 }) => {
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
    const state = chase?.state ?? 'resting';
    const { mesh } = butterfly;
    // The perch moves with the flower in the wind.
    const wind = windOffset(0, 0, time, 0);
    const sway = field.uniforms.uSway.value * CENTRE_SCALE;
    perch.set(landing.x + wind.x * sway, landing.y, landing.z + wind.z * sway);

    mesh.visible = flight > 0;
    const before = mesh.position.x;
    if (state === 'following') {
      underCursor(cursor, goal);
      goal.y += Math.sin(time * 7) * 0.08;
      chased.lerp(goal, 1 - Math.pow(0.03, dt));
      mesh.position.copy(chased);
    } else if (state === 'returning') {
      const back = smooth(0, 1, chase.returned);
      mesh.position.lerpVectors(chased, perch, back);
      mesh.position.y += Math.sin(back * Math.PI) * 0.4;
    } else {
      mesh.position.lerpVectors(from, perch, flight);
      mesh.position.y += Math.sin(flight * Math.PI) * 0.6;
      // The next chase starts from wherever it is sitting now.
      chased.copy(mesh.position);
    }

    // Bank and turn into the direction of travel, upright again when sitting.
    const speed = state === 'resting' || !dt ? 0 : (mesh.position.x - before) / dt;
    const ease = dt ? 1 - Math.pow(0.01, dt) : 1;
    mesh.rotation.z += (THREE.MathUtils.clamp(-speed * 0.2, -0.6, 0.6) - mesh.rotation.z) * ease;
    mesh.rotation.y += (THREE.MathUtils.clamp(speed * 0.25, -0.7, 0.7) - mesh.rotation.y) * ease;
    mesh.position.addScaledVector(away, leaving * leaving);

    // Wings slow down once it has landed and speed up again in the air.
    const flying = flight < 1 || leaving || state !== 'resting';
    butterfly.uniforms.uFreq.value = flying ? 0.9 : 0.05;
    butterfly.uniforms.uTime.value = time;
    butterfly.flap(time + leaving, state === 'following' ? 0.6 : leaving);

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
    thin() {
      field.thin();
      grass.thin();
    },
    /** Where the butterfly is on screen, in CSS pixels. */
    butterflyScreen() {
      screen.copy(butterfly.mesh.position).project(camera);
      return { x: ((screen.x + 1) / 2) * window.innerWidth, y: ((1 - screen.y) / 2) * window.innerHeight };
    },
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
