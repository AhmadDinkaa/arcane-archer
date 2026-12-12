import { Container, BLEND_MODES } from 'pixi.js';
import { sprite } from './primitives.js';
import { PRESENTATION } from '../config/presentation.js';

const colors = [0x79fff4, 0x9bafff, 0xffefac];

// A fixed-capacity ring: saturated bursts replace the oldest sparks first,
// so a replay or a stream of pointer events cannot grow the display list.
export class ParticleSystem {
  layer = new Container();
  #slots = [];
  #index = 0;
  #dust = [];

  constructor(assets) {
    this.glow = assets.glow;
    this.dot = assets.softDisc;
    const modest = navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency < 5;
    this.strength = modest ? 0.65 : 1;
    for (let i = 0; i < Math.round(PRESENTATION.maxDust * this.strength); i++) {
      const m = sprite(this.layer, i % 2 ? this.glow : this.dot);
      m.blendMode = BLEND_MODES.ADD;
      m.tint = colors[i % 3];
      this.#dust.push({ m, u: Math.random(), v: Math.random(), phase: 5 * Math.random(), size: 1.5 + Math.random() * 3 });
    }
    for (let i = 0; i < Math.round(PRESENTATION.maxParticles * this.strength); i++) {
      const image = sprite(this.layer, this.glow);
      image.blendMode = BLEND_MODES.ADD;
      image.visible = false;
      this.#slots.push({ image, life: 0 });
    }
  }

  spark(x, y, color, speed, size = 5, life = 0.48, angle = Math.random() * Math.PI * 2) {
    const p = this.#slots[this.#index];
    this.#index = (this.#index + 1) % this.#slots.length;
    p.orig = p.life = life;
    p.vx = Math.cos(angle) * speed;
    p.vy = Math.sin(angle) * speed;
    p.size = size;
    const view = p.image;
    view.texture = size > 7 ? this.glow : this.dot;
    view.visible = true;
    view.position.set(x, y);
    view.tint = color;
    view.rotation = angle;
    view.alpha = 1;
  }

  burst(x, y, perfect, boss) {
    const count = Math.round(this.strength * (boss ? 142 : perfect ? 92 : 45));
    for (let i = 0; i < count; i++) {
      const color = perfect ? [0xffd97d, 0xff91e5, 0xfffcce, 0x79fcff][i % 4] : colors[i % 3];
      this.spark(x, y, color, (perfect ? 350 : 210) * (0.15 + Math.random()),
        Math.random() * 11 + 2, (perfect ? 1.2 : 0.65) * (0.4 + Math.random() * 0.64));
    }
  }

  update(time, dt, layout) {
    const { cameraX, cameraY, width, height, scale } = layout;
    const w = width / scale, h = height / scale;
    for (const p of this.#dust) {
      const { m, phase, size } = p;
      m.x = cameraX + (p.u - 0.5) * w + Math.cos(time * 0.32 + phase) * 21;
      m.y = cameraY + (0.5 - ((p.v + time * 0.008) % 1)) * h;
      m.alpha = (0.4 + 0.38 * Math.sin(time * 1.42 + phase * 6));
      m.width = m.height = size * (m.texture === this.glow ? 4.5 : 1.2) * Math.max(1, 0.57 / scale);
    }
    for (const p of this.#slots) {
      if (p.life <= 0) continue;
      p.life -= dt;
      const view = p.image;
      if (p.life <= 0) { view.visible = false; continue; }
      view.x += p.vx * dt;
      view.y += p.vy * dt;
      p.vy += dt * 74;
      const ratio = p.life / p.orig;
      view.alpha = ratio;
      view.height = p.size * (0.65 + 0.4 * ratio);
      view.width = view.height * (Math.abs(p.vx) > 140 ? 2.7 : 1.3);
    }
  }

  clear() {
    for (const p of this.#slots) {
      p.life = 0;
      p.image.visible = false;
    }
    this.#index = 0;
  }
}
