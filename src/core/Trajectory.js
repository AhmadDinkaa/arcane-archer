import { WORLD } from './levels.js';

// Pointer deltas are positive when pulling left and down. The UI decides how
// many screen pixels make one full drag; the game never reads viewport size.
export function aimVector(dx, dy, limit, world = WORLD) {
  if (![dx, dy, limit].every(Number.isFinite) || dx <= 0 || limit <= 0) return null;
  const power = Math.min(1, Math.hypot(dx, dy) / limit);
  if (power < world.minPull) return null;
  const angle = -Math.max(world.minAngle, Math.min(world.maxAngle, Math.atan2(dy, dx)));
  const speed = power * world.maxSpeed;
  return { x: speed * Math.cos(angle), y: speed * Math.sin(angle), power, angle };
}

// This is the sole position function for the guide, flight and impact.
// The live flight updates one reusable object; no per-frame trail of objects.
export function sample(v, t, world = WORLD, out = {}) {
  out.t = t;
  out.x = world.origin.x + v.x * t;
  out.y = world.origin.y + (v.y + 0.5 * world.gravity * t) * t;
  out.vx = v.x;
  out.vy = v.y + world.gravity * t;
  out.angle = Math.atan2(out.vy, out.vx);
  return out;
}
