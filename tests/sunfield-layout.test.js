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
