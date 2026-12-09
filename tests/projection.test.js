import test from 'node:test';
import assert from 'node:assert/strict';
import { createProjection, scrollStripes } from '../src/lib/games/projection.js';

const P = createProjection({ width: 480, height: 640, focal: 320, lanes: 3 });

test('scaleAt starts at 1 and shrinks with depth', () => {
  assert.equal(P.scaleAt(0), 1);
  assert.equal(P.scaleAt(P.focal), 0.5);
  assert.ok(P.scaleAt(100) > P.scaleAt(500));
  assert.ok(P.scaleAt(500) > 0);
  assert.equal(P.scaleAt(-50), 1);
});

test('yAt runs from ground to horizon', () => {
  assert.equal(P.yAt(0), P.groundY);
  assert.ok(P.yAt(200) < P.yAt(0));
  assert.ok(P.yAt(5000) < P.yAt(200));
  assert.ok(Math.abs(P.yAt(100_000_000) - P.horizonY) < 0.01);
});

test('xAt keeps the centre lane fixed and converges lanes with depth', () => {
  assert.equal(P.xAt(1, 0), P.centerX);
  assert.equal(P.xAt(1, 900), P.centerX);
  const nearSpread = Math.abs(P.xAt(2, 0) - P.xAt(0, 0));
  const farSpread = Math.abs(P.xAt(2, 900) - P.xAt(0, 900));
  assert.ok(farSpread < nearSpread);
  assert.ok(nearSpread > 0);
});

test('fogAt fades with distance and never drops below min', () => {
  assert.equal(P.fogAt(0), 1);
  assert.ok(P.fogAt(400) < P.fogAt(100));
  assert.ok(Math.abs(P.fogAt(10_000, { far: 2600, min: 0.2 }) - 0.2) < 1e-9);
  assert.ok(P.fogAt(1300, { far: 2600, min: 0.2 }) > 0.2);
});

test('depthAt decreases with depth', () => {
  assert.equal(P.depthAt(0, 10), 1010);
  assert.ok(P.depthAt(100) < P.depthAt(0));
  assert.ok(P.depthAt(900) < P.depthAt(100));
  assert.ok(P.depthAt(5000) > 0);
});

test('scrollStripes returns evenly spaced visible depths', () => {
  const stripes = scrollStripes(1234, { spacing: 200, count: 8, maxZ: 2400 });
  assert.ok(stripes.length > 0 && stripes.length <= 8);
  for (const z of stripes) {
    assert.ok(z >= 0 && z <= 2400);
  }
  for (let i = 1; i < stripes.length; i += 1) {
    assert.ok(Math.abs(stripes[i] - stripes[i - 1] - 200) < 1e-9);
  }
  const first = scrollStripes(0, { spacing: 200, count: 4, maxZ: 2400 });
  assert.deepEqual(first, [0, 200, 400, 600]);
  assert.deepEqual(scrollStripes(50, { spacing: 200, count: 4, maxZ: 60 }), [150]);
});