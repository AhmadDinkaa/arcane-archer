import { Container, BLEND_MODES } from 'pixi.js';
import { WORLD } from '../core/GameModel.js';
import { sprite, graphics, halo, gem } from './primitives.js';

const { x, y } = WORLD.origin;
export const FEET = { x: 130, y: y + 125 };
const GOLD = 0xffda87;
const AQUA = 0x65fffa;

// The spectral bolt and the grip align on the immutable world origin.
// The tip is the only point that the physics engine tests.
export function makeArrow(parent, assets) {
  const bolt = new Container();
  parent.addChild(bolt);
  halo(bolt, assets.glow, -7, 0, 48, AQUA, 0.88);
  const g = graphics(bolt);
  g.lineStyle(6, 0x084062, 0.85).moveTo(-87, 0).lineTo(-6, 0);
  g.lineStyle(3.5, AQUA).moveTo(-87, 0).lineTo(-3, 0);
  g.lineStyle(1.5, 0xf8ffff).moveTo(-83, 0).lineTo(0, 0);
  for (const k of [-1, 1]) {
    g.lineStyle(1, 0x235470).beginFill(GOLD);
    g.drawPolygon([-88, 0, -94, k * 7, -76, k * 6, -67, 0]).endFill();
    g.lineStyle(1.3, AQUA).beginFill(0xe0ffff);
    g.drawPolygon([0, 0, -21, k * 8, -14, 0]).endFill();
  }
  g.lineStyle(0);
  gem(g, -13, 0, 8, 2.8, 0x32c7e4);
  return bolt;
}

function makeBow(parent) {
  const bow = new Container();
  parent.addChild(bow);
  const g = graphics(bow);
  for (const sign of [-1, 1]) {
    // Layered limbs with gilded edges and inset luminous filigree.
    for (const [thickness, color] of [[12,0x10233c], [8,0xe8a34f], [5,0xffe0a0],[3,0x36537c]]) {
      g.lineStyle(thickness, color).moveTo(0, 0)
        .bezierCurveTo(11, 34 * sign, -26, 39 * sign, -29, 61 * sign)
        .quadraticCurveTo(-33, 74 * sign, -40, 78 * sign);
    }
    g.lineStyle(1.4, 0xffe6ad).beginFill(0x347188);
    g.moveTo(-2, 9 * sign).quadraticCurveTo(16, 17 * sign, 16, 32 * sign)
      .quadraticCurveTo(3, 23 * sign, -7, 35 * sign).lineTo(-2, 9 * sign);
    g.endFill().lineStyle(1.3, 0x26516d);
    gem(g, -2, 23 * sign, 5, 9, AQUA);
    g.lineStyle(1.2, 0x4a3149);
    gem(g, -39, 76 * sign, 4.6, 10, GOLD);
    g.lineStyle(1.4, AQUA, 0.9).moveTo(13, 30 * sign).quadraticCurveTo(18, 45 * sign, -21, 62 * sign);
  }
  return bow;
}

export class Archer {
  constructor(parent, assets) {
    this.aura = halo(parent, assets.glow, x - 64, y - 5, 320, 0x22efdd, 0.23);
    this.shadow = sprite(parent, assets.glow, FEET.x, FEET.y);
    this.shadow.width = 230;
    this.shadow.height = 25;
    this.shadow.tint = 0x030b21;
    this.shadow.alpha = 0.94;
    this.hero = sprite(parent, assets.archer, x, y, 0.952, 0.257);
    this.base = 169 / assets.archer.height;
    this.hero.scale.set(this.base);
    this.string = graphics(parent);
    this.string.blendMode = BLEND_MODES.ADD;
    this.bow = makeBow(parent);
    this.bow.position.set(x, y);
    this.loaded = makeArrow(parent, assets);
    this.glow = halo(parent, assets.glow, x, y, 100, AQUA, 0.5);
    this.reset();
  }

  reset() {
    this.recoil = this.pull = 0;
    this.angle = -0.19;
    this.cooldown = 0;
    this.sparkTimer = 0;
  }

  release() {
    this.recoil = 1;
    this.cooldown = 0.3;
  }

  update(t, dt, aim, canShoot, particles) {
    this.recoil = Math.max(0, this.recoil - dt * 3.7);
    this.cooldown = Math.max(0, this.cooldown - dt);
    const flex = Math.exp(-dt * 19);
    this.pull = this.pull * flex + (aim?.power || 0) * (1 - flex);
    const idle = Math.sin(t * 2.2) * 0.013;
    this.angle = aim ? aim.angle : this.angle * flex + (-0.19 + idle) * (1 - flex);
    const bounce = this.recoil * Math.sin(this.recoil * 6.28);
    this.hero.scale.set(this.base * (1 + this.pull * 0.021), this.base * (1 + idle * 0.42));
    this.hero.rotation = idle * 0.42 + bounce * 0.045 + this.angle * 0.052;
    this.aura.alpha = 0.22 + this.pull * 0.45 + idle;
    this.bow.rotation = this.angle * 0.84 + bounce * 0.18;
    this.bow.scale.set(1 - this.pull * 0.08, 1 - this.pull * 0.085);
    this.loaded.visible = canShoot && this.cooldown <= 0;
    const extension = 28 * (1 - this.pull);
    this.loaded.position.set(x + extension * Math.cos(this.angle), y + extension * Math.sin(this.angle));
    this.loaded.rotation = this.angle;
    const c = Math.cos(this.bow.rotation), s = Math.sin(this.bow.rotation);
    const extent = 76 * this.bow.scale.y;
    const anchor = 39 * this.bow.scale.x;
    const bendX = this.loaded.x - Math.cos(this.angle) * 86 + bounce * 23;
    const bendY = this.loaded.y - Math.sin(this.angle) * 86;
    this.string.clear().lineStyle(1.55 + this.pull * 0.9, 0xa0fafc, 0.86)
      .moveTo(x - anchor * c - extent * s, y - anchor * s + extent * c)
      .lineTo(bendX, bendY)
      .lineTo(x - anchor * c + extent * s, y - anchor * s - extent * c);
    this.glow.position.copyFrom(this.loaded.position);
    this.glow.alpha = 0.26 + this.pull * 0.7 + this.recoil * 0.55;
    this.glow.width = this.glow.height = 48 + this.pull * 94 + this.recoil * 170;
    this.sparkTimer -= dt;
    if (aim && this.sparkTimer <= 0) {
      this.sparkTimer = 0.025;
      particles.spark(this.glow.x, y, AQUA, 100 * this.pull, 5, 0.44);
    }
  }
}
