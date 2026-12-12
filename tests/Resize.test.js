import test from 'node:test';
import assert from 'node:assert/strict';
import { Container, Texture } from 'pixi.js';
import { GameModel } from '../src/core/GameModel.js';
import { PRESENTATION } from '../src/config/presentation.js';
import { LayoutManager } from '../src/game/LayoutManager.js';
import { GameScene } from '../src/render/GameScene.js';

// Use real Pixi display objects without needing an HTML canvas or a GPU.
// Only the bitmap data is stubbed. The production browser test checks pixels.
function setup(t) {
  t.mock.getter(Texture, 'WHITE', () => Texture.EMPTY);
  const art = new Proxy({}, { get: () => Texture.EMPTY });
  const stage = new Container();
  const scene = new GameScene(stage, art);
  const model = new GameModel();
  const layout = new LayoutManager(960, 540);
  scene.chapter(model);
  scene.resize(layout);
  scene.update(model, null, 0.05);
  t.after(() => stage.destroy({ children: true }));
  return { scene, layout, model };
}

test('resize reprojects the frozen camera and parallax without a ticker frame', t => {
  const { scene, layout } = setup(t);
  const time = scene.time;
  for (const [w, h] of [[390, 844], [844, 390], [412, 820], [920, 520]]) {
    layout.set(w, h, 0);
    scene.resize(layout);
    assert.equal(scene.world.x, w / 2);
    assert.equal(scene.world.y, h / 2);
    assert.equal(scene.world.pivot.x, layout.cameraX);
    assert.equal(scene.world.pivot.y, layout.cameraY);
    assert.equal(scene.world.scale.x, layout.scale);
    assert.ok(scene.background.width >= w && scene.background.height >= h);
    assert.ok(Math.abs(scene.background.x - w / 2) < w * 0.01);
    assert.ok(Math.abs(scene.background.y - h / 2) < h * 0.01);
    assert.equal(scene.time, time);
  }
});

test('paused flight and Perfect Shot resize without advancing effects or generating sparks', t => {
  const { scene, layout, model } = setup(t);
  model.shoot(model.aim(80, 35, 100));
  model.tick(0.15);
  scene.camera.approach(model.prediction, 0.6);
  scene.update(model, null, 0.01);
  const projectile = { ...model.arrow };
  const before = scene.time;
  const sparks = t.mock.method(scene.particles, 'spark');
  const zoom = scene.camera.zoom;
  layout.set(390, 844, 0);
  scene.resize(layout);
  assert.equal(sparks.mock.callCount(), 0);
  assert.deepEqual(model.arrow, projectile);
  assert.equal(scene.bolt.x, projectile.x);
  assert.equal(scene.bolt.y, projectile.y);
  assert.equal(scene.time, before);
  assert.equal(scene.camera.zoom, zoom);
  assert.equal(scene.world.scale.x, layout.scale * (1 + zoom * (PRESENTATION.shotZoom - 1)));
  const hit = model.tick(1);
  assert.equal(hit.perfect, true);
  scene.impact(hit);
  scene.update(model, null, 0.04);
  const count = sparks.mock.callCount();
  const { age } = scene.effect;
  const { shake } = scene.camera;
  for (let i = 0; i < 20; i++) {
    layout.set(420 + 25 * i, 770 - 20 * i, 0);
    scene.resize(layout);
  }
  assert.equal(scene.effect.age, age);
  assert.equal(scene.camera.shake, shake);
  assert.equal(sparks.mock.callCount(), count);
  assert.equal(model.hits, 1);
  assert.equal(model.arrows, 11);
  assert.equal(model.state, 'impact');
});
