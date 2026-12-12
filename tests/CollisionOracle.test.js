// Independent, slow reference for regression testing. It deliberately shares
// no collision routines with the production solver. Dense sampling would be
// unsuitable for gameplay; targeted tangent and tunneling tests are separate.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, WORLD } from '../src/core/levels.js';
import { aimVector } from '../src/core/Trajectory.js';
import { traceFlight } from '../src/core/Collisions.js';

const STEP = 0.0002;

function reference(v, level) {
  let first = null;
  for (let j = 0; j <= 12500; j++) {
    const t = j * STEP;
    const x = WORLD.origin.x + v.x * t;
    const y = WORLD.origin.y + v.y * t + 0.5 * WORLD.gravity * t * t;
    const blocked = level.obstacles.some(o =>
      x >= o.x && x <= o.x + o.w && y >= o.y && y <= o.y + o.h
    );
    if (x >= WORLD.width || y >= WORLD.ground || blocked) {
      const type = x >= WORLD.width ? 'out' : y >= WORLD.ground ? 'ground' : 'obstacle';
      return first ?? { type, t, enemy: null, perfect: false };
    }
    for (const enemy of level.enemies) {
      if (!first && (enemy.x - x) ** 2 + (enemy.y - y) ** 2 <= enemy.r ** 2) {
        first = { type: 'enemy', t, enemy, perfect: false };
      }
      const core = enemy.weak;
      if (first?.enemy === enemy && (core.x - x) ** 2 + (core.y - y) ** 2 <= core.r ** 2) {
        return { type: 'enemy', t, enemy, perfect: true };
      }
    }
  }
  throw new Error('Reference window exceeded');
}

test('3,000 seeded game gestures agree with a dense, independent reference', () => {
  let seed = 842745;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32;
  for (let i = 0; i < 3000; i++) {
    const level = LEVELS[i % LEVELS.length];
    const v = aimVector(0.2 + random() * 0.95, random() - 0.22, 1);
    const hit = traceFlight(v, level.enemies, level.obstacles);
    const expected = reference(v, level);
    assert.equal(hit.type, expected.type, 'gesture ' + i);
    assert.equal(hit.enemy, expected.enemy, 'gesture ' + i);
    assert.equal(hit.perfect, expected.perfect, 'gesture ' + i);
    assert.ok(Math.abs(expected.t - hit.t) <= STEP + 1e-8, 'time for gesture ' + i);
  }
});
