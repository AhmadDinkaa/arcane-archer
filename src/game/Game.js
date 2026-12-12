import { GameModel } from '../core/GameModel.js';
import { AudioManager } from '../audio/AudioManager.js';
import { PRESENTATION } from '../config/presentation.js';
import { GameScene } from '../render/GameScene.js';
import { smooth } from '../render/primitives.js';
import { HUD } from '../ui/HUD.js';
import { LayoutManager } from './LayoutManager.js';
import { InputManager } from './InputManager.js';

// One ticker drives model, animation clocks and stage transitions. Rendering
// never calls move/resolve twice; shattering a crystal only changes the clock.
export class Game {
  #listeners = new AbortController();
  #paused = false;
  #aim = null;
  #timer = 0;
  #special = false;
  #model = new GameModel();
  #audio = new AudioManager();

  constructor(app, art, element) {
    this.app = app;
    this.element = element;
    this.layout = new LayoutManager(element.clientWidth, element.clientHeight);
    this.scene = new GameScene(app.stage, art);
    this.hud = new HUD(element, { restart: this.restart, toggle: this.#toggle });
    this.input = new InputManager(app.view, {
      begin: this.#begin, aim: this.#drag, fire: this.#fire, cancel: this.#cancel, restart: this.restart,
    });
    const options = { signal: this.#listeners.signal };
    window.addEventListener('resize', this.#resize, options);
    window.addEventListener('blur', this.#suspend, options);
    window.addEventListener('focus', this.#resume, options);
    document.addEventListener('visibilitychange', this.#visibility, options);
    this.hud.setSound(this.#audio.muted);
    this.#chapter();
    app.ticker.add(this.#frame);
    if (document.hidden) this.#suspend();
  }

  #resize = () => {
    this.input.cancel();
    const { clientWidth: width, clientHeight: height } = this.element;
    if (!width || !height) return;
    this.layout.set(width, height, this.#model.stage);
    this.element.dataset.limit = String(this.layout.drawLimit);
    const { renderer } = this.app;
    const resolution = LayoutManager.resolution(width, height);
    const resized = renderer.resolution !== resolution ||
      renderer.width !== Math.round(width * resolution) ||
      renderer.height !== Math.round(height * resolution);
    if (resized) {
      if (renderer.resolution !== resolution) renderer.resolution = resolution;
      renderer.resize(width, height);
    }
    this.scene.resize(this.layout);
    // Resizing clears the WebGL buffer. Blur may have stopped the ticker,
    // so repaint it now without resuming the game or advancing its clock.
    if (resized) this.app.render();
  };

  #visibility = () => document.hidden ? this.#suspend() : this.#resume();

  #suspend = () => {
    if (this.#paused) return;
    this.#paused = true;
    this.input.cancel();
    this.#audio.pause();
    this.app.stop();
  };

  #resume = () => {
    if (!this.#paused || document.hidden) return;
    this.#paused = false;
    this.#audio.resume();
    this.app.start();
  };

  #toggle = () => {
    this.#audio.unlock();
    this.hud.setSound(this.#audio.toggleMute());
    this.#audio.play('ui');
  };

  #begin = () => {
    if (this.#model.state !== 'ready' || this.#paused) return false;
    this.#audio.unlock();
    this.#audio.startDraw();
    this.hud.showHint(false);
    this.hud.power(0);
    this.element.dataset.aiming = 'true';
    return true;
  };

  #drag = (dx, dy) => {
    this.#aim = this.#model.aim(dx, dy, this.layout.drawLimit);
    const ratio = this.#aim?.power || 0;
    this.hud.power(ratio);
    this.#audio.setPower(ratio);
    this.scene.preview(this.#aim ? this.#model.preview(this.#aim) : []);
  };

  #cancel = () => {
    this.#aim = null;
    this.scene.preview([]);
    this.hud.power(null);
    this.#audio.cancelDraw();
    delete this.element.dataset.aiming;
    if (this.#model.state === 'ready') this.hud.showHint(true);
  };

  #fire = () => {
    const fired = this.#model.shoot(this.#aim);
    this.#cancel();
    if (!fired) return;
    this.#audio.play('release');
    this.scene.archer.release();
    this.hud.spend(this.#model);
  };

  #chapter() {
    this.scene.chapter(this.#model);
    this.hud.stage(this.#model);
    this.#resize();
    this.scene.update(this.#model, null, 0);
  }

  restart = () => {
    this.input.cancel();
    this.#audio.unlock();
    this.#audio.reset();
    this.#audio.play('ui');
    this.#aim = null;
    this.#special = false;
    this.#timer = 0;
    this.hud.reset();
    this.#model.reset();
    this.#chapter();
  };

  #flight(dt) {
    const model = this.#model;
    let rate = 1;
    const hit = model.prediction;
    if (hit.perfect) {
      const remaining = hit.t - model.arrow.t;
      const amount = 1 - remaining / 0.32;
      if (amount > 0) {
        if (!this.#special) this.#audio.play('charge');
        this.#special = true;
        this.scene.camera.approach(hit, amount);
        rate -= 0.69 * smooth(amount);
      }
    }
    const event = model.tick(dt * rate);
    if (!event) return;
    this.#timer = 0;
    this.scene.impact(event);
    this.hud.refresh(model);
    if (event.perfect) this.hud.perfect();
    this.#audio.play(event.perfect ? 'perfect' : event.enemy ? 'hit' : 'miss');
  }

  #afterImpact() {
    const model = this.#model;
    const finalBlow = model.impact.enemy?.boss && model.impact.enemy.hp === 0;
    const duration = finalBlow ? 1.45 : this.#special ? PRESENTATION.perfectDuration : PRESENTATION.normalDuration;
    if (this.#special) this.scene.camera.recover(this.#timer / duration);
    if (this.#timer < duration) return;
    this.#timer = 0;
    this.#special = false;
    this.scene.camera.reset();
    const next = model.resolveImpact();
    this.hud.refresh(model);
    this.hud.find('perfect').hidden = true;
    if (next === 'transition') {
      this.hud.transition(model.stage + 1);
      this.#audio.play('stage');
    } else if (next === 'won' || next === 'lost') {
      this.hud.finish(model);
      this.#audio.play(next === 'won' ? 'win' : 'lose');
    } else {
      this.hud.showHint(true);
    }
  }

  #frame = () => {
    const dt = Math.min(PRESENTATION.maxFrameSeconds, this.app.ticker.deltaMS / 1000);
    const model = this.#model;
    this.#timer += dt;
    if (model.state === 'flight') this.#flight(dt);
    else if (model.state === 'impact') this.#afterImpact();
    else if (model.state === 'transition' && this.#timer >= PRESENTATION.transitionDuration) {
      model.nextStage();
      this.hud.find('bridge').hidden = true;
      this.#chapter();
    }
    this.hud.update(dt);
    this.scene.update(model, this.#aim, dt);
  };

  destroy() {
    this.input.destroy();
    this.#listeners.abort();
    this.app.ticker.remove(this.#frame);
    this.hud.destroy();
    this.#audio.destroy();
    this.app.destroy(true, { children: true });
  }
}
