import { WORLD, LEVELS } from './levels.js';
import { aimVector, sample } from './Trajectory.js';
import { traceFlight } from './Collisions.js';

export { WORLD, LEVELS };

// The model owns the result of each turn, not its presentation. The controller
// decides when a hit animation/scene transition has finished. No timers, canvas
// dimensions, or rendering dependencies can change an in-flight result.
export class GameModel {
  #world;
  #levels;
  #projectile = {};
  #velocity = { x: 0, y: 0 };

  constructor({ world = WORLD, levels = LEVELS } = {}) {
    this.#world = world;
    this.#levels = levels;
    this.reset();
  }

  reset() {
    this.arrows = this.#world.arrows;
    this.shots = this.hits = this.perfects = 0;
    this.#enterLevel(0);
    return this.state;
  }

  #enterLevel(index) {
    this.stage = index;
    const definition = this.#levels[index];
    this.enemies = definition.enemies.map(e => ({ ...e, weak: { ...e.weak } }));
    this.level = { ...definition, enemies: this.enemies };
    this.state = 'ready';
    this.arrow = this.impact = this.prediction = null;
  }

  aim(dx, dy, limitPixels) {
    return aimVector(dx, dy, limitPixels, this.#world);
  }

  #valid(v) {
    if (!v || !Number.isFinite(v.x) || !Number.isFinite(v.y) || v.x <= 0) return false;
    const speed = Math.hypot(v.x, v.y);
    const angle = -Math.atan2(v.y, v.x);
    const { minPull, maxSpeed, minAngle, maxAngle } = this.#world;
    return speed >= minPull * maxSpeed - 1e-8 && speed <= maxSpeed + 1e-8 &&
      angle >= minAngle - 1e-8 && angle <= maxAngle + 1e-8;
  }

  #trace(v) {
    return traceFlight(v, this.enemies, this.level.obstacles, this.#world);
  }

  preview(v, n = 26) {
    if (this.state !== 'ready' || !this.#valid(v)) return [];
    const { t } = this.#trace(v);
    const count = Number.isFinite(n) ? Math.max(2, Math.min(128, Math.floor(n))) : 26;
    return Array.from({ length: count }, (_, i) =>
      sample(v, t * i / (count - 1), this.#world)
    );
  }

  shoot(v) {
    if (this.state !== 'ready' || this.arrows <= 0 || !this.#valid(v)) return false;
    this.#velocity.x = v.x;
    this.#velocity.y = v.y;
    this.prediction = this.#trace(this.#velocity);
    // Only one shot is active. A single reusable slot is the whole pool.
    this.arrow = sample(this.#velocity, 0, this.#world, this.#projectile);
    this.state = 'flight';
    this.arrows--;
    this.shots++;
    return true;
  }

  // Sample absolute elapsed game time. Even an unusually long frame ends at
  // the first exact contact, never at an overshoot or inside a second target.
  tick(dt) {
    if (this.state !== 'flight' || !Number.isFinite(dt) || dt <= 0) return null;
    const elapsed = this.arrow.t + dt;
    if (elapsed < this.prediction.t - 1e-10) {
      sample(this.#velocity, elapsed, this.#world, this.arrow);
      return null;
    }
    const hit = this.impact = this.prediction;
    this.arrow = this.prediction = null;
    this.state = 'impact';
    if (hit.enemy) {
      hit.enemy.hp = Math.max(0, hit.enemy.hp - hit.damage);
      this.hits++;
      if (hit.perfect) this.perfects++;
    }
    return hit;
  }

  resolveImpact() {
    if (this.state !== 'impact') return this.state;
    // The last arrow is allowed to win. Never test the quiver before contact.
    const cleared = this.enemies.every(enemy => enemy.hp <= 0);
    if (cleared && this.stage === this.#levels.length - 1) this.state = 'won';
    else if (this.arrows === 0) this.state = 'lost';
    else this.state = cleared ? 'transition' : 'ready';
    this.impact = null;
    return this.state;
  }

  nextStage() {
    if (this.state === 'transition') this.#enterLevel(this.stage + 1);
    return this.state;
  }
}
