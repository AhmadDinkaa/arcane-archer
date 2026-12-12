import test from 'node:test';
import assert from 'node:assert/strict';
import { GameModel, LEVELS, WORLD } from '../src/core/GameModel.js';

// Gestures as percentages of the input manager's full-drag distance.
const DEW = [80, 35], MIST = [70, 52], EMBER = [86, 34], WARDEN = [78, 45];
const MISS = [20, 0];

function fire(game, [x, y]) {
  assert.equal(game.shoot(game.aim(x, y, 100)), true);
  const hit = game.tick(4);
  assert.equal(game.state, 'impact');
  assert.ok(hit);
  game.resolveImpact();
  if (game.state === 'transition') game.nextStage();
  return hit;
}

test('all three stages are playable with six precise gestures', () => {
  const g = new GameModel();
  for (const [gesture, id, stage, hp] of [
    [DEW, 'dew', 1, 0], [MIST, 'mist', 1, 0], [EMBER, 'ember', 2, 0],
    [WARDEN, 'warden', 2, 3], [WARDEN, 'warden', 2, 1], [WARDEN, 'warden', 2, 0],
  ]) {
    const hit = fire(g, gesture);
    assert.equal(hit.enemy.id, id);
    assert.equal(hit.enemy.hp, hp);
    assert.equal(hit.perfect, true);
    assert.equal(g.stage, stage);
  }
  assert.equal(g.state, 'won');
  assert.equal(g.shots, 6);
  assert.equal(g.hits, 6);
  assert.equal(g.perfects, 6);
  assert.equal(g.arrows, WORLD.arrows - 6);
  assert.equal(g.shoot(g.aim(...DEW, 100)), false);
});

test('both enemies in stage two are independently reachable', () => {
  const g = new GameModel();
  fire(g, DEW);
  assert.equal(fire(g, EMBER).enemy.id, 'ember');
  assert.equal(g.stage, 1);
  assert.equal(fire(g, MIST).enemy.id, 'mist');
  assert.equal(g.stage, 2);
});

test('normal hits alone suffice, including two misses as a margin', () => {
  const g = new GameModel();
  const run = [MISS, MISS, [80, 28], [75, 46], [75, 46],
    [85, 28], [85, 28], ...Array(5).fill([75, 40])];
  for (const action of run) assert.equal(fire(g, action).perfect, false);
  assert.equal(g.state, 'won');
  assert.equal(g.hits, 10);
  assert.equal(g.perfects, 0);
  assert.equal(g.arrows, 0);
});

test('a perfect kill with the last arrow wins, not an early loss', () => {
  const g = new GameModel();
  for (let i = 0; i < WORLD.arrows - 6; i++) fire(g, MISS);
  for (const action of [DEW, MIST, EMBER, WARDEN, WARDEN]) fire(g, action);
  assert.equal(g.arrows, 1);
  g.shoot(g.aim(...WARDEN, 100));
  assert.equal(g.arrows, 0);
  assert.equal(g.state, 'flight');
  g.tick(2);
  assert.equal(g.state, 'impact');
  assert.equal(g.resolveImpact(), 'won');
});

test('out of arrows loses after the last impact even if an intermediate stage cleared', () => {
  for (const gesture of [MISS, DEW]) {
    const g = new GameModel({ world: { ...WORLD, arrows: 1 } });
    fire(g, gesture);
    assert.equal(g.state, 'lost');
    assert.equal(g.stage, 0);
    assert.equal(g.arrows, 0);
    assert.equal(g.shoot(g.aim(...DEW, 100)), false);
    assert.equal(g.resolveImpact(), 'lost');
    assert.equal(g.nextStage(), 'lost');
  }
});

test('cannot fire twice or skip game states; impact applies exactly once', () => {
  const g = new GameModel();
  const v = g.aim(...DEW, 100);
  assert.equal(g.nextStage(), 'ready');
  assert.equal(g.shoot(v), true);
  assert.equal(g.shoot(v), false);
  assert.equal(g.resolveImpact(), 'flight');
  assert.equal(g.nextStage(), 'flight');
  assert.equal(g.arrows, WORLD.arrows - 1);
  const forecast = g.prediction;
  assert.equal(g.enemies[0].hp, 1);
  assert.equal(g.tick(4), forecast);
  for (let i = 0; i < 5; i++) {
    assert.equal(g.shoot(v), false);
    assert.equal(g.tick(2), null);
  }
  assert.equal(g.hits, 1);
  assert.equal(g.perfects, 1);
  assert.equal(g.resolveImpact(), 'transition');
  assert.equal(g.resolveImpact(), 'transition');
  assert.equal(g.shoot(v), false);
  assert.equal(g.nextStage(), 'ready');
  assert.equal(g.nextStage(), 'ready');
  assert.equal(g.stage, 1);
});

test('invalid deltas are ignored, and ticks after reset cannot revive a canceled shot', () => {
  const g = new GameModel();
  g.shoot(g.aim(...DEW, 100));
  for (const dt of [0, -1, NaN, Infinity]) assert.equal(g.tick(dt), null);
  assert.equal(g.arrow.t, 0);
  g.tick(0.1);
  g.reset();
  assert.equal(g.tick(1), null);
  assert.equal(g.hits, 0);
  assert.equal(g.enemies[0].hp, 1);
  assert.equal(g.arrows, WORLD.arrows);
});

test('restart during predicted or landed Perfect Shot clears all round data 100 times', () => {
  const g = new GameModel();
  const blueprint = structuredClone(LEVELS);
  for (let i = 0; i < 100; i++) {
    g.shoot(g.aim(...DEW, 100));
    assert.equal(g.prediction.perfect, true);
    g.tick(i % 2 === 0 ? 0.4 : 4);
    g.reset();
    assert.equal(g.state, 'ready');
    assert.equal(g.enemies.length, 1);
    assert.equal(g.arrows, WORLD.arrows);
    assert.equal(g.shots + g.hits + g.perfects, 0);
    assert.equal(g.arrow, null);
    assert.equal(g.prediction, null);
    assert.equal(g.impact, null);
  }
  assert.deepEqual(LEVELS, blueprint);
});

test('projectile storage is reused; sessions and levels do not share mutable health', () => {
  const first = new GameModel(), second = new GameModel();
  first.shoot(first.aim(...DEW, 100));
  const slot = first.arrow;
  first.tick(3);
  assert.equal(first.enemies[0].hp, 0);
  assert.equal(second.enemies[0].hp, 1);
  first.resolveImpact();
  first.nextStage();
  first.shoot(first.aim(...MIST, 100));
  assert.equal(slot, first.arrow);
  assert.equal(slot.t, 0);
});
