// All positions use the same fixed 1120 × 720 scene, with positive y down.
// Keep these independent of CSS pixels, camera effects and device orientation.
export const WORLD = Object.freeze({
  width: 1120, height: 720, ground: 620, origin: Object.freeze({ x: 202, y: 430 }),
  maxSpeed: 1000, gravity: 800, arrows: 12, minPull: 0.12,
  minAngle: -18 * Math.PI / 180, maxAngle: 52 * Math.PI / 180,
});

function spirit(id, x, y, r, hp, coreRadius, boss = false) {
  return { id, x, y, r, hp, maxHp: hp, boss, weak: { x, y, r: coreRadius, multiplier: 2 } };
}

// Geometry of the glowing core is independent of the outer spirit.
// Both circles are stationary in scene coordinates; idle motion is decorative.
export const LEVELS = [
  {
    name: 'The Glade',
    enemies: [spirit('dew', 735, 375, 69, 1, 29)],
    obstacles: [],
  },
  {
    name: 'Split Spires',
    enemies: [
      spirit('mist', 695, 263, 59, 2, 23),
      spirit('ember', 937, 431, 63, 2, 24),
    ],
    obstacles: [{ x: 505, y: 415, w: 82, h: 205 }],
  },
  {
    name: 'The Warden',
    enemies: [spirit('warden', 865, 337, 101, 5, 30, true)],
    obstacles: [],
  },
];
