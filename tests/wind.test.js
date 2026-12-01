import { test } from 'node:test';
import assert from 'node:assert/strict';
import { windOffset } from '../src/three/wind.js';

test('wind stays gentle everywhere', () => {
  for (let t = 0; t < 60; t += 0.7) {
    const { x, z } = windOffset(3, -4, t, 2);
    assert.ok(Math.abs(x) <= 0.15 && Math.abs(z) <= 0.06);
  }
});

test('wind changes slowly between frames', () => {
  for (let t = 0; t < 30; t += 0.5) {
    const a = windOffset(0, 0, t, 0);
    const b = windOffset(0, 0, t + 1 / 60, 0);
    assert.ok(Math.abs(a.x - b.x) < 0.003);
  }
});

test('gusts travel, so distant plants differ at the same moment', () => {
  assert.notEqual(windOffset(-8, 0, 5, 0).x, windOffset(8, 0, 5, 0).x);
});
