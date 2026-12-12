import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD, LEVELS, GameModel } from '../src/core/GameModel.js';
import { aimVector, sample } from '../src/core/Trajectory.js';
import { traceFlight } from '../src/core/Collisions.js';

function close(actual, expected, tolerance = 1e-7) {
  assert.ok(Math.abs(actual - expected) < tolerance, actual + ' != ' + expected);
}

function spirit(x, y, r = 40, weak = { x, y, r: 10, multiplier: 2 }) {
  return { x, y, r, weak, hp: 3 };
}

test('dead zone and illegal / non-finite inputs never consume an arrow', () => {
  const game = new GameModel();
  for (const args of [[0, 0, 100], [-12, 55, 100], [11.9, 0, 100],
    [40, 20, 0], [40, 20, -1], [Infinity, 10, 80], [50, NaN, 90]]) {
    assert.equal(game.aim(...args), null);
  }
  for (const v of [null, undefined, {}, { x: 1010, y: 0 }, { x: 20, y: 0 },
    { x: 10, y: 500 }, { x: -500, y: 0 }, { x: 1, y: NaN }]) {
    assert.deepEqual(game.preview(v), []);
    assert.equal(game.shoot(v), false);
  }
  assert.equal(game.arrows, WORLD.arrows);
  assert.equal(game.shoot(game.aim(12, 0, 100)), true);
});

test('angle and power saturate; proportional touch and mouse gestures agree', () => {
  const upper = aimVector(1, 10000, 100);
  const lower = aimVector(1, -10000, 100);
  close(upper.angle, -WORLD.maxAngle);
  close(lower.angle, -WORLD.minAngle);
  close(upper.power, 1);
  close(Math.hypot(upper.x, upper.y), WORLD.maxSpeed);
  const a = aimVector(80, 35, 100), b = aimVector(64, 28, 80);
  for (const key of ['power', 'angle', 'x', 'y']) close(a[key], b[key]);
  const scaled = aimVector(600, 800, 100);
  close(scaled.x, Math.cos(WORLD.maxAngle) * WORLD.maxSpeed);
});

test('scene sample: known midpoint, changing tangent and re-used output slot', () => {
  const v = { x: 600, y: -400 }, out = {};
  assert.equal(sample(v, 0.5, WORLD, out), out);
  assert.deepEqual(out, { x: 502, y: 330, vx: 600, vy: 0, angle: 0, t: 0.5 });
  close(sample(v, 1).angle, Math.atan2(400, 600));
  close(sample(v, 1).y, 430);
});

test('every guide sample coincides with live flight, including contact', () => {
  const game = new GameModel();
  const v = game.aim(80, 35, 100);
  const guide = game.preview(v, 37);
  assert.equal(guide.length, 37);
  assert.equal(game.shoot(v), true);
  // The pointing device is allowed to change after release.
  v.y = 999;
  let previous = 0;
  for (const point of guide) {
    const live = game.tick(point.t - previous) ?? game.arrow;
    for (const k of ['t', 'x', 'y', 'angle']) close(live[k], point[k]);
    previous = point.t;
  }
  assert.equal(game.state, 'impact');
  assert.equal(game.impact.perfect, true);
});

test('30/60/144 Hz, jitter and one giant frame produce exactly the same outcome', () => {
  const frames = [[1 / 30], [1 / 60], [1 / 144], [0.002, 0.017, 0.04, 0.024], [20]];
  const results = frames.map(steps => {
    const game = new GameModel();
    game.shoot(game.aim(80, 28, 100));
    for (let i = 0; i < 2000 && !game.impact; i++) game.tick(steps[i % steps.length]);
    return game.impact;
  });
  assert.equal(results[0].perfect, false);
  assert.equal(results[0].damage, 1);
  for (const result of results) assert.deepEqual(result, results[0]);
});

test('a fast tip cannot jump over a tiny ring entirely between rendered frames', () => {
  const v = { x: 500000, y: 0 };
  const { x, y } = sample(v, 0.001);
  const e = spirit(x, y, 0.25, { x, y, r: 0.025, multiplier: 3 });
  const hit = traceFlight(v, [e], []);
  assert.equal(hit.enemy, e);
  assert.equal(hit.perfect, true);
  assert.equal(hit.damage, 3);
  close(Math.hypot(hit.x - x, hit.y - y), e.weak.r);
  assert.ok(hit.t < 1 / 144);
});

test('continuous test counts a tangent, but not the near miss beyond it', () => {
  const v = { x: 600, y: -400 };
  const e = spirit(502, 280, 50);
  const hit = traceFlight(v, [e], []);
  assert.equal(hit.type, 'enemy');
  assert.equal(hit.perfect, false);
  close(hit.t, 0.5);
  assert.equal(traceFlight(v, [spirit(502, 279.99, 50)], []).enemy, null);
});

test('off-centre weak zone is geometric, not a random or central-hit bonus', () => {
  const v = { x: 600, y: -400 };
  const weak = { x: 501, y: 330, r: 5, multiplier: 4 };
  const e = spirit(502, 355, 48, weak);
  const hit = traceFlight(v, [e], []);
  assert.equal(hit.damage, 4);
  assert.equal(hit.perfect, true);
  assert.deepEqual(traceFlight(v, [e], []), hit);
  e.weak.y = 355;
  assert.equal(traceFlight(v, [e], []).damage, 1);
});

test('nearest living shell wins regardless of ordering; cannot hit rear core through it', () => {
  const v = { x: 600, y: -400 };
  const near = spirit(502, 355), far = spirit(802, 430);
  const a = traceFlight(v, [far, near], []), b = traceFlight(v, [near, far], []);
  assert.equal(a.enemy, near);
  assert.equal(a.perfect, false);
  assert.deepEqual(a, b);
  near.hp = 0;
  assert.equal(traceFlight(v, [near, far], []).enemy, far);
  assert.equal(traceFlight(v, [near, far], []).perfect, true);
});

test('opaque solids clip the flight before the shell or before the core', () => {
  const v = { x: 600, y: -400 };
  const e = spirit(502, 330, 56);
  const wall = { x: 400, y: 260, w: 0.1, h: 280 };
  const blocked = traceFlight(v, [e], [wall]);
  assert.equal(blocked.type, 'obstacle');
  assert.equal(blocked.enemy, null);
  close(blocked.x, 400);
  const clipped = traceFlight(v, [e], [{ ...wall, x: 471 }]);
  assert.equal(clipped.enemy, e);
  assert.equal(clipped.perfect, false);
});

test('both top and bottom ledge edges are swept, not just the left face', () => {
  const v = { x: 600, y: -400 };
  const down = traceFlight(v, [], [{ x: 500, y: 355, w: 300, h: 45 }]);
  assert.equal(down.type, 'obstacle');
  close(down.t, 0.75);
  const up = traceFlight(v, [], [{ x: 220, y: 335, w: 200, h: 20 }]);
  assert.equal(up.type, 'obstacle');
  close(up.t, 0.25);
});

test('ground, arena exit and the second-stage pillar resolve to precise boundaries', () => {
  const floor = traceFlight(aimVector(20, 0, 100), [], []);
  assert.equal(floor.type, 'ground');
  close(floor.y, WORLD.ground);
  const out = traceFlight(aimVector(75, 48, 100), [], []);
  assert.equal(out.type, 'out');
  close(out.x, WORLD.width);
  const level = LEVELS[1];
  const pillar = traceFlight(aimVector(75, 16, 100), level.enemies, level.obstacles);
  assert.equal(pillar.type, 'obstacle');
  assert.equal(pillar.damage, 0);
});
