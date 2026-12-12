import { Container } from 'pixi.js';
import { sprite, graphics, halo, gem, clamp } from './primitives.js';

export class Enemy {
  constructor(parent, assets, data) {
    this.data = data;
    const { x, y, r, boss, weak } = data;
    this.view = new Container();
    this.view.position.set(x, y);
    parent.addChild(this.view);
    this.outer = halo(this.view, assets.glow, 0, 0, r * 4.7, 0x8e3aff, 0.6);
    this.body = sprite(this.view, boss ? assets.boss : assets.enemy);
    this.size = 2 * r * (boss ? 1.04 : 1.17);
    this.scale = this.size / this.body.texture.width;
    this.body.scale.set(this.scale);
    this.core = halo(this.view, assets.glow, weak.x - x, weak.y - y, weak.r * 3, 0xff79e5, 0.54);
    this.reticle = graphics(this.view);
    this.reticle.position.copyFrom(this.core.position);
    // Four broken arcs leave the artwork's hand-painted gem visible.
    for (let k = 0; k < 4; k++) {
      const a = Math.PI * k / 2;
      const rad = weak.r;
      this.reticle.lineStyle(1.7, 0xffefae, 0.95);
      this.reticle.moveTo(Math.cos(a + 0.29) * rad, Math.sin(a + 0.29) * rad);
      this.reticle.arc(0, 0, rad, a + 0.29, a + 1.28);
      this.reticle.lineStyle(0);
      gem(this.reticle, Math.cos(a) * rad, Math.sin(a) * rad, 2.7, 3.8, 0xffeff0);
    }
    this.bar = graphics(this.view);
    this.bar.y = -this.size * 0.49 - 13;
    this.#health();
    this.impactAge = -1;
  }

  #health() {
    const { hp, maxHp, boss } = this.data;
    const g = this.bar;
    const width = boss ? 144 : 86;
    g.clear().lineStyle(1.5, 0xc9aed2, 0.97).beginFill(0x19172f, 0.97);
    g.drawRoundedRect(-width / 2 - 3, -6, width + 6, 12, 6).endFill();
    const segment = width / maxHp;
    for (let i = 0; i < hp; i++) {
      g.lineStyle(0).beginFill(0xff679b).drawRoundedRect(-width / 2 + i * segment, -3.4, segment - 1, 6.8, 3).endFill();
      g.beginFill(0xffdcbb, 0.65).drawRoundedRect(-width / 2 + i * segment + 1, -3, segment - 3, 1.6, 0.8).endFill();
    }
    g.lineStyle(1.3, 0x482f57);
    gem(g, -width / 2 - 4, 0, 4.3, 6, 0xffcc76);
    gem(g, width / 2 + 4, 0, 4.3, 6, 0xffcc76);
  }

  struck() {
    this.impactAge = 0;
    this.#health();
  }

  update(t, dt, scale) {
    if (!this.view.visible) return;
    this.reticle.rotation = t * 0.43;
    this.bar.scale.set(Math.min(1.5, Math.max(1, 0.67 / scale)));
    this.core.alpha = 0.38 + Math.sin(t * 3.7) * 0.16;
    this.outer.alpha = 0.45 + Math.cos(t * 1.67) * 0.12;
    const sway = Math.sin(t * 2.5 + this.data.x);
    this.body.rotation = sway * 0.036;
    this.body.scale.set(this.scale * (1 - sway * 0.012), this.scale * (1 + sway * 0.02));
    if (this.impactAge < 0) return;
    this.impactAge += dt;
    const dead = !this.data.hp;
    const u = clamp(this.impactAge / (dead ? this.data.boss ? 0.88 : 0.44 : 0.34));
    this.view.x = this.data.x + 16 * Math.sin(u * Math.PI * 2) * (1 - u);
    this.body.tint = u < 0.36 ? 0xffafec : 0xffffff;
    if (dead) {
      this.view.alpha = 1 - u * u;
      this.view.scale.set(1 + 0.12 * Math.sin(u * Math.PI) - 0.67 * u * u);
      this.view.rotation = u * u * 0.47;
      if (u >= 1) this.view.visible = false;
    }
    if (u >= 1) this.impactAge = -1;
  }
}
