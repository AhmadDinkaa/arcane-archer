import { WORLD } from './levels.js';
import { sample } from './Trajectory.js';

const EPS = 1e-10;

// Isolate roots in [0, 1]. Between two derivative roots a polynomial is
// monotone, so each such interval contains at most one crossing. Also test the
// boundary/extremum values: a tangent needn't change the sign. Degree ≤ 4.
function roots(coefficients) {
  const at = u => coefficients.reduceRight((value, c) => value * u + c, 0);
  if (coefficients.length === 2) {
    const u = -coefficients[0] / coefficients[1];
    return u >= 0 && u <= 1 ? [u] : [];
  }
  const derivative = coefficients.slice(1).map((c, i) => c * (i + 1));
  const ends = [...roots(derivative), 1];
  const result = [];
  let a = 0, fa = at(a);
  if (Math.abs(fa) <= EPS) result.push(a);
  for (const b of ends) {
    const fb = at(b);
    if ((fa < 0) !== (fb < 0) && Math.abs(fa) > EPS && Math.abs(fb) > EPS) {
      let lo = a, hi = b;
      for (let i = 0; i < 40; i++) {
        const mid = (lo + hi) / 2;
        if ((at(mid) < 0) === (fa < 0)) lo = mid;
        else hi = mid;
      }
      result.push((lo + hi) / 2);
    }
    if (Math.abs(fb) <= EPS && b > a) result.push(b);
    a = b;
    fa = fb;
  }
  return result;
}

// An arrow is a point at its luminous tip. Search only the time interval
// overlapping a circle in x; normalize by radius to keep the numbers small.
// Squared distance to its centre is degree four in normalized time u:
// (x + dx*u)^2 + (y + dy*u + a*u^2)^2 = 1. No frame sampling is involved.
function circleEntry(v, zone, end, world) {
  const { origin, gravity } = world;
  const { r } = zone;
  const start = Math.max(0, (zone.x - r - origin.x) / v.x);
  const span = Math.min(end, (zone.x + r - origin.x) / v.x) - start;
  if (span < 0) return Infinity;
  const p = sample(v, start, world);
  const x = (p.x - zone.x) / r, y = (p.y - zone.y) / r;
  const c = x * x + y * y - 1;
  if (c <= EPS) return start;
  if (!span) return Infinity;
  const dx = v.x * span / r, dy = p.vy * span / r;
  const a = 0.5 * gravity * span * span / r;
  const [u] = roots([c, 2 * (x * dx + y * dy), dx * dx + dy * dy + 2 * y * a, 2 * dy * a, a * a]);
  return u === undefined ? Infinity : start + u * span;
}

// Test the rectangle's left face on entry, then crossings of both horizontal
// edges while x lies in its span. Works for solid pillars and floating ledges.
function rectEntry(v, rect, end, world) {
  const { origin, gravity } = world;
  const left = Math.max(0, (rect.x - origin.x) / v.x);
  const right = Math.min(end, (rect.x + rect.w - origin.x) / v.x);
  if (right < left) return Infinity;
  const { y } = sample(v, left, world);
  if (y >= rect.y && y <= rect.y + rect.h) return left;
  let entry = Infinity;
  for (const edge of [rect.y, rect.y + rect.h]) {
    const discriminant = v.y * v.y + 2 * gravity * (edge - origin.y);
    if (discriminant < 0) continue;
    const d = Math.sqrt(discriminant);
    for (const t of [(-v.y - d) / gravity, (-v.y + d) / gravity]) {
      if (t >= left && t <= right) entry = Math.min(entry, t);
    }
  }
  return entry;
}

// Static level geometry lets us solve once at release and reuse the result for
// the camera. An opaque obstacle occludes both the shell and the glowing core.
// The first spirit owns the hit. Its translucent shell allows a core strike
// along the same arc, but never a critical hit on another spirit behind it.
export function traceFlight(v, enemies, obstacles, world = WORLD) {
  const { origin, gravity, width, ground } = world;
  const exit = (width - origin.x) / v.x;
  const floor = (-v.y + Math.sqrt(v.y * v.y + 2 * gravity * (ground - origin.y))) / gravity;
  let t = Math.min(exit, floor);
  let type = floor < exit ? 'ground' : 'out';
  for (const obstacle of obstacles) {
    const boundary = rectEntry(v, obstacle, t, world);
    if (boundary <= t) {
      t = boundary;
      type = 'obstacle';
    }
  }
  const solidTime = t;
  let enemy = null;
  for (const candidate of enemies) {
    if (candidate.hp <= 0) continue;
    const contact = circleEntry(v, candidate, t, world);
    if (contact < t) {
      enemy = candidate;
      t = contact;
      type = 'enemy';
    }
  }
  let perfect = false;
  if (enemy) {
    const core = circleEntry(v, enemy.weak, solidTime, world);
    if (core < solidTime) {
      t = core;
      perfect = true;
    }
  }
  const damage = enemy ? (perfect ? enemy.weak.multiplier : 1) : 0;
  return { ...sample(v, t, world), type, enemy, perfect, damage };
}
