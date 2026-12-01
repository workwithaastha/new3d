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
  assert.equal(smooth(2, 4, 2.5), 0.15625);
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
  const half = orbitAngles({ x: 0.5, y: -0.5 });
  assert.ok(Math.abs(deg(half.yaw) - 10) < 1e-9);
  assert.ok(Math.abs(deg(half.pitch) + 4) < 1e-9);
});

test('thins the field only when the frame rate is low', () => {
  assert.equal(shouldThin(180, 3, false), false);
  assert.equal(shouldThin(60, 3, false), true);
  // Slow devices are capped near 30 fps, so their limit is lower.
  assert.equal(shouldThin(72, 3, true), false);
  assert.equal(shouldThin(45, 3, true), true);
  assert.equal(shouldThin(90, 3, false), false);
  assert.equal(shouldThin(89, 3, false), true);
  assert.equal(shouldThin(60, 3, true), false);
  assert.equal(shouldThin(59, 3, true), true);
});
