import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutField } from '../src/three/sunfield-layout.js';

const desktop = () => layoutField({ count: 120, halfWidth: 9 });
const phone = () => layoutField({ count: 50, halfWidth: 4.5 });
// Every field the intro builds, with the clear half width in front of each centre flower.
const FIELDS = [
  { name: 'desktop', build: desktop, corridor: 1.6, halfWidth: 9 },
  { name: 'phone', build: phone, corridor: 1.125, halfWidth: 4.5 },
  // Low power machines with a wide window: the phone count on the desktop width.
  { name: 'low power', build: () => layoutField({ count: 50, halfWidth: 9 }), corridor: 1.6, halfWidth: 9 },
];

test('places the requested number of flowers with one tall centre flower', () => {
  const field = desktop();
  assert.equal(field.length, 120);
  assert.equal(field.filter((f) => f.centre).length, 1);
  assert.ok(field[0].centre);
  assert.ok(field.slice(1).every((f) => f.height * f.scale < field[0].height * field[0].scale));
});

test('works for the phone count too', () => {
  assert.equal(phone().length, 50);
});

test('is the same on every load', () => {
  assert.deepEqual(desktop(), desktop());
});

for (const { name, build, corridor, halfWidth } of FIELDS) {
  const count = build().length;
  test(`${name}: keeps the space in front of the centre flower clear`, () => {
    assert.ok(build().slice(1).every((f) => !(Math.abs(f.x) < corridor && f.z > -0.8)));
  });

  test(`${name}: keeps flowers spaced apart`, () => {
    const others = build().slice(1);
    others.forEach((a, i) => {
      others.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 0.65));
    });
  });

  test(`${name}: stays inside the field width`, () => {
    assert.ok(build().every((f) => Math.abs(f.x) <= halfWidth));
  });

  test(`${name}: sprouts near the front, on both sides of the centre, right away`, () => {
    // Close enough to the middle and to the camera side to be in frame on a narrow screen.
    const early = build()
      .slice(1)
      .filter((f) => f.delay <= 0.15 && Math.abs(f.x) <= corridor + 0.5 && f.z >= -0.5 && f.z <= 1.5);
    assert.ok(early.length >= 4);
    assert.ok(early.some((f) => f.x < 0) && early.some((f) => f.x > 0));
  });

  test(`${name}: grows front to back and finishes by 7 seconds`, () => {
    const others = build().slice(1);
    assert.ok(others[0].delay < 1);
    assert.ok(others[0].z > others.at(-1).z);
    assert.ok(others.every((f, i) => i === 0 || f.delay >= others[i - 1].delay));
    assert.ok(others.every((f) => f.delay + f.duration <= 7));
  });

  test(`${name}: delays the wave by depth`, () => {
    // The front row starts before 0.2 s. After it, a deeper flower may only start
    // earlier than a nearer one by the random jitter of up to 0.2 s.
    const wave = build().slice(1).filter((f) => f.delay >= 0.2);
    assert.ok(wave.length >= count - 1 - 8);
    wave.forEach((near) => {
      wave.filter((far) => far.z < near.z).forEach((far) => assert.ok(far.delay >= near.delay - 0.2));
    });
  });
}

test('centre flower blooms last, ending at 9 seconds', () => {
  const [centre] = desktop();
  assert.ok(Math.abs(centre.delay + centre.duration - 9) < 1e-9);
});

test('uses high detail near the front only', () => {
  const field = desktop();
  assert.ok(field.every((f) => f.detail === (f.centre || f.z > -3 ? 'high' : 'low')));
});
