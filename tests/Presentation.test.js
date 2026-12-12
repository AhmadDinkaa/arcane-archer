import test from 'node:test';
import assert from 'node:assert/strict';
import { InputManager } from '../src/game/InputManager.js';
import { LayoutManager } from '../src/game/LayoutManager.js';
import { LEVELS, WORLD } from '../src/core/GameModel.js';

// InputManager listens only for a few EventTarget events. The test double
// models synchronous lost capture as well as browser-delivered cancellation.
class Surface extends EventTarget {
  active = null;
  setPointerCapture(id) { this.active = id; }
  hasPointerCapture(id) { return this.active === id; }
  releasePointerCapture(id) {
    this.active = null;
    this.dispatchEvent(event('lostpointercapture', { pointerId: id }));
  }
}

function event(type, values = {}) {
  return Object.assign(new Event(type, { cancelable: true }), {
    pointerId: 1, button: 0, isPrimary: true, clientX: 150, clientY: 100, ...values,
  });
}

function harness(t) {
  const surface = new Surface();
  const calls = [];
  const old = globalThis.window;
  globalThis.window = new EventTarget();
  const input = new InputManager(surface, {
    begin() { calls.push('start'); return true; },
    aim(dx, dy) { calls.push([dx, dy]); },
    cancel() { calls.push('cancel'); },
    fire() { calls.push('fire'); },
    restart() { calls.push('restart'); },
  });
  t.after(() => {
    input.destroy();
    if (old === undefined) delete globalThis.window;
    else globalThis.window = old;
  });
  return { surface, input, calls };
}

test('secondary input, duplicate releases and late capture events cannot fire extra shots', t => {
  const { surface, calls } = harness(t);
  surface.dispatchEvent(event('pointerdown', { button: 2 }));
  surface.dispatchEvent(event('pointerdown', { isPrimary: false }));
  surface.dispatchEvent(event('pointerdown'));
  surface.dispatchEvent(event('pointerdown', { pointerId: 4 }));
  surface.dispatchEvent(event('pointerup', { pointerId: 4 }));
  surface.dispatchEvent(event('pointerup', { clientX: 70, clientY: 135 }));
  surface.dispatchEvent(event('pointerup'));
  surface.dispatchEvent(event('lostpointercapture'));
  assert.deepEqual(calls, ['start', [80, 35], 'fire']);
  assert.equal(surface.active, null);
});

test('pointer cancellation, lost capture, Escape and teardown cancel exactly once', t => {
  const { surface, input, calls } = harness(t);
  for (const type of ['pointercancel', 'lostpointercapture', 'escape', 'destroy']) {
    surface.dispatchEvent(event('pointerdown'));
    if (type === 'escape') window.dispatchEvent(event('keydown', { key: 'Escape' }));
    else if (type === 'destroy') input.destroy();
    else surface.dispatchEvent(event(type));
    surface.dispatchEvent(event('pointerup'));
  }
  surface.dispatchEvent(event('pointerdown'));
  window.dispatchEvent(event('keydown', { code: 'KeyR' }));
  assert.deepEqual(calls, Array.from({ length: 4 }, () => ['start', 'cancel']).flat());
  assert.equal(surface.active, null);
});

test('restart skips browser shortcuts and held R', t => {
  const { calls } = harness(t);
  for (const props of [{ repeat: true }, { ctrlKey: true }, { metaKey: true }, { altKey: true }, {}]) {
    window.dispatchEvent(event('keydown', { code: 'KeyR', ...props }));
  }
  assert.deepEqual(calls, ['restart']);
});

test('launch point and every target stay visible after repeated orientation changes', () => {
  const view = new LayoutManager(1366, 768);
  for (const [width, height] of [[320, 568], [390, 844], [844, 390], [768, 1024],
      [320, 320], [1024, 768], [1680, 540], [1920, 1080]]) {
    LEVELS.forEach((stage, index) => {
      view.set(width, height, index);
      for (const target of [WORLD.origin, ...stage.enemies]) {
        const radius = (target.r ?? 0) * view.scale;
        const x = width / 2 + view.scale * (target.x - view.cameraX);
        const y = height / 2 + view.scale * (target.y - view.cameraY);
        assert.ok(x >= radius && x <= width - radius);
        assert.ok(y >= radius && y <= height - radius);
      }
      assert.ok(view.drawLimit <= Math.min(width, height) / 2);
    });
  }
  view.set(360, 740, 99); // fallback framing for a future stage
  assert.ok(Number.isFinite(view.scale));
});
