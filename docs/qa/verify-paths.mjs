// Extra audit independent of tests/CollisionOracle.test.js.
// Compare the scene's first collision with a dense, direct point simulation.
// This is a regression check on the bundled levels, not proof for all inputs.
import assert from 'node:assert/strict';
import { LEVELS, WORLD } from '../../src/core/levels.js';
import { aimVector } from '../../src/core/Trajectory.js';
import { traceFlight } from '../../src/core/Collisions.js';

const dt = 0.00045;
const count = 4000;
let seed = 81;

function random() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 2 ** 32;
}

function reference(v, level) {
  let hit = null;
  for (let t = 0; t < 4; t += dt) {
    const px = WORLD.origin.x + v.x * t;
    const py = WORLD.origin.y + v.y * t + WORLD.gravity * t * t / 2;
    if (px >= WORLD.width || py >= WORLD.ground) {
      return hit ?? { type: px >= WORLD.width ? 'out' : 'ground', t };
    }
    if (level.obstacles.some(o => px >= o.x && py >= o.y && px <= o.x + o.w && py <= o.y + o.h)) {
      return hit ?? { type: 'obstacle', t };
    }
    const inside = c => (px - c.x) ** 2 + (py - c.y) ** 2 <= c.r ** 2;
    if (!hit) {
      const enemy = level.enemies.find(e => e.hp > 0 && inside(e));
      if (enemy) hit = { type: 'enemy', enemy, t };
    }
    if (hit && inside(hit.enemy.weak)) return { ...hit, t, perfect: true };
  }
  throw new Error('Path did not terminate within the reference window.');
}

const totals = {};
for (let i = 0; i < count; i++) {
  const level = LEVELS[i % LEVELS.length];
  const v = aimVector(0.14 + random() * 1.75, (random() - 0.33) * 2, 1);
  const actual = traceFlight(v, level.enemies, level.obstacles);
  const expected = reference(v, level);
  const id = level.name + ' #' + i;
  assert.equal(actual.type, expected.type, id);
  assert.equal(actual.enemy?.id, expected.enemy?.id, id);
  assert.equal(actual.perfect, Boolean(expected.perfect), id);
  assert.ok(Math.abs(actual.t - expected.t) <= dt + 1e-6, id);
  const key = expected.perfect ? 'perfect' : expected.type;
  totals[key] = (totals[key] ?? 0) + 1;
}
console.log('PASS:', count, 'paths', totals);
