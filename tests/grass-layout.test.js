import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutGrass } from '../src/three/grass-layout.js';

const field = () => layoutGrass({ count: 900, halfWidth: 4.5 });

test('places the requested number of blades, the same on every load', () => {
  assert.equal(field().length, 900);
  assert.deepEqual(field(), field());
});

test('stays low, so flowers remain visible', () => {
  assert.ok(field().every((b) => b.height > 0 && b.height <= 0.6));
});

test('covers both sides and has finished growing early', () => {
  assert.ok(field().some((b) => b.x < -3) && field().some((b) => b.x > 3));
  assert.ok(field().every((b) => b.delay >= 0 && b.delay <= 2.5));
});

test('is ordered so that trimming the end thins evenly', () => {
  const half = field().slice(0, 450);
  assert.ok(half.some((b) => b.z > 0) && half.some((b) => b.z < -8));
});
