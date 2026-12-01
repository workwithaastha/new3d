import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FOLLOW_SECONDS, RETURN_SECONDS, createChase } from '../src/three/butterfly-chase.js';

test('follows for five seconds', () => {
  assert.equal(FOLLOW_SECONDS, 5);
});

test('rests until started', () => {
  const chase = createChase();
  chase.update(3);
  assert.equal(chase.state, 'resting');
});

test('follows, returns, then rests', () => {
  const chase = createChase();
  assert.equal(chase.start(), true);
  chase.update(4.9);
  assert.equal(chase.state, 'following');
  chase.update(0.2);
  assert.equal(chase.state, 'returning');
  assert.ok(chase.returned > 0 && chase.returned < 1);
  chase.update(RETURN_SECONDS);
  assert.equal(chase.state, 'resting');
});

test('cannot restart until it is back on the flower', () => {
  const chase = createChase();
  chase.start();
  assert.equal(chase.start(), false);
  chase.update(FOLLOW_SECONDS + 0.1);
  assert.equal(chase.start(), false);
  chase.update(RETURN_SECONDS);
  assert.equal(chase.start(), true);
});
