import { Container, BLEND_MODES, Sprite, Texture } from 'pixi.js';
import { ParticleSystem } from './ParticleSystem.js';
import { CameraController } from './CameraController.js';
import { Archer, FEET, makeArrow } from './Archer.js';
import { Enemy } from './Enemy.js';
import { sprite, graphics, halo, clamp } from './primitives.js';

const ice = 0x79fff5;
const gold = 0xffdb94;

export class GameScene {
  camera = new CameraController();
  world = new Container();
  levelLayer = new Container();
  enemies = [];
  time = 0;
  #trail = [];

  constructor(stage, art) {
    this.art = art;
    this.background = sprite(stage, art.forest);
    this.mist = halo(stage, art.glow, 0, 0, 1, 0x5b92ef, 0.27);
    this.mist.anchor.set(0.5);
    stage.addChild(this.world);
    this.ledge = sprite(this.world, art.ledge, FEET.x - 51, FEET.y - 1, 0.5, 0.15);
    this.ledge.scale.set(420 / art.ledge.width);
    this.world.addChild(this.levelLayer);
    this.archer = new Archer(this.world, art);
    this.guide = graphics(this.world);
    this.cross = halo(this.world, art.glow, 0, 0, 55, ice, 0.7);
    this.cross.visible = false;
    // One live projectile plus a bounded ribbon of afterimages.
    for (let i = 0; i < 19; i++) {
      const image = halo(this.world, art.glow, 0, 0, 60, ice, 0.7);
      image.visible = false;
      this.#trail.push(image);
    }
    this.bolt = makeArrow(this.world, art);
    this.bolt.visible = false;
    this.burstLight = halo(this.world, art.glow, 0, 0, 1, ice, 0);
    this.ring = graphics(this.world);
    this.ring.blendMode = BLEND_MODES.ADD;
    this.ring.lineStyle(3.7, 0xfff9ca, 0.88).drawCircle(0, 0, 118);
    this.ring.lineStyle(1.6, 0xffb6ff, 0.72).drawCircle(0, 0, 111);
    this.ring.visible = false;
    this.particles = new ParticleSystem(art);
    this.world.addChild(this.particles.layer);
    this.canopy = sprite(stage, art.canopy);
    this.flash = new Sprite(Texture.WHITE);
    this.flash.tint = 0xfff1cf;
    this.flash.blendMode = BLEND_MODES.ADD;
    this.flash.alpha = 0;
    stage.addChild(this.flash);
  }

  chapter(model) {
    this.reset();
    for (const child of this.levelLayer.removeChildren()) child.destroy({ children: true });
    for (const p of model.level.obstacles) {
      const footing = sprite(this.levelLayer, this.art.ledge, p.x + p.w / 2, p.y + p.h, 0.5, 0.15);
      footing.scale.set((p.w * 2.25) / this.art.ledge.width);
      const pillar = sprite(this.levelLayer, this.art.pillar, p.x + p.w / 2, p.y, 0.5, 0.06);
      pillar.scale.set(p.w / (pillar.texture.width * 0.73));
    }
    this.enemies = model.enemies.map(e => new Enemy(this.levelLayer, this.art, e));
  }

  resize(layout) {
    this.layout = layout;
    const { width: w, height: h } = layout;
    this.background.texture = layout.portrait ? this.art.portrait : this.art.forest;
    const bg = this.background.texture;
    this.bgScale = 1.044 * Math.max(w / bg.width, h / bg.height);
    const leaves = this.canopy.texture;
    this.fgScale = 1.05 * Math.max(w / leaves.width, h / leaves.height);
    this.mist.width = w * 1.5;
    this.mist.height = h * 0.56;
    this.flash.width = w;
    this.flash.height = h;

    // Reproject the frozen snapshot. A full update, even at dt=0, would
    // shift the projectile trail and emit new sparks on every resize.
    this.#parallax();
    this.camera.apply(this.world, layout, 0, this.time);
    for (const enemy of this.enemies) enemy.update(this.time, 0, layout.scale);
    this.particles.update(this.time, 0, layout);
  }

  #parallax() {
    const { width: w, height: h } = this.layout;
    const zoom = this.camera.zoom;
    const sway = Math.sin(this.time * 0.23);
    const drift = Math.cos(this.time * 0.36);
    this.background.position.set(w * (0.5 + 0.006 * sway - zoom * 0.018), h * (0.5 + drift * 0.004));
    this.background.scale.set(this.bgScale * (1 + zoom * 0.064));
    this.canopy.position.set(w * (0.5 + 0.018 * drift - zoom * 0.083), h * (0.5 - sway * 0.012));
    this.canopy.scale.set(this.fgScale * (1 + zoom * 0.24));
    this.mist.position.set(w * (0.52 + 0.13 * sway), h * 0.76);
  }

  preview(points) {
    const g = this.guide;
    g.clear();
    this.cross.visible = points.length > 0;
    if (!points.length) return;
    const r = Math.max(3.4, 1.7 / this.layout.scale);
    const end = points.at(-1);
    this.cross.position.set(end.x, end.y);
    for (let i = 1; i < points.length - 1; i++) {
      const p = points[i];
      const s = r * (1 - 0.34 * i / points.length);
      g.beginFill(0x0b2349, 0.76).drawCircle(p.x, p.y, s + 1.6).endFill();
      g.beginFill(0xa6fff6, 0.98).drawCircle(p.x, p.y, s).endFill();
    }
    g.lineStyle(r * 0.85, 0x24305b).drawCircle(end.x, end.y, r * 2.9);
    g.lineStyle(r * 0.54, 0xfff8d2).drawCircle(end.x, end.y, r * 2.8);
    g.lineStyle(0).beginFill(0xffffff).drawCircle(end.x, end.y, r).endFill();
  }

  #releaseTrail() {
    this.bolt.visible = false;
    this.#trailCount = 0;
    for (const p of this.#trail) p.visible = false;
  }
  #trailCount = 0;

  #fly(arrow, special) {
    this.bolt.visible = true;
    this.bolt.position.set(arrow.x, arrow.y);
    this.bolt.rotation = arrow.angle;
    const trail = this.#trail;
    this.#trailCount = Math.min(this.#trailCount + 1, trail.length);
    for (let i = this.#trailCount - 1; i >= 0; i--) {
      const point = trail[i];
      if (i) {
        point.position.copyFrom(trail[i - 1].position);
        point.rotation = trail[i - 1].rotation;
      } else {
        point.position.set(arrow.x - 40 * Math.cos(arrow.angle), arrow.y - 40 * Math.sin(arrow.angle));
        point.rotation = arrow.angle;
      }
      const fade = 1 - i / trail.length;
      point.tint = special && i > 4 ? gold : ice;
      point.visible = true;
      point.alpha = fade * (special ? 0.9 : 0.65);
      point.width = 105 * fade;
      point.height = (special ? 43 : 24) * fade;
    }
    this.particles.spark(arrow.x, arrow.y, special ? gold : ice, 65, 4.8, 0.35);
  }

  impact(event) {
    this.#releaseTrail();
    this.camera.hit(event);
    const { x, y, perfect, enemy } = event;
    const finale = Boolean(enemy?.boss && enemy.hp === 0);
    const target = this.enemies.find(view => view.data === enemy);
    target?.struck();
    this.particles.burst(x, y, perfect, finale);
    this.burstLight.position.set(x, y);
    this.burstLight.tint = perfect ? 0xffddb1 : ice;
    this.ring.position.set(x, y);
    this.ring.visible = perfect || finale;
    this.effect = { age: 0, perfect, finale, x, y };
  }

  #effect(dt) {
    const fx = this.effect;
    if (!fx) return;
    fx.age += dt;
    const bright = fx.perfect || fx.finale;
    const t = clamp(fx.age / (bright ? 0.8 : 0.4));
    this.flash.alpha = (bright ? 0.33 : 0.065) * (1 - clamp(t * 4.6));
    this.ring.scale.set(0.18 + (1 - (1 - t) ** 3) * (fx.finale ? 2.45 : 1.62));
    this.ring.alpha = (1 - t) ** 1.38;
    this.burstLight.alpha = (1 - t) ** 2;
    this.burstLight.width = this.burstLight.height = (bright ? 530 : 260) * (0.69 + t);
    if (fx.finale && t > 0.48 && !fx.afterglow) {
      this.particles.burst(fx.x, fx.y, true, false);
      fx.afterglow = true;
    }
    if (t >= 1) { this.effect = null; this.ring.visible = false; }
  }

  update(model, aim, dt) {
    this.time += dt;
    this.#parallax();
    this.camera.apply(this.world, this.layout, dt, this.time);
    this.archer.update(this.time, dt, aim, model.state === 'ready', this.particles);
    for (const enemy of this.enemies) enemy.update(this.time, dt, this.layout.scale);
    if (model.arrow) this.#fly(model.arrow, this.camera.zoom > 0);
    this.cross.alpha = 0.67 + Math.sin(this.time * 6) * 0.26;
    this.#effect(dt);
    this.particles.update(this.time, dt, this.layout);
  }

  reset() {
    this.effect = null;
    this.#releaseTrail();
    this.preview([]);
    this.camera.reset();
    this.particles.clear();
    this.archer.reset();
    this.ring.visible = false;
    this.burstLight.alpha = this.flash.alpha = 0;
  }
}
